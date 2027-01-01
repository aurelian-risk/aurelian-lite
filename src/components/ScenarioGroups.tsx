// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// The strategic scenarios as the method counts them: one per pair and feared event, with
// an attack path per stakeholder. The records behind it are the paths. Beside them stand
// the paths the links of workshops 1 to 3 support and nobody has written down.
import { useEffect, useMemo, useRef, useState } from "react";
import { t as tr, tn } from "../domain/i18n";
import type { EntityRecord, Study, Taxonomy } from "../domain/types";
import { getType, isSetBack, optionLabel, recordTitle, scaleLabel, toggleStates } from "../domain/taxonomy";
import { adoptValues, groupLeadsTo, scenarioGroups, strategicModel, type Candidate, type Gap, type ScenarioGroup } from "../domain/scenarios";
import { fmtLevel } from "../domain/ecosystem";
import { useStore } from "../domain/store";
import { EntityModal } from "./EntityModal";
import { Icon, Overlay, useLanguage } from "./ui";

const gapText = (g: Gap): string => ({
  "no-feared-event": tr("ui.scenarios.gap-feared", "no feared event in scope"),
  "no-objective": tr("ui.scenarios.gap-objective", "no objective of this risk source in scope"),
  "objective-elsewhere": tr("ui.scenarios.gap-aim", "the objective does not aim at the feared event's business asset"),
  "no-access": tr("ui.scenarios.gap-access", "the stakeholder has no access to a supporting asset of that business asset"),
}[g]);

/** Groups with nothing but candidates shown before the rest fold away. */
const OPEN_PREVIEW = 4;

