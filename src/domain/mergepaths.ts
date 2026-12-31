// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Two scenarios that are one attack: the same source, the same way in, the same first
// steps, and a different damage at the end. Written down as copies they count the attack
// twice. This finds such pairs and works out what joining them would change.
//
// Nothing is written here. The plan is a list of changes the caller shows and the analyst
// confirms, and nothing in it deletes: the steps of the second scenario are COPIED onto
// the first one's chain, and the second scenario goes out of scope with everything that
// hangs on it, where it can be read and taken back.
import type { EntityRecord, FieldValue, ID, Study, Taxonomy } from "./types";
import { getType, isSetBack, scaleMax } from "./taxonomy";
import { stepFields } from "./killchain";
import { chainTypes, endsOf, predsIn } from "./quantModel";
import { scopeChange } from "./scope";

/** Below this many equal steps two chains merely start alike. */
export const MIN_SHARED = 2;

export interface MergePlan {
  keep: EntityRecord; drop: EntityRecord;
  /** The damage each one brings. */
  events: [EntityRecord, EntityRecord];
  /** Steps both chains have, as the kept one writes them. */
  shared: EntityRecord[];
  /** New steps: what only the second chain has, on the first one's chain. */
  add: EntityRecord[];
  /** Records whose values change - steps, measures, the strategic scenario's gravity. */
  change: { id: ID; values: Record<string, FieldValue> }[];
  /** What goes out of scope: the second scenario and what cannot stand without it. */
  retire: ID[];
  /** Measures that come to act on a step of the kept chain they were not on before. */
  extended: EntityRecord[];
  /** Factors the analyst entered for either scenario; they describe the attack as it was. */
  tuned: boolean;
}

const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const text = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : "");

interface Chain { op: EntityRecord; strat: EntityRecord; event: EntityRecord; steps: EntityRecord[]; preds: Map<string, string[]> }

function chainsOf(study: Study, tax: Taxonomy): Chain[] {
  const { stepType, parentF } = chainTypes(tax);
  if (!stepType || !parentF?.refType || !stepType.fields.some((f) => f.key === "leads_to")) return [];
  const byId = new Map(study.entities.map((e) => [e.id, e]));
  const get = (v: unknown) => { const e = typeof v === "string" ? byId.get(v) : undefined; return e && !isSetBack(tax, e) ? e : undefined; };
  return study.entities.filter((e) => e.type === parentF.refType && !isSetBack(tax, e)).flatMap((op) => {
    const strat = get(op.values.strategic_scenario), event = get(strat?.values.feared_event);
    const steps = study.entities.filter((e) => e.type === stepType.key && e.values[parentF.key] === op.id && !isSetBack(tax, e));
    return strat && event && steps.length ? [{ op, strat, event, steps, preds: predsIn(tax, steps) }] : [];
  });
}

/** The steps of `b` that are steps of `a`: same content, reached the same way. Read from
 *  the entry onwards, so a step alike in the middle of two different attacks is not one. */
function sharedSteps(a: Chain, b: Chain): Map<string, string> {
  const alike = (x: EntityRecord, y: EntityRecord) => {
    const tech = text(x.values.technique);
    return tech === text(y.values.technique) && text(x.values.targets_asset) === text(y.values.targets_asset)
      && text(x.values.tactic) === text(y.values.tactic) && (tech !== "" || text(x.values.name) === text(y.values.name));
  };
  const out = new Map<string, string>(), taken = new Set<string>();
  for (let grew = true; grew; ) {
    grew = false;
    for (const y of b.steps) {
      if (out.has(y.id)) continue;
      const py = b.preds.get(y.id) ?? [];
      if (!py.every((p) => out.has(p))) continue;
      const want = py.map((p) => out.get(p)!).sort().join();
      const x = a.steps.find((s) => !taken.has(s.id) && alike(s, y) && [...(a.preds.get(s.id) ?? [])].sort().join() === want);
      if (x) { out.set(y.id, x.id); taken.add(x.id); grew = true; }
    }
  }
  return out;
}

/** Pairs of scenarios that are one attack with two damages. */
export function mergeCandidates(study: Study, tax: Taxonomy): { keep: EntityRecord; drop: EntityRecord; shared: number }[] {
  const all = chainsOf(study, tax), out = [];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    if (a.event.id === b.event.id || !a.strat.values.risk_origin || a.strat.values.risk_origin !== b.strat.values.risk_origin
      || text(a.strat.values.stakeholder) !== text(b.strat.values.stakeholder)) continue;
    const shared = sharedSteps(a, b).size;
    if (shared >= MIN_SHARED) out.push({ keep: a.op, drop: b.op, shared });
  }
  return out;
}

