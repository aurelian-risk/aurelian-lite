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
import { fieldLabel, getType, optionLabel, ratingOf, recordTitle, scaleMax } from "../domain/taxonomy";
import { THREAT_FIELDS, ecosystemType, fmtLevel, thresholdsOf, threatMap, type Zone } from "../domain/ecosystem";
import { EntityModal } from "./EntityModal";
import { useLanguage } from "./ui";

export const ZONE_COLOR: Record<Zone, string> = {
  danger: "var(--risk-bad)", control: "var(--risk-fair)", watch: "var(--risk-good)",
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
  const [active, setActive] = useState<string | null>(null);
  const [rec, setRec] = useState<EntityRecord | null>(null);
  const type = ecosystemType(tax);
  const map = useMemo(() => threatMap(tax, study), [tax, study]);
  if (!type || !map) return null;
  const th = thresholdsOf(study), R = 190, C = 215;
  const ratings = THREAT_FIELDS.map(key => type.fields.find(f => f.key === key)!);
  const catF = type.fields.find((f) => f.type === "enum" && !f.toggle);
  const highlight = (record: EntityRecord) => ({
    "data-active": active === record.id,
    onMouseEnter: () => setActive(record.id), onMouseLeave: () => setActive(null),
    onFocus: () => setActive(record.id), onBlur: () => setActive(null),
    onClick: () => { setActive(null); setRec(record); },
  });
  const at = (r: number, a: number) => [C + r * Math.cos(a), C + r * Math.sin(a)];

  return (
    <div className="panel ws-accent map-panel" style={{ ["--ws-color" as string]: color, marginBottom: 20 }}>
      <div className="panel-head">
        <h3>{tr("ui.threatmap.title", "Ecosystem threat map")}</h3>
        <span className="badge">{map.points.length}</span>
        <span className="spacer" />
        <span className="hint">{tr("ui.threatmap.formula", "(dependency × penetration) / (cyber maturity × trust)")}</span>
      </div>
      <div className="panel-body threat-map">
        {map.points.length > 0 && (
          <div className="tm-chart">
          <svg viewBox={`0 0 ${2 * C} ${2 * C}`} role="group" aria-label={tr("ui.threatmap.title", "Ecosystem threat map")}>
            <circle cx={C} cy={C} r={R} className="tm-zone" style={{ ["--z" as string]: ZONE_COLOR.watch }} />
            <circle cx={C} cy={C} r={R * map.rings.control} className="tm-zone" style={{ ["--z" as string]: ZONE_COLOR.control }} />
            <circle cx={C} cy={C} r={R * map.rings.danger} className="tm-zone tm-danger" style={{ ["--z" as string]: ZONE_COLOR.danger }} />
            <g className="tm-ticks" aria-hidden="true">
              {Array.from({ length: 60 }, (_, i) => <line key={i} x1={C} x2={C} y1={C - R - 5}
                y2={C - R - (i % 5 ? 8 : 13)} transform={`rotate(${i * 6} ${C} ${C})`} />)}
            </g>
            {map.sectors.length > 1 && map.sectors.map((s) => {
              const [x, y] = at(R, s.from);
              return <line key={s.category} x1={C} y1={C} x2={x} y2={y} className="tm-spoke" />;
            })}
            <path d={`M${C-6} ${C}h12 M${C} ${C-6}v12`} stroke="var(--fg-muted)" />
            {map.points.filter(p => p.record.id === active).map(p =>
              <circle key={p.record.id} className="tm-orbit" cx={C} cy={C} r={R * Math.hypot(p.x, p.y)} stroke={ZONE_COLOR[p.zone]} />
            )}
            {map.points.map((p) => (
              <g key={p.record.id} className="tm-point" transform={`translate(${C + R * p.x} ${C + R * p.y})`}
                style={{ ["--band" as string]: ZONE_COLOR[p.zone] }} role="button" tabIndex={0} {...highlight(p.record)} aria-label={`${p.n} · ${recordTitle(type, p.record)} · ${zoneLabel(p.zone)}`}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setRec(p.record); } }}>
                <title>{`${recordTitle(type, p.record)} — ${fmtLevel(p.level)} · ${zoneLabel(p.zone)}`}</title>
                <circle className="tm-halo" r={24} />
                <circle className="tm-marker" r={17} />
                <text dominantBaseline="central" textAnchor="middle">{p.n}</text>
              </g>
            ))}
          </svg>
          <div className="tm-key">
            {(["danger", "control", "watch"] as const).map(zone => (
              <span key={zone}><i style={{ background: ZONE_COLOR[zone] }} />{zoneLabel(zone)}</span>
            ))}
          </div>
          </div>
        )}
        <div className="tm-list">
          <h4>{tr("ui.threatmap.ranking", "Stakeholders by threat level")}</h4>
          <p>{tr("ui.threatmap.read", "The closer a stakeholder is to the centre, the greater the threat.")}</p>
          {[...map.points].sort((a, b) => b.level - a.level).map((p) => (
            <button key={p.record.id} className="tm-row" style={{ ["--band" as string]: ZONE_COLOR[p.zone] }} {...highlight(p.record)}>
              <span className="map-key">{p.n}</span>
              <span className="tm-name"><strong>{recordTitle(type, p.record)}</strong>
                {catF && !!p.record.values[catF.key] && <small>{optionLabel(catF, String(p.record.values[catF.key]), type)}</small>}
              </span>
              <ThreatBadge level={p.level} zone={p.zone} />
              <span className="tm-factors">
                {ratings.map(f => {
                  const value = ratingOf(p.record, f)!;
                  const max = scaleMax(f);
                  return <span key={f.key} className="tm-factor">
                    <span>{fieldLabel(f, type)}</span>
                    <b>{value}<small>/{max}</small></b>
                    <span className="tm-meter" aria-hidden="true">
                      {Array.from({ length: max }, (_, i) => <i key={i} data-filled={i < value} />)}
                    </span>
                  </span>;
                })}
              </span>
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
