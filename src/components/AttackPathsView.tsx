// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Integrated attack-paths view: a READ-ONLY projection of all operational-scenario
// kill chains into one graph that converges on the target assets. The kill chains
// remain the single source of truth. Intra-chain edges come from step order (with
// explicit `predecessors` adding branches); cross-chain edges come ONLY from an
// explicit predecessor that points at a step in another scenario. A *pass-through*
// asset reached by more than one visible chain (i.e. attacks continue through it, so
// it is not merely a shared final target) is highlighted as a choke point.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Sentence } from "./Sentence";
import { t as tr, tn } from "../domain/i18n";
import type { EntityRecord, Study, Taxonomy } from "../domain/types";
import { getType, isSetBack, recordTitle, typeLabel } from "../domain/taxonomy";
import { damagesAhead, scenarioDamages } from "../domain/quantModel";
import { MergePaths } from "./MergePaths";
import { foldScope, getFolds, setFolds } from "../domain/viewstate";
import { EntityModal } from "./EntityModal";

const CHAIN_COLORS = ["var(--color-workshop-4)", "var(--chainB, #7d5bd0)", "var(--color-workshop-2)", "var(--color-workshop-1)", "var(--color-workshop-5)"];
const NW = 190, NH = 104, HGAP = 72, VGAP = 38, PAD = 28;

interface Node { id: string; kind: "step" | "asset" | "biz" | "damage"; ahead?: EntityRecord[]; chains: Set<string>; label: string; tactic?: string; tech?: string; mit?: boolean; rec?: EntityRecord; x: number; y: number; }
interface Edge { from: string; to: string; kind: "intra" | "cross" | "asset" | "damage"; }

