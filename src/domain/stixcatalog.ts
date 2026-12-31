// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// A set of controls published as STIX, read as a catalogue.
//
// Some publishers issue their mitigations as STIX and as nothing else. Read as threat
// intelligence each becomes a measure; read as a catalogue each is a requirement a measure
// can fulfil. The result is the catalogue shape every other import produces, so the same
// code writes the record and the same rule - framework and reference - recognises one the
// study already holds, whichever format it came in.
//
// STIX has no field for a control's own number, its category or its catalogue's name. What
// is found here is a proposal the dialog shows and the analyst can change.
import type { FrameworkItem } from "./frameworks";
import { hops, idFrom, labelOf, ownIdSource, type IdSource, type StixIndex, type StixObject } from "./stix";

export interface CatalogOptions { framework: string; id: IdSource | null; category: string }

const xKeys = (o: StixObject): string[] => Object.keys(o).filter((k) => k.startsWith("x_"));
const text = (v: unknown): string => (Array.isArray(v) ? v.filter((x) => typeof x !== "object").join(", ") : typeof v === "string" || typeof v === "number" ? String(v) : "").trim();

/** The words every custom property of these objects starts with: "x_example_devices_…" is the
 *  publisher's namespace, and the nearest thing to a title such a bundle has. */
function namespaceOf(objs: StixObject[]): string[] {
  const keys = [...new Set(objs.flatMap(xKeys))].map((k) => k.split("_").slice(1));
  if (keys.length < 2) return [];
  const out: string[] = [];
  for (let i = 0; keys.every((k) => k.length > i + 1 && k[i] === keys[0][i]); i++) out.push(keys[0][i]);
  return out;
}

/** Bookkeeping: says which edition or who wrote it, not what the control asks for. */
const META = /(_version|_ref|_refs|_id|_domains|_contributors|_deprecated)$/;

/** Properties that sort these objects into a few groups, the likeliest first. */
export function categoryKeys(objs: StixObject[]): string[] {
  const keys = [...new Set(objs.flatMap((o) => [...xKeys(o), ...("category" in o ? ["category"] : [])]))].filter((k) => !META.test(k));
  const few = keys.filter((k) => {
    const vals = objs.map((o) => text(o[k])).filter(Boolean);
    const kinds = new Set(vals).size;
    return kinds >= 2 && kinds <= Math.max(2, Math.min(20, objs.length / 3)) && vals.every((v) => v.length <= 60);
  });
  const likely = (k: string) => (/categor|family|domain|group/i.test(k) ? 0 : /maturity|level|class/i.test(k) ? 1 : 2);
  return few.sort((a, b) => likely(a) - likely(b));
}

/** What the catalogue is called: its collection object, else the namespace of its own
 *  properties, else whoever wrote the objects, else the file. */
export function frameworkName(ix: StixIndex, objs: StixObject[], source: string): string {
  const collection = ix.byType.get("x-mitre-collection")?.[0]?.name;
  if (collection) return collection;
  const ns = namespaceOf(objs);
  if (ns.length >= 2) return ns.map((w) => w.toUpperCase()).join(" ");
  const author = objs.map((o) => ix.objects.get(String(o.created_by_ref ?? ""))?.name).find(Boolean);
  return author ?? source.replace(/\.[a-z0-9]+$/i, "");
}

/** The framework a study already holds these controls under, whatever it is called there:
 *  one at least half of whose requirements stand in this catalogue with the same reference
 *  and title. Measured on what the study holds, not on the catalogue: a study takes up the
 *  few controls it needs. The title is asked for because references like "1.1" are not
 *  anybody's own. */
export function heldFramework(held: { framework: string; ref_id: string; name: string }[], entries: { ref_id: string; title: string }[]): string | null {
  const key = (ref: string, title: string) => `${ref}|${title.trim().toLowerCase()}`;
  const known = new Set(entries.filter((e) => e.ref_id).map((e) => key(e.ref_id, e.title)));
  const by = new Map<string, { hit: number; all: number }>();
  for (const h of held) {
    if (!h.framework) continue;
    const n = by.get(h.framework) ?? { hit: 0, all: 0 };
    n.all++; if (known.has(key(h.ref_id, h.name))) n.hit++;
    by.set(h.framework, n);
  }
  const best = [...by.entries()].filter(([, n]) => n.hit > 0 && n.hit * 2 >= n.all).sort((a, b) => b[1].hit - a[1].hit)[0];
  return best ? best[0] : null;
}

/** How a set of objects reads as a catalogue before anybody has changed anything. `objs`
 *  is every object of the type, not the choice: one control alone has no categories. */
export function defaultOptions(ix: StixIndex, objs: StixObject[], source: string): CatalogOptions {
  return { framework: frameworkName(ix, objs, source), id: ownIdSource(objs), category: categoryKeys(objs)[0] ?? "" };
}

/** A property's name as a caption, without the publisher's namespace. */
export function captionOf(key: string, objs: StixObject[]): string {
  const ns = namespaceOf(objs);
  const words = key.startsWith("x_") ? key.split("_").slice(1 + ns.length) : key.split("_");
  const s = words.join(" ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** More threats than this and the list says how many are left. */
const THREATS = 40;

/** One control as a catalogue entry. What it acts on is named in its text, because that is
 *  the reason it is in the catalogue and a requirement has no field for it. */
export function catalogItem(ix: StixIndex, o: StixObject, opts: CatalogOptions, objs: StixObject[]): FrameworkItem {
  const parts = [String(o.description ?? "").trim()];
  const against = hops(ix, o.id).filter((h) => h.rel === "mitigates" && h.dir === "out").flatMap((h) => h.items).map(labelOf).sort();
  if (against.length) parts.push(`Mitigates: ${against.slice(0, THREATS).join("; ")}${against.length > THREATS ? `; + ${against.length - THREATS}` : ""}`);
  const props: Record<string, string> = { id: o.id };
  for (const k of xKeys(o)) {
    const v = text(o[k]);
    if (!v || META.test(k)) continue;
    props[captionOf(k, objs).toLowerCase().replace(/ /g, "_")] = v;
    if (k === opts.category || /^[-\s]*none\b/i.test(v)) continue;
    parts.push(`${captionOf(k, objs)}:${v.includes("\n") ? "\n" : " "}${v}`);
  }
  const category = opts.category ? text(o[opts.category]) : "";
  return {
    ref_id: (opts.id && idFrom(o, opts.id)) || "", title: o.name ?? labelOf(o),
    ...(category ? { category: category.charAt(0).toUpperCase() + category.slice(1) } : {}),
    description: parts.filter(Boolean).join("\n\n"), props,
  };
}
