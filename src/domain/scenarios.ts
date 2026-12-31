// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Strategic scenarios, read out of the links workshops 1 to 3 already hold.
//
//   What must not happen?    feared event → business asset
//   Who wants it, and why?   risk source ← target objective → aims at → business asset
//   Through whom?            stakeholder → access to → supporting asset → supports → business asset
//
// A candidate is every (objective, feared event, stakeholder) where the three meet at the
// same business asset. That works in both directions: it proposes scenarios, and it says of
// a scenario somebody wrote why it does not follow - which is usually a link missing in an
// earlier workshop rather than a wrong scenario.
//
// Types and fields are found by how they refer to each other, not by name.
import type { EntityRecord, EntityTypeDef, FieldDef, Study, Taxonomy } from "./types";
import { isSetBack, ratingOf } from "./taxonomy";
import { threatLevel } from "./ecosystem";
import { chainTypes, riskDamages, scenarioDamages } from "./quantModel";

export interface StrategicModel {
  scenario: EntityTypeDef; asset: EntityTypeDef; support: EntityTypeDef;
  source: EntityTypeDef; objective: EntityTypeDef; feared: EntityTypeDef; stakeholder: EntityTypeDef;
  /** On the scenario. The objective is optional: a taxonomy older than schema 9 has none. */
  sourceF: FieldDef; objectiveF?: FieldDef; fearedF: FieldDef; stakeholderF: FieldDef;
  /** Between the others. */
  fearedAssetF: FieldDef; aimsF: FieldDef; pursuedF: FieldDef; accessF: FieldDef; supportsF: FieldDef;
  severityF?: FieldDef; gravityF?: FieldDef;
}

const refs = (t: EntityTypeDef, kind: "ref" | "multiref") => t.fields.filter((f) => f.type === kind && f.refType);

/** The seven types and the links between them, or null where the taxonomy models no such
 *  thing. */
export function strategicModel(tax: Taxonomy): StrategicModel | null {
  const type = (k: string | undefined) => tax.entityTypes.find((t) => t.key === k);
  for (const scenario of tax.entityTypes) {
    const out = refs(scenario, "ref").map((f) => ({ f, t: type(f.refType) })).filter((x): x is { f: FieldDef; t: EntityTypeDef } => !!x.t);
    for (const { f: stakeholderF, t: stakeholder } of out) for (const accessF of refs(stakeholder, "multiref")) {
      const support = type(accessF.refType);
      const supportsF = support && refs(support, "multiref")[0];
      const asset = supportsF && type(supportsF.refType);
      if (!support || !supportsF || !asset) continue;
      const feared = out.find((x) => refs(x.t, "ref").some((f) => f.refType === asset.key));
      if (!feared) continue;
      for (const { f: sourceF, t: source } of out) {
        const objective = tax.entityTypes.find((t) => refs(t, "ref").some((f) => f.refType === source.key)
          && refs(t, "multiref").some((f) => f.refType === asset.key));
        if (!objective) continue;
        return {
          scenario, asset, support, source, objective, feared: feared.t, stakeholder,
          sourceF, stakeholderF, fearedF: feared.f, objectiveF: out.find((x) => x.t.key === objective.key)?.f,
          fearedAssetF: refs(feared.t, "ref").find((f) => f.refType === asset.key)!,
          aimsF: refs(objective, "multiref").find((f) => f.refType === asset.key)!,
          pursuedF: refs(objective, "ref").find((f) => f.refType === source.key)!,
          accessF, supportsF,
          severityF: feared.t.fields.find((f) => f.type === "scale"),
          gravityF: scenario.fields.find((f) => f.type === "scale" && f.key === "gravity"),
        };
      }
    }
  }
  return null;
}

export interface Candidate {
  source: EntityRecord; objective: EntityRecord; feared: EntityRecord; stakeholder: EntityRecord;
  asset: EntityRecord;
  /** The supporting assets that make the link: the stakeholder reaches them, and they
   *  carry the business asset. */
  via: EntityRecord[];
  gravity: number | null;
  threat: number | null;
}

const list = (r: EntityRecord, f: FieldDef): string[] => { const v = r.values[f.key]; return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; };
const one = (r: EntityRecord, f: FieldDef | undefined): string => { const v = f ? r.values[f.key] : null; return typeof v === "string" ? v : ""; };

/** The records in play, and the questions asked of them. Out of scope answers no question. */
function reader(tax: Taxonomy, study: Study, m: StrategicModel) {
  const live = new Map(study.entities.filter((e) => !isSetBack(tax, e)).map((e) => [e.id, e]));
  const of = (t: EntityTypeDef) => [...live.values()].filter((e) => e.type === t.key);
  const get = (id: string, t: EntityTypeDef) => { const e = live.get(id); return e?.type === t.key ? e : undefined; };
  return {
    of, get,
    assetOf: (fe: EntityRecord) => get(one(fe, m.fearedAssetF), m.asset),
    reaches: (sh: EntityRecord, assetId: string) => list(sh, m.accessF).map((id) => get(id, m.support))
      .filter((s): s is EntityRecord => !!s && list(s, m.supportsF).includes(assetId)),
  };
}

