// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Generic radar/spider chart.
//  • Single series  : pass `axes` (each an axis with a 0..1 value + optional sub).
//  • Multiple series : pass `axisLabels` + `series` (one polygon each, with a
//    legend) - e.g. threat actors compared across rating scores.
// Falls back to bars when a radar would not read well (<3 or >8 axes).
import { useState } from "react";
import { polar } from "../domain/viz";
import { t as tr } from "../domain/i18n";

export interface RadarAxis { label: string; sub?: string; value: number }
export interface RadarSeries { label: string; color: string; values: number[]; sub?: string }

export function RadarChart({ axes, axisLabels, series, accent = "var(--teal-bright)" }: {
  axes?: RadarAxis[]; axisLabels?: string[]; series?: RadarSeries[]; accent?: string;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const multi = !!(series && axisLabels);
  const labels = multi ? axisLabels! : (axes ?? []).map((a) => a.label);
  const n = labels.length;
  if (n === 0) return <div className="empty" style={{ padding: "16px 0" }}>{tr('ui.radarchart.not-enough-data-yet', 'Not enough data yet.')}</div>;

  // ── Bar fallback (radar unreadable) ──────────────────────────────────
  if (n < 3 || n > 8) {
    if (multi) {
      return (
        <div className="radar-bars">
          {series!.map((s, si) => (
            <div key={si} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span className="rb-lbl" style={{ color: s.color, fontWeight: 600 }}>{s.label}</span>
              {labels.map((lb, i) => (
                <div className="rb-row" key={i}>
                  <span className="rb-lbl">{lb}</span>
                  <span className="rb-track"><span className="rb-fill" style={{ width: `${Math.round(s.values[i] * 100)}%`, background: s.color }} /></span>
                </div>
              ))}
            </div>
          ))}
        </div>
      );
    }
    return (
      <div className="radar-bars">
        {axes!.map((a, i) => (
          <div className="rb-row" key={i}>
            <span className="rb-lbl" title={a.label}>{a.label}</span>
            <span className="rb-track"><span className="rb-fill" style={{ width: `${Math.round(a.value * 100)}%`, background: accent }} /></span>
            <span className="rb-val mono">{Math.round(a.value * 100)}%{a.sub ? ` · ${a.sub}` : ""}</span>
          </div>
        ))}
      </div>
    );
  }

  const cx = 140, cy = 140, R = 110;
  const ring = (f: number) => Array.from({ length: n }, (_, i) => polar(cx, cy, R * f, i * 360 / n).join(",")).join(" ");
  const ptsFor = (vals: number[]) => vals.map((v, i) => polar(cx, cy, R * Math.max(0.02, v), i * 360 / n));

  const seriesList: RadarSeries[] = multi ? series! : [{ label: "", color: accent, values: (axes ?? []).map((a) => a.value) }];

  const active = multi ? hover ?? picked : null;
  const seriesProps = (i: number) => ({
    style: { ["--series" as string]: seriesList[i].color },
    "data-highlight": active === i,
    onMouseEnter: () => setHover(i),
    onMouseLeave: () => setHover(null),
  });
  return (
    <div className="radar-wrap">
      <svg viewBox="0 0 280 280" className="radar-svg" role="img">
        {[0.25, 0.5, 0.75, 1].map((f) => <polygon key={f} points={ring(f)} fill="none" stroke="var(--border)" />)}
        {labels.map((_, i) => { const [x, y] = polar(cx, cy, R, i * 360 / n); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--border)" />; })}
        {seriesList.map((s, si) => {
          const pts = ptsFor(s.values);
          return (
            <g key={si} {...seriesProps(si)}
              opacity={active === null || active === si || !seriesList[active] ? 1 : hover === null ? 0.1 : 0.35}>
              <polygon points={pts.map((p) => p.join(",")).join(" ")}
                fill={s.color} fillOpacity={active === si ? 0.24 : multi ? 0.12 : 0.18} stroke={s.color} strokeWidth={2} />
              {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={active === si ? 4 : 3} fill={s.color} />)}
            </g>
          );
        })}
        {labels.map((_, i) => {
          const [x, y] = polar(cx, cy, R + 16, i * 360 / n);
          return <text key={i} x={x} y={y + 5} textAnchor="middle" className="radar-lbl-main" fontSize={14}>{i + 1}</text>;
        })}
      </svg>
      <div className="radar-data">
        {multi && <div className="radar-legend">
          {seriesList.map((s, i) => <button key={i} className="rl-item" {...seriesProps(i)} aria-pressed={picked === i}
            onClick={() => { setHover(null); setPicked(picked === i ? null : i); }}>
            <i style={{ background: s.color }} />{s.label}
          </button>)}
          {picked !== null && <button className="btn ghost sm" onClick={() => setPicked(null)}>{tr("ui.chart.clear", "Show all")}</button>}
        </div>}
        {labels.map((lb, i) => <div className="radar-axis" key={i}>
          <b>{i + 1}</b><span>{lb}{!multi && axes?.[i].sub && <small>{axes[i].sub}</small>}</span>
          <div>{seriesList.map((s, j) => <span key={j} className="radar-score" {...seriesProps(j)} title={s.label}>
            <i style={{ background: s.color }} /><span className="sr-only">{s.label} </span>{Math.round(s.values[i] * 100)}%
          </span>)}</div>
        </div>)}
      </div>
    </div>
  );
}
