// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// The generic meta-schema: how to read, validate and reconcile records against a
// taxonomy - independent of WHICH taxonomy. The taxonomy itself is a product
// decision and lives in src/profile.
import type {
  EntityRecord, EntityTypeDef, FieldDef, FieldValue, GroupDef, Study, Taxonomy,
} from "./types";
import { t as tr, tList as trList, tn } from "./i18n";
import { DEFAULT_TAXONOMY, TAXONOMY_SCHEMA_VERSION } from "../profile";

export { DEFAULT_TAXONOMY, TAXONOMY_SCHEMA_VERSION };

// ── Helpers ────────────────────────────────────────────────────────────

export function getType(tax: Taxonomy, key: string): EntityTypeDef | undefined {
  return tax.entityTypes.find((t) => t.key === key);
}

export function getGroup(tax: Taxonomy, key: string) {
  return tax.groups.find((g) => g.key === key);
}

export function titleField(t: EntityTypeDef): string {
  return t.titleField ?? (t.fields.find((f) => f.type === "text")?.key ?? "name");
}

export function recordTitle(t: EntityTypeDef, r: EntityRecord): string {
  const v = r.values[titleField(t)];
  return typeof v === "string" && v.trim() ? v : "(untitled)";
}

/** Fields shown as table columns: everything non-textarea except the title. */
export function columnFields(t: EntityTypeDef): FieldDef[] {
  const title = titleField(t);
  return t.fields.filter(
    (f) => f.key !== title && f.type !== "textarea" && f.column !== false,
  );
}

export function refFields(t: EntityTypeDef): FieldDef[] {
  return t.fields.filter((f) => f.type === "ref" || f.type === "multiref");
}

export function emptyValues(t: EntityTypeDef): Record<string, FieldValue> {
  const v: Record<string, FieldValue> = {};
  for (const f of t.fields) {
    switch (f.type) {
      // A scale starts unrated and stays absent until somebody rates it. It used to start at
      // 2, so a form saved untouched recorded a judgement nobody had made.
      case "scale": break;
      case "number": v[f.key] = 0; break;
      case "boolean": v[f.key] = false; break;
      case "multiref": case "multienum": v[f.key] = []; break;
      case "ref": v[f.key] = null; break;
      // An enum starts unanswered: its first option used to be filled in, so a form saved
      // untouched recorded a choice nobody had made. The exception is the two-state switch.
      // It has no unanswered state, and a new record is in play - the second option.
      case "enum":
        if (f.onlySetBack) break;      // a new record is in play
        v[f.key] = (f.toggle && f.options?.length === 2 ? f.options[1] : "") ?? "";
        break;
      default: v[f.key] = "";
    }
  }
  return v;
}

export function validateRecord(t: EntityTypeDef, values: Record<string, FieldValue>): string | null {
  for (const f of t.fields) {
    if (!f.required) continue;
    const v = values[f.key];
    const empty =
      v == null || v === "" || (Array.isArray(v) && v.length === 0);
    if (empty) return `"${fieldLabel(f)}" is required.`;
  }
  return null;
}

// ── What a reader is shown ───────────────────────────────────────────────────
// Every string the taxonomy carries is looked up before it is shown, so a product can
// give it its own wording without the taxonomy being touched: Grundschutz++ says
// "Zielobjekt" where this says "Supporting Asset", and the stored key, the export and
// the seal do not notice. The contract, and the key scheme, are in docs/i18n.md.
//
// Reading a label directly is what these replace. It still works and still compiles,
// which is why they are named after what they return rather than after the lookup: a
// call site that says `fieldLabel(f)` reads the same as `fieldLabel(f)` did.

/** A field's key alone is not unique - "name" and "description" occur in most types - so
 *  a caller that has the type in hand gets a key that can be answered per type, and one
 *  that does not falls back to the wording shared across types. */
const fieldKey = (f: FieldDef, t: EntityTypeDef | undefined, part: string): string =>
  t ? `field.${t.key}.${f.key}.${part}` : `field.${f.key}.${part}`;
const fieldLookup = (f: FieldDef, t: EntityTypeDef | undefined, part: string, authored: string): string => {
  const scoped = t ? tr(fieldKey(f, t, part), "") : "";
  return scoped || tr(`field.${f.key}.${part}`, authored);
};

