// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Relationship graph as a FOCUS / ego-network: one node sits at the centre and only
// its DIRECT neighbours fan out around it (coloured by workshop group, shaped by entity
// type, edges labelled with the relation + direction). Click a neighbour to re-centre on
// it; search to jump anywhere; ← {tr("ui.chart.back", "Back")} walks the trail. This is deliberately different from
// the three left→right methodology flows (Flow, Attack paths, Kill chain) — it is for
// exploring "what is connected to X", not the linear progression.
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { t as tr, tn } from "../domain/i18n";
import type { EntityRecord, Study, Taxonomy } from "../domain/types";
import { buildGraph, spreadOut, type GNode } from "../domain/graph";
import { getType, groupLabel } from "../domain/taxonomy";
import { foldScope, getNudges, setNudges } from "../domain/viewstate";
import { EntityInfoPanel } from "./EntityInfoPanel";
import { EntityModal } from "./EntityModal";

// Use the same font for wrapping and drawing. Split an identifier only if
// it cannot fit on a line of its own.
function wrapName(label: string, width: number, ctx: CanvasRenderingContext2D) {
  const result: string[] = [];
  let line = "";
  for (const word of label.trim().split(/\s+/)) {
    if (line && ctx.measureText(line + " " + word).width > width) {
      result.push(line);
      line = "";
    }
    if (line) line += " ";
    if (ctx.measureText(word).width <= width) line += word;
    else for (const ch of word) {
      if (ctx.measureText(line + ch).width > width) { result.push(line); line = ""; }
      line += ch;
    }
  }
  return [...result, line];
}

const FR = 16, NR = 11; // focus + neighbour radii

// Distinct shape per entity type (index within its group) so types sharing a colour are
// still told apart — e.g. security measures (○) vs risk treatments (◇) in Treatment.
function shapeEl(si: number, r: number, extra: Record<string, unknown>, title: ReactNode) {
  const p = extra as Record<string, unknown>;
  if (si % 4 === 1) return <rect x={-r * 0.9} y={-r * 0.9} width={r * 1.8} height={r * 1.8} rx={2.5} {...p}>{title}</rect>;
  if (si % 4 === 2) return <path d={`M0 ${-r * 1.18}L${r * 1.18} 0L0 ${r * 1.18}L${-r * 1.18} 0Z`} {...p}>{title}</path>;
  if (si % 4 === 3) return <path d={`M0 ${-r * 1.15}L${r} ${r * 0.8}L${-r} ${r * 0.8}Z`} {...p}>{title}</path>;
  return <circle r={r} {...p}>{title}</circle>;
}

