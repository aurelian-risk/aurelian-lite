// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Risk matrix — plots entities of a type on a likelihood × gravity heatmap
// (uses the type's first two scale fields). When a treatment type carries a
// residual likelihood/gravity, an inherent↔residual toggle shows where the
// controls move each risk. Chips open the entity editor.
import { Fragment, useState } from "react";
import { Sentence } from "./Sentence";
import { t as tr } from "../domain/i18n";
import type { EntityRecord, EntityTypeDef, Study, Taxonomy } from "../domain/types";
import { fieldLabel, getType, ratingOf, recordTitle, scaleLabel, scaleMax } from "../domain/taxonomy";
import { residualPos } from "../domain/treatment";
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

export function RiskMatrix({ tax, study, type, color }: { tax: Taxonomy; study: Study; type: EntityTypeDef; color: string }) {
  const [active, setActive] = useState<string | null>(null);
  const [rec, setRec] = useState<EntityRecord | null>(null);
  const [mode, setMode] = useState<"inherent" | "residual">("inherent");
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
  const posMap = new Map<string, { x: number; y: number }>(
    items.map((e) => [e.id, mode === "residual" ? residual(e) : inherent(e)]),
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
          <div className="qt-toggle">
            <button className={"seg-btn" + (mode === "inherent" ? " on" : "")} aria-pressed={mode === "inherent"} onClick={() => setMode("inherent")}>{tr('ui.riskmatrix.inherent', 'Inherent')}</button>
            <button className={"seg-btn" + (mode === "residual" ? " on" : "")} aria-pressed={mode === "residual"} onClick={() => setMode("residual")}>{tr('ui.riskmatrix.residual', 'Residual')}</button>
          </div>
        )}
      </div>
      <div className="rm-layout">
        <div className="rm-plot">
          <div className="rm-axis">↑ {fieldLabel(yF)}</div>
          <div className="risk-matrix" style={{ ["--xn" as string]: xMax }}>
            {ys.map((y) => (
              <Fragment key={y}>
                <div className="rm-ylabel">{scaleLabel(yF, y, type)}</div>
                {xs.map((x) => (
                  <div key={x} className="rm-cell" title={levels()[band(1 - (x / xMax) * (y / yMax))]} style={{ ["--band" as string]: risk((x / xMax) * (y / yMax)) }}>
                    {at(x, y).map((e) => (
                      <button key={e.id} className="rm-chip" {...link(e)} aria-label={link(e).title}>
                        {numberOf.get(e.id)}
                      </button>
                    ))}
                  </div>
                ))}
              </Fragment>
            ))}
            <div />
            {xs.map((x) => <div key={x} className="rm-xlabel">{scaleLabel(xF, x, type)}</div>)}
          </div>
          <div className="rm-axis">{fieldLabel(xF)} →</div>
          <div className="tm-key rm-key">{Object.entries(levels()).map(([key, label]) =>
            <span key={key}><i style={{ background: `var(--risk-${key})` }} />{label}</span>)}</div>
        </div>
        <div className="rm-register">
          <h4>{tr("ui.riskmatrix.register", "Scenarios")}</h4>
          {items.map((e) => {
            const { x, y } = posOf(e);
            return (
              <button key={e.id} className="rm-entry" {...link(e)}>
                <span className="map-key" style={{ ["--band" as string]: risk((x / xMax) * (y / yMax)) }}>{numberOf.get(e.id)}</span>
                <span><strong>{recordTitle(type, e)}</strong>
                  <span className="rm-rating"><b>{levels()[band(1 - (x / xMax) * (y / yMax))]}</b> · {position({ x, y })}</span>
                  {mode === "residual" && (treatOf.has(e.id)
                    ? <span className="rm-treated">{tr("ui.riskmatrix.change", "Previously")} · {position(inherent(e))}</span>
                    : <span className="hint">{tr("ui.riskmatrix.untreated", "No decision")}</span>)}
                </span>
              </button>
            );
          })}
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
        ]} en={"Residual = position after treatment, {0} from the decision + how well the risk's kill chain is mitigated: {1} lowers likelihood (by that coverage), {2} lowers gravity, {3} keeps it, {4} removes it. Untreated risks stay at inherent."} /> {tr("ui.riskmatrix.hover-a-chip", "The list also shows the original rating.")}</div>
      )}
      {rec && <EntityModal type={type} tax={tax} study={study} record={rec} onClose={() => setRec(null)} />}
    </div>
  );
}
