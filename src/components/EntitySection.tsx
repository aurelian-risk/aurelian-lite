// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { t as tr, tn } from "../domain/i18n";
import type { EntityRecord, EntityTypeDef, FieldDef, FieldType, FieldValue, Study, Taxonomy } from "../domain/types";
import { columnFields, fieldLabel, fieldRelation, getType, isSetBack, isSetBackIn, optionLabel, optionLabels, recordTitle, refFields, scaleLabel, scaleMax, setBackBlocked, titleField, toggleStates, typeLabel, typeLabelPlural, typeNameOf } from "../domain/taxonomy";
import { foldScope, getFolds, getHiddenColumns, setFolds, setHiddenColumns } from "../domain/viewstate";
import { scopeChange, deleteChange } from "../domain/scope";
import { deletedRefs } from "../domain/audit";
import { isCatalogTarget } from "../domain/catalog";
import { TableTools, useTableFilter } from "./TableTools";
import { useStore } from "../domain/store";
import { ChangeHistoryModal, IntegrityBadge } from "./ChangeHistoryModal";
import { entryOf } from "../domain/audit";
import { ratesThreat, threatColumns, THREAT_FIELDS, thresholdsOf, threatLevel, zoneOf, type ZoneThresholds } from "../domain/ecosystem";
import { ThreatBadge } from "./ThreatMap";
import { EntityModal } from "./EntityModal";
import { RichText } from "./RichText";
import { scaleColor } from "../domain/viz";
import { Icon, Overlay, ScaleBadge, ScaleBars, useDismissOnEscape } from "./ui";

/** Records shown per incoming relation before the rest fold behind a "+n more". */
const BACKREF_PREVIEW = 12;

// ── How wide a table gets ────────────────────────────────────────────────────
//
// The name column takes whatever is left over, so it grows with the window; every other
// column is sized by WHAT IT HOLDS. One flat width for all of them was measured
// (harness/table-width.mjs) to fail in both directions at once: a badge column paid rent
// on 150px it does not use while a column of chips wrapped its rows to ten lines. The
// numbers below are that measurement rounded - what each field type wants to show one
// value on one line, with longer values wrapping.
const COL_WIDTH: Record<FieldType, number> = {
  number: 80,
  boolean: 96,
  enum: 150,       // "Maintenance / IT support" whole; at 124 it read "Maintena…"
  multienum: 164,  // two words and a count
  scale: 148,      // bars plus the longest scale label
  text: 156,
  textarea: 156,   // never a column today (columnFields drops it), sized for completeness
  ref: 156,        // one chip
  multiref: 164,   // two chips and a "+n", wrapped within the cell
};
/** Floor for the name column, and the only thing the table's min-width adds to the sum of
 *  its value columns. There is no allowance for the trailing spacer: it is empty, and in a
 *  fixed layout it collapses to zero as soon as the table overflows - so reserving width
 *  for it only pushed tables past the edge of the window that would otherwise have fit. */
const NAME_MIN = 320;
/** One of the method's four ratings: a figure and its bars; the words are the tooltip. */
const RATING_WIDTH = 126;