export function ScenarioGroups({ tax, study, color, feared, onFeared, jump, onJumped }: {
  tax: Taxonomy; study: Study; color: string;
  /** The feared event the panel is narrowed to, "" for all. Held by the study view, because
   *  a finding on the checks tab sets it from there. */
  feared: string; onFeared: (id: string) => void;
  /** Set when a finding led here: the panel scrolls into view once. */
  jump: boolean; onJumped: () => void;
}) {
  useLanguage();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (jump) { setView("all"); box.current?.scrollIntoView({ block: "start" }); onJumped(); } }, [jump, onJumped]);
  const addEntity = useStore((s) => s.addEntity);
  const [rec, setRec] = useState<EntityRecord | null>(null);
  // What is recorded comes first. Before anything is, the suggestions are all there is to show.
  const [view, setView] = useState(() => (scenarioGroups(tax, study).some((g) => g.paths.length) ? "written" : "all"));
  const [all, setAll] = useState(false);
  const [excluding, setExcluding] = useState<Candidate | null>(null);
  const m = useMemo(() => strategicModel(tax), [tax]);
  const groups = useMemo(() => scenarioGroups(tax, study), [tax, study]);
  const events = useMemo(() => (m ? study.entities.filter((e) => e.type === m.feared.key && !isSetBack(tax, e)) : []), [m, tax, study]);
  if (!m || (!groups.length && !jump && !feared)) return null;
  const name = (r: EntityRecord | undefined) => { const t = r && getType(tax, r.type); return r && t ? recordTitle(t, r) : ""; };
  const count = (gs: ScenarioGroup[]) => gs.reduce((n, g) => n + g.open.length, 0);
  // An event deleted or set back since it was picked narrows nothing.
  const only = events.find((e) => e.id === feared);
  const available = only ? groups.filter((g) => groupLeadsTo(g, only.id)) : groups;
  const filters = [
    ["all", tr("ui.scenarios.all", "All"), available.reduce((n, g) => n + g.paths.length + g.open.length + g.excluded.length, 0)],
    ["written", tr("ui.scenarios.recorded", "Recorded"), available.reduce((n, g) => n + g.paths.length, 0)],
    ["gaps", tr("ui.scenarios.gaps", "Review"), available.reduce((n, g) => n + g.paths.filter(p => p.gaps.length).length, 0)],
    ["open", tr("ui.scenarios.proposals", "Suggestions"), count(available)],
    ["excluded", tr("ui.scenarios.excluded", "Excluded"), available.reduce((n, g) => n + g.excluded.length, 0)],
  ] as const;
  // Most studies exclude nothing, and then there is nothing to filter by.
  const shownFilters = filters.filter(([id, , n]) => id !== "excluded" || n > 0 || view === id);
  const seen = available.map(g => ({
    ...g, paths: view === "open" || view === "excluded" ? [] : view === "gaps" ? g.paths.filter(p => p.gaps.length) : g.paths,
    open: view === "open" || view === "all" ? g.open : [],
    excluded: view === "excluded" || view === "all" ? g.excluded : [],
  })).filter(g => g.paths.length || g.open.length || g.excluded.length);
  const written = seen.filter((g) => g.paths.length || !g.open.length), proposed = seen.filter((g) => !g.paths.length && g.open.length);
  // One event is a short list, so nothing of it folds away.
  const folds = !only && proposed.length > OPEN_PREVIEW;
  const listed = [...written, ...(folds && !all ? proposed.slice(0, OPEN_PREVIEW) : proposed)];
  const open = count(seen), shown = count(listed);
  const toggle = folds && (
    <button className="btn sm scen-more" aria-expanded={all} onClick={() => setAll(!all)}>
      {all ? tr("ui.scenarios.fewer", "Show fewer") : tn("ui.scenarios.more", proposed.length - OPEN_PREVIEW, "Show {0} more group with candidates only", "Show {0} more groups with candidates only")}
    </button>
  );
  const values = (c: Candidate) => adoptValues(m, c, tr("ui.scenarios.adopted-name", "{0} via {1}").replace("{0}", name(c.feared)).replace("{1}", name(c.stakeholder)));
  const reasonF = m.scenario.fields.find((f) => f.onlySetBack && f.type === "enum");
  const exclude = (c: Candidate, reason: string, why: string) => {
    const off = toggleStates(m.scenario);
    addEntity(m.scenario.key, { ...values(c), ...(why ? { description: why } : {}), ...(off ? { [off.field.key]: off.off } : {}), ...(reasonF ? { [reasonF.key]: reason } : {}) },
      undefined, tr("ui.scenarios.excluded-note", "Excluded as an attack path.") + (why ? ` ${why}` : ""));
    setExcluding(null);
  };
  const adopt = (c: Candidate) => addEntity(m.scenario.key, values(c), undefined, tr("ui.scenarios.adopted-note", "Adopted from the links of workshops 1–3."));

  return (
    <div ref={box} className="panel ws-accent scen-groups" style={{ ["--ws-color" as string]: color, marginBottom: 20 }}>
      <div className="panel-head">
        <h3>{tr("ui.scenarios.title", "Scenarios by attacker and feared event")}</h3>

        <span className="spacer" />
        {open > 0 && <span className="hint">{shown < open
          ? tr("ui.scenarios.shown", "{0} of {1} candidates shown").replace("{0}", String(shown)).replace("{1}", String(open))
          : tn("ui.scenarios.candidates", open, "{0} candidate", "{0} candidates")}</span>}
        <select className="scen-feared" aria-label={m.feared.label} value={only?.id ?? ""} onChange={(e) => { setView("all"); onFeared(e.target.value); }}>
          <option value="">{tr("ui.scenarios.all-feared", "all feared events")}</option>
          {events.map((e) => <option key={e.id} value={e.id}>{name(e)} ({count(groups.filter((g) => g.feared?.id === e.id))})</option>)}
        </select>
        {toggle}
      </div>
      <div className="panel-body" style={{ padding: "6px 16px 14px" }}>
        <p className="hint">{tr("ui.scenarios.intro", "A strategic scenario is one pair of risk source and objective with one feared event; each record is one attack path in it. Candidates are paths the links of workshops 1–3 support and no record covers.")}</p>
        <div className="scen-filters" role="group" aria-label={tr("ui.scenarios.filter", "Filter paths")}>
          {shownFilters.map(([id, label, n]) => (
            <button type="button" key={id} aria-pressed={view === id} onClick={() => setView(id)}>{label} <span>{n}</span></button>
          ))}
        </div>
        {!seen.length && available.length > 0 && <p>{tr("ui.scenarios.empty", "No matching paths.")}</p>}
        {only && !available.length && <p className="hint">{tr("ui.scenarios.none", "No candidate: no target objective aims at this event's business asset, or no stakeholder has access to a supporting asset of it.")}</p>}
        {listed.map((g) => (
          <div className="scen-group" key={g.key}>
            <div className="scen-head">
              <div><small>{tr("ui.scenarios.source", "Risk Source")}</small>{name(g.source) || "—"}</div>
              <div><small>{tr("ui.scenarios.goal", "Target Objective")}</small>{name(g.objective) || tr("ui.scenarios.no-objective", "no objective chosen")}</div>
              <div><small>{tr("ui.scenarios.event", "Feared Event")}</small>{name(g.feared) || tr("ui.scenarios.no-feared", "no feared event chosen")}</div>
              <div><small>{tr("ui.scenarios.gravity", "Gravity")}</small>{g.gravity !== null && m.severityF ? scaleLabel(m.severityF, g.gravity, m.feared) : "—"}</div>
            </div>
            {g.paths.map((p) => (
              <button className="scen-path" key={p.record.id} onClick={() => setRec(p.record)}>
                <span className="scen-name"><small>{tr("ui.scenarios.route", "Attack path")}</small>{name(p.record)}
                  {p.also.length > 0 && <span className="scen-threat">{tr("ui.scenarios.also", "also leads to {0}").replace("{0}", p.also.map(name).join(", "))}</span>}</span>
                <span><small>{tr("ui.scenarios.partner", "Access")}</small>{p.stakeholder ? tr("ui.scenarios.via", "via {0}").replace("{0}", name(p.stakeholder)) : tr("ui.scenarios.direct", "direct")}</span>
                <span><small>{tr("ui.scenarios.scope", "Status")}</small>
                  {p.gaps.length > 0
                    ? <span className="scen-gap">{tr("ui.scenarios.not-derivable", "does not follow:")} {p.gaps.map(gapText).join(" · ")}</span>
                    : <span className="scen-ok">✓ {tr("ui.scenarios.derivable", "follows from workshops 1–3")}</span>}
                </span>
              </button>
            ))}
            {g.open.map((c) => (
              <div className="scen-path cand" key={c.stakeholder.id}>
                <span className="scen-name"><small>{tr("ui.scenarios.candidate", "Candidate")}</small>{name(c.stakeholder)}</span>
                <span>{c.via.map(name).join(", ")}
                  {c.threat !== null && <span className="scen-threat">{tr("ui.scenarios.threat", "threat")} · {fmtLevel(c.threat)}</span>}
                </span>
                <span className="scen-act">
                  <button className="btn sm" onClick={() => adopt(c)}><Icon.plus /> {tr("ui.scenarios.adopt", "Adopt")}</button>
                  <button className="btn ghost sm" onClick={() => setExcluding(c)}>{tr("ui.scenarios.exclude", "Exclude …")}</button>
                </span>
              </div>
            ))}
            {g.excluded.map((x) => (
              <button className="scen-path out" key={x.record.id} onClick={() => setRec(x.record)}>
                <span className="scen-name"><small>{tr("ui.scenarios.excluded", "Excluded")}</small>{name(x.record)}</span>
                <span><small>{tr("ui.scenarios.partner", "Access")}</small>{x.stakeholder ? tr("ui.scenarios.via", "via {0}").replace("{0}", name(x.stakeholder)) : tr("ui.scenarios.direct", "direct")}</span>
                <span>{reasonF && x.record.values[reasonF.key] ? <><small>{tr("ui.scenarios.reason", "Reason")}</small>{optionLabel(reasonF, String(x.record.values[reasonF.key]), m.scenario)}</> : null}</span>
              </button>
            ))}
          </div>
        ))}
        {folds && <div style={{ marginTop: 10 }}>{toggle}</div>}
      </div>
      {rec && <EntityModal type={getType(tax, rec.type)!} tax={tax} study={study} record={rec} onClose={() => setRec(null)} />}
      {excluding && <ExcludeDialog title={name(excluding.stakeholder)} feared={name(excluding.feared)}
        reasons={(reasonF?.options ?? []).map((o) => [o, optionLabel(reasonF!, o, m.scenario)])}
        onExclude={(reason, why) => exclude(excluding, reason, why)} onClose={() => setExcluding(null)} />}
    </div>
  );
}

