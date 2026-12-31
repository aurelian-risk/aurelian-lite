// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Dependency-free UI primitives (icons, dialog, scale, multi-select).
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { t as tr, getLanguage, onLanguageChange } from "../domain/i18n";
import { scaleColor } from "../domain/viz";

const P = (d: string) => (
  <svg className="inline-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
export const Icon = {
  plus: () => P("M12 5v14M5 12h14"),
  trash: () => (
    <svg className="inline-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></svg>
  ),
  edit: () => P("M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"),
  close: () => P("M6 6l12 12M18 6L6 18"),
  download: () => P("M12 3v12m0 0l-4-4m4 4l4-4M5 21h14"),
  upload: () => P("M12 21V9m0 0l-4 4m4-4l4 4M5 3h14"),
  graph: () => (
    <svg className="inline-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="5" cy="6" r="2" /><circle cx="19" cy="6" r="2" /><circle cx="12" cy="18" r="2" />
      <path d="M6.7 7.3 10.6 16M17.3 7.3 13.4 16" /></svg>
  ),
  schema: () => (
    <svg className="inline-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
      <path d="M10 6.5h4a3 3 0 0 1 3 3V14" /></svg>
  ),
  chevron: () => P("M9 6l6 6-6 6"),
  globe: () => (
    <svg className="inline-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18" /></svg>
  ),
  spark: () => P("M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"),
  doc: () => (
    <svg className="inline-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 2h8l4 4v16H6z" /><path d="M14 2v4h4" /></svg>
  ),
  copy: () => (
    <svg className="inline-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
  ),
  check: () => P("M20 6L9 17l-5-5"),
  /** A circle with a bar through it: not gone, not in play. */
  ban: () => P("M12 3a9 9 0 100 18 9 9 0 000-18zM5.6 5.6l12.8 12.8"),
  canvas: () => (
    <svg className="inline-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="7" height="5" rx="1.5" /><rect x="14" y="15" width="7" height="5" rx="1.5" />
      <path d="M6.5 9v3a2 2 0 0 0 2 2h9" /></svg>
  ),
  search: () => (
    <svg className="inline-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.6-3.6" /></svg>
  ),
};

export function Dialog({
  title, subtitle, children, onClose, wide,
}: { title: string; subtitle?: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="dialog" style={wide ? { maxWidth: 720 } : undefined} onMouseDown={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "start" }}>
          <div style={{ flex: 1 }}>
            <h2>{title}</h2>
            {subtitle && <div className="dialog-sub">{subtitle}</div>}
          </div>
          <button className="btn ghost sm" onClick={onClose} aria-label={tr('ui.ui.close', 'Close')}><Icon.close /></button>
        </div>
        {children}
      </div>
    </div>
  );
}


export function ScaleInput({
  value, max, onChange, label,
}: { value: number | null; max: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="multi">
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" className={"btn sm" + (n === value ? " primary" : "")}
          onClick={() => onChange(n)}>{n}</button>
      ))}
      <span className="hint">{label}</span>
    </div>
  );
}

export function ScaleBadge({ value, max, label, positive }: { value: number; max: number; label: string; positive?: boolean }) {
  const color = scaleColor(value, max, positive);
  return (
    <span className="badge" title={label}>
      <span className="scale">
        {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
          <i key={n} className={n <= value ? "on" : ""} style={{ ["--sev" as string]: color }} />
        ))}
      </span>
      {label}
    </span>
  );
}

// Horizontal track-and-fill bar for a scale value (the "treatment roadmap" format
// from the viz demo): length encodes the value, colour follows the polarity ramp.
// Used in the expanded detail view so the same indicator isn't shown twice as the
// row's horizontal badge.
export function ScaleBars({ value, max, label, positive }: { value: number; max: number; label: string; positive?: boolean }) {
  const color = scaleColor(value, max, positive);
  return (
    <span className="scalebars-wrap" title={label}>
      <span className="hbar"><span className="hbar-fill" style={{ width: `${(value / max) * 100}%`, background: color }} /></span>
      <span className="scalebars-lbl">{label}</span>
    </span>
  );
}

// Render a flat option list as <optgroup>s, preserving first-seen group order.
function groupOptions(opts: { id: string; label: string; group?: string }[]) {
  const order: string[] = [];
  const by = new Map<string, { id: string; label: string }[]>();
  for (const o of opts) {
    const g = o.group ?? "";
    if (!by.has(g)) { by.set(g, []); order.push(g); }
    by.get(g)!.push(o);
  }
  return order.map((g) =>
    g ? <optgroup key={g} label={g}>{by.get(g)!.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</optgroup>
      : by.get(g)!.map((o) => <option key={o.id} value={o.id}>{o.label}</option>),
  );
}

/** The value the action entry carries. Not a record id, so it cannot collide with one. */
const ADD_NEW = "__multiselect_action__";

/** Escape closes it, and the backdrop is inert to the keyboard.
 *
 *  Every drop-down here lays a full-screen catcher over the page so a click anywhere
 *  dismisses it. A catcher takes clicks and nothing else: with no key handler the menu
 *  survives Escape, and a reader who reaches for the habitual way out finds the page
 *  apparently frozen - and, in a test, a later interaction failing somewhere unrelated.
 *  One hook, used by every one of them, so the habit does not have to be remembered. */
export function useDismissOnEscape(open: boolean, close: () => void): void {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, close]);
}