export const typeLabel = (t: EntityTypeDef): string => tr(`type.${t.key}.label`, t.label);
/** The shown name of a type named only by its key — the shape six call sites wrote out by
 *  hand as `getType(tax, k)?.label ?? k`, each of them reading past the lookup. Falls back
 *  to the key, which is what a caller wants when the taxonomy no longer has the type. */
export const typeNameOf = (tax: Taxonomy, key: string, plural = false): string => {
  const t = getType(tax, key);
  return t ? (plural ? typeLabelPlural(t) : typeLabel(t)) : key;
};

export const typeLabelPlural = (t: EntityTypeDef): string => tr(`type.${t.key}.plural`, t.labelPlural);
export const groupLabel = (g: GroupDef): string => tr(`group.${g.key}.label`, g.label);
/** The short form for a tight row; the full label where none is declared. */
export const groupShort = (g: GroupDef): string => (g.short ? tr(`group.${g.key}.short`, g.short) : groupLabel(g));
export const groupDescription = (g: GroupDef): string | undefined =>
  g.description == null ? undefined : tr(`group.${g.key}.description`, g.description);
export const fieldLabel = (f: FieldDef, t?: EntityTypeDef): string => fieldLookup(f, t, "label", f.label);
export const fieldHelp = (f: FieldDef, t?: EntityTypeDef): string | undefined =>
  f.help == null ? undefined : fieldLookup(f, t, "help", f.help);
/** How a reference reads in a sentence — "affects", "covers". Falls back to the field's
 *  own label, which is what every call site did by hand. */
export const fieldRelation = (f: FieldDef, t?: EntityTypeDef): string =>
  f.relation ? fieldLookup(f, t, "relation", f.relation) : fieldLabel(f, t);

/** What to show for an enum value: this language's reading, the one the taxonomy carries,
 *  or the value itself.
 *
 *  `optionLabels` is itself a translation into ONE language, fixed when the file was
 *  written, so a product with two languages moves it into the table for the language it
 *  was written in. It stays here as the authored fallback. */
export function optionLabel(f: FieldDef, value: string, t?: EntityTypeDef): string {
  const i = f.options?.indexOf(value) ?? -1;
  if (i < 0) return value;
  const list = trList(t ? [fieldKey(f, t, "options"), `field.${f.key}.options`] : `field.${f.key}.options`,
    f.optionLabels);
  return list?.[i] ?? f.optionLabels?.[i] ?? value;
}

export function scaleMax(f: FieldDef): number {
  return f.scaleLabels?.length ?? 4;
}

/** The rating a record carries on a scale, or null where nobody has rated it. The one way
 *  to ask: `Number(value ?? 1)` turns "not rated" into the lowest rating. */