export function mergePlan(study: Study, tax: Taxonomy, keepId: ID, dropId: ID, newId: () => ID, now: string): MergePlan | null {
  const all = chainsOf(study, tax);
  const a = all.find((c) => c.op.id === keepId), b = all.find((c) => c.op.id === dropId);
  const { stepType, measureType, coversF } = chainTypes(tax);
  const sf = stepType ? stepFields(stepType) : null;
  if (!a || !b || a === b || !stepType || !sf) return null;
  const predKey = sf.predField.key, orderKey = sf.orderField.key;
  const map = new Map(sharedSteps(a, b));
  const own = b.steps.filter((s) => !map.has(s.id));
  for (const s of own) map.set(s.id, newId());

  const change = new Map<ID, Record<string, FieldValue>>();
  const byId = new Map(study.entities.map((e) => [e.id, e]));
  const edit = (id: ID): Record<string, FieldValue> => {
    const have = change.get(id);
    if (have) return have;
    const v = { ...byId.get(id)!.values };
    change.set(id, v);
    return v;
  };
  const same = (x: string[], y: string[]) => x.length === y.length && x.every((i) => y.includes(i));

  // A chain without a declared prerequisite is a straight line in step order. The fork
  // declares some, so the line has to be written down or it would fall apart.
  for (const s of a.steps) {
    const p = a.preds.get(s.id) ?? [];
    if (p.length && !list(s.values[predKey]).length) edit(s.id)[predKey] = p;
  }

  // The new steps keep their order, unless that would put them before a prerequisite.
  const order = new Map(a.steps.map((s) => [s.id, Number(s.values[orderKey] ?? 0)]));
  const add: EntityRecord[] = [];
  const todo = [...own];
  while (todo.length) {
    const i = Math.max(0, todo.findIndex((s) => (b.preds.get(s.id) ?? []).every((p) => order.has(map.get(p)!))));
    const s = todo.splice(i, 1)[0], id = map.get(s.id)!;
    const inside = (b.preds.get(s.id) ?? []).map((p) => map.get(p)!);
    const outside = list(s.values[predKey]).filter((p) => !map.has(p));      // a cascade into this step
    const n = Math.max(Number(s.values[orderKey] ?? 0), 1 + Math.max(0, ...inside.map((p) => order.get(p) ?? 0)));
    order.set(id, n);
    add.push({ id, type: s.type, createdAt: now, updatedAt: now,
      values: { ...s.values, [sf.scenarioField.key]: a.op.id, [predKey]: [...inside, ...outside], [orderKey]: n } });
  }

  // Both damages are named where they happen: listed, so that both always count.
  const name = (target: string, event: string) => {
    const fresh = add.find((x) => x.id === target);
    const v = fresh ? fresh.values : edit(target);
    if (!list(v.leads_to).includes(event)) v.leads_to = [...list(v.leads_to), event];
  };
  const place = (c: Chain, to: (id: string) => string) => {
    if (c.steps.some((s) => list(s.values.leads_to).includes(c.event.id))) return;
    const ends = endsOf(tax, c.steps), silent = ends.filter((id) => !list(byId.get(id)!.values.leads_to).length);
    for (const id of silent.length ? silent : ends) name(to(id), c.event.id);
  };
  place(a, (id) => id);
  place(b, (id) => map.get(id)!);
  for (const s of b.steps) for (const ev of list(s.values.leads_to)) name(map.get(s.id)!, ev);

  // What acted on the second chain acts on the joined one.
  const extended: EntityRecord[] = [];
  if (measureType && coversF) for (const m of study.entities) {
    if (m.type !== measureType.key) continue;
    const have = list(m.values[coversF.key]);
    const next = [...new Set([...have, ...have.filter((id) => map.has(id)).map((id) => map.get(id)!)])];
    if (same(next, have)) continue;
    edit(m.id)[coversF.key] = next;
    if (!isSetBack(tax, m)) extended.push(m);
  }
  // Steps of further scenarios that continue from the second chain.
  for (const s of study.entities) {
    if (s.type !== stepType.key || b.steps.includes(s)) continue;
    const have = list((change.get(s.id) ?? s.values)[predKey]);
    if (have.some((id) => map.has(id))) edit(s.id)[predKey] = [...new Set(have.map((id) => map.get(id) ?? id))];
  }
  // One risk, as grave as its worst damage.
  const gravF = getType(tax, a.strat.type)?.fields.find((f) => f.key === "gravity");
  const worst = Math.max(Number(a.strat.values.gravity) || 0, Number(b.strat.values.gravity) || 0);
  if (gravF && worst > (Number(a.strat.values.gravity) || 0)) edit(a.strat.id).gravity = Math.min(worst, scaleMax(gravF));

  // Asked of the study as it will be: a measure that has just been given a step on the
  // kept chain does not leave with the second one. The strategic scenario stays if
  // another operational scenario still implements it.
  const after: Study = { ...study, entities: [...study.entities.map((e) => (change.has(e.id) ? { ...e, values: change.get(e.id)! } : e)), ...add] };
  const shared = all.some((c) => c.op.id !== b.op.id && c.strat.id === b.strat.id)
    || study.entities.some((e) => e.type === b.op.type && e.id !== b.op.id && e.values.strategic_scenario === b.strat.id && !isSetBack(tax, e));
  const leaving = scopeChange(tax, after, shared ? b.op.id : b.strat.id);
  if (!leaving.possible) return null;

  return {
    keep: a.op, drop: b.op, events: [a.event, b.event],
    shared: a.steps.filter((s) => b.steps.some((y) => map.get(y.id) === s.id)),
    add, change: [...change].map(([id, values]) => ({ id, values })),
    retire: leaving.carried.map((e) => e.id), extended,
    tuned: !!(study.quant?.[a.op.id]?.overrides || study.quant?.[b.op.id]?.overrides),
  };
}

/** The study as the plan leaves it, scope apart. A scenario picked for the quantification
 *  hands that on, or the joined attack would silently drop out of the figures. */
export function applyPlan(study: Study, plan: MergePlan): Study {
  const next = new Map(plan.change.map((c) => [c.id, c.values]));
  const picked = study.quantScenarios;
  return { ...study,
    ...(picked ? { quantScenarios: [...new Set(picked.map((id) => (id === plan.drop.id ? plan.keep.id : id)))] } : {}),
    entities: [...study.entities.map((e) => (next.has(e.id) ? { ...e, values: next.get(e.id)! } : e)), ...plan.add] };
}