export function AttackPathsView({ tax, study, color, initialOp, onFocus }: { tax: Taxonomy; study: Study; color: string; initialOp?: string; onFocus?: (id: string) => void }) {
  const [shown, setShown] = useState<Set<string>>(() => new Set(initialOp ? [initialOp] : []));
  const [openRec, setOpenRec] = useState<EntityRecord | null>(null);
  // Folded away or not, remembered between visits like every other table part.
  const foldKey = foldScope(study.id, initialOp ? "flow-paths" : "attack-paths");
  const [collapsed, setCollapsed] = useState(() => getFolds(foldKey).has("panel"));
  const toggleCollapsed = () => setCollapsed((c) => { setFolds(foldKey, c ? new Set() : new Set(["panel"])); return !c; });

  // Zoom and pan, the way the flow chart has them: the wheel zooms about the pointer, a
  // drag on the ground pans, both on the same scroller. CSS `zoom` for the same reason as
  // there - it scales the scrollable area on both axes, a transform leaves the height
  // standing. The graph is laid out in unzoomed pixels (`W`, `H`, node `left`/`top`) and
  // the browser scales the lot, so nothing here has to know the ratio but the scroll.
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  zoomRef.current = zoom;
  const scrollRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<{ px: number; py: number; cx: number; cy: number } | null>(null);
  const panRef = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  useLayoutEffect(() => {
    const sc = scrollRef.current, a = anchorRef.current;
    if (!sc || !a) return;
    anchorRef.current = null;
    sc.scrollLeft = a.px * zoom - a.cx;
    sc.scrollTop = a.py * zoom - a.cy;
  }, [zoom]);

  const model = useMemo(() => {
    const stepType = tax.entityTypes.find((t) => t.fields.some((f) => f.type === "ref" && f.refType) && t.fields.some((f) => f.type === "number"));
    const parentF = stepType?.fields.find((f) => f.type === "ref" && f.refType);
    const orderF = stepType?.fields.find((f) => f.type === "number");
    const predF = stepType?.fields.find((f) => f.type === "multiref" && f.refType === stepType?.key);
    const tacticF = stepType?.fields.find((f) => f.type === "enum" && f.key !== "join");
    const techF = stepType?.fields.find((f) => f.type === "text" && f.key !== (stepType?.titleField ?? "name"));
    const targetF = stepType?.fields.find((f) => f.type === "ref" && f.refType && f.key !== parentF?.key);
    const measureType = tax.entityTypes.find((t) => t.key !== stepType?.key && t.fields.some((f) => f.type === "multiref" && f.refType === stepType?.key));
    const coversF = measureType?.fields.find((f) => f.type === "multiref" && f.refType === stepType?.key);
    const opType = parentF?.refType ? getType(tax, parentF.refType) : undefined;
    if (!stepType || !parentF || !orderF || !opType) return null;

    // Out of scope is out of the picture, as it is out of every figure.
    const steps = study.entities.filter((e) => e.type === stepType.key && !isSetBack(tax, e));
    if (!steps.length) return null;
    const ids = new Set(steps.map((s) => s.id));
    const chainOf = (s: EntityRecord) => String(s.values[parentF.key] ?? "");
    const ops = study.entities.filter((e) => e.type === opType.key && steps.some((s) => chainOf(s) === e.id));
    const chainColor = new Map(ops.map((o, i) => [o.id, CHAIN_COLORS[i % CHAIN_COLORS.length]]));
    const chainName = new Map(ops.map((o) => [o.id, recordTitle(opType, o)]));

    // predecessors of a step: explicit if any, else the previous step in its own chain by order.
    const byChainOrdered = new Map<string, EntityRecord[]>();
    for (const o of ops) byChainOrdered.set(o.id, steps.filter((s) => chainOf(s) === o.id).sort((a, b) => Number(a.values[orderF.key] || 0) - Number(b.values[orderF.key] || 0)));
    const predsOf = (s: EntityRecord): string[] => {
      const explicit = predF && Array.isArray(s.values[predF.key]) ? (s.values[predF.key] as string[]).filter((id) => ids.has(id)) : [];
      if (explicit.length) return explicit;
      const chain = byChainOrdered.get(chainOf(s)) ?? [];
      const idx = chain.findIndex((x) => x.id === s.id);
      return idx > 0 ? [chain[idx - 1].id] : [];
    };

    const measures = measureType && coversF ? study.entities.filter((e) => e.type === measureType.key) : [];
    const mitigated = (sid: string) => measures.some((m) => Array.isArray(m.values[coversF!.key]) && (m.values[coversF!.key] as string[]).includes(sid));

    // assemble nodes + edges
    const nodes = new Map<string, Node>();
    const edges: Edge[] = [];
    const stepById = new Map(steps.map((s) => [s.id, s]));
    for (const s of steps) {
      nodes.set(s.id, { id: s.id, kind: "step", chains: new Set([chainOf(s)]), label: recordTitle(stepType, s),
        tactic: tacticF ? String(s.values[tacticF.key] ?? "") : "", tech: techF ? String(s.values[techF.key] ?? "") : "",
        mit: mitigated(s.id), rec: s, x: 0, y: 0 });
    }
    for (const s of steps) for (const pid of predsOf(s)) {
      const cross = stepById.get(pid) && chainOf(stepById.get(pid)!) !== chainOf(s);
      edges.push({ from: pid, to: s.id, kind: cross ? "cross" : "intra" });
    }
    // target assets (+ the business assets they support) as terminal nodes
    const assetNode = (rec: EntityRecord, chain: string, kind: "asset" | "biz") => {
      const n = nodes.get(rec.id);
      if (n) { n.chains.add(chain); return; }
      const t = getType(tax, rec.type);
      nodes.set(rec.id, { id: rec.id, kind, chains: new Set([chain]), label: t ? recordTitle(t, rec) : rec.id,
        tactic: t?.label ?? "", rec, x: 0, y: 0 });
    };
    for (const s of steps) {
      const tid = targetF ? s.values[targetF.key] : undefined;
      const target = typeof tid === "string" ? study.entities.find((e) => e.id === tid) : undefined;
      if (!target) continue;
      assetNode(target, chainOf(s), "asset");
      edges.push({ from: s.id, to: target.id, kind: "asset" });
      // the supporting asset feeds the business asset(s) it supports — the ultimate target
      const tt = getType(tax, target.type);
      const supF = tt?.fields.find((f) => f.type === "multiref");
      const bizIds = supF && Array.isArray(target.values[supF.key]) ? (target.values[supF.key] as string[]) : [];
      for (const bid of bizIds) {
        const biz = study.entities.find((e) => e.id === bid);
        if (!biz) continue;
        assetNode(biz, chainOf(s), "biz");
        edges.push({ from: target.id, to: biz.id, kind: "asset" });
      }
    }
    // The damages, where a chain names its own. A chain that names none ends in its assets,
    // as it always did.
    for (const o of ops) {
      const own = steps.filter((s) => chainOf(s) === o.id);
      if (!own.some((s) => Array.isArray(s.values.leads_to) && s.values.leads_to.length)) continue;
      const damages = scenarioDamages(study, tax, o, own);
      for (const d of damages) {
        const t = getType(tax, d.event.type)!, n = nodes.get(d.event.id);
        if (n) n.chains.add(o.id);
        else nodes.set(d.event.id, { id: d.event.id, kind: "damage", chains: new Set([o.id]), label: recordTitle(t, d.event), tactic: typeLabel(t), rec: d.event, x: 0, y: 0 });
        for (const s of d.steps) edges.push({ from: s, to: d.event.id, kind: "damage" });
      }
      for (const [id, ahead] of damagesAhead(tax, own, damages)) if (ahead.length > 1) nodes.get(id)!.ahead = ahead;
    }
    return { nodes, edges, ops, chainColor, chainName, stepType };
  }, [tax, study]);

  if (!model) return <div className="empty" style={{ padding: "60px 24px" }}>{tr('ui.attackpaths.no-kill-chain-steps', "No kill-chain steps yet — model an operational scenario's kill chain to see its attack paths.")}</div>;

  const { nodes, edges, ops, chainColor, chainName } = model;
  const visibleChain = (id: string) => shown.has(id);
  const nodeVisible = (n: Node) => [...n.chains].some(visibleChain);
  const vis = [...nodes.values()].filter(nodeVisible);
  const visIds = new Set(vis.map((n) => n.id));
  const visEdges = edges.filter((e) => visIds.has(e.from) && visIds.has(e.to));

  // longest-path depth over the visible sub-graph
  const inc = new Map<string, string[]>();
  for (const e of visEdges) (inc.get(e.to) ?? inc.set(e.to, []).get(e.to)!).push(e.from);
  const memo = new Map<string, number>();
  const depth = (id: string, seen = new Set<string>()): number => {
    if (memo.has(id)) return memo.get(id)!;
    if (seen.has(id)) return 0;
    seen.add(id);
    const ps = inc.get(id) ?? [];
    const d = ps.length ? 1 + Math.max(...ps.map((p) => depth(p, new Set(seen)))) : 0;
    memo.set(id, d); return d;
  };
  // Steps layer on the left by depth (step→step edges only); ALL assets go into a
  // dedicated target zone on the right — supporting assets, then business assets — so
  // they never interleave with the step columns.
  const stepCols: Node[][] = [];
  for (const n of vis) if (n.kind === "step") { const d = depth(n.id); (stepCols[d] ||= []).push(n); }
  for (let i = 0; i < stepCols.length; i++) stepCols[i] ||= [];
  const suppNodes = vis.filter((n) => n.kind === "asset");
  const bizNodes = vis.filter((n) => n.kind === "biz");
  // The damages come right after the steps: they are what the path is about, and behind
  // the assets they would lie outside the window on most screens.
  // In the order of the steps that bring them about, so the lines do not cross for nothing.
  const rowOf = new Map(stepCols.flatMap((c) => c.map((n, i) => [n.id, (i + 1) / (c.length + 1)] as const)));
  const height = (n: Node) => { const from = visEdges.filter((e) => e.to === n.id).map((e) => rowOf.get(e.from) ?? 0.5); return from.reduce((a, b) => a + b, 0) / (from.length || 1); };
  const damageNodes = vis.filter((n) => n.kind === "damage").sort((a, b) => height(a) - height(b));
  const cols: Node[][] = [...stepCols];
  if (damageNodes.length) cols.push(damageNodes);
  const zoneCol = cols.length;                     // first target-zone column index
  if (suppNodes.length) cols.push(suppNodes);
  if (bizNodes.length) cols.push(bizNodes);
  const hasZone = suppNodes.length + bizNodes.length > 0;
  const maxRows = Math.max(1, ...cols.map((c) => (c ? c.length : 0)));
  const W = PAD * 2 + cols.length * NW + (cols.length - 1) * HGAP;
  const H = PAD * 2 + maxRows * NH + (maxRows - 1) * VGAP;
  cols.forEach((c, di) => {
    if (!c) return;
    const colH = c.length * NH + (c.length - 1) * VGAP;
    const y0 = PAD + (H - PAD * 2 - colH) / 2;
    c.forEach((n, ri) => { n.x = PAD + di * (NW + HGAP); n.y = y0 + ri * (NH + VGAP); });
  });
  const zoneX = PAD + zoneCol * (NW + HGAP) - HGAP / 2; // left edge of the target-zone band
  // choke points: a *pass-through* asset that ≥2 visible chains converge on AND that
  // still feeds something downstream (has an outgoing edge). A leaf target (e.g. a
  // business asset every path simply ends at) is the objective, not a choke point.
  const hasOut = new Set(visEdges.map((e) => e.from));
  const choke = (n: Node) => (n.kind === "asset" || n.kind === "biz") && [...n.chains].filter(visibleChain).length >= 2 && hasOut.has(n.id);
  const chokeCount = vis.filter(choke).length;

  // By hand, not onWheel: React's wheel listeners are passive, and a passive listener
  // cannot keep the page from scrolling along with the zoom (measured on the flow chart).
  useEffect(() => {
    const sc = scrollRef.current; if (!sc) return;
    const onWheel = (e: WheelEvent) => {
      if (e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      const z0 = zoomRef.current;
      const z1 = Math.min(2, Math.max(0.4, z0 * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
      if (z1 === z0) return;
      e.preventDefault();
      const r = sc.getBoundingClientRect();
      anchorRef.current = { px: (sc.scrollLeft + e.clientX - r.left) / z0, py: (sc.scrollTop + e.clientY - r.top) / z0,
        cx: e.clientX - r.left, cy: e.clientY - r.top };
      zoomRef.current = z1;
      setZoom(z1);
    };
    sc.addEventListener("wheel", onWheel, { passive: false });
    return () => sc.removeEventListener("wheel", onWheel);
  // Re-attached whenever the scroller is (re)mounted: it exists only while a chain is
  // shown, and a listener bound before the first chain was toggled on bound to nothing.
  }, [collapsed, vis.length > 0]);
  const toggle = (id: string) => setShown((h) => { const n = new Set(h); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const anchor = (id: string, side: "l" | "r") => { const n = nodes.get(id)!; return { x: side === "r" ? n.x + NW : n.x, y: n.y + NH / 2 }; };

  return (
    <div className="panel ws-accent ap-wrap" style={{ ["--ws-color" as string]: color, marginBottom: 20 }}>
      <button className="panel-head ap-head" onClick={toggleCollapsed} aria-expanded={!collapsed}>
        <svg className={"ap-chevron" + (collapsed ? "" : " open")} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
        <h3>{tr('ui.attackpaths.attack-paths', 'Attack paths')}</h3>
        <span className="panel-sub">{tr("ui.attackpaths.projection", "read-only projection of all kill chains onto the target assets")}</span>
        <span className="spacer" />
        {chokeCount > 0 && <span className="ap-choketag">{tn("ui.attackpaths.chokepoints", chokeCount, "{0} choke point", "{0} choke points")}</span>}
      </button>
      {!collapsed && (
      <div className="panel-body ap-body">

      <MergePaths tax={tax} study={study} />
      <div className="ap-toolbar">
        <span className="ap-tb-label">{tr('ui.attackpaths.chains', 'Chains')}</span>
        {ops.map((o) => (
          <button key={o.id} className={"ap-chip" + (visibleChain(o.id) ? "" : " off")} onClick={() => toggle(o.id)}>
            <span className="sw" style={{ background: chainColor.get(o.id) }} />{chainName.get(o.id)}
          </button>
        ))}
      </div>

      {vis.length === 0 ? (
        <div className="empty" style={{ padding: "44px 16px", textAlign: "center" }}>{tr('ui.attackpaths.toggle-a-scenario-above', 'Toggle a scenario above to display its attack path, then add more to see where they converge.')}</div>
      ) : (
      <div className="ap-stage">
        {zoom !== 1 && (
          <button className="btn ghost sm ap-zoom" onClick={() => { zoomRef.current = 1; setZoom(1); }}
            title={tr("ui.attackpaths.zoom-reset", "Back to 1:1")}>{Math.round(zoom * 100)} %</button>
        )}
        <div className="ap-scroll" ref={scrollRef}
          onPointerDown={(e) => {
            if (e.button !== 0 || (e.target as HTMLElement).closest(".ap-node, button")) return;
            const sc = e.currentTarget;
            panRef.current = { x: e.clientX, y: e.clientY, left: sc.scrollLeft, top: sc.scrollTop, moved: false };
            sc.setPointerCapture(e.pointerId);
            sc.classList.add("panning");
          }}
          onPointerMove={(e) => {
            const p = panRef.current; if (!p) return;
            p.moved = true;
            e.currentTarget.scrollLeft = p.left - (e.clientX - p.x);
            e.currentTarget.scrollTop = p.top - (e.clientY - p.y);
          }}
          onLostPointerCapture={(e) => { if (!panRef.current) return; panRef.current = null; e.currentTarget.classList.remove("panning"); }}>
          <div className="ap-graph" style={{ width: W, height: H, zoom }}>
            <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="ap-edges">
              <defs>
                {/* kill-chain arrow inherits each edge's chain colour via context-stroke */}
                <marker id="ap-kc" markerWidth="8" markerHeight="8" refX="6.5" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="context-stroke" /></marker>
                <marker id="ap-cross" markerWidth="8" markerHeight="8" refX="6.5" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="var(--chainB, #7d5bd0)" /></marker>
                <marker id="ap-asset" markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto"><path d="M0 0 L7 3.5 L0 7 z" fill="var(--fg-subtle)" /></marker>
              </defs>
              {hasZone && (
                <g>
                  <rect x={zoneX} y={0} width={W - zoneX} height={H} rx="10" fill="color-mix(in oklch, var(--amber-bright, #dd9a33) 7%, transparent)" />
                  <line x1={zoneX} y1={6} x2={zoneX} y2={H - 6} stroke="var(--border)" strokeWidth="1.5" strokeDasharray="3 5" />
                </g>
              )}
              {visEdges.map((e, i) => {
                const a = anchor(e.from, "r"), b = anchor(e.to, "l"), mx = (a.x + b.x) / 2;
                const d = `M${a.x} ${a.y} C ${mx} ${a.y}, ${mx} ${b.y}, ${b.x - 2} ${b.y}`;
                // kill-chain backbone = bold, in the source chain's colour; cross-chain =
                // dashed accent; asset links = quiet grey dotted connectors into the zone.
                const chainCol = chainColor.get([...(nodes.get(e.from)?.chains ?? new Set<string>())][0] ?? "") ?? "var(--fg-subtle)";
                const st = e.kind === "asset" ? { stroke: "var(--fg-subtle)", w: 1.4, dash: "1.5 4", m: "url(#ap-asset)", op: 0.5 }
                  : e.kind === "damage" ? { stroke: "var(--color-state-error)", w: 1.8, dash: "", m: "url(#ap-kc)", op: 0.75 }
                  : e.kind === "cross" ? { stroke: "var(--chainB, #7d5bd0)", w: 1.8, dash: "6 4", m: "url(#ap-cross)", op: 0.9 }
                  : { stroke: chainCol, w: 2.4, dash: "", m: "url(#ap-kc)", op: 0.95 };
                return <path key={i} d={d} fill="none" stroke={st.stroke} strokeWidth={st.w} strokeDasharray={st.dash} markerEnd={st.m} opacity={st.op} />;
              })}
            </svg>
            {vis.map((n) => {
              const col = n.kind === "damage" ? "var(--color-state-error)" : n.kind === "biz" ? "var(--color-workshop-1)" : n.kind === "asset" ? "var(--amber-bright, #dd9a33)" : chainColor.get([...n.chains][0]!);
              const cls = "ap-node " + n.kind + (choke(n) ? " choke" : "");
              return (
                <div key={n.id} className={cls} title={n.kind === "step" ? "Open step" : n.kind === "damage" ? tr("ui.attackpaths.open-damage", "Open feared event") : "Open asset"}
                  style={{ left: n.x, top: n.y, width: NW, ["--nc" as string]: col }}
                  onClick={() => n.rec && (onFocus ? onFocus(n.id) : setOpenRec(n.rec))}>
                  {n.kind === "step" && <span className={"ap-dot " + (n.mit ? "ok" : "gap")} />}
                  {choke(n) && <span className="ap-choke-badge">choke</span>}
                  <div className="ap-tac">{(n.kind === "asset" || n.kind === "biz") && <svg className="ap-asset-ic" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6" /><path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" /></svg>}{n.tactic || (n.kind === "step" ? "Step" : "Asset")}</div>
                  <div className="ap-nm" title={n.label}>{n.label}</div>
                  {n.tech && <span className="ap-tt">{n.tech}</span>}
                  {n.ahead && <span className="ap-ahead" title={n.ahead.map((e) => recordTitle(getType(tax, e.type)!, e)).join("\n")}>{tn("ui.attackpaths.ahead", n.ahead.length, "before {0} damage", "before {0} damages")}</span>}
                </div>
              );
            })}
            {hasZone && <div className="ap-zone-label" style={{ left: zoneX + 10, top: 3 }}>{tr('ui.attackpaths.target-assets', 'Target assets')}</div>}
          </div>
        </div>
        <div className="ap-hint">{tr("ui.attackpaths.zoom-hint", "scroll to zoom, drag to pan, click a node to open it")}</div>
      </div>
      )}

      <div className="ap-legend">
        <span className="it"><span className="ap-dot ok" style={{ position: "static" }} /> {tr("ui.attackpaths.step-mitigated", "step mitigated")}</span>
        <span className="it"><span className="ap-dot gap" style={{ position: "static" }} /> {tr("ui.attackpaths.coverage-gap", "coverage gap")}</span>
        <span className="it"><span className="k kc" /> {tr("ui.attackpaths.kill-chain-link", "kill-chain link")}</span>
        <span className="it"><span className="k dash" /> {tr("ui.attackpaths.cross-chain-link", "cross-chain link")}</span>
        <span className="it"><span className="k dot" /> {tr("ui.attackpaths.reaches-asset", "reaches asset")}</span>
        {damageNodes.length > 0 && <span className="it"><span className="k dmg" /> {tr("ui.attackpaths.leads-to-damage", "leads to damage")}</span>}
        <span className="it"><span className="sw choke" /> choke point</span>
      </div>

      <div className="ap-note">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5v.01" /></svg>
        <div>
          <Sentence k="ui.attackpaths.choke-points-explained"
            parts={[<strong>{tr('ui.attackpaths.choke-points', 'Choke points')}</strong>]}
            en={"{0} are assets that more than one kill chain has to pass through to reach its target. Because several attack paths converge on them, a single control placed there mitigates multiple scenarios at once — making them the highest-leverage place to invest. Toggle scenarios on one at a time to build up the picture; click any node to open the underlying step or asset."} />
        </div>
      </div>

      </div>
      )}
      {openRec && <EntityModal type={getType(tax, openRec.type)!} tax={tax} study={study} record={openRec} onClose={() => setOpenRec(null)} />}
    </div>
  );
}