export function GraphView({ tax, study }: { tax: Taxonomy; study: Study }) {
  const { nodes, links } = useMemo(() => buildGraph(tax, study), [tax, study]);
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const shapeIx = useMemo(() => {
    const m = new Map<string, number>();
    for (const key of [...tax.groups.map((g) => g.key), ""])
      tax.entityTypes.filter((et) => (et.group ?? "") === key).forEach((et, i) => m.set(et.key, i));
    return m;
  }, [tax]);
  // Default to the first entity (a business asset — the natural EBIOS starting point),
  // and the searchable, grouped index on the left makes the current focus explicit.
  const defaultFocus = useMemo(() => nodes[0]?.id ?? null, [nodes]);

  const [focusIds, setFocusIds] = useState<string[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [modal, setModal] = useState<EntityRecord | null>(null);
  const [size, setSize] = useState({ w: 900, h: 560 });
  const [compact, setCompact] = useState(false);
  const measure = useMemo(() => document.createElement("canvas").getContext("2d")!, []);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrapRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el); return () => ro.disconnect();
  }, []);

  // Effective foci: the current selection, or the default when nothing is picked yet.
  const foci = useMemo(() => {
    const ids = focusIds.filter((id) => byId.has(id));
    return (ids.length ? ids : defaultFocus ? [defaultFocus] : []).map((id) => byId.get(id)!);
  }, [focusIds, byId, defaultFocus]);
  const fociSet = useMemo(() => new Set(foci.map((f) => f.id)), [foci]);
  const primary = foci[foci.length - 1] ?? null; // last picked drives the legend + docked detail

  // Plain click focuses a single node and records history. Shift-click
  // (additive) toggles the node in a multi-focus selection so several egos show at once.
  const goTo = (id: string, additive = false) => {
    setInspect(null);  // focusing from the index / re-centring closes the detail box; only a node click opens it
    setFocusIds((prev) => {
      const cur = prev.filter((x) => byId.has(x));
      if (additive) {
        const base = cur.length ? cur : primary ? [primary.id] : [];
        return base.includes(id) ? (base.length > 1 ? base.filter((x) => x !== id) : base) : [...base, id];
      }
      if (primary && id !== primary.id) setHistory((h) => [...h, primary.id]);
      return [id];
    });
    if (!additive) setQ("");
  };
  const back = () => setHistory((h) => { const n = [...h]; const prev = n.pop(); if (prev) setFocusIds([prev]); return n; });

  // INSPECT: a plain node click shows that entity in the detail box WITHOUT re-centring
  // the graph or moving the left selection. Re-centring is a deliberate act — double-click
  // a node, or click it in the left index.
  const [inspect, setInspect] = useState<string | null>(null);
  const inspectNode = (id: string) => setInspect(id); // clicking a graph node is the ONLY thing that shows the box

  // DRAG: a node can be pulled around, and it STAYS there - the layout puts nodes where
  // the structure says, which is right until two of them want the same spot. The push is
  // an arrangement, so it is remembered outside the study (viewstate.ts), like a fold.
  const nudgeScope = foldScope(study.id, "@graph");
  const offsets = useRef(new Map<string, { x: number; y: number; vx: number; vy: number }>());
  const [nudged, setNudged] = useState(false);
  const saveNudges = () => {
    const m = new Map<string, { x: number; y: number }>();
    for (const [id, o] of offsets.current) if (Math.abs(o.x) > 0.5 || Math.abs(o.y) > 0.5) m.set(id, { x: o.x, y: o.y });
    setNudges(nudgeScope, m);
    setNudged(m.size > 0);
  };
  const dragRef = useRef<{ id: string; sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null);
  const rafRef = useRef<number | undefined>(undefined);
  const [, bump] = useReducer((c: number) => c + 1, 0);
  useEffect(() => () => { if (rafRef.current != null) cancelAnimationFrame(rafRef.current); }, []);
  useEffect(() => {
    offsets.current = new Map([...getNudges(nudgeScope)].map(([id, p]) => [id, { ...p, vx: 0, vy: 0 }]));
    setNudged(offsets.current.size > 0);
    bump();
  }, [nudgeScope]);

  /** Put every pushed node back where the layout wants it, with the spring that used to
   *  fire on every release. */
  const resetNudges = () => { setNudges(nudgeScope, new Map()); setNudged(false); runSpring(); };

  const runSpring = () => {
    if (rafRef.current != null) return;
    let last = performance.now();
    const step = (t: number) => {
      const dt = Math.min(2.5, (t - last) / 16.67); last = t;
      let any = false;
      for (const [id, o] of offsets.current) {
        if (dragRef.current?.id === id) { any = true; continue; } // held: leave where the pointer is
        o.vx += -o.x * 0.22 * dt; o.vy += -o.y * 0.22 * dt;       // spring pull toward home
        o.vx *= 0.80; o.vy *= 0.80;                               // damping
        o.x += o.vx * dt; o.y += o.vy * dt;
        if (Math.abs(o.x) < 0.4 && Math.abs(o.y) < 0.4 && Math.abs(o.vx) < 0.4 && Math.abs(o.vy) < 0.4) offsets.current.delete(id);
        else any = true;
      }
      bump();
      rafRef.current = any ? requestAnimationFrame(step) : undefined;
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const off = (id: string, p: { x: number; y: number }) => { const o = offsets.current.get(id); return o ? { x: p.x + o.x, y: p.y + o.y } : p; };

  // Drag handlers for a node; a click that doesn't move fires onTap (inspect / add-focus).
  const nodeDrag = (id: string, onTap: (shift: boolean) => void) => ({
    onPointerDown: (e: ReactPointerEvent) => {
      if ((e.target as Element).closest("text")) return;
      e.stopPropagation();
      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      const o = offsets.current.get(id) ?? { x: 0, y: 0, vx: 0, vy: 0 };
      offsets.current.set(id, o);
      dragRef.current = { id, sx: e.clientX, sy: e.clientY, ox: o.x, oy: o.y, moved: false };
    },
    onPointerMove: (e: ReactPointerEvent) => {
      const d = dragRef.current; if (!d || d.id !== id) return;
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 3) d.moved = true;
      const o = offsets.current.get(id)!; o.x = d.ox + (e.clientX - d.sx); o.y = d.oy + (e.clientY - d.sy); o.vx = 0; o.vy = 0;
      bump();
    },
    onPointerUp: (e: ReactPointerEvent) => {
      const d = dragRef.current; if (!d || d.id !== id) return;
      dragRef.current = null;
      if (d.moved) saveNudges(); else onTap(e.shiftKey);
    },
  });

  // Combined ego-view of ALL foci: each neighbour records which foci it links to (with
  // relation + direction); edges directly between two selected foci are kept separately.
  const scene = useMemo(() => {
    type Conn = { rels: Set<string>; out: boolean; in: boolean };
    const nm = new Map<string, { node: GNode; conn: Map<string, Conn> }>();
    const emap = new Map<string, { a: string; b: string; rels: Set<string> }>();
    const fociEdges: { a: string; b: string; rels: Set<string> }[] = [];
    const touch = (nbId: string, fId: string, rel: string, dir: "out" | "in") => {
      const nd = byId.get(nbId); if (!nd) return;
      let e = nm.get(nbId); if (!e) { e = { node: nd, conn: new Map() }; nm.set(nbId, e); }
      let c = e.conn.get(fId); if (!c) { c = { rels: new Set(), out: false, in: false }; e.conn.set(fId, c); }
      c.rels.add(rel); if (dir === "out") c.out = true; else c.in = true;
    };
    for (const l of links) {
      const sF = fociSet.has(l.source), tF = fociSet.has(l.target);
      if (sF && tF) {
        if (l.source === l.target) continue;
        const key = l.source + "→" + l.target;
        let e = emap.get(key); if (!e) { e = { a: l.source, b: l.target, rels: new Set() }; emap.set(key, e); fociEdges.push(e); }
        e.rels.add(l.rel);
      } else if (sF) touch(l.target, l.source, l.rel, "out");
      else if (tF) touch(l.source, l.target, l.rel, "in");
    }
    const neigh = [...nm.values()].sort((a, b) => a.node.group.localeCompare(b.node.group) || a.node.label.localeCompare(b.node.label));
    return { neigh, fociEdges };
  }, [fociSet, links, byId]);

  // Half the space a node needs to itself. Not one number: a node is a dot with a label
  // beside it, so it is wide and flat, and two of them side by side collide long before
  // two above each other do. Measured against the label, not the dot.
  const CLEAR_X = 92, CLEAR_Y = 30;
  // A tall diagram should open at its focus. Inspection and dragging leave
  // the reader's scroll position alone.
  useLayoutEffect(() => {
    const pane = wrapRef.current;
    if (pane) pane.scrollTop = Math.max(0, (pane.scrollHeight - pane.clientHeight) / 2);
  }, [focusIds, compact, size.w]);


  if (nodes.length === 0) {
    return <div className="empty"><h3>{tr('ui.graph.nothing-to-show-yet', 'Nothing to show yet')}</h3>{tr('ui.graph.add-entities-in-the', 'Add entities in the workshops — the graph grows with them.')}</div>;
  }

  const cx = size.w / 2;
  const k = scene.neigh.length;
  const nF = foci.length;
  const narrow = size.w < 600;
  const labelWidth = Math.max(72, Math.min(205, size.w * (narrow ? .43 : .25)));
  const focusWidth = Math.max(64, Math.min(174, size.w * (narrow ? .31 : .22)));
  measure.font = "12px system-ui";
  const names = scene.neigh.map(e => wrapName(e.node.label, labelWidth, measure));
  measure.font = "bold 13px system-ui";
  const titles = foci.map(f => wrapName(f.label, focusWidth, measure));
  const crowded = size.w < 720 || k > 8 || nF > 1 ||
    [...names, ...titles].some(rows => rows.length > 2);
  const keyed = crowded && compact;
  const columns = crowded && !compact;
  measure.font = "11px system-ui";
  const relations = scene.neigh.map(e => {
    if (!columns) return [];
    const rels = new Set([...e.conn.values()].flatMap(c => [...c.rels]));
    return wrapName([...rels].join(" · "), labelWidth, measure);
  });
  let height = crowded ? size.h : Math.max(360, size.h);
  const cy = height / 2;
  const fpos = new Map<string, { x: number; y: number; ang: number }>();
  const pos = new Map<string, { x: number; y: number }>();
  // Fill the pane: spread to within a label-sized margin of each edge. Elliptical, so the
  // wide-but-short graph area is used horizontally instead of leaving a small circle adrift.
  const rx = keyed ? Math.max(50, cx - 40) : Math.max(100, cx - labelWidth - 32);
  const ry = keyed ? Math.max(40, cy - 36) : Math.max(70, cy - 80);

  if (columns) {
    // Names sit outside the fan of edges. Give each pair its own row, tall
    // enough for the longer of its two names, even on a narrow phone.
    const perRow = narrow ? 1 : 2;
    const counts = names.map((lines, i) => lines.length + relations[i].length);
    const rows = Array.from({ length: Math.ceil(k / perRow) }, (_, i) =>
      Math.max(56, 14 + 16 * Math.max(...counts.slice(i * perRow, (i + 1) * perRow))));
    const rowTotal = rows.reduce((a, b) => a + b, 0);
    const focusRows = titles.map(name => 58 + name.length * 17);
    const focusTotal = focusRows.reduce((a, b) => a + b, 0);
    height = Math.max(height, rowTotal + 20, focusTotal + 20);
    const gap = Math.min(28, (height - rowTotal - 20) / Math.max(1, rows.length));
    let y = (height - rowTotal - gap * rows.length) / 2;
    rows.forEach((h, row) => {
      for (let col = 0; col < perRow; col++) {
        const e = scene.neigh[row * perRow + col];
        if (!e) break;
        const inset = labelWidth + 32;
        pos.set(e.node.id, { x: narrow || col ? size.w - inset : inset, y: y + (h + gap) / 2 });
      }
      y += h + gap;
    });
    const space = Math.min(85, (height - focusTotal - 20) / nF);
    y = (height - focusTotal - space * nF) / 2;
    foci.forEach((f, i) => {
      fpos.set(f.id, { x: narrow ? focusWidth / 2 + 10 : cx, y: y + 23 + space / 2, ang: 0 });
      y += focusRows[i] + space;
    });
  } else if (nF <= 1) {
    // Single ego: focus dead centre, neighbours around it on the full ellipse.
    if (foci[0]) fpos.set(foci[0].id, { x: cx, y: cy, ang: -Math.PI / 2 });
    const c = scene.neigh.length;
    scene.neigh.forEach((e, i) => {
      const ang = c <= 1 ? -Math.PI / 2 : -Math.PI / 2 + (i * 2 * Math.PI) / c;
      const rr = c > 14 && i % 2 ? 0.78 : 1;   // pull every other node inward when crowded
      pos.set(e.node.id, { x: cx + rx * rr * Math.cos(ang), y: cy + ry * rr * Math.sin(ang) });
    });
  } else {
    // Multi ego: each focus OWNS an angular sector. Its exclusive neighbours ride the outer
    // arc of that sector (clusters never collide across foci); shared neighbours (≥2 foci)
    // sit near the centre between their foci so overlaps read as bridges.
    const frx = rx * 0.46, fry = ry * 0.46;
    const sector = (2 * Math.PI) / nF;
    foci.forEach((f, i) => {
      const a = -Math.PI / 2 + i * sector;
      fpos.set(f.id, { x: cx + frx * Math.cos(a), y: cy + fry * Math.sin(a), ang: a });
    });
    const exclusive = new Map<string, typeof scene.neigh>();
    const shared: typeof scene.neigh = [];
    for (const e of scene.neigh) {
      const fids = [...e.conn.keys()];
      if (fids.length === 1) { const arr = exclusive.get(fids[0]) ?? []; arr.push(e); exclusive.set(fids[0], arr); }
      else shared.push(e);
    }
    foci.forEach((f) => {
      const arr = exclusive.get(f.id) ?? [];
      const a = fpos.get(f.id)!.ang;
      const c = arr.length;
      const span = Math.max(sector - sector * 0.28, 0.001); // keep a margin between sectors
      arr.forEach((e, j) => {
        const ang = c === 1 ? a : a - span / 2 + (j * span) / (c - 1);
        const rr = c > 8 && j % 2 ? 0.82 : 1;                // second inner ring only when crowded
        pos.set(e.node.id, { x: cx + rx * rr * Math.cos(ang), y: cy + ry * rr * Math.sin(ang) });
      });
    });
    shared.forEach((e, idx) => {
      const fids = [...e.conn.keys()];
      let sc = 0, ss = 0; for (const fid of fids) { const a = fpos.get(fid)!.ang; sc += Math.cos(a); ss += Math.sin(a); }
      const avg = Math.atan2(ss, sc);
      const rf = 0.52 + idx * 0.12;
      pos.set(e.node.id, { x: cx + frx * rf * Math.cos(avg), y: cy + fry * rf * Math.sin(avg) });
    });
  }

  // Nothing above knows how many neighbours an arc has to hold, so past a certain count
  // they land on top of each other. Relieve the crowding afterwards rather than complicate
  // the placement: the arrangement the layout intended survives, and only the overlap goes.
  // The foci carry the structure and are pinned. Deterministic - see graph.ts.
  if (!columns) {
    const marginX = keyed ? 34 : labelWidth + 28, marginY = keyed ? 32 : 46;
    const laid = spreadOut(
      [...[...fpos].map(([id, p]) => ({ id, x: p.x, y: p.y, fixed: true })),
        ...[...pos].map(([id, p]) => ({ id, x: p.x, y: p.y }))],
      keyed ? 32 : CLEAR_X,
      { x0: marginX, y0: marginY, x1: Math.max(marginX + 1, size.w - marginX), y1: Math.max(marginY + 1, height - marginY) },
      80, keyed ? 28 : CLEAR_Y,
    );
    for (const p of laid) if (pos.has(p.id)) pos.set(p.id, { x: p.x, y: p.y });
  }

  // One label per (focus, relation): the neighbour in the middle of that fan carries it.
  // Middle rather than first, so the label sits inside the fan it describes instead of at
  // its edge, and the choice is taken from the already-sorted neighbour list, so the same
  // scene labels the same edge twice.
  const labelEdge = new Map<string, string>();
  {
    const fans = new Map<string, string[]>();
    for (const e of scene.neigh) {
      for (const [fid, c] of e.conn) {
        const key = `${fid}\u0000${[...c.rels].join(" / ")}`;
        (fans.get(key) ?? fans.set(key, []).get(key)!).push(e.node.id);
      }
    }
    for (const [key, ids] of fans) labelEdge.set(key, ids[Math.floor((ids.length - 1) / 2)]);
  }

  // Left index: EVERY entity, grouped by workshop and searchable — so the whole model
  // is visible at a glance and the current focus is explicit (not an arbitrary node).
  const matches = (n: GNode) => !q.trim() || n.label.toLowerCase().includes(q.trim().toLowerCase());
  const idxGroups = [...tax.groups.map((g) => ({ key: g.key, label: groupLabel(g), color: g.color })), { key: "", label: "Other", color: "var(--fg-subtle)" }]
    .map((g) => ({ g, ents: nodes.filter((n) => (getType(tax, n.type)?.group ?? "") === g.key && matches(n)) }))
    .filter((x) => x.ents.length > 0);

  // The detail box shows the inspected node when there is one, otherwise the primary focus.
  const dockId = (inspect && byId.has(inspect)) ? inspect : null;

  return (
    <div className="graph-focus-layout">
      <aside className="graph-index">
        <input className="graph-search" placeholder={tr('ui.graph.search-entities', 'Search entities…')} value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="gi-list">
          {idxGroups.map(({ g, ents }) => (
            <div className="gi-group" key={g.key || "other"}>
              <div className="gi-group-h"><span className="gi-dot" style={{ background: g.color }} />{groupLabel(g)}<span className="gi-count">{ents.length}</span></div>
              {ents.map((e) => (
                <button key={e.id} className={"gi-e" + (fociSet.has(e.id) ? " active" : "") + (primary?.id === e.id ? " primary" : "") + (inspect === e.id && !fociSet.has(e.id) ? " inspected" : "")}
                  onClick={(ev) => goTo(e.id, ev.shiftKey)} title={`${e.label}  ·  ${tr("ui.graph.shift-click-to-add", "Shift-click to add to the focus")}`}>{e.label}</button>
              ))}
            </div>
          ))}
          {idxGroups.length === 0 && <div className="hint" style={{ padding: 12 }}>{tr('ui.graph.no-matches', 'No matches.')}</div>}
        </div>
      </aside>
      <div className="graph-main">
        <div className="graph-legend">
          {history.length > 0 && nF <= 1 && <button className="btn ghost sm" onClick={back}>← {tr("ui.chart.back", "Back")}</button>}
          {nF > 1
            ? <span className="item"><b style={{ color: "var(--fg)" }}>{nF} {tr("ui.chart.focus", "focuses")}</b>&nbsp;<span style={{ color: "var(--fg-subtle)" }}>{tr("ui.graph.click-to-inspect", "· click to inspect · double-click to re-centre · Shift-click to compare")}</span></span>
            : primary && <span className="item"><b style={{ color: "var(--fg)" }}>{primary.label}</b>&nbsp;<span style={{ color: "var(--fg-subtle)" }}>· {tn("ui.graph.relationships", k, "{0} relationship", "{0} relationships")} {tr("ui.graph.click-to-inspect", "· click to inspect · double-click to re-centre · Shift-click to compare")}</span></span>}
          {nF > 1 && <button className="btn ghost sm" onClick={() => setFocusIds(primary ? [primary.id] : [])}>{tr('ui.graph.clear-extra', 'Clear extra')}</button>}
          {crowded && <button className="btn sm graph-compact" aria-pressed={compact} onClick={() => setCompact(v => !v)}>
            {compact ? tr("ui.graph.names", "Show names") : tr("ui.graph.compact", "Compact view")}
          </button>}
          {nudged && <button className="btn ghost sm" onClick={resetNudges}
            title={tr('ui.graph.put-every-node-back', 'Put every node back where the layout puts it')}>{tr('ui.graph.reset-positions', 'Reset positions')}</button>}
        </div>
        <div className="graph-wrap" ref={wrapRef}>
          <svg style={{ height }}>
            <defs>
              <marker id="ego-arrow" markerWidth="8" markerHeight="8" refX="6.5" refY="3.5" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M0 0.7 L7 3.5 L0 6.3 z" fill="context-stroke" /></marker>
            </defs>
            {/* neighbour edges — one per (focus, neighbour) link.
                A label belongs to a relation, not to each rope carrying it: nine edges
                that all say "protects" tell a reader the same thing nine times, and in a
                dense ego net they pile up INSIDE the ring, where pushing the nodes apart
                changes nothing. So each (focus, relation) fan is labelled once, on its
                middle edge - the fan reads as one relation, and the count of edges is
                already visible from the edges themselves. */}
            {scene.neigh.map((e) => {
              const np0 = pos.get(e.node.id); if (!np0) return null;
              const np = off(e.node.id, np0);
              return [...e.conn.entries()].map(([fid, c]) => {
                const labelled = labelEdge.get(`${fid}\u0000${[...c.rels].join(" / ")}`) === e.node.id;
                const fp = off(fid, fpos.get(fid)!);
                const dx = np.x - fp.x, dy = np.y - fp.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
                const x1 = fp.x + ux * FR, y1 = fp.y + uy * FR, x2 = np.x - ux * NR, y2 = np.y - uy * NR;
                return (
                  <g key={"e-" + fid + "-" + e.node.id}>
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--border-strong)" strokeWidth={1.2} strokeOpacity={0.85}
                      markerEnd={c.out ? "url(#ego-arrow)" : undefined} markerStart={c.in ? "url(#ego-arrow)" : undefined} />
                    {labelled && !crowded && (
                      <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 2} textAnchor="middle" fontSize={11} fill="var(--fg-subtle)"
                        style={{ userSelect: "text", paintOrder: "stroke" }} stroke="var(--bg-0)" strokeWidth={3}>
                        {[...c.rels].join(" / ")}
                      </text>
                    )}
                    <title>{[...c.rels].join(" / ")}</title>
                  </g>
                );
              });
            })}
            {/* edges directly between two selected foci */}
            {scene.fociEdges.map((fe) => {
              const a0 = fpos.get(fe.a), b0 = fpos.get(fe.b); if (!a0 || !b0) return null;
              const a = off(fe.a, a0), b = off(fe.b, b0);
              const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
              return <line key={"fe-" + fe.a + fe.b} x1={a.x + ux * FR} y1={a.y + uy * FR} x2={b.x - ux * FR} y2={b.y - uy * FR}
                stroke="var(--primary)" strokeWidth={1.6} strokeOpacity={0.6} markerEnd="url(#ego-arrow)" />;
            })}
            {/* neighbour nodes */}
            {scene.neigh.map((e, index) => {
              const np0 = pos.get(e.node.id); if (!np0) return null;
              const np = off(e.node.id, np0);
              const t = getType(tax, e.node.type);
              // Keep labels outside their connecting lines.
              const anchorEnd = columns ? !narrow && index % 2 === 0 : np.x < cx;
              const isShared = e.conn.size > 1;
              const x = anchorEnd ? -(NR + 5) : NR + 5;
              const text = names[index];
              const firstLine = 4 - (text.length + relations[index].length - 1) * 8;
              const isInspect = inspect === e.node.id;
              return (
                <g key={e.node.id} transform={`translate(${np.x},${np.y})`} style={{ cursor: "grab" }}
                  {...nodeDrag(e.node.id, (shift) => shift ? goTo(e.node.id, true) : inspectNode(e.node.id))}
                  onDoubleClick={ev => { if (!(ev.target as Element).closest("text")) goTo(e.node.id); }}>
                  {isInspect && <circle r={NR + 5} fill="none" stroke="var(--primary)" strokeWidth={1.4} strokeDasharray="3 3" opacity={0.9} />}
                  {shapeEl(shapeIx.get(e.node.type) ?? 0, NR, { fill: e.node.color, fillOpacity: 0.92, stroke: isShared ? "var(--primary)" : "var(--bg-0)", strokeWidth: isShared ? 2.5 : 2 }, <title>{(t?.label ?? e.node.type)}: {e.node.label}</title>)}
                  {keyed ? <text className="graph-num" y={-17} textAnchor="middle">{index + 1}</text> :
                    <text textAnchor={anchorEnd ? "end" : "start"} className="graph-name" aria-label={e.node.label}>
                      {text.map((line, i) => <tspan key={i} x={x} y={firstLine + i * 16}>{line}</tspan>)}
                      {relations[index].map((line, i) => <tspan key={"rel" + i} x={x} y={firstLine + (text.length + i) * 16}
                        fontSize={11} fill="var(--fg-muted)">{line}</tspan>)}
                    </text>}
                </g>
              );
            })}
            {/* focus nodes */}
            {foci.map((f, index) => {
              const fp = off(f.id, fpos.get(f.id)!);
              const t = getType(tax, f.type);
              const isPrimary = primary?.id === f.id;
              const isInspect = inspect === f.id;
              return (
                <g key={"f-" + f.id} transform={`translate(${fp.x},${fp.y})`} style={{ cursor: "grab" }}
                  {...nodeDrag(f.id, (shift) => shift ? goTo(f.id, true) : inspectNode(f.id))}
                  onDoubleClick={ev => { if (!(ev.target as Element).closest("text")) setModal(study.entities.find((en) => en.id === f.id) ?? null); }}>
                  {isInspect && <circle r={FR + 6} fill="none" stroke="var(--primary)" strokeWidth={1.6} strokeDasharray="3 3" opacity={0.9} />}
                  {shapeEl(shapeIx.get(f.type) ?? 0, FR, { fill: f.color, fillOpacity: 0.95, stroke: isPrimary ? "var(--fg)" : "var(--primary)", strokeWidth: 3 }, <title>{(t?.label ?? f.type)}: {f.label}</title>)}
                  <text x={0} y={FR + 15} textAnchor="middle" fontFamily="system-ui" fontSize={13} fontWeight={700} aria-label={f.label} fill="var(--fg)"
                    style={{ userSelect: "text", paintOrder: "stroke" }} stroke="var(--bg-0)" strokeWidth={4}>
                    {keyed ? "F" + (index + 1) : titles[index].map((line, i) => <tspan key={i} x={0} dy={i ? 17 : 0}>{line}</tspan>)}
                  </text>
                </g>
              );
            })}
            {nF === 1 && k === 0 && <text x={cx} y={cy + FR + 34} textAnchor="middle" fontSize={10.5} fill="var(--fg-subtle)" style={{ paintOrder: "stroke" }} stroke="var(--bg-0)" strokeWidth={3}>no relationships yet</text>}
          </svg>
        </div>
        {keyed && <div className="graph-key">
          {foci.map((f, i) => <button key={f.id} onClick={() => inspectNode(f.id)} aria-pressed={inspect === f.id}>
            <b>F{i + 1}</b><span>{f.label}</span>
          </button>)}
          {scene.neigh.map((e, i) => <button key={e.node.id} aria-pressed={inspect === e.node.id}
            onClick={ev => ev.shiftKey ? goTo(e.node.id, true) : inspectNode(e.node.id)}
            onDoubleClick={ev => { if (!(ev.target as Element).closest("text")) goTo(e.node.id); }}>
            <b>{i + 1}</b><span>{e.node.label}
              {[...e.conn].map(([id, c]) => <small key={id}>F{foci.findIndex(f => f.id === id) + 1} {c.in && c.out ? "↔" : c.out ? "→" : "←"} {[...c.rels].join(" / ")}</small>)}
            </span>
          </button>)}
        </div>}
      </div>
      {dockId && (
        <div className="detail-dock">
          <EntityInfoPanel tax={tax} study={study} id={dockId} onSelect={inspectNode} onEdit={(id) => setModal(study.entities.find((e) => e.id === id) ?? null)} onClose={() => setInspect(null)} />
        </div>
      )}
      {modal && <EntityModal type={getType(tax, modal.type)!} tax={tax} study={study} record={modal} onClose={() => setModal(null)} />}
    </div>
  );
}
