// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// The strategic scenarios as the method counts them: one per pair and feared event, with
// an attack path per stakeholder. The records behind it are the paths. Beside them stand
// the paths the links of workshops 1 to 3 support and nobody has written down.
import { useEffect, useMemo, useRef, useState } from "react";
import { t as tr, tn } from "../domain/i18n";
import type { EntityRecord, Study, Taxonomy } from "../domain/types";
import { getType, isSetBack, recordTitle, scaleLabel } from "../domain/taxonomy";
import { adoptValues, scenarioGroups, strategicModel, type Candidate, type Gap, type ScenarioGroup } from "../domain/scenarios";
import { fmtLevel } from "../domain/ecosystem";
import { useStore } from "../domain/store";
import { EntityModal } from "./EntityModal";
import { Icon, useLanguage } from "./ui";

export const gapText = (g: Gap): string => ({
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
  useEffect(() => { if (jump) { box.current?.scrollIntoView({ block: "start" }); onJumped(); } }, [jump, onJumped]);
  const addEntity = useStore((s) => s.addEntity);
  const [rec, setRec] = useState<EntityRecord | null>(null);
  const [all, setAll] = useState(false);
  const m = useMemo(() => strategicModel(tax), [tax]);
  const groups = useMemo(() => scenarioGroups(tax, study), [tax, study]);
  const events = useMemo(() => (m ? study.entities.filter((e) => e.type === m.feared.key && !isSetBack(tax, e)) : []), [m, tax, study]);
  if (!m || (!groups.length && !jump && !feared)) return null;
  const name = (r: EntityRecord | undefined) => { const t = r && getType(tax, r.type); return r && t ? recordTitle(t, r) : ""; };
  const count = (gs: ScenarioGroup[]) => gs.reduce((n, g) => n + g.open.length, 0);
  // An event deleted or set back since it was picked narrows nothing.
  const only = events.find((e) => e.id === feared);
  const seen = only ? groups.filter((g) => g.feared?.id === only.id) : groups;
  const written = seen.filter((g) => g.paths.length), proposed = seen.filter((g) => !g.paths.length);
  // One event is a short list, so nothing of it folds away.
  const folds = !only && proposed.length > OPEN_PREVIEW;
  const listed = [...written, ...(folds && !all ? proposed.slice(0, OPEN_PREVIEW) : proposed)];
  const open = count(seen), shown = count(listed);
  const toggle = folds && (
    <button className="btn sm scen-more" aria-expanded={all} onClick={() => setAll(!all)}>
      {all ? tr("ui.scenarios.fewer", "Show fewer") : tn("ui.scenarios.more", proposed.length - OPEN_PREVIEW, "Show {0} more group with candidates only", "Show {0} more groups with candidates only")}
    </button>
  );
  const adopt = (c: Candidate) => addEntity(m.scenario.key,
    adoptValues(m, c, tr("ui.scenarios.adopted-name", "{0} via {1}").replace("{0}", name(c.feared)).replace("{1}", name(c.stakeholder))),
    undefined, tr("ui.scenarios.adopted-note", "Adopted from the links of workshops 1–3."));

  return (
    <div ref={box} className="panel ws-accent scen-groups" style={{ ["--ws-color" as string]: color, marginBottom: 20 }}>
      <div className="panel-head">
        <h3>{tr("ui.scenarios.title", "Scenarios by pair and feared event")}</h3>
        <span className="badge">{written.length}</span>
        <span className="spacer" />
        <span className="hint">{shown < open
          ? tr("ui.scenarios.shown", "{0} of {1} candidates shown").replace("{0}", String(shown)).replace("{1}", String(open))
          : tn("ui.scenarios.candidates", open, "{0} candidate", "{0} candidates")}</span>
        <select className="scen-feared" aria-label={m.feared.label} value={only?.id ?? ""} onChange={(e) => onFeared(e.target.value)}>
          <option value="">{tr("ui.scenarios.all-feared", "all feared events")}</option>
          {events.map((e) => <option key={e.id} value={e.id}>{name(e)} ({count(groups.filter((g) => g.feared?.id === e.id))})</option>)}
        </select>
        {toggle}
      </div>
      <div className="panel-body" style={{ padding: "6px 16px 14px" }}>
        <p className="hint">{tr("ui.scenarios.intro", "A strategic scenario is one pair of risk source and objective with one feared event; each record is one attack path in it. Candidates are paths the links of workshops 1–3 support and no record covers.")}</p>
        {only && !seen.length && <p className="hint">{tr("ui.scenarios.none", "No candidate: no target objective aims at this event's business asset, or no stakeholder has access to a supporting asset of it.")}</p>}
        {listed.map((g) => (
          <div className="scen-group" key={g.key}>
            <div className="scen-head">
              <b>{name(g.source) || "—"}</b>
              <span aria-hidden>→</span>
              {g.objective ? <b>{name(g.objective)}</b> : <span className="hint">{tr("ui.scenarios.no-objective", "no objective chosen")}</span>}
              <span aria-hidden>→</span>
              {g.feared ? <b>{name(g.feared)}</b> : <span className="hint">{tr("ui.scenarios.no-feared", "no feared event chosen")}</span>}
              <span className="spacer" />
              <span className="hint">{tr("ui.scenarios.gravity", "Gravity")}: {g.gravity !== null && m.severityF ? scaleLabel(m.severityF, g.gravity, m.feared) : "—"}</span>
            </div>
            {g.paths.map((p) => (
              <button className="scen-path" key={p.record.id} onClick={() => setRec(p.record)}>
                <span className="scen-name">{name(p.record)}</span>
                <span className="hint">{p.stakeholder ? tr("ui.scenarios.via", "via {0}").replace("{0}", name(p.stakeholder)) : tr("ui.scenarios.direct", "direct")}</span>
                {p.gaps.length > 0
                  ? <span className="scen-gap">⚠ {tr("ui.scenarios.not-derivable", "does not follow:")} {p.gaps.map(gapText).join("; ")}</span>
                  : <span className="hint">{tr("ui.scenarios.derivable", "follows from workshops 1–3")}</span>}
              </button>
            ))}
            {g.open.map((c) => (
              <div className="scen-path cand" key={c.stakeholder.id}>
                <span className="scen-name">{tr("ui.scenarios.candidate", "Candidate")}</span>
                <span className="hint">{tr("ui.scenarios.via", "via {0}").replace("{0}", name(c.stakeholder))}
                  {c.threat !== null && ` (${tr("ui.scenarios.threat", "threat")} ${fmtLevel(c.threat)})`}
                  {" · "}{c.via.map(name).join(", ")}</span>
                <button className="btn sm" onClick={() => adopt(c)}><Icon.plus /> {tr("ui.scenarios.adopt", "Adopt")}</button>
              </div>
            ))}
          </div>
        ))}
        {folds && <div style={{ marginTop: 10 }}>{toggle}</div>}
      </div>
      {rec && <EntityModal type={getType(tax, rec.type)!} tax={tax} study={study} record={rec} onClose={() => setRec(null)} />}
    </div>
  );
}