function FieldValueView({ field, type, value, tax, study, recordId, onOpen, onToggle, toggleBlocked, reason }:
  /** `type` is not decoration: a field key is not unique across types, so a reading looked
   *  up without it can only ever find the wording shared by every type that has the key.
   *  `asset_type` means one set of values on a business asset and another on a supporting
   *  asset, and without this the German column showed English on both. */
  { field: FieldDef; type: EntityTypeDef; value: FieldValue; tax: Taxonomy; study: Study; recordId?: string;
    onOpen?: (id: string) => void;
    onToggle?: (field: FieldDef, next: string) => void;
    /** Why the switch may not be flipped right now, if it may not - see setBackBlocked. */
    toggleBlocked?: string | null;
    /** Why the record is out of scope, where it says so. */
    reason?: string }) {
  // What this field used to point at and no longer can, read out of the change log. A
  // deletion clears the reference, so an empty field is all that is left in the data - and
  // an empty field says nothing about whether it was ever filled. The mark says so.
  const lost = recordId ? (deletedRefs(study.log, recordId).get(field.key) ?? []) : [];
  const gonePill = (x: { id: string; title: string }) => (
    <span className="chip gone" key={"gone-" + x.id} title={`${x.title} — deleted`}>{x.title}</span>
  );
  const nameOf = (id: string) => {
    const r = study.entities.find((e) => e.id === id);
    const t = r && getType(tax, r.type);
    return r && t ? recordTitle(t, r) : "—";
  };
  // The chip is clipped to the column's width, so the full title has to be reachable
  // without opening the record: it is the tooltip.
  const chip = (id: string) => onOpen
    ? <button className="chip link" key={id} title={nameOf(id)} onClick={(e) => { e.stopPropagation(); onOpen(id); }}>{nameOf(id)}</button>
    : <span className="chip" key={id} title={nameOf(id)}>{nameOf(id)}</span>;
  switch (field.type) {
    case "enum": {
      // A two-state field that is flipped often is a switch, not a label to open a form for.
      if (field.toggle && field.options?.length === 2 && onToggle) {
        // SILENCE MEANS IN USE, and the cell has to say the same thing the model does.
        // `isSetBack` treats an empty value as in scope - only an explicit first option takes
        // a record out - but this read the value as "in scope" ONLY when it literally said
        // so, and every untouched record therefore displayed its own opposite: a study of 62
        // records showed "out of scope" on all of them while every count included them.
        const on = String(value ?? "") !== field.options[0];
        // Blocked only in the direction that would take the record out of play: putting
        // one IN is never in conflict with anything.
        return (
          <>
          <button className={"cell-toggle" + (on ? " on" : "") + (on && toggleBlocked ? " locked" : "")}
            disabled={!!(on && toggleBlocked)}
            title={(on && toggleBlocked) || `${optionLabel(field, field.options[on ? 0 : 1], type)} instead`}
            onClick={(e) => { e.stopPropagation(); if (!(on && toggleBlocked)) onToggle(field, field.options![on ? 0 : 1]); }}>
            {optionLabel(field, field.options[on ? 1 : 0], type)}
          </button>
          {!on && reason && <div className="hint scope-why">{reason}</div>}
          </>
        );
      }
      // A two-state field is never unset. Silence means the first state is NOT in force -
      // `isSetBack` reads it that way, every count reads it that way - so a read-only view
      // has to say so too. Rendered without a switch (the row detail passes no onToggle) an
      // untouched record showed a dash, which reads as "not decided" for something the study
      // has already decided.
      if (field.toggle && field.options?.length === 2)
        return <span className="badge">{optionLabel(field, field.options[String(value ?? "") !== field.options[0] ? 1 : 0], type)}</span>;
      return value ? <span className="badge" title={String(value)}>{optionLabel(field, String(value), type)}</span> : <span className="hint">—</span>;
    }
    case "multienum": {
      const picked = Array.isArray(value) ? (value as string[]) : [];
      if (!picked.length) return <span className="hint">—</span>;
      return <div className="multi" title={optionLabels(field, picked, type)}>
        {picked.map((o) => <span className="badge" key={o}>{optionLabel(field, o, type)}</span>)}</div>;
    }
    case "scale": {
      // Not rated is not the lowest rating. Drawn as step 1, a feared event nobody has judged
      // yet read "negligible" - and an unset strength read "weak" beside a quantification
      // that takes it as very strong.
      if (typeof value !== "number") return <span className="hint">—</span>;
      const v = value;
      return <ScaleBadge value={v} max={scaleMax(field)} label={scaleLabel(field, v, type)} positive={field.polarity === "positive"} />;
    }
    case "boolean":
      return <span className="badge">{value ? "yes" : "no"}</span>;
    case "ref":
      if (typeof value === "string" && value) return chip(value);
      return lost.length ? <>{lost.map(gonePill)}</> : <span className="hint">—</span>;
    case "multiref": {
      const ids = Array.isArray(value) ? (value as string[]) : [];
      if (!ids.length && !lost.length) return <span className="hint">—</span>;
      // Compact in the table: first two, then a count - the full list is in the row detail.
      return (
        <div className="multi">
          {ids.slice(0, 2).map(chip)}
          {ids.length > 2 && <span className="chip more" title={ids.map(nameOf).join(", ")}>+{ids.length - 2}</span>}
          {lost.map(gonePill)}
        </div>
      );
    }
    default:
      return <span>{String(value ?? "") || <span className="hint">—</span>}</span>;
  }
}

function Rating({ field, type, value }: { field: FieldDef; type: EntityTypeDef; value: FieldValue }) {
  if (typeof value !== "number") return <span className="hint">—</span>;
  const max = scaleMax(field), label = `${value}/${max} · ${scaleLabel(field, value, type)}`;
  return (
    <span className="rate" title={label} aria-label={label}>
      <span className="rate-n">{value}</span>
      <span className="scale">{Array.from({ length: max }, (_, i) => (
        <i key={i} className={i < value ? "on" : ""} style={{ ["--sev" as string]: scaleColor(value, max, field.polarity === "positive") }} />))}</span>
    </span>
  );
}

const THREAT_WIDTH = 170;
/** The computed level and zone, or a dash while one of the four ratings is missing. */
function ThreatOf({ type, record, th }: { type: EntityTypeDef; record: EntityRecord; th: ZoneThresholds }) {
  const level = threatLevel(type, record);
  return level === null ? <span className="hint">—</span> : <ThreatBadge level={level} zone={zoneOf(level, th)} />;
}

/** A row someone asked to be shown - from the study-wide search, where a hit names a
 *  record that may sit behind a fold, a filter or three screens of charts. `n` makes a
 *  second request for the same record a new one. */
export interface Reveal { id: string; n: number }

