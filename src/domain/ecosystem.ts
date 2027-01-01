// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// How dangerous a stakeholder is to the study, from the four ratings EBIOS RM gives one.
//
//     threat level = (dependency × penetration) / (cyber maturity × trust)
//
// The first two say how much the stakeholder could do, the last two how likely it is to
// let that happen. All four or nothing: a level worked out from three ratings and a guess
// would be drawn on the map beside levels somebody actually assessed. For the same reason
// it is never inferred from `exposure` and `reliability`, although the two pairs speak of
// the same things - exposure of dependency × penetration, reliability of maturity × trust.
import type { EntityRecord, EntityTypeDef, FieldDef, Study, Taxonomy } from "./types";
import { columnFields, isSetBack, ratingOf } from "./taxonomy";

/** The four ratings, by the keys the taxonomy declares them under. */
export const THREAT_FIELDS = ["dependency", "penetration", "cyber_maturity", "trust"] as const;

export type Zone = "danger" | "control" | "watch";
export interface ZoneThresholds { danger: number; control: number }
/** The common defaults. A study sets its own beside sector and size. */
export const DEFAULT_THRESHOLDS: ZoneThresholds = { danger: 2.5, control: 1 };

/** A study's thresholds, or the defaults where it has none or none that make sense: the
 *  danger zone starts above the control zone, and both above nothing. */
export function thresholdsOf(study: Pick<Study, "threat_danger" | "threat_control">): ZoneThresholds {
  const danger = study.threat_danger ?? DEFAULT_THRESHOLDS.danger, control = study.threat_control ?? DEFAULT_THRESHOLDS.control;
  return control > 0 && danger > control ? { danger, control } : DEFAULT_THRESHOLDS;
}

/** The type that carries all four ratings, if this taxonomy has one. */
export const ecosystemType = (tax: Taxonomy): EntityTypeDef | undefined => tax.entityTypes.find(ratesThreat);
export const ratesThreat = (t: EntityTypeDef): boolean =>
  THREAT_FIELDS.every((k) => t.fields.some((f) => f.key === k && f.type === "scale"));

/** The columns of a table of such records, or null for a type without the ratings.
 *
 *  A stakeholder can be judged by the method's four ratings or by the two coarser scales
 *  beside them, and most studies use one of the two. The set nobody filled is left out: two
 *  empty columns read as ratings that are missing, although they stand in the other set.
 *  With neither filled, the method's own four are shown. Nothing is worked out from one set
 *  for the other. */
export function threatColumns(t: EntityTypeDef, items: EntityRecord[]): FieldDef[] | null {
  if (!ratesThreat(t)) return null;
  const four = THREAT_FIELDS.map((k) => t.fields.find((f) => f.key === k)!);
  const cols = columnFields(t).filter((f) => !four.includes(f));
  const coarse = cols.filter((f) => f.type === "scale");
  const filled = (fs: FieldDef[]) => items.some((r) => fs.some((f) => ratingOf(r, f) !== null));
  const hasCoarse = filled(coarse);
  const shown = filled(four) || !hasCoarse ? four : [];
  return [...shown, ...cols.filter((f) => hasCoarse || !coarse.includes(f))];
}

/** The threat level, or null while any of the four ratings is missing or a divisor is not
 *  positive. */
export function threatLevel(t: EntityTypeDef, r: EntityRecord): number | null {
  const [dep, pen, mat, tru] = THREAT_FIELDS.map((k) => ratingOf(r, t.fields.find((f) => f.key === k)));
  if (dep === null || pen === null || mat === null || tru === null || mat <= 0 || tru <= 0) return null;
  return (dep * pen) / (mat * tru);
}

/** A level on a threshold belongs to the zone it opens. */
export const zoneOf = (level: number, th: ZoneThresholds): Zone =>
  (level >= th.danger ? "danger" : level >= th.control ? "control" : "watch");

export const fmtLevel = (level: number): string => String(Math.round(level * 100) / 100);

// ── The map ─────────────────────────────────────────────────────────────────

export interface MapPoint { record: EntityRecord; n: number; level: number; zone: Zone; x: number; y: number }
export interface MapSector { category: string; from: number; to: number }
export interface ThreatMap {
  points: MapPoint[]; sectors: MapSector[];
  /** Radii of the danger and the control zone, on a map of radius 1. */
  rings: { danger: number; control: number };
  /** In scope, but without all four ratings. */
  unrated: EntityRecord[];
}

/** Everything the map draws, on a unit circle, so the screen and the report cannot place
 *  one stakeholder in two spots.
 *
 *  The distance falls with the threat level on ONE logarithmic scale from edge to centre:
 *  a level is a ratio of products, 1/16 to 16 on four-step scales, and on a linear scale
 *  the whole watch zone would be a rim nobody could read. Each stakeholder gets the same
 *  angle, so a category's sector is as wide as it has members. */
export function threatMap(tax: Taxonomy, study: Study): ThreatMap | null {
  const t = ecosystemType(tax);
  if (!t) return null;
  const all = study.entities.filter((e) => e.type === t.key && !isSetBack(tax, e));
  if (!all.length) return null;
  const th = thresholdsOf(study);
  const catF: FieldDef | undefined = t.fields.find((f) => f.type === "enum" && !f.toggle);
  const cat = (r: EntityRecord) => (catF ? String(r.values[catF.key] ?? "") : "");
  const order = (c: string) => { const i = catF?.options?.indexOf(c) ?? -1; return i < 0 ? 999 : i; };

  const rated = all.map((record) => ({ record, level: threatLevel(t, record) }))
    .filter((x): x is { record: EntityRecord; level: number } => x.level !== null)
    .sort((a, b) => order(cat(a.record)) - order(cat(b.record)) || b.level - a.level);
  const top = (k: string) => t.fields.find((f) => f.key === k)?.scaleLabels?.length ?? 4;
  const hi = Math.max(top("dependency") * top("penetration"), th.danger * 1.5);
  const lo = Math.min(1 / (top("cyber_maturity") * top("trust")), th.control / 1.5);
  // Neither the centre nor the rim is a place a mark can be read on.
  const radius = (level: number) => 0.06 + 0.88 * (1 - (Math.log(Math.min(hi, Math.max(lo, level))) - Math.log(lo)) / (Math.log(hi) - Math.log(lo)));

  const step = (2 * Math.PI) / Math.max(1, rated.length), start = -Math.PI / 2;
  const points = rated.map(({ record, level }, i): MapPoint => {
    const a = start + (i + 0.5) * step, r = radius(level);
    return { record, n: i + 1, level, zone: zoneOf(level, th), x: r * Math.cos(a), y: r * Math.sin(a) };
  });
  const sectors: MapSector[] = [];
  rated.forEach(({ record }, i) => {
    const c = cat(record), last = sectors[sectors.length - 1];
    if (last && last.category === c) last.to = start + (i + 1) * step;
    else sectors.push({ category: c, from: start + i * step, to: start + (i + 1) * step });
  });
  return { points, sectors, rings: { danger: radius(th.danger), control: radius(th.control) },
    unrated: all.filter((r) => threatLevel(t, r) === null) };
}
