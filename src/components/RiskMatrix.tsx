// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Risk matrix — plots entities of a type on a likelihood × gravity heatmap
// (uses the type's first two scale fields). When a treatment type carries a
// residual likelihood/gravity, an inherent↔residual toggle shows where the
// controls move each risk. Chips open the entity editor.
import { Fragment, useId, useLayoutEffect, useRef, useState } from "react";
import { Sentence } from "./Sentence";
import { t as tr } from "../domain/i18n";
import type { EntityRecord, EntityTypeDef, Study, Taxonomy } from "../domain/types";
import { fieldLabel, getType, optionLabel, ratingOf, recordTitle, scaleLabel, scaleMax } from "../domain/taxonomy";
import { residualPos, treatmentEffect } from "../domain/treatment";
import { riskDamages } from "../domain/quantModel";
import { band } from "../domain/viz";
import { DEFAULT_CALIBRATION } from "../domain/calibration";
import { EntityModal } from "./EntityModal";

// Severity on the shared bands. It had its own edges and, as the second of them, the
// INFO blue that everywhere else in the app means a lifecycle state - planned, detected,
// recorded but not in force. A quarter of the board was painted in it.
const risk = (r: number) => `var(--risk-${band(1 - r)})`;
const levels = () => ({
  good: tr("ui.chart.low", "Low"), fair: tr("ui.chart.medium", "Moderate"),
  poor: tr("ui.chart.high", "High"), bad: tr("ui.chart.critical", "Critical"),
});

const reduction = (value: number) => Math.round(value * 100) ? "−" + Math.round(value * 100) : "0";

type Point = { x: number; y: number };

type Journey = { id: string; before: Point; after: Point; number: string; label: string };
const changed = (j: Journey) => j.before.x !== j.after.x || j.before.y !== j.after.y;
const cellKey = (p: Point) => p.x + "," + p.y;

