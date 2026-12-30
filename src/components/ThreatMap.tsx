// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// The ecosystem threat map: stakeholders around the study, closer in the more dangerous
// they are. The geometry comes from domain/ecosystem.ts, which the report draws from too.
//
// The marks carry numbers and the names stand in a list beside it. Names on the map were
// the obvious choice and the unreadable one: what matters gathers at the centre, where the
// angle between two neighbours leaves no room for a word.
import { useMemo, useState } from "react";
import { t as tr } from "../domain/i18n";
import type { EntityRecord, Study, Taxonomy } from "../domain/types";
import { getType, optionLabel, recordTitle } from "../domain/taxonomy";
import { ecosystemType, fmtLevel, thresholdsOf, threatMap, type Zone } from "../domain/ecosystem";
import { EntityModal } from "./EntityModal";
import { useLanguage } from "./ui";

export const ZONE_COLOR: Record<Zone, string> = {
  danger: "var(--color-state-error)", control: "var(--color-state-warning)", watch: "var(--color-state-success)",
};
export const zoneLabel = (z: Zone): string => ({
  danger: tr("ui.threatmap.danger", "danger zone"),
  control: tr("ui.threatmap.control", "control zone"),
  watch: tr("ui.threatmap.watch", "watch zone"),
}[z]);

/** The level and its zone, as the table and the detail panel show it. */
export function ThreatBadge({ level, zone }: { level: number; zone: Zone }) {
  return (
    <span className="badge threat-badge" title={zoneLabel(zone)}>
      <i style={{ background: ZONE_COLOR[zone] }} aria-hidden /> {fmtLevel(level)} · {zoneLabel(zone)}
    </span>
  );
}

export function ThreatMap({ tax, study, color }: { tax: Taxonomy; study: Study; color: string }) {
  useLanguage();
  const [rec, setRec] = useState<EntityRecord | null>(null);
  const type = ecosystemType(tax);
  const map = useMemo(() => threatMap(tax, study), [tax, study]);
  if (!type || !map) return null;
  const th = thresholdsOf(study), R = 190, C = 232;
  const catF = type.fields.find((f) => f.type === "enum" && !f.toggle);
  const at = (r: number, a: number) => [C + r * Math.cos(a), C + r * Math.sin(a)];

  return (
    <div className="panel ws-accent" style={{ ["--ws-color" as string]: color, marginBottom: 20 }}>
      <div className="panel-head">
        <h3>{tr("ui.threatmap.title", "Ecosystem threat map")}</h3>
        <span className="badge">{map.points.length}</span>
        <span className="spacer" />
        <span className="hint">{tr("ui.threatmap.formula", "(dependency × penetration) / (cyber maturity × trust)")}</span>
      </div>
      <div className="panel-body threat-map">
        {map.points.length > 0 && (
          <svg viewBox={`0 0 ${2 * C} ${2 * C}`} role="img" aria-label={tr("ui.threatmap.title", "Ecosystem threat map")}>
            <circle cx={C} cy={C} r={R} className="tm-zone" style={{ ["--z" as string]: ZONE_COLOR.watch }} />
            <circle cx={C} cy={C} r={R * map.rings.control} className="tm-zone" style={{ ["--z" as string]: ZONE_COLOR.control }} />
            <circle cx={C} cy={C} r={R * map.rings.danger} className="tm-zone" style={{ ["--z" as string]: ZONE_COLOR.danger }} />
            {map.sectors.length > 1 && map.sectors.map((s) => {
              const [x, y] = at(R, s.from);
              return <line key={s.category} x1={C} y1={C} x2={x} y2={y} className="tm-spoke" />;
            })}
            {map.sectors.map((s) => {
              const mid = (s.from + s.to) / 2, [x, y] = at(R + 14, mid), cos = Math.cos(mid);
              const name = catF && s.category ? optionLabel(catF, s.category, type) : "—";
              return <text key={s.category} x={x} y={y + 4} className="tm-sector"
                textAnchor={Math.abs(cos) < 0.35 ? "middle" : cos > 0 ? "end" : "start"}
                dx={Math.abs(cos) < 0.35 ? 0 : cos > 0 ? 28 : -28}>{name}</text>;
            })}
            {map.points.map((p) => (
              <g key={p.record.id} className="tm-point" role="button" tabIndex={0} onClick={() => setRec(p.record)}
                onKeyDown={(e) => { if (e.key === "Enter") setRec(p.record); }}>
                <title>{`${recordTitle(type, p.record)} — ${fmtLevel(p.level)} · ${zoneLabel(p.zone)}`}</title>
                <circle cx={C + R * p.x} cy={C + R * p.y} r={11} style={{ stroke: ZONE_COLOR[p.zone] }} />
                <text x={C + R * p.x} y={C + R * p.y + 4} textAnchor="middle">{p.n}</text>
              </g>
            ))}
          </svg>
        )}
        <div className="tm-list">
          {[...map.points].sort((a, b) => b.level - a.level).map((p) => (
            <button key={p.record.id} className="tm-row" onClick={() => setRec(p.record)}>
              <span className="tm-n">{p.n}</span>
              <span className="tm-name">{recordTitle(type, p.record)}</span>
              <ThreatBadge level={p.level} zone={p.zone} />
            </button>
          ))}
          {map.unrated.length > 0 && (
            <div className="multi" style={{ marginTop: 8 }}>
              <span className="hint">{tr("ui.threatmap.unrated", "Without all four ratings, so not placed:")}</span>
              {map.unrated.map((r) => <button key={r.id} className="chip link" onClick={() => setRec(r)}>{recordTitle(type, r)}</button>)}
            </div>
          )}
          <p className="hint">{tr("ui.threatmap.thresholds", "Danger from {0}, control from {1}. Set in the first workshop, beside sector and size.")
            .replace("{0}", fmtLevel(th.danger)).replace("{1}", fmtLevel(th.control))}</p>
        </div>
      </div>
      {rec && <EntityModal type={getType(tax, rec.type)!} tax={tax} study={study} record={rec} onClose={() => setRec(null)} />}
    </div>
  );
}