export function ratingOf(r: EntityRecord, f: FieldDef | undefined): number | null {
  const v = f ? r.values[f.key] : null;
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export function scaleLabel(f: FieldDef, value: number, t?: EntityTypeDef): string {
  const list = trList(t ? [fieldKey(f, t, "scale"), `field.${f.key}.scale`] : `field.${f.key}.scale`,
    f.scaleLabels);
  return list?.[value - 1] ?? f.scaleLabels?.[value - 1] ?? String(value);
}

/** Additively bring a stored taxonomy in line with the default one: enum fields whose
 *  vocabulary the default has since grown gain the missing options, and a field the
 *  default has since told where its values come from gains that declaration. Applied on
 *  load and on import, so an existing study picks up a new option (e.g. a further measure
 *  effect class) without the user having to reset the taxonomy and lose their
 *  customisations.
 *
 *  Runs at most once per stored taxonomy, gated on `schemaVersion` - so an option the
 *  user deliberately deleted is not resurrected on every load. Only enum vocabularies
 *  that still overlap the default one are extended; a taxonomy whose options were
 *  replaced wholesale is treated as user-owned and left alone. Since schema 4 a FIELD the
 *  default type has and the stored type lacks is appended too, under the same guard: only
 *  where the stored type still carries most of the default's fields, so a type the user
 *  rebuilt is left alone. The engine reads some fields by key ("fails_with", "status"),
 *  and a study that cannot enter them cannot use what they drive. Nothing else is
 *  touched: no types are added, nothing is removed, relabelled or reordered.
 *
 *  `vocabulary` is carried over even where the options were replaced: it says where the
 *  values come from, which is the publisher's business rather than the user's, and a
 *  field that has lost it can no longer be refreshed from the source at all.
 *
 *  Returns the input unchanged when there is nothing to do. */
export function reconcileTaxonomy(tax: Taxonomy): Taxonomy {
  if ((tax.schemaVersion ?? 0) >= TAXONOMY_SCHEMA_VERSION) return tax;
  const entityTypes = tax.entityTypes.map((t) => {
    const def = DEFAULT_TAXONOMY.entityTypes.find((d) => d.key === t.key);
    if (!def) return t;
    let typeChanged = false;
    const fields = t.fields.map((f) => {
      const defF = def.fields.find((d) => d.key === f.key);
      let next = f;
      if (defF?.vocabulary && !f.vocabulary) { next = { ...next, vocabulary: defF.vocabulary }; typeChanged = true; }
      const opts = f.options;
      if ((f.type !== "enum" && f.type !== "multienum") || !opts) return next;
      const defOpts = defF?.type === f.type ? defF.options : undefined;
      // No overlap at all = the user replaced this vocabulary with their own.
      if (!defOpts || !opts.some((o) => defOpts.includes(o))) return next;
      const missing = defOpts.filter((o) => !opts.includes(o));
      if (!missing.length) return next;
      typeChanged = true;
      // Each new option goes where the default puts it - after the nearest option that
      // precedes it there and is present here - not at the end. A vocabulary that IS an
      // order (the ATT&CK tactics are the lanes of the kill chain) must stay one after
      // it has grown; since schema 8, before that the new options were appended.
      const grown = [...opts];
      for (const o of missing) {
        const before = defOpts.slice(0, defOpts.indexOf(o)).filter((x) => grown.includes(x)).pop();
        grown.splice(before === undefined ? grown.length : grown.indexOf(before) + 1, 0, o);
      }
      return { ...next, options: grown };
    });
    // Fields the default has and this type lacks, appended in the default's order.
    const have = new Set(fields.map((f) => f.key));
    const shared = def.fields.filter((d) => have.has(d.key)).length;
    const missing = shared * 2 >= def.fields.length ? def.fields.filter((d) => !have.has(d.key)) : [];
    if (missing.length) { typeChanged = true; fields.push(...missing.map((d) => ({ ...d }))); }
    return typeChanged ? { ...t, fields } : t;
  });
  return { ...tax, schemaVersion: TAXONOMY_SCHEMA_VERSION, entityTypes };
}

/** A record's values without what only a set-back record has to say. */
export function settleScope(t: EntityTypeDef | undefined, values: Record<string, FieldValue>): Record<string, FieldValue> {
  const stale = t?.fields.filter((f) => f.onlySetBack && f.key in values) ?? [];
  if (!t || !stale.length || isSetBackIn(t, { id: "", type: t.key, values, createdAt: "", updatedAt: "" })) return values;
  const out = { ...values };
  for (const f of stale) delete out[f.key];
  return out;
}

/** Several options as one line. */
export const optionLabels = (f: FieldDef, v: FieldValue, t?: EntityTypeDef): string =>
  (Array.isArray(v) ? v : []).map((o) => optionLabel(f, o, t)).join(", ");

/** The two-state field a type is switched by, if it declares one. */
export function toggleField(t: EntityTypeDef): FieldDef | undefined {
  return t.fields.find((f) => f.toggle && f.type === "enum" && f.options?.length === 2);
}

/** A record that is present but not in play: its switch STANDS RECORDED on the first
 *  option. A type without a switch is always in play, so this stays false for every other
 *  table.
 *
 *  A record that says nothing counts as in play. Silence is not a decision to set it
 *  back: a study written before the switch existed carries no value for it, and reading
 *  that as "not in use" would quietly empty the coverage matrix, the radar and the
 *  quantification of an existing study on the first load after an upgrade. What arrives
 *  set back arrives that way because something wrote it - a catalogue seeding an entry
 *  nobody has adopted yet. */
export function isSetBack(tax: Taxonomy, r: EntityRecord): boolean {
  const t = getType(tax, r.type);
  return t ? isSetBackIn(t, r) : false;
}

/** The same question where the caller already holds the type - a view that was handed one
 *  type and its records has no reason to be handed the whole taxonomy as well. */
export function isSetBackIn(t: EntityTypeDef, r: EntityRecord): boolean {
  const f = toggleField(t);
  if (!f?.options) return false;
  const v = r.values[f.key];
  if (v == null || v === "") return false;
  return String(v) === f.options[0];
}

/** A type's switch and the two values it stands on: `off` is the first option, `on` the
 *  second, as the toggle contract says. Null for a type without a switch, so a caller can
 *  spread the result and stay generic. */
export function toggleStates(t: EntityTypeDef): { field: FieldDef; on: string; off: string } | null {
  const f = toggleField(t);
  const [off, on] = f?.options ?? [];
  return f && on && off ? { field: f, on, off } : null;
}

/** Why the switch may not be set back right now, or null. Reading, not enforcing: the
 *  caller disables the control and shows the reason.
 *
 *  The message NAMES what holds the record - two of them and a count beyond that. A field
 *  label and a number ("through \"Acts on attack steps\" (1)") leaves the reader to go and
 *  find which one, which is the work the message was supposed to save. */
export function setBackBlocked(tax: Taxonomy, study: Study, r: EntityRecord): string | null {
  const t = getType(tax, r.type);
  const f = t && toggleField(t);
  if (!t || !f?.lockedWhile?.length) return null;
  for (const key of f.lockedWhile) {
    const fld = t.fields.find((x) => x.key === key);
    const v = r.values[key];
    const held = Array.isArray(v) ? v.map(String).filter(Boolean)
      : v == null || v === "" ? [] : [String(v)];
    if (!held.length) continue;
    const named = (fld?.type === "ref" || fld?.type === "multiref")
      ? held.map((id) => {
        const ref = study.entities.find((e) => e.id === id);
        const rt = ref && getType(tax, ref.type);
        return ref && rt ? recordTitle(rt, ref) : null;
      }).filter((x): x is string => !!x)
      : held;
    const rest = Math.max(0, named.length - 2);
    const what = named.length
      ? `${named.slice(0, 2).join(", ")}${rest > 0 ? ` ${tn("ui.taxonomy.and-n-more", rest, "and {0} more", "and {0} more")}` : ""}`
      : String(held.length);
    return tr("ui.taxonomy.in-use-here", "In use: {0} {1}. Take it off there first.")
      .replace("{0}", (fieldRelation(fld!, undefined) ?? key).toLowerCase()).replace("{1}", what);
  }
  return null;
}


/** What an incoming study needs that this taxonomy does not have.
 *
 *  Measured, because the consequence is silent: a record whose TYPE is unknown here is
 *  stored and never drawn - every register is derived from the taxonomy, so there is no
 *  table for it to appear in. A value in an unknown FIELD is the same. Nothing is lost from
 *  the file, and nothing is visible either, which is the worst of the two.
 *
 *  This is why a data-only export is only safe between installations that share a data
 *  model. Where they might not, the model belongs in the file. */
export function taxonomyGap(tax: Taxonomy, studies: { entities: EntityRecord[] }[]): {
  types: string[];
  fields: { type: string; field: string }[];
  records: number;
} {
  const known = new Map(tax.entityTypes.map((t) => [t.key, new Set(t.fields.map((f) => f.key))]));
  const types = new Set<string>();
  const fields = new Map<string, { type: string; field: string }>();
  let records = 0;
  for (const s of studies ?? []) {
    for (const e of s.entities ?? []) {
      const t = known.get(e.type);
      if (!t) { types.add(e.type); records++; continue; }
      let hit = false;
      for (const k of Object.keys(e.values ?? {})) {
        if (!t.has(k)) { fields.set(`${e.type}.${k}`, { type: e.type, field: k }); hit = true; }
      }
      if (hit) records++;
    }
  }
  return { types: [...types], fields: [...fields.values()], records };
}