function ExcludeDialog({ title, feared, reasons, onExclude, onClose }: {
  title: string; feared: string; reasons: [string, string][];
  onExclude: (reason: string, why: string) => void; onClose: () => void;
}) {
  const [reason, setReason] = useState(""), [why, setWhy] = useState("");
  return (
    <Overlay onClose={onClose}>
      <div className="modal-lg scope-dlg scen-dlg" style={{ maxWidth: 560 }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-lg-head"><h3>{tr("ui.scenarios.exclude-title", "Exclude this path: {0}").replace("{0}", title)}</h3></div>
        <div className="modal-lg-body">
          <p>{tr("ui.scenarios.exclude-lead", "The path to “{0}” is recorded as out of scope and not proposed again. The decision stands in the log and the report.").replace("{0}", feared)}</p>
          {reasons.length > 0 && (
            <fieldset className="scen-reasons">
              <legend>{tr("ui.scenarios.reason", "Reason")}</legend>
              {reasons.map(([o, label]) => <label key={o}><input type="radio" name="scen-reason" checked={reason === o} onChange={() => setReason(o)} /> {label}</label>)}
            </fieldset>
          )}
          <label className="scen-why">{tr("ui.scenarios.why", "Explanation (optional)")}
            <textarea rows={2} value={why} onChange={(e) => setWhy(e.target.value)} /></label>
        </div>
        <div className="modal-lg-foot">
          <span className="spacer" />
          <button className="btn ghost sm" onClick={onClose}>{tr("ui.scenarios.cancel", "Cancel")}</button>
          <button className="btn sm danger" disabled={reasons.length > 0 && !reason} onClick={() => onExclude(reason, why.trim())}><Icon.ban /> {tr("ui.scenarios.exclude-do", "Exclude")}</button>
        </div>
      </div>
    </Overlay>
  );
}
