// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Analysis quality / completeness checks ("linter"). Surfaces gaps in a study -
// uncovered kill-chain steps, untreated risks, orphan entities, unfulfilled
// requirements, etc. - each with the affected entities and a fix hint. Purely
// deterministic and taxonomy-guarded: a rule is skipped if its types are absent.
import type { EntityRecord, Study, Taxonomy } from "./types";
import { declaredClass, effectClassOf, hasEffectField } from "./controls";
import { isSetBack, scaleMax } from "./taxonomy";
import { DEFAULT_CALIBRATION, techniqueId } from "./calibration";
import { deriveInputs, riskDamages } from "./quantModel";
import { TECHNIQUE_MITIGATIONS, mitigationIds, mitigates } from "./attackMitigations";
import { RETIRED_TACTICS, currentTechnique, techniqueById } from "./mitre";
import { scenarioGaps, strategicModel } from "./scenarios";
import { t as tr } from "./i18n";

export type Severity = "high" | "medium" | "low";

export interface LintCheck {
  id: string;
  title: string;      // what is checked
  severity: Severity;
  hint: string;       // how to resolve a failure
  affected: EntityRecord[]; // entities that FAIL (empty = all good)
  total: number;      // entities of the checked type (for "X of Y")
}

export function lintStudy(tax: Taxonomy, study: Study): LintCheck[] {
  const has = (key: string) => tax.entityTypes.some((t) => t.key === key);
  // A record that is set back is present but not in play - a catalogue entry nobody has
  // taken up yet. Judging it reports the catalogue rather than the study: several hundred
  // published requirements with no measure against them bury the finding about the eight
  // that are in scope.
  const ents = (key: string) => study.entities.filter((e) => e.type === key && !isSetBack(tax, e));
  // ids referenced by `fromType.fieldKey` (handles ref + multiref)
  const referenced = (fromType: string, fieldKey: string): Set<string> => {
    const out = new Set<string>();
    for (const e of ents(fromType)) {
      const v = e.values[fieldKey];
      if (Array.isArray(v)) for (const id of v) { if (typeof id === "string") out.add(id); }
      else if (typeof v === "string" && v) out.add(v);
    }
    return out;
  };
  const checks: LintCheck[] = [];
  // Every check already carries an id, so the words it shows are looked up here rather
  // than at twenty-one call sites - a product gives them its own wording without this
  // file being touched. See docs/i18n.md.
  const add = (id: string, title: string, severity: Severity, hint: string, type: string, affected: EntityRecord[]) =>
    checks.push({ id, title: tr(`check.${id}.title`, title), severity,
      hint: tr(`check.${id}.hint`, hint), affected, total: ents(type).length });

  // Kill-chain steps not covered by any measure — the biggest exposure.
  if (has("kill_chain_step") && has("security_measure")) {
    const covered = referenced("security_measure", "covers");
    add("uncovered-steps", "Kill-chain steps with no security measure", "high",
      "Add a security measure that covers each exposed step, or accept the gap explicitly.",
      "kill_chain_step", ents("kill_chain_step").filter((s) => !covered.has(s.id)));
  }
  // Operational scenarios without any kill-chain step.
  if (has("operational_scenario") && has("kill_chain_step")) {
    const withSteps = referenced("kill_chain_step", "operational_scenario");
    add("empty-opscenario", "Operational scenarios with no kill-chain steps", "medium",
      "Model the kill chain (steps + tactics) for each operational scenario.",
      "operational_scenario", ents("operational_scenario").filter((o) => !withSteps.has(o.id)));
  }
  // Strategic scenarios not refined into an operational scenario.
  if (has("strategic_scenario") && has("operational_scenario")) {
    const refined = referenced("operational_scenario", "strategic_scenario");
    add("unrefined-strategic", "Strategic scenarios with no operational scenario", "low",
      "Refine each strategic scenario into at least one operational (kill-chain) scenario.",
      "strategic_scenario", ents("strategic_scenario").filter((s) => !refined.has(s.id)));
  }
  // Strategic scenarios (risks) with no treatment decision.
  if (has("strategic_scenario") && has("risk_treatment")) {
    const treated = referenced("risk_treatment", "strategic_scenario");
    add("untreated-risk", "Risks with no treatment decision", "medium",
      "Add a risk treatment (reduce / accept / share / avoid) with a residual level.",
      "strategic_scenario", ents("strategic_scenario").filter((s) => !treated.has(s.id)));
  }
  // Business assets with no feared event.
  if (has("business_asset") && has("feared_event")) {
    const feared = referenced("feared_event", "business_asset");
    add("asset-no-feared", "Business assets with no feared event", "medium",
      "Identify what could go wrong for each business asset (a feared event).",
      "business_asset", ents("business_asset").filter((a) => !feared.has(a.id)));
  }
  // Feared events never used by a strategic scenario.
  if (has("feared_event") && has("strategic_scenario")) {
    const used = new Set([...referenced("strategic_scenario", "feared_event"), ...referenced("kill_chain_step", "leads_to")]);
    add("feared-unused", "Feared events not linked to any strategic scenario", "low",
      "Connect each feared event to the scenario(s) that would cause it.",
      "feared_event", ents("feared_event").filter((f) => !used.has(f.id)));
  }
  // Supporting assets that support no business asset (orphans).
  if (has("supporting_asset")) {
    add("orphan-support", "Supporting assets not linked to a business asset", "low",
      "Link each supporting asset to the business asset(s) it supports.",
      "supporting_asset", ents("supporting_asset").filter((s) => {
        const v = s.values.supports; return !(Array.isArray(v) ? v.length : v);
      }));
  }
  // Requirements not fulfilled by any measure.
  if (has("requirement") && has("security_measure")) {
    const fulfilled = referenced("security_measure", "fulfills");
    add("req-uncovered", "Requirements not fulfilled by any measure", "medium",
      "Map a security measure to each requirement, or mark it out of scope.",
      "requirement", ents("requirement").filter((r) => !fulfilled.has(r.id)));
  }
  // Measures with no link (cover nothing, protect nothing, fulfil nothing).
  if (has("security_measure")) {
    add("measure-dangling", "Security measures with no target", "low",
      "Point each measure at the steps it covers, the assets it protects, or the requirements it fulfils.",
      "security_measure", ents("security_measure").filter((m) => {
        const any = (k: string) => { const v = m.values[k]; return Array.isArray(v) ? v.length : !!v; };
        return !any("covers") && !any("protects") && !any("fulfills");
      }));
  }
  // Measures with no effect class - they are quantified as preventive by default,
  // which is right for most controls but wrong for backups, monitoring or deterrence.
  if (has("security_measure") && hasEffectField(tax, "security_measure")) {
    add("measure-unclassified", "Security measures with no effect class", "medium",
      "Set the measure type. The quantification derives a control's effect from it - a corrective control reduces the loss, a detective one can break the chain, a deterrent one reduces attempts. Unclassified measures are counted as preventive.",
      "security_measure", ents("security_measure").filter((m) => !declaredClass(m)));
  }
  // ── What the effect classes make visible ────────────────────────────────
  // A measure on a step is not the same as a defence at that step: only blocking and
  // detecting measures stop an attacker there. These rules surface the gaps that a plain
  // "is anything attached" count cannot see - and that the quantification acts on.
  if (has("kill_chain_step") && has("security_measure")) {
    const steps = ents("kill_chain_step");
    const measures = ents("security_measure");
    const coversOf = (m: EntityRecord) => (Array.isArray(m.values.covers) ? m.values.covers as string[] : []);
    const onStep = (id: string) => measures.filter((m) => coversOf(m).includes(id));
    const stops = (m: EntityRecord) => { const c = effectClassOf(m); return c === "Preventive" || c === "Detective"; };
    const stepsOfScenario = (opId: string) => steps.filter((s) => s.values.operational_scenario === opId);

    // A step that carries measures, none of which stops anybody there. Reads as handled
    // in every "covered" count, and is wide open in the model.
    add("damage-control-only", "Kill-chain steps where nothing blocks or detects", "medium",
      "The measures on these steps act on the loss or on the number of attacks; none of them prevents or detects an attacker at the step itself. Add a preventive or detective measure, or accept the gap explicitly.",
      "kill_chain_step", steps.filter((s) => { const m = onStep(s.id); return m.length > 0 && !m.some(stops); }));

    // Technique fit, from ATT&CK's own "mitigates" relationships: a measure that names
    // what it is (M1032 = MFA) sitting on a step whose technique ATT&CK lists no such
    // mitigation for. MFA on the phishing step is the classic case - it stops the use of
    // the phished credential, which is a later step, not the mail. Only PREVENTIVE
    // measures that name mitigations, on steps that name a technique, are judged: the
    // relationships are about prevention, and ATT&CK describes detection through data
    // sources instead, which this bundle does not carry.
    const techOf = (st: EntityRecord) => techniqueId(st.values.technique);
    const misfit = (m: EntityRecord) => {
      const ids = mitigationIds(m.values.mitigations);
      if (!ids.length || effectClassOf(m) !== "Preventive") return false;
      return coversOf(m).some((sid) => {
        const st = steps.find((x) => x.id === sid);
        return !!st && mitigates(ids, techOf(st)) === false;
      });
    };
    add("measure-technique-misfit", "Measures on a step their technique does not answer to", "medium",
      "ATT&CK lists no relationship between what these preventive measures are (their mitigation ids) and the technique of a step they cover. Either the measure is anchored on the wrong step - MFA belongs where the credential is USED, not where it is phished - or the id is wrong. Move it, or record why it acts here.",
      "security_measure", measures.filter(misfit));

    // A technique ATT&CK marks as not easily mitigated by preventive controls, with a
    // preventive measure on it and nothing watching: the lever there is detection.
    add("step-hard-to-prevent", "Steps whose technique is hard to prevent, defended only by prevention", "low",
      "ATT&CK lists no preventive mitigation for these steps' techniques - stealth, discovery - and says detection is the lever. The preventive measures here are credited as gates by the model; consider a detective measure on the step.",
      "kill_chain_step", steps.filter((st) => {
        const t = techOf(st); if (!t) return false;
        const live = currentTechnique(t) ?? currentTechnique(t.split(".")[0]);
        if (!live || (TECHNIQUE_MITIGATIONS[live.id.split(".")[0]]?.length ?? 0) > 0) return false;
        const m = onStep(st.id);
        return m.some((x) => effectClassOf(x) === "Preventive") && !m.some((x) => effectClassOf(x) === "Detective");
      }));

    // A tactic ATT&CK has since retired (v19 split Defense Evasion into Stealth and
    // Defense Impairment). The step keeps it - which lane it belongs in is the analyst's
    // call, not a rename's - but it stands outside the vocabulary until moved.
    // Named whether or not the study's vocabulary still lists the old name: a migrated
    // taxonomy keeps it (nothing is removed), and the step is no less out of date for that.
    add("step-tactic-retired", "Kill-chain steps under a tactic ATT&CK has retired", "low",
      "ATT&CK v19 split Defense Evasion into Stealth and Defense Impairment. These steps still carry the old tactic; move each to the successor that fits what the step does.",
      "kill_chain_step", steps.filter((st) => String(st.values.tactic ?? "") in RETIRED_TACTICS));

    // A technique ATT&CK has revoked and replaced. The checks already read through to the
    // successor; the step should say what it means today.
    add("step-technique-revoked", "Kill-chain steps under a technique ATT&CK has replaced", "low",
      "ATT&CK has revoked these steps' techniques in favour of a successor. The checks read the successor; update the step's technique so it names what ATT&CK now calls it.",
      "kill_chain_step", steps.filter((st) => { const t = techOf(st); return !!t && !!(techniqueById(t) ?? techniqueById(t.split(".")[0]))?.revokedBy; }));

    // Steps that never show up in the tactic view because they carry no tactic.
    add("step-no-tactic", "Kill-chain steps with no tactic", "low",
      "A step without a tactic is missing from the tactic defence view. Set the tactic so the step is counted.",
      "kill_chain_step", steps.filter((s) => !String(s.values.tactic ?? "").trim()));

    if (has("operational_scenario")) {
      const ops = ents("operational_scenario");
      const measuresOf = (op: EntityRecord) => stepsOfScenario(op.id).flatMap((s) => onStep(s.id));

      // The finding the averaged model used to hide: a chain nothing stops anywhere.
      add("chain-nothing-stops", "Kill chains that nothing blocks or detects", "high",
        "No measure on these chains prevents or detects an attacker at any step; the measures present act on the loss or on the number of attacks. The quantification will show most attempts reaching the objective.",
        "operational_scenario", ops.filter((op) => stepsOfScenario(op.id).length > 0 && !measuresOf(op).some(stops)));

      // Watched everywhere, barred nowhere. Easy to miss, because every step looks
      // attended to - and it is the posture the averaged model flattered most.
      add("chain-detection-only", "Kill chains defended by detection alone", "high",
        "These chains carry no preventive measure at any step - they are only monitored. Detection provides an opportunity to interrupt an intrusion, and only where a response capability exists; it does not prevent access. Add at least one preventive measure, or record the exposure as accepted.",
        "operational_scenario", ops.filter((op) => {
          const m = measuresOf(op);
          return m.some((x) => effectClassOf(x) === "Detective") && !m.some((x) => effectClassOf(x) === "Preventive");
        }));

      // Detection is only worth what the response makes of it - the model scales it by
      // the corrective capability, so a chain watched but not recoverable is a real gap.
      add("detection-no-response", "Monitored chains with no way to respond", "medium",
        "These chains carry detective measures but no corrective one, so the model credits them with almost no response capability. Detection that cannot be acted upon reduces risk only marginally.",
        "operational_scenario", ops.filter((op) => {
          const m = measuresOf(op);
          return m.some((x) => effectClassOf(x) === "Detective") && !m.some((x) => effectClassOf(x) === "Corrective");
        }));

      // Without predecessors the chain is read as a straight line, so alternative routes
      // and true prerequisites never enter the calculation.
      // Watched, but never in time: at the medians of the bands the alert plus the
      // response comes after the objective at every watched step of the chain. The
      // detection is real and buys nothing; the response time is the lever.
      add("chain-watched-too-late", "Kill chains watched, but never in time", "medium",
        "At every watched step of these chains the alert plus the organisation's response takes longer, at the medians, than the attacker still needs to reach the objective. The detection is credited with nothing in the quantification. Shorten the response (readiness in the scope workshop), detect earlier on the chain, or add a preventive measure.",
        "operational_scenario", ops.filter((op) => {
          const cal = study.calibration ?? DEFAULT_CALIBRATION;
          const d = deriveInputs(study, tax, op, true, cal);
          const chain = d.chain ?? [];
          const watchedSteps = chain.map((s, i) => ({ s, i })).filter(({ s }) => s.interrupt > 0 && s.detect && !s.terminal);
          if (!watchedSteps.length) return false;
          const succ: number[][] = chain.map(() => []);
          chain.forEach((s, k) => s.preds.forEach((pp) => succ[pp].push(k)));
          const rem = new Array<number>(chain.length).fill(0);
          for (let k = chain.length - 1; k >= 0; k--) rem[k] = succ[k].length ? Math.min(...succ[k].map((t) => chain[t].duration.mode + rem[t])) : 0;
          const resp = d.inputs.respondDays.mode;
          return watchedSteps.every(({ s, i }) => rem[i] <= (s.detect!.mode + resp));
        }));

      add("chain-no-prerequisites", "Kill chains modelled as a straight line", "low",
        "No step in these chains names its prerequisites, so the chain is read as a sequence in step order. Set 'preceded by' wherever a step genuinely requires an earlier one - alternative routes and choke points only become visible once the prerequisites are modelled.",
        "operational_scenario", ops.filter((op) => {
          const ss = stepsOfScenario(op.id);
          return ss.length > 2 && !ss.some((s) => Array.isArray(s.values.predecessors) && (s.values.predecessors as string[]).length);
        }));

      // A treatment that claims to reduce, with nothing on the chain doing the reducing.
      if (has("risk_treatment") && has("strategic_scenario")) {
        add("reduce-without-measures", "Risks treated as 'Reduce' with nothing reducing them", "medium",
          "The decision states reduction, but no measure is attached to any step of the chains behind this risk. Either attach the measures that justify the decision, or change it to accepted.",
          "risk_treatment", ents("risk_treatment").filter((t) => {
            if (String(t.values.decision ?? "") !== "Reduce") return false;
            const sid = t.values.strategic_scenario;
            const chains = ops.filter((op) => op.values.strategic_scenario === sid);
            return chains.length > 0 && !chains.some((op) => measuresOf(op).length > 0);
          }));
      }
    }
  }

  // ── What the quantification cannot read ─────────────────────────────────
  //
  // The model derives how often a scenario is attempted, and what an attempt is up
  // against, from fields the analyst fills in. Where one is missing it falls back to a
  // neutral default rather than guessing - which is honest, but silent. These checks
  // are what makes the silence visible: each one names a figure that is currently
  // resting on a default instead of on the analysis.

  // The actor class selects the base rate - the one figure the whole frequency side
  // hangs off. Without it every actor is charged the same generic rate.
  if (has("risk_origin")) {
    add("actor-no-category", "Risk sources with no category", "medium",
      "The category selects how often an actor of this kind attacks at all - a criminal crew and a state actor differ by more than an order of magnitude. Without it the quantification charges a generic rate. A supply chain is a path, not an actor: model it as a stakeholder, and give the category to whoever is behind it.",
      "risk_origin", ents("risk_origin").filter((r) => !String(r.values.category ?? "").trim()));
  }

  // Target objectives answer "why us", the strongest study-specific term in the
  // attempt rate. Without any, the model can only fall back to the relevance rating.
  if (has("risk_origin") && has("target_objective")) {
    const pursued = referenced("target_objective", "risk_origin");
    add("actor-no-objective", "Risk sources with no target objective", "low",
      "An objective linked to a business asset is what tells the model this actor wants something of yours specifically. Without one, how often it attacks rests on the relevance rating alone.",
      "risk_origin", ents("risk_origin").filter((r) => !pursued.has(r.id)));
  }

  // The entry step's technique feeds BOTH sides: how easily contact happens, and how
  // much skill the first foothold takes. It is the single most valuable field on a chain.
  if (has("kill_chain_step")) {
    const steps = ents("kill_chain_step");
    const isPred = new Set<string>();
    for (const st of steps) {
      const v = st.values.predecessors;
      if (Array.isArray(v)) for (const id of v) { if (typeof id === "string") isPred.add(id); }
    }
    const anyEdge = isPred.size > 0;
    const entries = steps.filter((st) => {
      const v = st.values.predecessors;
      const preds = Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
      return anyEdge ? preds.length === 0 : Number(st.values.step_order ?? 0) === 1;
    });
    add("entry-no-technique", "Chains whose first step names no technique", "medium",
      "The entry technique decides two things at once: how often the actor gets into contact, and how much skill the first foothold takes. Naming it (e.g. T1566 Phishing) is the cheapest way to sharpen both.",
      "kill_chain_step", entries.filter((st) => !/T\d{4}/.test(String(st.values.technique ?? ""))));
  }

  // ── Do the strategic scenarios follow from workshops 1 to 3? ────────────
  const sm = strategicModel(tax);
  if (sm?.objectiveF) {
    const objF = sm.objectiveF;
    add("objective-other-source", "Strategic scenarios whose target objective belongs to another risk source", "low",
      "A scenario starts from a pair: a risk source and one of its own objectives. Choose an objective of the scenario's source, or change the source.",
      sm.scenario.key, ents(sm.scenario.key).filter((s) => {
        const o = study.entities.find((e) => e.id === s.values[objF.key]);
        return !!o && o.values[sm.pursuedF.key] !== s.values[sm.sourceF.key];
      }));
  }
  if (sm) {
    add("scenario-not-derivable", "Strategic scenarios that do not follow from workshops 1–3", "medium",
      "The objective, the feared event and the stakeholder have to meet at one business asset. Usually a link is missing: the objective does not aim at the asset, the feared event sits on another asset, or the stakeholder has no access to a supporting asset of it. The Strategic Scenarios tab names the reason per scenario.",
      sm.scenario.key, ents(sm.scenario.key).filter((s) => scenarioGaps(tax, study, s).length > 0));
  }

  // One attack with several damages is one risk, as grave as the worst of them. The rating
  // is the analyst's, so a lower one is named rather than raised.
  if (has("strategic_scenario") && has("feared_event") && tax.entityTypes.some((t) => t.fields.some((f) => f.key === "leads_to"))) {
    const sevF = tax.entityTypes.find((t) => t.key === "feared_event")?.fields.find((f) => f.key === "severity");
    const gravF = tax.entityTypes.find((t) => t.key === "strategic_scenario")?.fields.find((f) => f.key === "gravity");
    if (sevF && gravF && scaleMax(sevF) === scaleMax(gravF))
      add("gravity-below-damage", "Risks rated below the worst damage their chain leads to", "medium",
        "The kill chain names a graver feared event than the risk's gravity states. One attack is one risk, and its gravity is that of the worst damage it does.",
        "strategic_scenario", ents("strategic_scenario").filter((s) => {
          const all = riskDamages(study, tax, s), g = Number(s.values.gravity);
          return all.length > 1 && Number.isFinite(g) && g > 0 && all.some((e) => Number(e.values.severity) > g);
        }));
  }

  // A feared event against the need its asset states. An asset that states none is not
  // judged: that is a field left open, not a contradiction.
  {
    const asset = tax.entityTypes.find((t) => t.fields.some((f) => f.key === "security_need" && f.type === "multienum"));
    const fe = asset && tax.entityTypes.find((t) => t.fields.some((f) => f.key === "impact")
      && t.fields.some((f) => f.type === "ref" && f.refType === asset.key));
    const link = fe?.fields.find((f) => f.type === "ref" && f.refType === asset?.key);
    if (fe && link) add("impact-not-needed", "Feared events whose impact is not among their business asset's security needs", "low",
      "Either the asset's security need is missing a criterion, or the feared event describes a loss the asset does not need protecting from.",
      fe.key, ents(fe.key).filter((e) => {
        const need = study.entities.find((a) => a.id === e.values[link.key])?.values.security_need;
        return Array.isArray(need) && need.length > 0 && !!e.values.impact && !need.includes(String(e.values.impact));
      }));
  }

  // Risk sources not used by any strategic scenario.
  if (has("risk_origin") && has("strategic_scenario")) {
    const used = referenced("strategic_scenario", "risk_origin");
    add("source-unused", "Risk sources not used in any scenario", "low",
      "Either build a scenario for the risk source or remove it.",
      "risk_origin", ents("risk_origin").filter((o) => !used.has(o.id)));
  }
  return checks;
}

const RANK: Record<Severity, number> = { high: 0, medium: 1, low: 2 };
/** Failing checks first, by severity then size. */
export function sortChecks(checks: LintCheck[]): LintCheck[] {
  return [...checks].sort((a, b) => {
    const af = a.affected.length > 0, bf = b.affected.length > 0;
    if (af !== bf) return af ? -1 : 1;
    if (a.severity !== b.severity) return RANK[a.severity] - RANK[b.severity];
    return b.affected.length - a.affected.length;
  });
}