/** Every scenario the links support, gravest first, then by the stakeholder's threat. */
export function scenarioCandidates(tax: Taxonomy, study: Study): Candidate[] {
  const m = strategicModel(tax);
  if (!m) return [];
  const q = reader(tax, study, m), out: Candidate[] = [];
  const stakeholders = q.of(m.stakeholder);
  for (const feared of q.of(m.feared)) {
    const asset = q.assetOf(feared);
    if (!asset) continue;
    const ways = stakeholders.map((sh) => ({ sh, via: q.reaches(sh, asset.id) })).filter((w) => w.via.length);
    for (const objective of q.of(m.objective)) {
      if (!list(objective, m.aimsF).includes(asset.id)) continue;
      const source = q.get(one(objective, m.pursuedF), m.source);
      if (!source) continue;
      for (const { sh, via } of ways) out.push({
        source, objective, feared, stakeholder: sh, asset, via,
        gravity: ratingOf(feared, m.severityF), threat: threatLevel(m.stakeholder, sh),
      });
    }
  }
  return out.sort((a, b) => (b.gravity ?? 0) - (a.gravity ?? 0) || (b.threat ?? 0) - (a.threat ?? 0));
}

/** Why a scenario does not follow from the links. */
export type Gap =
  | "no-feared-event"      // it names none, or one out of scope or without an asset
  | "no-objective"         // the source pursues nothing in scope, or the named objective is not its
  | "objective-elsewhere"  // the objective does not aim at the feared event's asset
  | "no-access";           // the stakeholder reaches no supporting asset of it

/** What keeps a scenario from following from workshops 1 to 3. Empty = it follows.
 *
 *  A scenario that names no stakeholder is a direct attack, which the method allows; the
 *  third question does not arise, and the first two still have to be answered. */
export function scenarioGaps(tax: Taxonomy, study: Study, scenario: EntityRecord): Gap[] {
  const m = strategicModel(tax);
  if (!m) return [];
  const q = reader(tax, study, m);
  const gaps: Gap[] = [];
  const feared = q.get(one(scenario, m.fearedF), m.feared);
  const asset = feared && q.assetOf(feared);
  if (!asset) gaps.push("no-feared-event");

  const src = one(scenario, m.sourceF), named = one(scenario, m.objectiveF);
  const objectives = q.get(src, m.source)
    ? q.of(m.objective).filter((o) => one(o, m.pursuedF) === src && (!named || o.id === named)) : [];
  if (!objectives.length) gaps.push("no-objective");
  else if (asset && !objectives.some((o) => list(o, m.aimsF).includes(asset.id))) gaps.push("objective-elsewhere");

  const via = one(scenario, m.stakeholderF);
  if (via && asset) {
    const sh = q.get(via, m.stakeholder);
    if (!sh || !q.reaches(sh, asset.id).length) gaps.push("no-access");
  }
  return gaps;
}

// ── One EBIOS scenario, several attack paths ────────────────────────────────

/** Records that share the pair and the feared event. In the method's terms that is ONE
 *  strategic scenario; each record in it is one attack path, through one stakeholder. */
export interface ScenarioGroup {
  key: string;
  source?: EntityRecord; objective?: EntityRecord; feared?: EntityRecord;
  /** The feared event's severity, or that of a graver damage one of its paths leads to. */
  gravity: number | null;
  paths: { record: EntityRecord; stakeholder?: EntityRecord; gaps: Gap[];
    /** Further damages the path's chain names. It covers their candidates too. */
    also: EntityRecord[] }[];
  /** Candidates of this group no record covers yet, and nobody has excluded. */
  open: Candidate[];
  /** Paths looked at and left out: their records are out of scope. */
  excluded: { record: EntityRecord; stakeholder?: EntityRecord }[];
}

/** A record that names no objective serves any pair of its source. */
const serves = (m: StrategicModel, r: EntityRecord, source: string, objective: string) =>
  one(r, m.sourceF) === source && [objective, ""].includes(one(r, m.objectiveF));

/** The scenario records out of scope, the latest decision first: each is a path somebody
 *  decided against, for every damage its chain names. The chain went out with it, so it is
 *  read here as it stands rather than as what counts. */
