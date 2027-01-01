// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// The small format of the long text fields: paragraphs, line breaks, lists, bold, italic.
//
//     blank line   a new paragraph          - text    a bullet
//     line break   a line break             1. text   a numbered item
//     **bold**     *italic*                 \* \- \\  the character itself
//
// Everything else is literal: no headings, tables, links or HTML, and no emphasis by
// underscore, because identifiers carry underscores. The stored text is never changed; this
// only says how it is read. The parser returns a tree, and what draws it - React elements,
// the HTML report, the Markdown report - puts the text in as text.

export type Inline = { t: "text"; v: string } | { t: "b" | "i"; c: Inline[] };
/** One line of text; a paragraph or an item holds several where the author broke the line. */
export type Line = Inline[];
export type Block =
  | { t: "p"; lines: Line[] }
  | { t: "ul"; items: Line[][] }
  | { t: "ol"; start: number; items: Line[][] };

const BULLET = /^\s*-\s+(\S.*)$/;
const NUMBER = /^\s*(\d{1,3})\.\s+(\S.*)$/;
const WORD = /[\p{L}\p{N}]/u;
const PUNCTUATION = /[!-/:-@[-`{-~]/;

/** Where the emphasis opened at `from` closes, or -1. The marks have to hug the text, and a
 *  mark between two word characters is one of its characters: `2*3*4` stays a product. */
function closing(s: string, from: number, mark: "*" | "**"): number {
  const n = mark.length, first = s[from + n];
  if (!first || /\s/.test(first) || (from > 0 && WORD.test(s[from - 1]))) return -1;
  let inner = false;      // a bold opened inside this italic and still open
  for (let i = from + n; i < s.length; i++) {
    if (s[i] === "\\") { i++; continue; }
    if (s[i] !== "*") continue;
    let run = 1;
    while (s[i + run] === "*") run++;
    // A run of three closes a bold and an italic, the inner one first.
    if ((run === n || run === 3) && i > from + n && !/\s/.test(s[i - 1])) {
      const at = run < 3 ? i : n === 2 ? i + 1 : inner ? i + 2 : i;
      if (!s[at + n] || !WORD.test(s[at + n])) return at;
    }
    if (run === 2) inner = !inner;
    i += run - 1;
  }
  return -1;
}

function parseLine(s: string): Line {
  const out: Line = [];
  let buf = "";
  const flush = () => { if (buf) { out.push({ t: "text", v: buf }); buf = ""; } };
  for (let i = 0; i < s.length;) {
    if (s[i] === "\\" && /[*\\-]/.test(s[i + 1] ?? "")) { buf += s[i + 1]; i += 2; continue; }
    if (s[i] === "*") {
      const mark = s[i + 1] === "*" ? "**" : "*";
      const end = closing(s, i, mark);
      if (end > 0) {
        flush();
        out.push({ t: mark === "**" ? "b" : "i", c: parseLine(s.slice(i + mark.length, end)) });
        i = end + mark.length;
        continue;
      }
      // Not an opening: the whole run is literal, so `****` is not read a second time.
      while (s[i] === "*") { buf += "*"; i++; }
      continue;
    }
    buf += s[i++];
  }
  flush();
  return out;
}

export function parseRichText(text: string): Block[] {
  const out: Block[] = [];
  // `open` says whether the last block still takes lines. A blank line ends a paragraph;
  // items of the same kind on both sides of one stay one list.
  let open = false;
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (!raw.trim()) { open = false; continue; }
    const last = out[out.length - 1];
    const b = BULLET.exec(raw), n = b ? null : NUMBER.exec(raw);
    if (b) {
      const item = [parseLine(b[1].trimEnd())];
      if (last?.t === "ul") last.items.push(item); else out.push({ t: "ul", items: [item] });
    } else if (n) {
      const item = [parseLine(n[2].trimEnd())];
      if (last?.t === "ol") last.items.push(item); else out.push({ t: "ol", start: Number(n[1]), items: [item] });
    } else if (open && last?.t === "p") last.lines.push(parseLine(raw.trim()));
    // An indented line under an item belongs to it; one at the margin starts a paragraph.
    else if (open && last && last.t !== "p" && /^\s/.test(raw)) last.items[last.items.length - 1].push(parseLine(raw.trim()));
    else out.push({ t: "p", lines: [parseLine(raw.trim())] });
    open = true;
  }
  return out;
}

// ── As HTML ─────────────────────────────────────────────────────────────────

export const escapeHtml = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const lineHtml = (l: Line): string => l.map((x) =>
  (x.t === "text" ? escapeHtml(x.v) : x.t === "b" ? `<strong>${lineHtml(x.c)}</strong>` : `<em>${lineHtml(x.c)}</em>`)).join("");
const linesHtml = (ls: Line[]): string => ls.map(lineHtml).join("<br>");

/** Escaped HTML on one line, the only markup in it being what the format has. */
export const richTextHtml = (text: string): string => parseRichText(text).map((b) =>
  (b.t === "p" ? `<p>${linesHtml(b.lines)}</p>`
    : `<${b.t}${b.t === "ol" && b.start !== 1 ? ` start="${b.start}"` : ""}>${b.items.map((i) => `<li>${linesHtml(i)}</li>`).join("")}</${b.t}>`)).join("");

// ── As Markdown ─────────────────────────────────────────────────────────────

/** Text a Markdown reader takes literally. `before` and `after` are what it is set between. */
export const escapeMarkdown = (s: string, before = "", after = ""): string =>
  s.replace(/[\\*`[\]<|~_]/g, (c, at: number) => {
    const prev = s[at - 1] ?? before, next = s[at + 1] ?? after;
    // A backslash escapes only before punctuation - in a path it stands for itself - and an
    // underscore inside a word is no emphasis: `asset_id` stays readable.
    if (c === "\\" && next && !PUNCTUATION.test(next)) return c;
    if (c === "_" && WORD.test(prev) && WORD.test(next)) return c;
    return "\\" + c;
  });

/** ...and at the start of a line, where a few more characters mean something. */
const escapeStart = (s: string): string => s
  .replace(/^(#{1,6}(?=\s|$)|>|[-+](?=\s|$)|-{2,}|=+(?=\s*$))/, "\\$1")
  .replace(/^(\d+)([.)])(?=\s|$)/, "$1\\$2");

const lineMd = (l: Line): string => l.map((x) =>
  (x.t === "text" ? escapeMarkdown(x.v) : x.t === "b" ? `**${lineMd(x.c)}**` : `*${lineMd(x.c)}*`)).join("");
const linesMd = (ls: Line[], indent = ""): string =>
  ls.map((l, i) => (i ? indent : "") + escapeStart(lineMd(l))).join("  \n");

/** Bullets are written with `*`: the report lists a record's fields with `-` right below,
 *  and the two would otherwise be read as one list. */
export const richTextMarkdown = (text: string): string => parseRichText(text).map((b) =>
  (b.t === "p" ? linesMd(b.lines)
    : b.t === "ul" ? b.items.map((i) => `* ${linesMd(i, "  ")}`).join("\n")
      : b.items.map((i, k) => { const no = `${b.start + k}. `; return no + linesMd(i, " ".repeat(no.length)); }).join("\n"))).join("\n\n");