/** The language currently being read, as a value React knows how to watch.
 *
 *  Two callers, and they want different things from it. The shell calls it so that
 *  choosing a language redraws the tree at all — nothing here is wrapped in `memo`, so one
 *  render at the root reaches every string. A component calls it to put the language in a
 *  `useMemo` dependency list, where it belongs: a value computed FROM words changes when
 *  the words do, and a cache keyed on the record alone would hold yesterday's language.
 *
 *  It lives here rather than beside `t()` because src/domain knows nothing of React, and
 *  is bundled by tests that would then pull React in behind it.
 *
 *  `getLanguage` serves as the server snapshot too: this product has no server, and a
 *  hook that throws when one is imagined is a hook that fails in the next harness. */
export function useLanguage(): string {
  return useSyncExternalStore(onLanguageChange, getLanguage, getLanguage);
}

/** The backdrop every dialog here shares. It used to take the click and ignore the key:
 *  ten dialogs swallowed Escape, while the three menus beside them closed on it. The
 *  dismissal belongs to the backdrop, not to each dialog's own copy of it. */
export function Overlay({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useDismissOnEscape(true, onClose);
  // Through a portal, because `fixed` does not mean the window. An ancestor carrying
  // transform, filter or backdrop-filter becomes the containing block for its fixed
  // descendants, and this overlay is rendered inside a panel that has one — `.panel`
  // animates in with `rise`, which is a transform.
  //
  // Measured here, deleting a record in the first register: the overlay came out 958x1060
  // at (293, 309) in a 1280x900 window instead of covering it, and the dialog inside it
  // ended 185px below the fold. Reported as "the dialog is cut off"; it is not clipped,
  // it is placed against the panel. The five other modals in this tree already portal.
  return createPortal(<div className="overlay" onMouseDown={onClose}>{children}</div>, document.body);
}

export function MultiSelect({
  options, selected, onChange, placeholder = "add …", emptyHint, onClickChip, renderChipExtra, chipClass, action,
}: {
  options: { id: string; label: string; group?: string }[];
  selected: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  emptyHint?: string;
  /** When set, the chip label becomes a button that opens the referenced entity. */
  onClickChip?: (id: string) => void;
  /** Optional extra content rendered inside each chip (e.g. a status mini-bar). */
  renderChipExtra?: (id: string) => import("react").ReactNode;
  /** An extra class for a chip, for a state the chip's ground should show (e.g. hatched). */
  chipClass?: (id: string) => string;
  /** One more entry at the foot of the list, for what is NOT in it yet - a catalogue to
   *  choose from, say. Belongs here rather than beside the control: the list is where
   *  someone looks for a thing, so it is where "not there? get one" has to be. */
  action?: { label: string; onPick: () => void };
}) {
  const avail = options.filter((o) => !selected.includes(o.id));
  const labelOf = (id: string) => options.find((o) => o.id === id)?.label ?? "(?)";
  return (
    <div className="multi">
      {selected.map((id) => (
        <span className={"chip" + (onClickChip ? " clickable" : "") + (chipClass?.(id) ? " " + chipClass(id) : "")} key={id}
          role={onClickChip ? "button" : undefined} tabIndex={onClickChip ? 0 : undefined}
          title={onClickChip ? tr("ui.ui.open", "Open") : undefined}
          onClick={onClickChip ? () => onClickChip(id) : undefined}
          onKeyDown={onClickChip ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClickChip(id); } } : undefined}>
          <span className="chip-lbl">{labelOf(id)}</span>
          {renderChipExtra?.(id)}
          <button type="button" onClick={(e) => { e.stopPropagation(); onChange(selected.filter((x) => x !== id)); }} aria-label="remove">×</button>
        </span>
      ))}
      {options.length === 0 && !action ? (
        <span className="hint">{emptyHint ?? "no options"}</span>
      ) : (
        <select value="" style={{ width: "auto", minWidth: 160 }}
          onChange={(e) => {
            const v = e.target.value;
            if (!v) return;
            if (v === ADD_NEW) action?.onPick();
            else onChange([...selected, v]);
          }}>
          <option value="">{placeholder}</option>
          {avail.some((o) => o.group) ? groupOptions(avail) : avail.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          {action && avail.length > 0 && <option disabled>──────────</option>}
          {action && <option value={ADD_NEW}>{action.label}</option>}
        </select>
      )}
    </div>
  );
}

// Keep the popup in its trigger's DOM subtree for keyboard order and outside-click
// handling. The browser's top layer escapes short, overflow-clipped table panels.
export function AnchoredMenu({ children, className = "menu-pop", width }: {
  children: ReactNode; className?: string; width?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const menu = ref.current;
    const trigger = menu?.parentElement?.querySelector(":scope > button");
    if (!menu || !trigger || !menu.showPopover) return;
    menu.popover = "manual";
    menu.showPopover();
    const place = () => {
      const r = trigger.getBoundingClientRect();
      const available = window.innerHeight - r.bottom - 16;
      const up = available < Math.min(280, menu.scrollHeight) && r.top > available;
      const x = className.startsWith("facet-pop") ? r.left : r.right - menu.offsetWidth;
      menu.style.left = Math.max(8, Math.min(x, window.innerWidth - menu.offsetWidth - 8)) + "px";
      menu.style.maxHeight = Math.max(80, Math.min(400, up ? r.top - 16 : available)) + "px";
      menu.style.top = Math.max(8, Math.min(up ? r.top - menu.offsetHeight - 6 : r.bottom + 6,
        window.innerHeight - menu.offsetHeight - 8)) + "px";
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(trigger);
    observer.observe(menu);
    window.addEventListener("resize", place);
    document.addEventListener("scroll", place, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
      if (menu.matches(":popover-open")) menu.hidePopover();
    };
  }, [className]);
  return <div ref={ref} className={className} style={{ width }}>{children}</div>;
}
