// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
import { useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { t as tr } from "../domain/i18n";
import type { EntityRecord, Study, Taxonomy } from "../domain/types";
import { getType, groupLabel, recordTitle, refFields, typeLabel, typeLabelPlural } from "../domain/taxonomy";
import { EntityInfoPanel } from "./EntityInfoPanel";
import { EntityModal } from "./EntityModal";
import { AttackPathsView } from "./AttackPathsView";
import { Icon } from "./ui";

type Props = { study: Study; tax: Taxonomy };
type Mode = "start" | "focus" | "paths";
type Kind = "step" | "control" | "ref";
type Group = { kind: Kind; type: string; items: EntityRecord[] };
const order = (e: EntityRecord) => Number(e.values.step_order ?? 0);
const step = (e: EntityRecord) => e.type === "kill_chain_step";

// Keep references separate from chronological edges. Only an actual predecessor
// establishes an arrow. Assets, measures and other references are undirected here.
function buildIndex({ study, tax }: Props) {
  const entries = study.entities.filter(e => getType(tax, e.type));
  const records = new Map(entries.map(e => [e.id, e]));
  const links = new Map(entries.map(e => [e.id, [new Map<string, Group>(), new Map<string, Group>()]]));
  function connect(from: EntityRecord, to: EntityRecord, side: number, kind: Kind) {
    const groups = links.get(from.id)!, key = kind + "/" + to.type;
    const g = groups[side].get(key) ?? { kind, type: to.type, items: [] as EntityRecord[] };
    if (!g.items.includes(to)) g.items.push(to);
    groups[side].set(key, g);
  }
  for (const e of entries) {
    for (const f of refFields(getType(tax, e.type)!)) {
      const value = e.values[f.key];
      const ids = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
      for (const id of ids) {
        const target = records.get(id);
        if (!target || target === e) continue;
        const kind = f.key === "predecessors" && step(e) && step(target) ? "step"
          : e.type === "security_measure" || target.type === "security_measure" ? "control" : "ref";
        connect(e, target, 0, kind);
        connect(target, e, 1, kind);
      }
    }
  }
  // Start at a well-connected step, preferring a branch with both neighbours.
  const degree = (e: EntityRecord) => links.get(e.id)!.reduce((sum, side) =>
    sum + Array.from(side.values()).reduce((n, g) => n + g.items.length + (g.kind === "step" ? 5 : 0), 0), 0);
  const steps = entries.filter(step);
  const initial = (steps.length ? steps : entries).reduce<EntityRecord | undefined>(
    (best, e) => !best || degree(e) > degree(best) ? e : best, undefined);
  const ops = new Set(steps.map(e => e.values.operational_scenario).filter((id): id is string =>
    typeof id === "string" && records.get(id)?.type === "operational_scenario"));
  return { entries, records, links, initial, ops };
}

// Each visible group gets a permanent connection. Reflow only changes geometry.
function Connections({ children, origin }: { children: ReactNode; origin: RefObject<DOMRect | null> }) {
  const ref = useRef<HTMLDivElement>(null);
  const marker = useId();
  const [lines, setLines] = useState<{ d: string; kind: string; left: boolean; rank: number }[]>([]);
  useLayoutEffect(() => {
    const source = origin.current;
    origin.current = null;
    const root = ref.current!;
    if (!source || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const card = root.querySelector<HTMLElement>(".ff-card")!;
    const box = root.getBoundingClientRect();
    const dx = source.x + source.width / 2 - box.x - card.offsetLeft - card.offsetWidth / 2;
    const dy = source.y + source.height / 2 - box.y - card.offsetTop - card.offsetHeight / 2;
    // Keep long journeys short on stacked layouts.
    const factor = Math.min(1, 420 / Math.max(1, Math.hypot(dx, dy)));
    card.style.setProperty("--from-x", dx * factor + "px");
    card.style.setProperty("--from-y", dy * factor + "px");
    card.style.setProperty("--from-size", String(Math.max(.52, Math.min(.9, source.width / card.offsetWidth))));
  }, [origin]);
  useLayoutEffect(() => {
    const root = ref.current!, center = root.querySelector<HTMLElement>(".ff-card")!;
    const groups = Array.from(root.querySelectorAll<HTMLElement>(".ff-group"));
    const measure = () => {
      // Layout coordinates stay fixed while the incoming card is moving.
      const cx = center.offsetLeft, cy = center.offsetTop;
      const result = [];
      for (const left of [true, false]) {
        const side = groups.filter(g => g.parentElement!.classList.contains("ff-left") === left);
        for (const [i, g] of side.entries()) {
          const kind = g.dataset.kind!;
          const x1 = left ? g.offsetLeft + g.offsetWidth : cx + center.offsetWidth;
          const x2 = left ? cx : g.offsetLeft;
          const m = (x1 + x2) / 2;
          const port = cy + center.offsetHeight * (i + 1) / (side.length + 1);
          const gy = g.offsetTop + g.offsetHeight / 2;
          const y1 = left ? gy : port, y2 = left ? port : gy;
          result.push({ kind, left, rank: i, d: `M${x1} ${y1} C${m} ${y1} ${m} ${y2} ${x2 - (kind === "step" ? 3 : 0)} ${y2}` });
        }
      }
      setLines(result);
    };
    const observer = new ResizeObserver(measure);
    for (const el of [root, center, ...groups]) observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [children]);
  return <div ref={ref} className="ff-map">
    <svg aria-hidden="true" className="ff-wires">
      <defs><marker id={marker} markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
        <path d="M0 0 L6 3 L0 6 Z" fill="var(--ff-step)" />
      </marker></defs>
      {lines.map(({ d, kind, left, rank }, i) => <path key={i} data-kind={kind} d={d}
        data-side={left ? "left" : "right"} style={{ animationDelay: 140 + Math.min(rank, 4) * 32 + "ms" }}
        markerEnd={kind === "step" ? `url(#${marker})` : undefined} />)}
    </svg>
    {children}
  </div>;
}

const symbols: Record<string, string> = {
  ws1: "M3 7l9-5 9 5-9 5z M3 12l9 5 9-5 M3 17l9 5 9-5",
  ws2: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M12 7v6 M12 16v.5",
  ws3: "M3 3h7v6H3z M14 15h7v6h-7z M6 9v6q0 3 3 3h5 M10 6h5q3 0 3 3v6",
  ws4: "M3 5h5v5H3z M16 14h5v5h-5z M8 7.5h8q3 0 3 3v3.5 M3 17h8m-3-3 3 3-3 3",
  ws5: "M12 2l8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5z M8.5 11.5l2.5 2.5 5-5",
};

export function FlowFocus({ study, tax, onGoto }: Props & { onGoto: (group: string, id: string) => void }) {
  const jumpLabel = tr("ui.ff.showWorkshop", "Show in workshop");
  const { entries, records, initial, links, ops } = useMemo(() => buildIndex({ study, tax }), [study, tax]);
  const [mode, setMode] = useState<Mode>("start");
  const [history, setHistory] = useState<string[]>([]);
  const [details, setDetails] = useState(false);
  const [edit, setEdit] = useState(false);
  const [workshop, setWorkshop] = useState(0);
  const [folded, setFolded] = useState<Set<string>>(new Set());
  const [preview, setPreview] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [create, setCreate] = useState<string | null>(null);
  const origin = useRef<DOMRect | null>(null);
  const info = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (details) info.current?.scrollIntoView({ block:"nearest" });
  }, [details]);
  const position = useRef({ x: 0, y: 0 });
  const board = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (mode === "start" && board.current) {
      board.current.scrollTo(position.current.x, position.current.y);
    }
  }, [mode]);
  const top = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!query || !board.current || mode !== "start") return;
    const match = board.current.querySelector<HTMLElement>(".ff-entry");
    const column = match?.closest(".ff-column");
    if (column) {
      const area = board.current.getBoundingClientRect(), target = column.getBoundingClientRect();
      board.current.scrollLeft += target.left - area.left;
      board.current.scrollTop += target.top - area.top;
    }
  }, [query]);
  const workshops = tax.groups.filter(g => /^ws[1-5]$/.test(g.key));
  const trail = history.filter(id => records.has(id));
  const item = records.get(trail[trail.length - 1]) ?? initial;
  const title = (e: EntityRecord) => recordTitle(getType(tax, e.type)!, e);
  const visit = (id: string, source?: HTMLElement) => {
    origin.current = source?.getBoundingClientRect() ?? null;
    if (!records.has(id)) return;
    if (mode === "start") {
      const group = getType(tax, records.get(id)!.type)?.group;
      const index = workshops.findIndex(g => g.key === group);
      if (index >= 0) setWorkshop(index);
      setHistory([id]);
    }
    else if (item?.id !== id) setHistory([...(trail.length ? trail : item ? [item.id] : []), id].slice(-60));
    setDetails(false); setPreview(null);
    setMode("focus");
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: "nearest" }));
  };

  const op = Array.from(ops).find(id => id === item?.id || id === item?.values.operational_scenario ||
    records.get(id)?.values.strategic_scenario === item?.id) ?? Array.from(ops)[0];
  const tabs: [Mode, string][] = [["start", tr("ui.ff.start", "Workshops")],
    ["focus", tr("ui.ff.focus", "Direct relationships")]];
  if (op) tabs.push(["paths", tr("ui.attackpaths.attack-paths", "Attack paths")]);
  const list = tax.entityTypes.map(type => ({ type, items: entries.filter(e => e.type === type.key) }));
  const currentMode = !item || (mode === "paths" && !op) ? "start" : mode;
  const header = <div className="ff-tabs" ref={top}>
    <h2>Flow</h2>
    {tabs.map(([key, text]) => <button key={key} data-view={key} aria-pressed={currentMode === key}
      disabled={!item && key !== "start"} onClick={() => { setMode(key); setDetails(false); setPreview(null); }}>{text}</button>)}
  </div>;
  if (currentMode === "start" || !item) {
    const filter = query.trim().toLocaleLowerCase();
    const matches = list.map(g => ({ ...g, items:g.items.filter(e =>
      (title(e) + " " + typeLabelPlural(g.type)).toLocaleLowerCase().includes(filter)) }));
    const extra = tax.groups.filter(g => !workshops.includes(g) && list.some(l => l.type.group === g.key));
    const related = new Set<string>();
    if (preview) for (const side of links.get(preview) ?? [])
      for (const g of side.values()) for (const e of g.items) related.add(e.id);
    const toggle = (key: string) => setFolded(old => {
      const updated = new Set(old);
      if (!updated.delete(key)) updated.add(key);
      return updated;
    });
    const column = (group: Taxonomy["groups"][number], index: number) => {
      const sets = matches.filter(g => g.type.group === group.key);
      const n = sets.reduce((sum,g) => sum + g.items.length,0);
      return <section className="ff-column" data-show={filter ? n > 0 : index === workshop} key={group.key} style={{ ["--lane" as string]: group.color }}>
        <h3>
          <span>
            {symbols[group.key] && <svg aria-hidden="true" viewBox="0 0 24 24"><path d={symbols[group.key]} /></svg>}
            {index >= 0 && "Workshop " + String(index+1).padStart(2,"0")}
            <small>{n}</small>
          </span>
          {groupLabel(group)}
        </h3>
        {sets.map(({ type, items }) => {
          if (filter && !items.length) return null;
          const open = !!filter || !folded.has(type.key);
          const hits = items.filter(e => related.has(e.id)).length;
          return <div className="ff-set" key={type.key} data-linked={hits > 0}>
            <h4>
              <button className="ff-toggle" aria-expanded={open} disabled={!!filter} onClick={() => toggle(type.key)}>
                <Icon.chevron />{typeLabelPlural(type)}
                <small>{items.length}</small>
              </button>
              <button className="ff-add" onClick={() => setCreate(type.key)} aria-label={tr("ui.canvas.new", "New {0}").replace("{0}", typeLabel(type))}><Icon.plus /></button>
            </h4>
            {open && items.map(e => <div key={e.id} className="ff-row"
              onMouseEnter={() => setPreview(e.id)} onMouseLeave={() => setPreview(null)}
              onFocus={() => setPreview(e.id)} onBlur={() => setPreview(null)}>
              <button className="ff-entry" aria-current={trail[trail.length - 1] === e.id}
                data-linked={related.has(e.id)} data-preview={e.id === preview}
                onClick={ev => visit(e.id, ev.currentTarget)}>{title(e)}</button>
              <button className="ff-go" title={jumpLabel} aria-label={jumpLabel + " · " + title(e)}
                onClick={() => onGoto(group.key, e.id)}>↗</button>
            </div>)}
          </div>;
        })}
        {!n && filter && <p className="hint">{tr("ui.ff.none", "No matches")}</p>}
      </section>;
    };
    return <>{header}<div className="ff-view">
      <div className="ff-bar ff-tools">
        <div className="ff-find"><Icon.search />
          <input type="search" className="ff-search" aria-label={tr("ui.ff.search", "Search entries")}
            placeholder={tr("ui.ff.search", "Search entries")} value={query} onChange={e => {
              if (!e.target.value) board.current?.scrollTo(0,0);
              setQuery(e.target.value);
            }} />
        </div>
        <span className="ff-summary">{preview ? <><Icon.graph /> {related.size} · {tr("ui.ff.focus", "Direct relationships")}</> :
          filter ? matches.reduce((n,g) => n + g.items.length,0) + " / " + entries.length :
          tr("ui.ff.intro", "Choose an entry to explore its direct relationships.")}</span>
        {!filter && <button className="btn ghost sm" onClick={() => setFolded(folded.size ? new Set() : new Set(list.map(g => g.type.key)))}>
          {folded.size ? tr("ui.ff.expand", "Expand all") : tr("ui.ff.fold", "Collapse all")}
        </button>}
      </div>
      <div className="ff-jump" hidden={!!filter}>{workshops.map((g,i) => <button key={g.key} aria-pressed={i === workshop} title={groupLabel(g)} aria-label={groupLabel(g)}
        onClick={() => {
          setWorkshop(i);
          const el = board.current, col = el?.querySelectorAll(".ff-columns > section")[i];
          if (el && col) el.scrollTo(col.clientWidth ? el.scrollLeft + col.getBoundingClientRect().left - el.getBoundingClientRect().left : 0,0);
        }}>{String(i+1).padStart(2,"0")}</button>)}</div>
      <div className="ff-board" ref={board} onScroll={e => { position.current = { x:e.currentTarget.scrollLeft, y:e.currentTarget.scrollTop }; }}>
        {workshops.length > 0 && <div className="ff-columns">{workshops.map(column)}</div>}
        {extra.map(g => column(g,-1))}
      </div>
      {create && <EntityModal tax={tax} study={study} type={getType(tax,create)!} record={null} onClose={() => setCreate(null)} />}
    </div></>;
  }
  if (mode === "paths" && op) return <>{header}<AttackPathsView tax={tax} study={study}
    color="var(--color-workshop-4)" initialOp={op} onFocus={visit} /></>;
  const t = getType(tax, item.type)!;
  const groups = links.get(item.id)!;
  const description = String(item.values.description ?? "");
  const technique = String(item.values.technique ?? "");
  const side = (index: number) => {
    const gs = Array.from(groups[index].values()).sort((a,b) => Number(b.kind === "step") - Number(a.kind === "step"));
    return <div className={index ? "ff-right" : "ff-left"}>
      {gs.map(({ kind, items, type }, rank) => {
        const def = getType(tax, type)!;
        const heading = kind === "step" ? (index ? tr("ui.ff.next", "Next steps") : tr("ui.ff.prior", "Prerequisites"))
          : type === "security_measure" ? tr("ui.ff.controls", "Security measures")
          : items.length === 1 ? typeLabel(def) : typeLabelPlural(def);
        return <div className="ff-group" data-kind={kind} key={kind + type}
          style={{ animationDelay: 245 + Math.min(rank, 4) * 32 + "ms" }}>
          <h3>{heading}<small>{kind === "step" && !index && items.length > 1
            ? item.values.join === "any" ? tr("ui.ff.any", "Any one") : tr("ui.ff.all", "All required") : items.length}</small></h3>
          {[...items].sort((a,b) => order(a)-order(b)).map(e =>
            <button key={e.id} onClick={ev => visit(e.id, ev.currentTarget)}>
              {step(e) && order(e) > 0 && <small>{String(order(e)).padStart(2,"0")}</small>}
              <span>{title(e)}</span>
            </button>)}
        </div>;
      })}
    </div>;
  };
  return <>{header}
      <div className="ff-view">
        <div className="ff-bar">
          <label>{tr("ui.ff.selected", "In focus")}
            <select value={item.id} onChange={e => visit(e.target.value)}>
              {list.filter(g => g.items.length).map(g => <optgroup key={g.type.key} label={typeLabelPlural(g.type)}>
                {g.items.map(e => <option key={e.id} value={e.id}>{title(e)}</option>)}
              </optgroup>)}
            </select>
          </label>
          <button className="btn ghost sm ff-back" onClick={() => {
            if (trail.length < 2) setMode("start");
            else setHistory(trail.slice(0,-1));
            setDetails(false);
          }}>← {tr("ui.chart.back", "Back")}</button>
        </div>
          <Connections key={item.id} origin={origin}>
            {side(0)}
            <article className="ff-card" aria-live="polite">
              <small>{typeLabel(t)}{step(item) && order(item) > 0 && "  /  " + String(order(item)).padStart(2,"0")}</small>
              <h2>{title(item)}</h2>
              {description && <p>{description}</p>}
              {technique && <div className="ff-tech">{technique}</div>}
              <footer>
                <button aria-expanded={details} onClick={() => setDetails(!details)}>{tr("ui.entitysection.details", "Details")} {details ? "−" : "+"}</button>
                <button onClick={() => setEdit(true)}><Icon.edit /> {tr("ui.entityinfo.edit", "Edit")}</button>
              </footer>
              {tax.groups.some(group => group.key === t.group) &&
                <button className="ff-show" onClick={() => onGoto(t.group, item.id)}>
                  {jumpLabel} <span aria-hidden="true">↗</span>
                </button>}
            </article>
            {side(1)}
          </Connections>
          {groups.every(g => !g.size) ? <p className="hint">{tr("ui.ff.isolated", "This entry has no direct relationships.")}</p> :
          <div className="ff-key">
            <span data-kind="step">{tr("ui.ff.sequence", "Attack sequence")}</span>
            <span>{tr("ui.ff.related", "Related entry")}</span>
            <span data-kind="control">{tr("ui.ff.control", "Security measure")}</span>
          </div>}
          {details && <div ref={info} className="ff-details"><EntityInfoPanel tax={tax} study={study} id={item.id} onEdit={() => setEdit(true)}
            onClose={() => setDetails(false)} onSelect={visit} /></div>}
          {trail.length > 1 && <div className="ff-history">{tr("ui.ff.recent", "Recently viewed")}
            {trail.slice(-4,-1).reverse().map((id,i) => <button key={i} onClick={() => visit(id)}>{title(records.get(id)!)}</button>)}
          </div>}
          {edit && <EntityModal tax={tax} study={study} type={t} record={item} onClose={() => setEdit(false)} />}
      </div>
  </>;
}