function RiskJourney({ journeys, groups, cols, rows, selected, choose }: {
  journeys: Journey[]; groups: Map<string, Point[]>; cols: number; rows: number; selected: string | null; choose: (id: string) => void;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  const pitchX = (size.w + 4) / cols, pitchY = (size.h + 4) / rows;
  const slots = new Map<Point, Point & { r: number }>();
  for (const points of groups.values()) {
    const across = Math.min(points.length, Math.max(1, Math.floor(pitchX / 28)));
    const down = Math.ceil(points.length / across);
    const step = Math.min(42, (pitchX - 6) / across, (pitchY - 6) / down);
    points.forEach((p, index) => {
      const row = Math.floor(index / across);
      const width = Math.min(across, points.length - row * across);
      const offset = row - (down - 1) / 2;
      slots.set(p, {
        x: (p.x - .5) * pitchX - 2 + (index % across - (width - 1) / 2) * step,
        y: (rows - p.y + .5) * pitchY - 2 + offset * step,
        r: step * .42,
      });
    });
  }
  const paths = journeys.map(j => {
    const b = slots.get(j.after)!;
    const a = changed(j) ? slots.get(j.before)! : b;
    return { ...j, a, b, distance: Math.hypot(b.x - a.x, b.y - a.y),
      angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI };
  });
  const glass = useId();
  return (
    <svg ref={ref} className="rm-journey" style={{ gridArea: "1 / 2 / span " + rows + " / -1" }} aria-hidden="true">
      <defs>
        <linearGradient id={glass} x1="0" y1="0" x2=".35" y2="1">
          <stop stopColor="white" stopOpacity=".95" />
          <stop offset="1" stopColor="white" stopOpacity=".54" />
        </linearGradient>
      </defs>
      {size.w > 0 && <>
        {paths.map(({ id, a, b, distance, angle }) => distance > 0 &&
          <g key={id} transform={`translate(${a.x} ${a.y}) rotate(${angle})`} data-selected={id === selected}>
            <path className="rm-vector" d={`M${a.r * .88} -1 L${distance} -4 V4 L${a.r * .88} 1 Z`} />
            <path className="rm-arrow" transform={`translate(${distance - b.r - 3} 0)`}
              d="M0 0 L-12 -6 L-9 0 L-12 6 Z" />
          </g>)}
        {paths.map(({ id, number, label, a, b, distance }) =>
          <g key={id} data-selected={id === selected} onClick={() => choose(id)}>
            <title>{label}</title>
            {distance > 0 && <g transform={`translate(${a.x} ${a.y})`}>
              <circle className="rm-origin" r={a.r * .88} fill={`url(#${glass})`} />
              <text dominantBaseline="central" style={{ fontSize: Math.min(12, a.r * .8) }}>{number}</text>
            </g>}
            <g transform={`translate(${b.x} ${b.y})`}>
              <g className={distance ? "rm-arrival" : ""} style={{ "--dx": (a.x - b.x) + "px", "--dy": (a.y - b.y) + "px" } as React.CSSProperties}>
                <circle className="rm-destination" r={b.r} fill={`url(#${glass})`} />
                <text dominantBaseline="central" fill="#173448" style={{ fontSize: Math.min(14, b.r * .88) }}>{number}</text>
              </g>
            </g>
          </g>)}
      </>}
    </svg>
  );
}

export function RiskMatrix({ tax, study, type, color }: { tax: Taxonomy; study: Study; type: EntityTypeDef; color: string }) {
  const [active, setActive] = useState<string | null>(null);
  const [rec, setRec] = useState<EntityRecord | null>(null);
  const [mode, setMode] = useState<"inherent" | "residual" | "compare">("inherent");
  const [choice, setChoice] = useState<string | null>(null);
  const choose = (id: string) => setChoice(previous => previous === id ? null : id);
  const cal = study.calibration ?? DEFAULT_CALIBRATION;
  const scales = type.fields.filter((f) => f.type === "scale");
  const xF = scales[0], yF = scales[1];
  if (!xF || !yF) return null;
  const xMax = scaleMax(xF), yMax = scaleMax(yF);

  // A treatment type: refs this risk type and carries a decision. The residual
  // position is DERIVED from the decision + applied measures (see treatment.ts).
  const treatType = tax.entityTypes.find((t) => t.fields.some((f) => f.type === "ref" && f.refType === type.key)
    && t.fields.some((f) => f.key === "decision"));
  const treatRefF = treatType?.fields.find((f) => f.type === "ref" && f.refType === type.key);
  const treatOf = new Map<string, EntityRecord>();
  if (treatType && treatRefF) for (const t of study.entities.filter((e) => e.type === treatType.key)) {
    const sid = t.values[treatRefF.key]; if (typeof sid === "string") treatOf.set(sid, t);
  }
  const hasResidual = !!treatType && treatOf.size > 0;

  // A risk without both ratings has no place on the board. It used to be put in the lowest
  // corner, which says "low and negligible" about something nobody has judged; it is listed
  // below the grid instead, where it can be opened and rated.
  const all = study.entities.filter((e) => e.type === type.key);
  const items = all.filter((e) => ratingOf(e, xF) !== null && ratingOf(e, yF) !== null);
  const unrated = all.filter((e) => !items.includes(e));
  const inherent = (e: EntityRecord) => ({ x: Number(e.values[xF.key]) || 1, y: Number(e.values[yF.key]) || 1 });
  const residual = (e: EntityRecord) => {
    const t = treatOf.get(e.id);
    return t ? residualPos(study, tax, e, t, xF.key, yF.key, cal) : inherent(e); // untreated stay put
  };
  // Resolve every position ONCE per render. The residual position now runs the chain
  // traversal (see treatment.ts), so calling it per grid cell - which is what a naive
  // `at(x, y)` does - would simulate the same risk once for every square on the board.
  const compare = mode === "compare" && hasResidual;
  const posMap = new Map<string, { x: number; y: number }>(
    items.map((e) => [e.id, mode === "residual" || compare ? residual(e) : inherent(e)]),
  );
  const posOf = (e: EntityRecord) => posMap.get(e.id) ?? inherent(e);
  const at = (x: number, y: number) => items.filter((e) => { const p = posOf(e); return p.x === x && p.y === y; });
  const xs = Array.from({ length: xMax }, (_, i) => i + 1);
  const ys = Array.from({ length: yMax }, (_, i) => yMax - i); // high gravity on top

  // One attack, several damages: one chip, and the damages under it.
  const damagesOf = (e: EntityRecord) => { const d = riskDamages(study, tax, e); return d.length > 1 ? "\n" + tr("ui.riskmatrix.leads-to", "Leads to: {0}").replace("{0}", d.map((x) => recordTitle(getType(tax, x.type)!, x)).join(", ")) : ""; };
  const numberOf = new Map(items.map((e, i) => [e.id, String(i + 1).padStart(2, "0")]));
  const position = ({ x, y }: { x: number; y: number }) =>
    `${scaleLabel(yF, y, type)} · ${scaleLabel(xF, x, type)}`;
  const moved = (e: EntityRecord) => inherent(e).x !== posOf(e).x || inherent(e).y !== posOf(e).y;
  const current = items.find(e => e.id === choice);
  const treatment = current && treatOf.get(current.id);
  const decision = String(treatment?.values.decision ?? "");
  const statusField = treatType?.fields.find(f => f.key === "status");
  const status = String(treatment?.values.status ?? "");
  const effect = compare && current && decision === "Reduce" ? treatmentEffect(study, tax, current, cal) : null;
  const explanation = !treatment ? tr("ui.journey.none", "No treatment has been recorded. The original rating stays in place.")
    : decision === "Accept" ? tr("ui.journey.accept", "Accept keeps both ratings unchanged.")
    : decision === "Avoid" ? tr("ui.journey.avoid", "Avoid places the scenario at the minimum of both scales.")
    : decision === "Share" ? tr("ui.journey.share", "Share transfers part of the impact. Gravity falls by at least one level unless it is already at the minimum.")
    : tr("ui.journey.reduce", "The model compares attack paths with and without controls. It scales each reduction to the corresponding axis and rounds to whole levels.");
  const delta = (e: EntityRecord) => {
    const from = inherent(e), to = posOf(e);
    return moved(e) ? `${fieldLabel(xF)} ${from.x} → ${to.x} · ${fieldLabel(yF)} ${from.y} → ${to.y}`
      : tr("ui.journey.same", "Unchanged") + " · " + position(from);
  };
  const journeys = compare ? items.map(e => ({
    id: e.id, before: inherent(e), after: posOf(e), number: numberOf.get(e.id)!,
    label: recordTitle(type, e) + " · " + delta(e),
  })) : [];
  // Reserve slots for both ends, but only one for an unchanged risk.
  // Assign origins first so leftward paths don't cross stationary neighbours.
  const groups = new Map<string, Point[]>();
  for (const p of [...journeys.filter(changed).map(j => j.before), ...journeys.map(j => j.after)]) {
    const key = cellKey(p);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(p);
  }
  const busiest = Math.max(1, ...Array.from(groups.values(), points => points.length));
  const link = (e: EntityRecord) => ({
    onMouseEnter: () => setActive(e.id), onMouseLeave: () => setActive(null),
    onFocus: () => setActive(e.id), onBlur: () => setActive(null),
    onClick: () => { setActive(null); setRec(e); },
    "data-active": active === e.id,
    title: `${recordTitle(type, e)} — ${position(posOf(e))}${damagesOf(e)}`,
  });

  return (
    <div className="panel ws-accent risk-board" style={{ ["--ws-color" as string]: color, marginBottom: 20 }}>
      <div className="panel-head">
        <h3>{tr('ui.riskmatrix.risk-matrix', 'Risk matrix')}</h3>
        <span className="badge">{items.length}</span>
        {hasResidual && (
          <div className="rm-tabs" role="group" aria-label={tr("ui.riskmatrix.risk-matrix", "Risk matrix")}>
            <button className={"seg-btn" + (mode === "inherent" ? " on" : "")} aria-pressed={mode === "inherent"} onClick={() => setMode("inherent")}>{tr('ui.riskmatrix.inherent', 'Inherent')}</button>
            <button className={"seg-btn" + (mode === "residual" ? " on" : "")} aria-pressed={mode === "residual"} onClick={() => setMode("residual")}>{tr('ui.riskmatrix.residual', 'Residual')}</button>
            {items.length > 0 && <button className={"seg-btn" + (compare ? " on" : "")} aria-pressed={compare} onClick={() => setMode("compare")}>{tr("ui.journey.compare", "Before & after")}</button>}
          </div>
        )}
      </div>
      <div className="rm-layout">
        <div className="rm-plot">
          <div className="rm-axis">↑ {fieldLabel(yF)}</div>
          <div className={"risk-matrix" + (compare ? " rm-comparing" : "")} style={{ ["--xn" as string]: xMax, ["--slots" as string]: Math.ceil(busiest / 2), gridTemplateRows: `repeat(${yMax}, auto) auto` }}>
            {ys.map((y) => (
              <Fragment key={y}>
                <div className="rm-ylabel">{scaleLabel(yF, y, type)}</div>
                {xs.map((x) => (
                  <div key={x} className="rm-cell" title={levels()[band(1 - (x / xMax) * (y / yMax))]} style={{ ["--band" as string]: risk((x / xMax) * (y / yMax)) }}>
                    {!compare && at(x, y).map((e) => (
                      <button key={e.id} className="rm-chip" {...link(e)} aria-label={link(e).title}>
                        {numberOf.get(e.id)}
                      </button>
                    ))}
                  </div>
                ))}
              </Fragment>
            ))}
            {compare && <RiskJourney journeys={journeys} groups={groups} cols={xMax} rows={yMax} selected={choice} choose={choose} />}
            <div />
            {xs.map((x) => <div key={x} className="rm-xlabel">{scaleLabel(xF, x, type)}</div>)}
          </div>
          <div className="rm-axis">{fieldLabel(xF)} →</div>
          {compare && <div className="rm-guide">
            {items.some(moved) && <span><i />{tr("ui.riskmatrix.change", "Previously")}</span>}
            <span><i className="solid" />{tr("ui.journey.after", "After treatment")}</span>
          </div>}
          <div className="tm-key rm-key">{Object.entries(levels()).map(([key, label]) =>
            <span key={key}><i style={{ background: `var(--risk-${key})` }} />{label}</span>)}</div>
        </div>
        <div className="rm-register">
          <h4>{tr("ui.riskmatrix.register", "Scenarios")}</h4>
          {items.map((e) => {
            const { x, y } = posOf(e);
            return (
              <button key={e.id} className="rm-entry" style={{ ["--band" as string]: risk((x / xMax) * (y / yMax)) }} {...(compare ? {
                "aria-expanded": current === e, onClick: () => choose(e.id),
              } : link(e))}>
                <span className="map-key">{numberOf.get(e.id)}</span>
                <span><strong>{recordTitle(type, e)}</strong>
                  {compare ? <span className="rm-rating">{delta(e)}</span> : <span className="rm-rating"><b>{levels()[band(1 - (x / xMax) * (y / yMax))]}</b> · {position({ x, y })}</span>}
                  {mode === "residual" && (treatOf.has(e.id)
                    ? <span className="rm-treated">{tr("ui.riskmatrix.change", "Previously")} · {position(inherent(e))}</span>
                    : <span className="hint">{tr("ui.riskmatrix.untreated", "No decision")}</span>)}
                </span>
              </button>
            );
          })}
          {compare && current && <div className="rm-reason">
            <strong>{numberOf.get(current.id)} · {decision || tr("ui.riskmatrix.untreated", "No decision")}</strong>
            {status && statusField && <span> · {optionLabel(statusField, status, treatType)}</span>}
            {effect && <div className="rm-effects">
              <span>{tr("ui.journey.frequency", "Loss frequency")} <b>{reduction(effect.frequency)} %</b></span>
              <span>{tr("ui.journey.magnitude", "Loss magnitude")} <b>{reduction(effect.magnitude)} %</b></span>
            </div>}
            <p>{explanation}</p>
            {treatment && <button className="btn sm" onClick={() => setRec(treatment)}>{tr("ui.journey.open", "View treatment")}</button>}
            <button className="btn ghost sm" onClick={() => setRec(current)}>{tr("ui.journey.scenario", "View scenario")}</button>
          </div>}
        </div>
      </div>
      {unrated.length > 0 && (
        <div className="multi rm-unrated" style={{ marginTop: 10 }}>
          <span className="hint">{tr("ui.riskmatrix.not-rated", "Not rated, so not placed:")}</span>
          {unrated.map((e) => <button key={e.id} className="rm-chip" style={{ width: "auto" }} onClick={() => setRec(e)}>{recordTitle(type, e)}</button>)}
        </div>
      )}
      {mode === "residual" && (
        <div className="hint" style={{ padding: "0 18px 16px" }}><Sentence k="ui.riskmatrix.residual-explained" parts={[
          <b>{tr("ui.riskmatrix.derived", "derived")}</b>,
          <b>{tr('ui.riskmatrix.reduce', 'Reduce')}</b>,
          <b>{tr('ui.riskmatrix.share', 'Share')}</b>,
          <b>{tr('ui.riskmatrix.accept', 'Accept')}</b>,
          <b>{tr('ui.riskmatrix.avoid', 'Avoid')}</b>,
        ]} en={"Residual risk is {0} from the decision and the modelled effect of controls. {1} can lower both ratings, {2} lowers gravity, {3} keeps both ratings and {4} sets both to their minimum. Untreated risks keep their original ratings."} /> {tr("ui.riskmatrix.hover-a-chip", "The list also shows the original rating.")}</div>
      )}
      {rec && <EntityModal type={treatType && rec.type === treatType.key ? treatType : type} tax={tax} study={study} record={rec} onClose={() => setRec(null)} />}
    </div>
  );
}