export function EntitySection({ type, study, tax, color, draggableRows, renderDetailExtra, headerExtra, hideAdd, reveal }:
  { type: EntityTypeDef; study: Study; tax: Taxonomy; color: string;
    draggableRows?: boolean; renderDetailExtra?: (r: EntityRecord) => ReactNode; headerExtra?: ReactNode; hideAdd?: boolean;
    reveal?: Reveal | null }) {
  const deleteEntity = useStore((s) => s.deleteEntity);
  const updateEntity = useStore((s) => s.updateEntity);
  const [expanded, setExpanded] = useState<string | null>(null);
  // The scope switch is the only way in or out of the perimeter now, so the dialog that
  // knows what hangs on a record belongs beside the switch rather than in the row detail.
  const [scopeAsk, setScopeAsk] = useState<EntityRecord | null>(null);
  const [modal, setModal] = useState<{ typeKey: string; record: EntityRecord | null } | null>(null);

  const items = study.entities.filter((e) => e.type === type.key);
  const allCols = threatColumns(type, items) ?? columnFields(type);
  const longFields = type.fields.filter((x) => x.type === "textarea");
  const title = titleField(type);

  // One filter, shared with every other long table - see TableTools.
  // The table's own name, so its arrangement is remembered per study and per type.
  const tableScope = foldScope(study.id, type.key);
  const f = useTableFilter(type, items, () => setCollapsed(new Set()), tableScope, {
    titleOf: (r) => recordTitle(type, r),
    refTitle: (id) => { const e = study.entities.find((x) => x.id === id); const t = e && getType(tax, e.type); return t && e ? recordTitle(t, e) : ""; },
  });
  const { shown, groups, groupField, filtered } = f;
  // What this reader folded away here last time. Kept out of the study on purpose: a fold
  // belongs to whoever is reading, not to the analysis - see viewstate.ts. Grouping by a
  // different field is a different layout, so the axis is part of the name.
  const scope = foldScope(study.id, type.key, groupField?.key ?? "");
  const [collapsed, setCollapsed] = useState<Set<string>>(() => getFolds(scope));
  useEffect(() => { setCollapsed(getFolds(scope)); }, [scope]);
  // Which columns this reader put away. Independent of the grouping axis - the same
  // choice of columns holds however the rows are arranged - so it hangs on the table's
  // own name, and like the folds it stays out of the study.
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(() => getHiddenColumns(tableScope));
  useEffect(() => { setHiddenCols(getHiddenColumns(tableScope)); }, [tableScope]);
  const cols = allCols.filter((c) => !hiddenCols.has(c.key));
  const isRating = (c: FieldDef) => ratesThreat(type) && (THREAT_FIELDS as readonly string[]).includes(c.key);
  const widthOf = (c: FieldDef) => (isRating(c) ? RATING_WIDTH : COL_WIDTH[c.type]);
  const setColumns = (next: Set<string>) => { setHiddenCols(next); setHiddenColumns(tableScope, next); };
  // Search, facets and grouping belong to the two tables a catalogue fills, and to no
  // other. A row count decided it before, and the reader could not see the rule: the same
  // table carried a search box at nine rows and none at seven, and a two-row table got one
  // because it happened to be wide. Measured before the change (harness/table-tools.mjs):
  // seven tables offered one, five of them with four rows or fewer.
  // A reason for being out of scope is the other thing that is looked for rather than read:
  // "what did we defer?" cuts across a table of any length.
  const reasonF = type.fields.find((x) => x.onlySetBack);
  const reasonOf = (r: EntityRecord) => { const v = reasonF ? String(r.values[reasonF.key] ?? "") : ""; return reasonF && v ? optionLabel(reasonF, v, type) : undefined; };
  const findable = isCatalogTarget(tax, type.key) || items.some((r) => !!reasonOf(r));
  // The threat level is worked out, not entered, so it is a column without a field.
  const threat = ratesThreat(type) ? thresholdsOf(study) : null;
  // The column choice is offered on every table that has columns to choose between. It
  // used to hang on the table's width (wider than 960px of columns), and the reader could
  // not see the rule: the stakeholder table had the button, the business-asset table beside
  // it did not, and "why?" was the only possible reaction. One rule everyone can see.
  const showTools = findable || allCols.length > 2;
  const clearAll = f.clearAll;
  const toggleGroup = (k: string) => setCollapsed((c) => {
    const n = new Set(c); n.has(k) ? n.delete(k) : n.add(k);
    setFolds(scope, n);        // coalesced; a burst of clicks writes once
    return n;
  });

  // Whether the pinned title column has anything sliding under it yet. Painting it
  // unconditionally would put a seam on every table, including the ones that fit.
  const body = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(false);

  // Bringing a record into view is done in two steps, because the row has to EXIST before
  // it can be scrolled to: first whatever hides it is undone - a filter that leaves it
  // out, a fold that holds it - and the row is opened; then, once React has drawn it, it
  // is scrolled to and marked for a moment so the eye lands on it among its neighbours.
  // The mark is state, not a class added by hand: the row's className is React's, and the
  // render that opens the row would write over anything put there from outside.
  const [arrived, setArrived] = useState<string | null>(null);
  const revealed = useRef<number>(0);
  const arriveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!reveal || !items.some((r) => r.id === reveal.id)) return;
    if (!shown.some((r) => r.id === reveal.id)) clearAll();
    const g = groups.find((gr) => gr.items.some((r) => r.id === reveal.id));
    if (g && groupField && collapsed.has(g.key)) toggleGroup(g.key);
    setExpanded(reveal.id);
  // The row is looked up by what the reveal names; the list states are read once, when it changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal]);
  useEffect(() => {
    if (!reveal || expanded !== reveal.id || revealed.current === reveal.n) return;
    const tr = body.current?.querySelector<HTMLElement>(`tr[data-id="${CSS.escape(reveal.id)}"]`);
    if (!tr) return;
    revealed.current = reveal.n;
    tr.focus({ preventScroll: true });
    tr.scrollIntoView({ block: "center", inline: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    setArrived(reveal.id);
    if (arriveTimer.current) clearTimeout(arriveTimer.current);
    arriveTimer.current = setTimeout(() => setArrived(null), 2400);
  });
  useEffect(() => () => { if (arriveTimer.current) clearTimeout(arriveTimer.current); }, []);

  const refTargets = (typeKey: string) => study.entities.filter((e) => e.type === typeKey);
  const missingReq = type.fields.find((f) => f.type === "ref" && f.required && refTargets(f.refType ?? "").length === 0);
  const targetLabel = missingReq ? missingReq.refType ? typeNameOf(tax, missingReq.refType) : "entity" : "";
  // Name BOTH ends. The field a reference sits in is usually named after the type it
  // points at, so "Create a Business Asset first — required by \u201cBusiness Asset\u201d" told the
  // reader the same word twice and left them to work out who was asking. The record they
  // are trying to make is the missing half, and the field is only worth naming where it
  // is called something else.
  const blockField = missingReq ? fieldLabel(missingReq, type) : "";
  // The German reading builds the sentence WITHOUT an article in front of the type name:
  // a template cannot know that "Geschäftswert" takes "einen" and "Anforderung" takes
  // "eine", and "braucht ein Geschäftswert" is what guessing produces.
  const addBlocked = !missingReq ? null
    : blockField === targetLabel
      ? tr("ui.entitysection.needs-first", "A {0} refers to a {1} — create one of those first.")
          .replace("{0}", typeLabel(type)).replace("{1}", targetLabel)
      : tr("ui.entitysection.needs-first-field", "A {0} refers to a {1} for \u201c{2}\u201d — create one of those first.")
          .replace("{0}", typeLabel(type)).replace("{1}", targetLabel).replace("{2}", blockField);

  /** One column head: the label, its state, and the press that changes it. */
  const sortableHead = (key: string, label: string) => {
    const on = f.sort?.key === key ? f.sort.dir : null;
    const next = !on ? tr("ui.entitysection.sort-asc", "Sort by {0}, lowest first")
      : on === "asc" ? tr("ui.entitysection.sort-desc", "Sort by {0}, highest first")
      : tr("ui.entitysection.sort-off", "Back to the order {0} was written in");
    return (
      <th key={key} className={"sortable" + (on ? " sorted " + on : "")}
        aria-sort={on === "asc" ? "ascending" : on === "desc" ? "descending" : "none"}
        title={next.replace("{0}", label)} onClick={() => f.toggleSort(key)}>
        {label}<span className="th-sort" aria-hidden="true">{on === "asc" ? "\u2191" : on === "desc" ? "\u2193" : "\u2195"}</span>
      </th>
    );
  };

  // Open a linked entity from ANOTHER workshop (or type) in the modal popup.
  const openEntity = (id: string) => { const r = study.entities.find((e) => e.id === id); if (r) setModal({ typeKey: r.type, record: r }); };

  return (
    <div className="panel ws-accent" style={{ ["--ws-color" as string]: color, marginBottom: 20 }}>
      <div className="panel-head">
        <h3>{typeLabelPlural(type)}</h3>
        <span className="badge" title={filtered ? `${shown.length} shown of ${items.length}` : undefined}>{filtered ? `${shown.length} / ${items.length}` : items.length}</span>
        <span className="spacer" />
        {headerExtra}
        {!hideAdd && (
          <button className="btn sm primary" disabled={!!addBlocked} title={addBlocked ?? undefined}
            onClick={() => setModal({ typeKey: type.key, record: null })}>
            <Icon.plus /> {typeLabel(type)}
          </button>
        )}
      </div>

      {/* Not `warn`: nothing has gone wrong. This is the order the method works in, said
          before the reader presses a button that would refuse them. */}
      {addBlocked && <div style={{ padding: "12px 16px 0" }}><div className="guide">{addBlocked}</div></div>}

      {showTools && <TableTools type={type} f={f} find={findable} columns={{
        fields: allCols, hidden: new Set(allCols.filter((c) => hiddenCols.has(c.key)).map((c) => c.key)),
        toggle: (key) => { const n = new Set(hiddenCols); n.has(key) ? n.delete(key) : n.add(key); setColumns(n); },
        showAll: () => setColumns(new Set()),
      }} />}

      <div className={"panel-body" + (pinned ? " pinned" : "")} ref={body}
        onScroll={() => setPinned((body.current?.scrollLeft ?? 0) > 0)}>
        {items.length === 0 ? (
          // An empty table used to state the absence and stop there. On a study somebody
          // has just created, that is every panel on the screen - the one moment where
          // the reader most needs to be told what the next act is. Where the button is
          // there, name it; where it is refused, the line above already says why.
          <div className="empty" style={{ padding: "28px 16px" }}>
            {hideAdd || addBlocked
              ? tr("ui.entitysection.none-yet", "None yet.")
              : tr("ui.entitysection.none-yet-add", "None yet — \u201c{0}\u201d above adds the first.")
                  .replace("{0}", typeLabel(type))}
          </div>
        ) : shown.length === 0 ? (
          <div className="empty" style={{ padding: "28px 16px" }}>
            {tr('ui.entitysection.nothing-matches', 'Nothing matches.')} <button className="btn ghost sm" onClick={clearAll}>{tr('ui.entitysection.clear-filters', 'Clear filters')}</button>
          </div>
        ) : (
          <table className="tbl" style={{ minWidth: NAME_MIN + cols.reduce((w, c) => w + widthOf(c), 0) + (threat ? THREAT_WIDTH : 0) }}>
            <colgroup>
              {/* No width: in a fixed layout the unsized column takes what the sized ones
                  leave, so the name grows with the window and there is no dead gutter. */}
              <col />
              {threat && <col style={{ width: THREAT_WIDTH }} />}
              {cols.map((c) => <col key={c.key} style={{ width: widthOf(c) }} />)}
            </colgroup>
            <thead>
              {/* A column head orders the table. Three steps - up, down, back to the order
                  the records were written in - and the head says which state it is in, so
                  a sorted table is never mistaken for the order somebody entered. */}
              <tr>
                {sortableHead(title, type.fields.find((f) => f.key === title)?.label ?? "Name")}
                {threat && <th>{tr("ui.threatmap.level", "Threat level")}</th>}
                {cols.map((c) => sortableHead(c.key, fieldLabel(c, type)))}
              </tr>
            </thead>
            {groups.map((g) => (
            <tbody key={g.key || "_"} className={groupField ? "grouped" : undefined}>
              {groupField && (
                <tr className="group-row" onClick={() => toggleGroup(g.key)}>
                  <th colSpan={cols.length + 1 + (threat ? 1 : 0)}>
                    <span className={"caret" + (collapsed.has(g.key) ? "" : " open")}><Icon.chevron /></span>
                    {g.key || <span className="hint">no {fieldLabel(groupField, type).toLowerCase()}</span>}
                    <span className="badge">{g.items.length}</span>
                  </th>
                </tr>
              )}
              {(groupField && collapsed.has(g.key) ? [] : g.items).map((r) => {
                const isOpen = expanded === r.id;
                return (
                  <Fragment key={r.id}>
                    <tr className={"row-clickable" + (isOpen ? " expanded" : "") + (draggableRows ? " row-drag" : "") + (arrived === r.id ? " row-revealed" : "")}
                      data-id={r.id} tabIndex={-1}
                      onClick={() => setExpanded(isOpen ? null : r.id)}>
                      <td>
                        <div className="name">
                          {draggableRows && <span className="drag-grip" draggable title={tr("ui.chain.drag", "Drag to a tactic")}
                            onDragStart={e => { e.dataTransfer.setData("text/plain", r.id); e.dataTransfer.effectAllowed = "move"; }}>⠿</span>}
                          <span className={"caret" + (isOpen ? " open" : "")}><Icon.chevron /></span>
                          {recordTitle(type, r)}
                        </div>
                        {longFields.map((x) => typeof r.values[x.key] === "string" && String(r.values[x.key]).trim()
                          ? <RichText key={x.key} className="desc" text={String(r.values[x.key])} clamp /> : null)}
                      </td>
                      {threat && <td><ThreatOf type={type} record={r} th={threat} /></td>}
                      {cols.map((c) => <td key={c.key}>{isRating(c) ? <Rating field={c} type={type} value={r.values[c.key] ?? null} /> : <FieldValueView field={c} type={type} value={r.values[c.key] ?? null} tax={tax} study={study} recordId={r.id}
                        onOpen={openEntity} toggleBlocked={setBackBlocked(tax, study, r)} reason={c.toggle ? reasonOf(r) : undefined}
                        onToggle={(f, next) => {
                          // Out of the perimeter is the direction with consequences: what
                          // cannot stand without this record goes too, and what would be
                          // left pointing at it has to be named. Coming back IN never
                          // conflicts with anything, so that stays one click. And where
                          // nothing hangs off the record - 28 of 62 in the sample study -
                          // the dialog would have nothing to say, so it does not appear.
                          const out = next === f.options?.[0];
                          const ch = out ? scopeChange(tax, study, r.id) : null;
                          if (ch && (ch.carried.length > 1 || ch.blocked.length || ch.weakened.length)) {
                            setScopeAsk(r);
                            return;
                          }
                          updateEntity(r.id, { ...r.values, [f.key]: next }, `${fieldLabel(f, type)}: ${optionLabel(f, next, type)}`);
                        }} />}</td>)}
                    </tr>
                    {isOpen && (
                      <tr className="detail-row">
                        <td colSpan={cols.length + 1 + (threat ? 1 : 0)}>
                          <EntityDetail type={type} record={r} tax={tax} study={study} color={color}
                            onEdit={() => setModal({ typeKey: type.key, record: r })}
                            onDelete={() => deleteEntity(r.id)} onOpenEntity={openEntity}
                            extra={renderDetailExtra ? renderDetailExtra(r) : null} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
            ))}
          </table>
        )}
      </div>

      {scopeAsk && <ScopeDialog record={scopeAsk} tax={tax} study={study} onClose={() => setScopeAsk(null)} />}
      {modal && <EntityModal type={getType(tax, modal.typeKey)!} tax={tax} study={study} record={modal.record} onClose={() => setModal(null)} />}
    </div>
  );
}

/** What disabling a record would do, shown before it is done.
 *
 *  Three lists, no prose: what is in use here (and therefore refuses), what goes with it,
 *  what stays with one reason fewer. Each entry is a box carrying the record, its type and
 *  the field it hangs on - a sentence would say the same and be read less carefully. */
function ScopeDialog({ record, tax, study, onClose }:
  { record: EntityRecord; tax: Taxonomy; study: Study; onClose: () => void }) {
  const setScope = useStore((s) => s.setScope);
  const change = scopeChange(tax, study, record.id);
  const inPlay = !isSetBack(tax, record);
  const typeOf = (r: EntityRecord) => typeNameOf(tax, r.type);
  const title = (r: EntityRecord) => { const t = getType(tax, r.type); return t ? recordTitle(t, r) : r.id; };
  useDismissOnEscape(true, onClose);

  const boxes = (items: { record: EntityRecord; note?: string }[], tone: string, cap = 10) => (
    <div className="dep-grid">
      {items.slice(0, cap).map((x, i) => (
        <div className={"dep " + tone} key={`${x.record.id}-${i}`}>
          <b>{title(x.record)}</b>
          <span>{typeOf(x.record)}{x.note ? ` · ${x.note}` : ""}</span>
        </div>
      ))}
      {items.length > cap && <div className={"dep " + tone + " more"}>{tn("ui.entitysection.n-more", items.length - cap, "+{0} more", "+{0} more")}</div>}
    </div>
  );

  const others = change.carried.filter((r) => r.id !== record.id);
  const blocked = change.blocked.map((b) => ({ record: b.record, note: b.field }));
  const weak = change.weakened.map((w) => ({ record: w.record,
    note: w.left === 0 ? `${w.field}: ${tr("ui.entitysection.none-left", "none left")}` : `${w.field}: ${tn("ui.entitysection.others", w.left, "{0} other", "{0} others")}` }));

  return (
    <Overlay onClose={onClose}>
      <div className="modal-lg scope-dlg" style={{ maxWidth: 620 }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-lg-head">
          <h3>{inPlay ? tr("ui.entitysection.disable", "Disable") : tr("ui.entitysection.enable", "Enable")} <span className="scope-name">{title(record)}</span></h3>
        </div>
        <div className="modal-lg-body">
          {!inPlay ? (
            <p className="scope-lead">{tr('ui.entitysection.counts-again-everywhere', 'Counts again everywhere.')}</p>
          ) : blocked.length ? (
            <>
              <p className="scope-lead warn">{tn("ui.entitysection.in-use-by", blocked.length, "Currently in use by {0} record", "Currently in use by {0} records")}</p>
              {boxes(blocked, "block")}
              {/* Standing in the way is a judgement about the perimeter, not a technical
                  impossibility - so it can be overruled, the way a delete can. What it
                  costs is said first: the ones in the way go too, and whatever stands in
                  THEIR way after that, or the same contradiction reappears one step out. */}
              {/* Says what the number on the button means, and nothing else. The count is
                  larger than the list above because taking those out can be refused in
                  turn, and that refusal is lifted with them. */}
              <p className="scope-lead">Taking it out anyway takes those {blocked.length} with it
                — {change.forced.length} records in all.</p>
            </>
          ) : (
            <>
              {others.length > 0 && (
                <>
                  <p className="scope-h">{tn("ui.entitysection.disabled-with-it", others.length, "Disabled with it ({0})", "Disabled with it ({0})")}</p>
                  {boxes(others.map((r) => ({ record: r })), "carry")}
                </>
              )}
              {weak.length > 0 && (
                <>
                  {/* Not "still used elsewhere": some of these lose their last link in the
                      field named and keep standing for another reason entirely. "Affected"
                      is what they have in common; the box says the rest. */}
                  <p className="scope-h">{tn("ui.entitysection.also-affected", weak.length, "Also affected ({0})", "Also affected ({0})")}</p>
                  {boxes(weak, "weak", 6)}
                </>
              )}
              {!others.length && !weak.length && <p className="scope-lead">{tr('ui.entitysection.nothing-else-is-affected', 'Nothing else is affected.')}</p>}
              {!change.possible && <p className="scope-lead warn">{tr('ui.entitysection.a-type-involved-has', 'A type involved has no switch in this taxonomy.')}</p>}
            </>
          )}
        </div>
        <div className="modal-lg-foot">
          <span className="spacer" />
          <button className="btn ghost sm" onClick={onClose}>{tr('ui.entitysection.cancel', 'Cancel')}</button>
          {inPlay && blocked.length > 0 && change.possible && (
            <button className="btn sm danger" onClick={() => {
              setScope(change.forced.map((r) => r.id), false,
                `Out of scope with ${change.forced.length - 1} dependent record${change.forced.length === 2 ? "" : "s"}, over ${blocked.length} in use`);
              onClose();
            }}>
              <Icon.ban /> Out of scope anyway ({change.forced.length})
            </button>
          )}
          {/* Not shown beside the override: a dead button next to a live one asks the reader
              to work out why one of them is grey. Where the refusal cannot be lifted at all -
              a type without a switch - it stays, disabled, because then there IS nothing else. */}
          {!(inPlay && blocked.length > 0 && change.possible) && (
          <button className={"btn sm " + (inPlay ? "danger" : "primary")}
            disabled={inPlay && (blocked.length > 0 || !change.possible)}
            onClick={() => {
              if (inPlay) setScope(change.carried.map((r) => r.id), false, others.length ? `${tn("ui.entitysection.disabledWith", others.length, "Disabled with {0} dependent record", "Disabled with {0} dependent records")}` : tr("ui.entitysection.log-disabled", "Disabled"));
              else setScope([record.id], true, tr("ui.entitysection.log-enabled", "Enabled"));
              onClose();
            }}>
            {/* The count is what WILL happen; with the action refused there is nothing to
                count, and a disabled button reading "Disable 4" reads like a threat. */}
            {inPlay ? <><Icon.ban /> {tr("ui.entitysection.disable", "Disable")}{others.length && !blocked.length ? ` ${change.carried.length}` : ""}</> : tr("ui.entitysection.enable", "Enable")}
          </button>
          )}
        </div>
      </div>
    </Overlay>
  );
}

// Deleting asks the same question as disabling and answers it destructively. The warning
// and the store read the SAME traversal (domain/scope.ts), so what is listed here is what
// will happen - a warning derived separately would eventually describe something else.
function DeleteDialog({ record, tax, study, onConfirm, onClose }:
  { record: EntityRecord; tax: Taxonomy; study: Study; onConfirm: () => void; onClose: () => void }) {
  const change = deleteChange(tax, study, record.id);
  const typeOf = (r: EntityRecord) => typeNameOf(tax, r.type);
  const title = (r: EntityRecord) => { const t = getType(tax, r.type); return t ? recordTitle(t, r) : r.id; };
  useDismissOnEscape(true, onClose);

  const boxes = (items: { record: EntityRecord; note?: string }[], tone: string, cap = 10) => (
    <div className="dep-grid">
      {items.slice(0, cap).map((x, i) => (
        <div className={"dep " + tone} key={`${x.record.id}-${i}`}>
          <b>{title(x.record)}</b>
          <span>{typeOf(x.record)}{x.note ? ` · ${x.note}` : ""}</span>
        </div>
      ))}
      {items.length > cap && <div className={"dep " + tone + " more"}>{tn("ui.entitysection.n-more", items.length - cap, "+{0} more", "+{0} more")}</div>}
    </div>
  );

  const others = change.removed.filter((r) => r.id !== record.id);
  const lost = [
    ...change.cleared.map((c) => ({ record: c.record, note: `${c.field}: emptied` })),
    ...change.shortened.map((c) => ({ record: c.record,
      note: c.left === 0 ? `${c.field}: none left` : `${c.field}: ${c.left} left` })),
  ];

  return (
    <Overlay onClose={onClose}>
      <div className="modal-lg scope-dlg" style={{ maxWidth: 620 }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-lg-head">
          <h3>{tr('ui.entitysection.delete', 'Delete')} <span className="scope-name">{title(record)}</span></h3>
        </div>
        <div className="modal-lg-body">
          {others.length > 0 ? (
            <>
              <p className="scope-lead warn">{tn("ui.entitysection.deleted-with-it", others.length, "Deleted with it ({0}) — this cannot be undone", "Deleted with it ({0}) — this cannot be undone")}</p>
              {boxes(others.map((r) => ({ record: r })), "block")}
            </>
          ) : (
            <p className="scope-lead">{tr('ui.entitysection.nothing-else-is-deleted', 'Nothing else is deleted.')}</p>
          )}
          {lost.length > 0 && (
            <>
              {/* These keep standing; what they lose is the link. The record will show
                  a "deleted" mark where the link was, so the gap is not silent. */}
              <p className="scope-h">{tn("ui.entitysection.loses-a-reference", lost.length, "Loses a reference to it ({0})", "Loses a reference to it ({0})")}</p>
              {boxes(lost, "weak", 6)}
            </>
          )}
          {!others.length && !lost.length && <p className="scope-lead">{tr('ui.entitysection.nothing-else-is-affected', 'Nothing else is affected.')}</p>}
          <p className="scope-lead">{tr('ui.entitysection.to-keep-the-record', 'To keep the record and its judgement out of the figures, disable it instead.')}</p>
        </div>
        <div className="modal-lg-foot">
          <span className="spacer" />
          <button className="btn ghost sm" onClick={onClose}>{tr('ui.entitysection.cancel', 'Cancel')}</button>
          <button className="btn sm danger" onClick={() => { onConfirm(); onClose(); }}>
            <Icon.trash /> Delete{others.length ? ` ${change.removed.length}` : ""}
          </button>
        </div>
      </div>
    </Overlay>
  );
}

// Inline expandable detail. Linked entities (refs + referenced-by) are
// clickable → open in the popup (used to reach items from other workshops).
function EntityDetail({ type, record, tax, study, color, onEdit, onDelete, onOpenEntity, extra }: {
  type: EntityTypeDef; record: EntityRecord; tax: Taxonomy; study: Study; color: string;
  onEdit: () => void; onDelete: () => void; onOpenEntity: (id: string) => void; extra?: ReactNode;
}) {
  const [histOpen, setHistOpen] = useState(false);
  const [delAsk, setDelAsk] = useState(false);
  const [openRels, setOpenRels] = useState<Set<string>>(new Set());
  const title = titleField(type);
  // The switch is not listed among the values: it has a button of its own two lines above,
  // and as a field it reads "In scope —" on every record that was never touched, which is
  // a row of nothing wherever the eye goes.
  const toggleKey = toggleStates(type)?.field.key;
  const scalarFields = type.fields.filter((f) => f.key !== title && f.key !== toggleKey
    && f.type !== "textarea" && f.type !== "ref" && f.type !== "multiref");
  const scaleFields = scalarFields.filter((f) => f.type === "scale");
  const otherScalars = scalarFields.filter((f) => f.type !== "scale");
  const relFields = refFields(type);
  const descFields = type.fields.filter((f) => f.type === "textarea");

  const linkChip = (id: string) => {
    const r = study.entities.find((e) => e.id === id);
    const t = r && getType(tax, r.type);
    return (
      <button className="chip link" key={id} onClick={() => onOpenEntity(id)} title={tr('ui.entitysection.open', 'Open')}>
        {r && t ? recordTitle(t, r) : "—"}
      </button>
    );
  };

  // What points at this record, grouped by WHO points and THROUGH WHICH relation. An
  // asset a hundred requirements name is a wall of chips as one flat list; as "Requirements
  // - applies to (93)" it is a sentence, and the hundred are one press away.
  const backGroups = new Map<string, { type: EntityTypeDef; rel: string; ids: string[] }>();
  for (const e of study.entities) {
    const et = getType(tax, e.type);
    if (!et || e.id === record.id) continue;
    for (const f of refFields(et)) {
      const v = e.values[f.key];
      const ids = f.type === "multiref" ? (Array.isArray(v) ? (v as string[]) : []) : v ? [v as string] : [];
      if (!ids.includes(record.id)) continue;
      const rel = fieldRelation(f, et);
      const key = `${et.key}::${rel}`;
      const g = backGroups.get(key);
      if (g) g.ids.push(e.id);
      else backGroups.set(key, { type: et, rel, ids: [e.id] });
    }
  }
  const incoming = [...backGroups.values()].sort((a, b) => b.ids.length - a.ids.length);

  return (
    <div className="detail">
      <div className="detail-actions">
        <span className="d-sub" style={{ margin: 0, flex: 1 }}>{tr('ui.entitysection.details', 'Details')}</span>
        <button className="btn sm" style={{ background: `color-mix(in oklch, ${color} 20%, transparent)`, borderColor: `color-mix(in oklch, ${color} 45%, transparent)`, color: "var(--fg)" }} onClick={onEdit}><Icon.edit /> {tr('ui.entitysection.edit', 'Edit')}</button>
        {/* No second door into the perimeter. Scope is one state with one rule, and the
            switch in the table carries it - including the dialog, when something hangs on
            the record. A button here would be the same field with a different name and a
            different rule, which is what it had become. */}
        <button className="btn sm danger" onClick={() => setDelAsk(true)}><Icon.trash /> {tr('ui.entitysection.delete', 'Delete')}</button>
      </div>
      {delAsk && <DeleteDialog record={record} tax={tax} study={study}
        onConfirm={onDelete} onClose={() => setDelAsk(false)} />}
      {record.source && <div className="ent-source" style={{ marginBottom: 8 }} title={tr('ui.entitysection.extracted-from-this-source', 'Extracted from this source')}><Icon.doc /> {record.source}</div>}
      {descFields.map((f) => {
        const v = record.values[f.key];
        if (typeof v !== "string" || !v.trim()) return null;
        const text = <RichText className="d-desc" text={v} />;
        // A second long text says which one it is; the first is the description.
        return f === descFields[0] && descFields.length === 1 && f.key === "description" ? <div key={f.key}>{text}</div>
          : <div className="long-field" key={f.key}><span className="d-k">{fieldLabel(f, type)}</span>{text}</div>;
      })}
      {extra && <div className="detail-extra">{extra}</div>}
      {scaleFields.length > 0 && (
        <div className="d-scales">
          {scaleFields.map((f) => {
            const v = record.values[f.key];
            return (
              <div className="d-scale-row" key={f.key}>
                <span className="d-k">{fieldLabel(f, type)}</span>
                {typeof v === "number"
                  ? <ScaleBars value={v} max={scaleMax(f)} label={scaleLabel(f, v, type)} positive={f.polarity === "positive"} />
                  : <span className="hint">—</span>}
              </div>
            );
          })}
          {ratesThreat(type) && (
            <div className="d-scale-row">
              <span className="d-k">{tr("ui.threatmap.level", "Threat level")}</span>
              <ThreatOf type={type} record={record} th={thresholdsOf(study)} />
            </div>
          )}
        </div>
      )}
      <div className="detail-grid">
        {otherScalars.filter((f) => !f.onlySetBack || isSetBackIn(type, record)).map((f) => (
          <div className="d-item" key={f.key}>
            <span className="d-k">{fieldLabel(f, type)}</span>
            <div className="d-v"><FieldValueView field={f} type={type} value={record.values[f.key] ?? null} tax={tax} study={study} recordId={record.id} /></div>
          </div>
        ))}
        {relFields.map((f) => {
          const v = record.values[f.key];
          const ids = f.type === "multiref" ? (Array.isArray(v) ? (v as string[]) : []) : v ? [v as string] : [];
          return (
            <div className="d-item" key={f.key}>
              <span className="d-k">{fieldLabel(f, type)}</span>
              <div className="d-v multi">{ids.length ? ids.map(linkChip) : <span className="hint">—</span>}</div>
            </div>
          );
        })}
      </div>
      {incoming.length > 0 && (
        <div className="detail-rels">
          <span className="d-sub">{tr('ui.entitysection.referenced-by', 'Referenced by')}</span>
          {incoming.map((g) => {
            const key = `${g.type.key}::${g.rel}`;
            const all = openRels.has(key);
            const shown = all ? g.ids : g.ids.slice(0, BACKREF_PREVIEW);
            return (
              <div className="d-rel-group" key={key}>
                <div className="d-rel-head">
                  <span className="d-rel-what">{g.ids.length === 1 ? typeLabel(g.type) : typeLabelPlural(g.type)}</span>
                  <span className="d-rel-how">{g.rel} &rarr;</span>
                  <span className="badge">{g.ids.length}</span>
                </div>
                <div className="multi">
                  {shown.map(linkChip)}
                  {g.ids.length > shown.length && (
                    <button type="button" className="chip more"
                      onClick={() => setOpenRels((o) => { const n = new Set(o); n.add(key); return n; })}>
                      +{g.ids.length - shown.length} more
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {(() => {
        const hist = entryOf(study.log, record.id);
        return hist.length > 0 && (
          <button className="hist-btn" onClick={() => setHistOpen(true)}>
            <span className="d-sub" style={{ margin: 0 }}>{tr('ui.entitysection.change-history', 'Change history')}</span>
            <span className="hist-count">{hist.length}</span>
            <IntegrityBadge study={study} entityId={record.id} />
            <span className="hist-view">{tr('ui.entitysection.view', 'View →')}</span>
          </button>
        );
      })()}
      {histOpen && <ChangeHistoryModal tax={tax} study={study} record={record} onClose={() => setHistOpen(false)} />}
      <div className="detail-meta mono">{tr("ui.detail.updated", "Updated")} {new Date(record.updatedAt).toLocaleString()}</div>
    </div>
  );
}