function excludedRecords(tax: Taxonomy, study: Study, m: StrategicModel): { record: EntityRecord; events: string[] }[] {
  const { stepType, parentF } = chainTypes(tax);
  const opF = tax.entityTypes.find((t) => t.key === parentF?.refType)?.fields.find((f) => f.type === "ref" && f.refType === m.scenario.key);
  const all = (type: string | undefined, f: FieldDef | undefined, id: string) => (f ? study.entities.filter((e) => e.type === type && e.values[f.key] === id) : []);
  return study.entities.filter((e) => e.type === m.scenario.key && isSetBack(tax, e))
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))
    .map((record) => ({ record, events: [...new Set([one(record, m.fearedF), ...all(parentF?.refType, opF, record.id)
      .flatMap((op) => scenarioDamages(study, tax, op, all(stepType?.key, parentF ?? undefined, op.id)).map((d) => d.event.id))])] }));
}

/** Candidates nobody has decided about: no record covers them, in scope or out of it. */
export function openCandidates(tax: Taxonomy, study: Study): Candidate[] {
  const m = strategicModel(tax);
  if (!m) return [];
  const records = [
    ...study.entities.filter((e) => e.type === m.scenario.key && !isSetBack(tax, e)).map((r) => ({ r, events: [one(r, m.fearedF), ...riskDamages(study, tax, r).map((e) => e.id)] })),
    ...excludedRecords(tax, study, m).map((x) => ({ r: x.record, events: x.events })),
  ];
  return scenarioCandidates(tax, study).filter((c) => !records.some(({ r, events }) =>
    serves(m, r, c.source.id, c.objective.id) && events.includes(c.feared.id) && one(r, m.stakeholderF) === c.stakeholder.id));
}

export function scenarioGroups(tax: Taxonomy, study: Study): ScenarioGroup[] {
  const m = strategicModel(tax);
  if (!m) return [];
  const byId = new Map(study.entities.map((e) => [e.id, e]));
  const groups = new Map<string, ScenarioGroup>();
  const group = (src: string, obj: string, fe: string): ScenarioGroup => {
    const key = `${src}|${obj}|${fe}`;
    const have = groups.get(key);
    if (have) return have;
    const feared = byId.get(fe);
    const g: ScenarioGroup = { key, source: byId.get(src), objective: byId.get(obj), feared,
      gravity: feared ? ratingOf(feared, m.severityF) : null, paths: [], open: [], excluded: [] };
    groups.set(key, g);
    return g;
  };
  const records = study.entities.filter((e) => e.type === m.scenario.key && !isSetBack(tax, e));
  const also = new Map(records.map((r) => [r.id, riskDamages(study, tax, r).filter((e) => e.id !== one(r, m.fearedF))]));
  for (const record of records)
    group(one(record, m.sourceF), one(record, m.objectiveF), one(record, m.fearedF))
      .paths.push({ record, stakeholder: byId.get(one(record, m.stakeholderF)), gaps: scenarioGaps(tax, study, record), also: also.get(record.id)! });

  for (const g of groups.values()) for (const e of g.paths.flatMap((p) => p.also)) {
    const r = ratingOf(e, m.severityF);
    if (r !== null && r > (g.gravity ?? 0)) g.gravity = r;
  }

  // A record out of scope whose path another one in scope covers decides nothing: it was
  // joined into that one, or replaced by it.
  for (const { record } of excludedRecords(tax, study, m).filter(({ record: x }) => !records.some((r) => one(r, m.sourceF) === one(x, m.sourceF)
    && one(r, m.stakeholderF) === one(x, m.stakeholderF) && [one(r, m.fearedF), ...also.get(r.id)!.map((e) => e.id)].includes(one(x, m.fearedF)))))
    group(one(record, m.sourceF), one(record, m.objectiveF), one(record, m.fearedF)).excluded.push({ record, stakeholder: byId.get(one(record, m.stakeholderF)) });
  for (const c of openCandidates(tax, study)) group(c.source.id, c.objective.id, c.feared.id).open.push(c);
  return [...groups.values()].sort((a, b) =>
    Number(b.paths.length > 0) - Number(a.paths.length > 0) || (b.gravity ?? 0) - (a.gravity ?? 0));
}

/** Whether a group has to do with a feared event: its own, or one its paths lead to as well. */
export const groupLeadsTo = (g: ScenarioGroup, event: string): boolean =>
  g.feared?.id === event || g.paths.some((p) => p.also.some((e) => e.id === event));

/** The values a scenario adopted from a candidate starts with. Gravity is the feared
 *  event's; likelihood stays open, because workshop 4 is what answers it. */
export function adoptValues(m: StrategicModel, c: Candidate, name: string): Record<string, string | number> {
  return {
    name, [m.sourceF.key]: c.source.id, ...(m.objectiveF ? { [m.objectiveF.key]: c.objective.id } : {}),
    [m.stakeholderF.key]: c.stakeholder.id, [m.fearedF.key]: c.feared.id,
    ...(m.gravityF && c.gravity !== null ? { [m.gravityF.key]: c.gravity } : {}),
  };
}
