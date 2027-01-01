// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// A long text drawn with its paragraphs, lists and emphasis. What the marks mean is said in
// domain/richtext.ts; here the tree becomes elements, and the text goes in as text.
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { t as tr } from "../domain/i18n";
import { parseRichText, type Line } from "../domain/richtext";

const line = (l: Line): ReactNode[] => l.map((x, i) =>
  (x.t === "text" ? x.v : x.t === "b" ? <strong key={i}>{line(x.c)}</strong> : <em key={i}>{line(x.c)}</em>));
const lines = (ls: Line[]): ReactNode[] => ls.map((l, i) => <span key={i}>{i > 0 && <br />}{line(l)}</span>);

export function RichText({ text, className, clamp }: {
  text: string; className?: string;
  /** Show about four lines, and the rest on a press. */
  clamp?: boolean;
}) {
  const blocks = useMemo(() => parseRichText(text), [text]);
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [over, setOver] = useState(false);
  // Whether anything is cut off depends on the width, so it is measured, and again when the
  // width changes. A short single line cannot be cut off and is not watched: a catalogue
  // puts a thousand of these in one table.
  const watch = !!clamp && !open && (text.length > 60 || text.includes("\n"));
  useLayoutEffect(() => {
    const el = box.current;
    if (!watch || !el) return;
    const measure = () => setOver(el.scrollHeight > el.clientHeight + 2);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [watch, text]);

  const body = blocks.map((b, i) =>
    b.t === "p" ? <p key={i}>{lines(b.lines)}</p>
      : b.t === "ul" ? <ul key={i}>{b.items.map((it, k) => <li key={k}>{lines(it)}</li>)}</ul>
        : <ol key={i} start={b.start}>{b.items.map((it, k) => <li key={k}>{lines(it)}</li>)}</ol>);
  const cls = "rich" + (className ? " " + className : "");
  if (!clamp) return <div className={cls}>{body}</div>;
  return (
    <div className={cls}>
      <div ref={box} className={"rich-clamp" + (open ? " open" : over ? " over" : "")}>{body}</div>
      {(open || (watch && over)) && (
        <button type="button" className="rich-more" aria-expanded={open}
          onClick={(e) => { e.stopPropagation(); setOpen(!open); }}>
          {open ? tr("ui.richtext.less", "less") : tr("ui.richtext.more", "more")}
        </button>
      )}
    </div>
  );
}
