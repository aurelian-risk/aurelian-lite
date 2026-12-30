// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Requirements recorded under a publisher's internal identifier, brought to the readable one.
//
// A catalogue may identify a control twice: an `id` for machines - a UUID, or a lower-case
// slug - and a `label` people cite. The reader once took the id, so studies hold records
// called "_8d460d82-…" that nobody can look up and that a later import does not recognise.
// The catalogue itself carries both, which makes the correction a lookup, not a guess.
import type { EntityRecord, FieldValue, Study, Taxonomy } from "./types";
import type { Framework, FrameworkItem } from "./frameworks";
import { appendAll, diffValues, hashValues, type LogInput } from "./audit";
import { catalogTargets, internalIdsOf } from "./catalog";
import { recordTitle } from "./taxonomy";

const UUID = /_?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const bare = (id: string) => id.replace(/^_/, "").toLowerCase();

/** The records of a study that stand under an internal identifier one of these catalogues
 *  can translate, with the values they would have. */
export function relabelPlan(tax: Taxonomy, study: Study, frameworks: Framework[]): { before: EntityRecord; values: Record<string, FieldValue> }[] {
  const target = catalogTargets(tax).find((t) => t.kind === "requirement");
  if (!target) return [];
  const records = study.entities.filter((e) => e.type === target.type.key);
  if (!records.length) return [];
  const byId = new Map<string, { fw: Framework; it: FrameworkItem }>();
  for (const fw of frameworks) for (const it of fw.items)
    for (const id of internalIdsOf(it)) if (id !== it.ref_id) byId.set(bare(id), { fw, it });
  if (!byId.size) return [];

  const out: { before: EntityRecord; values: Record<string, FieldValue> }[] = [];
  for (const rec of records) {
    const ref = String(rec.values.ref_id ?? "");
    const hit = ref ? byId.get(bare(ref)) : undefined;
    if (!hit || ref === hit.it.ref_id) continue;
    // A UUID names one control in the world. Anything shorter only means something inside
    // its own catalogue, so there the framework has to agree as well.
    if (!UUID.test(ref) && String(rec.values.framework ?? "") !== hit.fw.name) continue;
    const published = target.toValues(hit.fw, hit.it);
    const values: Record<string, FieldValue> = { ...rec.values, ref_id: hit.it.ref_id };
    // The same identifiers stand in what was derived from them - the category, the practice,
    // a list of related requirements. Only a value that still carries one is replaced, and
    // never prose: that is where a reader's own words are.
    for (const f of target.type.fields) {
      if (f.key === "ref_id" || f.type === "textarea") continue;
      const v = values[f.key], p = published[f.key];
      if (typeof v === "string" && UUID.test(v) && typeof p === "string" && p !== v) values[f.key] = p;
    }
    out.push({ before: rec, values });
  }
  return out;
}

/** Apply the plan: one update entry per record, attributed to the system, because no
 *  analyst decided it. Finds nothing the second time, so it can run at every start. */
export function relabelStudy(tax: Taxonomy, study: Study, frameworks: Framework[], ts: string): Study {
  const plan = relabelPlan(tax, study, frameworks);
  if (!plan.length) return study;
  const next = new Map(plan.map((p) => [p.before.id, { ...p.before, values: p.values, updatedAt: ts }]));
  const entries: LogInput[] = plan.map(({ before, values }) => {
    const type = tax.entityTypes.find((t) => t.key === before.type)!;
    return {
      ts, editor: "system", kind: "update" as const, entity: before.id, entityType: before.type,
      title: recordTitle(type, { ...before, values }), changes: diffValues(before.values, values),
      comment: "Reference ID changed from the publisher's internal identifier to its readable label.",
      state: hashValues(values),
    };
  });
  return { ...study, updatedAt: ts, entities: study.entities.map((e) => next.get(e.id) ?? e), log: appendAll(study.log, entries) };
}
