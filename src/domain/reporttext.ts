// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Keeping what somebody wrote apart from what the report writes.
//
// The report is composed as Markdown, and the HTML report is made from that Markdown. Text
// out of a study - which may have come from an imported file - must not take part in it:
// a name holding `|` ends a table cell, a line `# x` opens a heading, and a line `<img …>`
// used to arrive in the HTML report as live markup.
//
// So the study is VEILED once, before anything is composed: in every text of the study and
// of its taxonomy each character that means something is replaced by a control character
// that means nothing. What is left of those characters in the composed report was written
// by the report itself. The stand-ins become text again at the very end, escaped for the
// format it ends in. One place, so an output added later cannot forget to escape.
import type { EntityRecord, FieldDef, FieldValue, Study, Taxonomy } from "./types";
import { getType } from "./taxonomy";
import { escapeHtml, escapeMarkdown } from "./richtext";

/** Opens a line of markup the report generated. Only such a line is passed through. */
const RAW = "\u0001";
/** Precedes the step of a scale, "(3/4)", so that a value ending like one is not drawn as one. */
export const LEVEL = "\u0002";

const MEANT = ["\n", "\\", "*", "`", "[", "]", "|", "<", "~", "_", "\""];
const STAND = MEANT.map((_, i) => String.fromCharCode(0x0e + i));
const STANDS = /[\u000e-\u0018]/g;
const back = (s: string): string => s.replace(STANDS, (c) => MEANT[c.charCodeAt(0) - 0x0e]);

/** Control characters have no place in a text, and the marks above are control characters. */
// eslint-disable-next-line no-control-regex
const strip = (s: string): string => String(s ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "");
export const veil = (s: string): string => strip(s).replace(/[\n\\*`[\]|<~_"]/g, (c) => STAND[MEANT.indexOf(c)]);

/** The text as it was written, for the one reader that formats it: the rich-text parser. */
export const unveil = back;

export const raw = (html: string): string => RAW + html.replace(/\n/g, " ");
export const rawOf = (line: string): string | null => (line.startsWith(RAW) ? line.slice(1) : null);

/** The stand-ins as text of an HTML document. */
export const unveilHtml = (html: string): string => html.replace(STANDS, (c) => { const m = back(c); return m === "\n" ? " " : escapeHtml(m); });

/** ...and of a Markdown document, whose generated lines are HTML. Whether `_` or `\\` means
 *  anything depends on the characters beside it, so each is escaped with those in view. */
export const unveilMarkdown = (md: string): string => md.split("\n").map((line) => {
  const html = rawOf(line);
  if (html !== null) return unveilHtml(html);
  return line.split(LEVEL).join("").replace(STANDS, (c, at: number, all: string) => {
    const m = back(c), before = back(all[at - 1] ?? ""), after = back(all[at + 1] ?? "");
    return m === "\n" ? " " : m === "\"" ? m : escapeMarkdown(m, before, after);
  });
}).join("\n");

const veilValue = (f: FieldDef | undefined, v: FieldValue): FieldValue => {
  const w = f && (f.type === "ref" || f.type === "multiref") ? strip : veil;   // an id has to match
  return typeof v === "string" ? w(v) : Array.isArray(v) ? v.map((x) => (typeof x === "string" ? w(x) : x)) : v;
};
const some = (s: string | undefined): string | undefined => (typeof s === "string" ? veil(s) : s);

/** The study and its taxonomy with every text veiled. Keys and ids stay what they are. */
export function veiled(tax: Taxonomy, study: Study): { tax: Taxonomy; study: Study } {
  const src = tax.vocabularySource;
  return {
    tax: {
      ...tax, name: veil(tax.name), description: some(tax.description),
      ...(src ? { vocabularySource: { ...src, name: veil(src.name), version: some(src.version) } } : {}),
      groups: tax.groups.map((g) => ({ ...g, label: veil(g.label), short: some(g.short), description: some(g.description) })),
      entityTypes: tax.entityTypes.map((t) => ({
        ...t, label: veil(t.label), labelPlural: veil(t.labelPlural),
        fields: t.fields.map((f) => ({
          ...f, label: veil(f.label), help: some(f.help), relation: some(f.relation),
          ...(f.options ? { options: f.options.map(veil) } : {}),
          ...(f.optionLabels ? { optionLabels: f.optionLabels.map(veil) } : {}),
          ...(f.scaleLabels ? { scaleLabels: f.scaleLabels.map(veil) } : {}),
        })),
      })),
    },
    study: {
      ...study, name: veil(study.name), organization: veil(study.organization ?? ""), scope: veil(study.scope ?? ""), sector: some(study.sector),
      entities: study.entities.map((e): EntityRecord => {
        const fields = new Map((getType(tax, e.type)?.fields ?? []).map((f) => [f.key, f]));
        return { ...e, source: some(e.source),
          values: Object.fromEntries(Object.entries(e.values).map(([k, v]) => [k, veilValue(fields.get(k), v)])) };
      }),
      ...(study.log ? { log: study.log.map((x) => ({ ...x, ts: veil(String(x.ts ?? "")), editor: veil(String(x.editor ?? "")), title: veil(String(x.title ?? "")), comment: some(x.comment) })) } : {}),
    },
  };
}
