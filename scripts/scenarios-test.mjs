// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Workshop 3: threat levels and zones, scenarios derived from the links of workshops 1-3,
// records grouped into the scenario they are paths of - and that a study written under the
// schema before all this loads with every value it had.
//
// Run: npm run test:scenarios
import { pathToFileURL } from "node:url";
import { OUTSIDE_STUDY, SIBLINGS } from "./outside-study.mjs";

const need = (n) => { const v = process.env[n]; if (!v) { console.error(`set ${n}`); process.exit(2); } return v; };
const X = await import(pathToFileURL(need("MOD")).href);
const { DEFAULT_TAXONOMY: tax, TAXONOMY_SCHEMA_VERSION } = X;

let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? (pass++, console.log("✓", name)) : (fail++, console.log("✗", name, extra)); };
const clone = (o) => JSON.parse(JSON.stringify(o));
const near = (a, b) => a !== null && Math.abs(a - b) < 1e-9;

// ── threat level and zones ──────────────────────────────────────────────────
{
  const t = X.ecosystemType(tax);
  const sh = (id, d, p, m, v, more = {}) => ({ id, type: t.key, values: { name: id, category: "Supplier", dependency: d, penetration: p, cyber_maturity: m, trust: v, ...more } });
  ok("the level is dependency × penetration over maturity × trust", near(X.threatLevel(t, sh("a", 4, 3, 2, 1)), 6));
  ok("...and reaches both ends of the scale", near(X.threatLevel(t, sh("a", 4, 4, 1, 1)), 16) && near(X.threatLevel(t, sh("a", 1, 1, 4, 4)), 1 / 16));
  ok("one rating missing is no level", X.threatLevel(t, sh("a", 4, 3, undefined, 1)) === null);
  ok("a zero divisor is no level, not infinity", X.threatLevel(t, sh("a", 4, 3, 0, 1)) === null);
  ok("exposure and reliability do not stand in for the four", X.threatLevel(t, { id: "b", type: t.key, values: { exposure: 4, reliability: 1 } }) === null);
  // Which set of ratings the table shows: the one that is filled, the method's four by default.
  const heads = (...values) => X.threatColumns(t, values.map((v, i) => ({ id: `c${i}`, type: t.key, values: v }))).filter((f) => f.type === "scale").map((f) => f.key).join();
  const four = "dependency,penetration,cyber_maturity,trust";
  ok("only the four rated: the two coarse columns stay away", heads({ dependency: 3, trust: 2 }) === four);
  ok("only the coarse ones rated: they stand alone", heads({ exposure: 3 }) === "exposure,reliability");
  ok("both rated: all six", heads({ exposure: 3 }, { trust: 1 }) === `${four},exposure,reliability`);
  ok("nothing rated: the method's four", heads({}) === four && heads() === four);
  ok("a type without the ratings is left alone", X.threatColumns(tax.entityTypes.find((x) => x.key === "business_asset"), []) === null);
  const d = X.DEFAULT_THRESHOLDS;
  ok("a level on a threshold belongs to the zone it opens", X.zoneOf(2.5, d) === "danger" && X.zoneOf(2.49, d) === "control" && X.zoneOf(1, d) === "control" && X.zoneOf(0.99, d) === "watch");
  ok("a study's own thresholds are used", X.zoneOf(3, X.thresholdsOf({ threat_danger: 4, threat_control: 2 })) === "control");
  ok("thresholds the wrong way round are not", X.thresholdsOf({ threat_danger: 1, threat_control: 2 }) === d);

  const study = { id: "s", name: "s", entities: [sh("high", 4, 4, 1, 1), sh("mid", 2, 2, 2, 1, { category: "Partner" }), sh("low", 1, 2, 3, 3), sh("open", 2, 2, undefined, 2), sh("gone", 4, 4, 1, 1, { scope: "out of scope" })] };
  const map = X.threatMap(tax, study), dist = (id) => { const p = map.points.find((q) => q.record.id === id); return Math.hypot(p.x, p.y); };
  ok("the closer to the centre, the higher the level", dist("high") < dist("mid") && dist("mid") < dist("low"));
  ok("every mark lies in the ring of its zone", map.points.every((p) => { const r = Math.hypot(p.x, p.y);
    return p.zone === "danger" ? r <= map.rings.danger : p.zone === "control" ? r <= map.rings.control && r > map.rings.danger : r > map.rings.control && r <= 1; }));
  ok("one sector per category, together the whole circle", map.sectors.length === 2 && near(map.sectors.reduce((n, s) => n + s.to - s.from, 0), 2 * Math.PI));
  ok("unrated is named, out of scope is absent", map.unrated.map((r) => r.id).join() === "open" && !map.points.some((p) => p.record.id === "gone"));
}

// ── the invented study: what follows from its links ─────────────────────────
const fx = X.parseBundle(OUTSIDE_STUDY).studies[0];
const m = X.strategicModel(tax);
{
  ok("the seven types are found by how they refer to each other", m?.scenario.key === "strategic_scenario" && m.asset.key === "business_asset"
    && m.support.key === "supporting_asset" && m.objective.key === "target_objective" && m.source.key === "risk_origin"
    && m.feared.key === "feared_event" && m.stakeholder.key === "stakeholder" && m.objectiveF?.key === "target_objective");
  const c = X.scenarioCandidates(tax, fx);
  const names = c.map((x) => `${x.objective.id}|${x.feared.id}|${x.stakeholder.id}`).sort();
  ok("a candidate is where objective, feared event and stakeholder meet at one asset",
    names.join() === "fx-to-ransom|fx-fe-stop|fx-sh-cloud,fx-to-sell|fx-fe-leak|fx-sh-cloud", names.join());
  ok("...carrying the source, the supporting asset that makes the link and the gravity",
    c[0].source.id === "fx-ro-crime" && c[0].via[0].id === "fx-sa-hr" && c[0].gravity === 3 && c[1].gravity === null);
  const s = (id) => fx.entities.find((e) => e.id === id);
  ok("a scenario the links support has no gap", X.scenarioGaps(tax, fx, s("fx-ss-1")).length === 0);
  ok("one through a stakeholder without access says so", X.scenarioGaps(tax, fx, s("fx-ss-2")).join() === "no-access");

  const failing = (id, study) => X.lintStudy(tax, study).find((k) => k.id === id).affected.map((e) => e.id).join();
  ok("the check names exactly that one", failing("scenario-not-derivable", fx) === "fx-ss-2", failing("scenario-not-derivable", fx));

  const edit = (id, values) => { const st = clone(fx); Object.assign(st.entities.find((e) => e.id === id).values, values); return st; };
  const gaps = (st, id = "fx-ss-1") => X.scenarioGaps(tax, st, st.entities.find((e) => e.id === id)).join();
  ok("the named objective is the one that has to aim there", gaps(edit("fx-ss-1", { target_objective: "fx-to-ransom" })) === "objective-elsewhere" && gaps(edit("fx-ss-1", { target_objective: "fx-to-sell" })) === "");
  ok("a feared event on another asset breaks it", gaps(edit("fx-fe-leak", { business_asset: "fx-ba-run" })) === "" && gaps(edit("fx-to-ransom", { aims_at: [] }), "fx-ss-2") === "objective-elsewhere,no-access");
  ok("a direct attack names no stakeholder and still follows", gaps(edit("fx-ss-1", { stakeholder: null })) === "");
  ok("what is out of scope supports nothing", gaps(edit("fx-to-sell", { scope: "out of scope" })) === "objective-elsewhere" && gaps(edit("fx-fe-leak", { scope: "out of scope" })) === "no-feared-event"
    && gaps(edit("fx-sa-hr", { scope: "out of scope" })) === "no-access" && gaps(edit("fx-ro-crime", { scope: "out of scope" })) === "no-objective");

  // Another source's objective: a contradiction inside the pair.
  const other = clone(fx);
  other.entities.push({ id: "ro2", type: "risk_origin", values: { name: "Other" } }, { id: "to2", type: "target_objective", values: { name: "Theirs", risk_origin: "ro2", aims_at: ["fx-ba-pay"] } });
  other.entities.find((e) => e.id === "fx-ss-1").values.target_objective = "to2";
  ok("an objective of another source is reported", failing("objective-other-source", other) === "fx-ss-1" && failing("objective-other-source", fx) === "");

  // ── adopting, and grouping what belongs together ──────────────────────────
  const open = X.scenarioGroups(tax, fx).flatMap((g) => g.open);
  ok("a candidate a record already covers is not offered again", open.length === 1 && open[0].feared.id === "fx-fe-stop", String(open.length));
  const v = X.adoptValues(m, open[0], "Adopted");
  ok("an adopted scenario carries the pair, the way in, the event and its gravity, and no likelihood",
    v.risk_origin === "fx-ro-crime" && v.target_objective === "fx-to-ransom" && v.stakeholder === "fx-sh-cloud" && v.feared_event === "fx-fe-stop" && v.gravity === 3 && !("likelihood" in v));
  const adopted = clone(fx);
  adopted.entities.push({ id: "new", type: "strategic_scenario", values: v });
  Object.assign(adopted.entities.find((e) => e.id === "fx-ss-2").values, { target_objective: "fx-to-ransom" });
  const groups = X.scenarioGroups(tax, adopted).filter((g) => g.paths.length);
  ok("records sharing pair and feared event are one scenario with two paths", groups.some((g) => g.paths.map((p) => p.record.id).sort().join() === "fx-ss-2,new"), groups.map((g) => g.paths.length).join());
  ok("...and nothing is left to propose", X.scenarioGroups(tax, adopted).every((g) => !g.open.length));
  const md = X.reportMarkdown(tax, adopted);
  const block = md.slice(md.indexOf("Extort a ransom → Payroll run fails"), md.length).split("\n\n").slice(0, 2).join("\n");
  ok("the report prints them together", /Ransomware via the mail service/.test(block) && /Adopted/.test(block), block.slice(0, 300));
  ok("...with what does not follow", /has no access to a supporting asset/.test(block));
  ok("an unrated scale is no rating in the report", !/negligible/.test(X.reportMarkdown(tax, fx).replace(/<svg[\s\S]*?<\/svg>/g, "")));
}

// ── a path decided against ──────────────────────────────────────────────────
{
  const leave = (values) => { const st = clone(fx); st.entities.push({ id: "out", type: "strategic_scenario",
    values: { name: "Left out", risk_origin: "fx-ro-crime", target_objective: "fx-to-ransom", stakeholder: "fx-sh-cloud", feared_event: "fx-fe-stop", scope: "out of scope", scope_reason: "rejected", ...values } }); return st; };
  const st = leave({}), out = (s) => X.scenarioGroups(tax, s).flatMap((g) => g.excluded.map((e) => e.record.id)).join();
  ok("a scenario out of scope is an excluded path and not proposed again", out(st) === "out" && !X.openCandidates(tax, st).length && X.openCandidates(tax, fx).length === 1);
  ok("...the report names it with its reason", /- Excluded: Left out - via .* - rejected/.test(X.reportMarkdown(tax, st)));
  ok("excluded for another event leaves this one open", X.openCandidates(tax, leave({ feared_event: "fx-fe-leak" })).length === 1);
  const both = leave({}); both.entities.push({ id: "in", type: "strategic_scenario", values: { ...both.entities.at(-1).values, scope: "in scope" } });
  ok("a scenario in scope outweighs one out of it", out(both) === "" && X.scenarioGroups(tax, both).some((g) => g.paths.some((p) => p.record.id === "in")));
  const one2 = X.parseBundle(SIBLINGS).studies[0];
  Object.assign(one2.entities.find((e) => e.id === "fs-a3").values, { leads_to: ["fs-fe-leak", "fs-fe-stop"] });
  one2.entities = one2.entities.filter((e) => e.id !== "fs-ss-2");
  for (const e of one2.entities) if (["fs-ss-1", "fs-op-1", "fs-a1", "fs-a2", "fs-a3"].includes(e.id)) e.values.scope = "out of scope";
  ok("an attack with two damages taken out is proposed for neither", !X.openCandidates(tax, one2).length);
}

// ── the sample study, gaps documented ───────────────────────────────────────
{
  const study = X.makeSampleStudy();
  const rows = study.entities.filter((e) => e.type === "strategic_scenario").map((e) => `${e.values.name}: ${X.scenarioGaps(tax, study, e).join("+") || "follows"}`);
  // Two of the four follow. The device vendor reaches the clinical network, which carries
  // emergency care and not the records it is said to disclose; the insider has no objective
  // on file. Both are the kind of finding the check exists for, so the sample keeps them.
  ok("the sample's scenarios: two follow, two show what the check is for", rows.join(" | ") === "Ransomware via maintenance access: follows | Supply-chain compromise via device vendor: no-access"
    + " | Operational disruption by hacktivists: follows | Insider data exfiltration: no-objective", rows.join(" | "));
  const md = X.reportMarkdown(tax, study);
  ok("the report carries the threat map and its levels", /Ecosystem threat map/.test(md) && /3 · danger zone/.test(md) && /1 · control zone/.test(md));
}

// ── security need, several values in one field ──────────────────────────────
{
  const f = tax.entityTypes.find((t) => t.key === "business_asset").fields.find((x) => x.key === "security_need");
  const T = tax.entityTypes.find((t) => t.key === "business_asset");
  const rec = (id, n) => ({ id, type: "business_asset", values: { name: id, security_need: n } });
  const rows = [rec("a", ["Confidentiality", "Integrity"]), rec("b", ["Integrity"]), rec("c", []), rec("d", ["Availability"])];
  ok("several values read as a list", X.displayValue(f, ["Confidentiality", "Integrity"]) === "Confidentiality, Integrity");
  const facet = X.facetsOf(T, rows, X.displayValue).find((x) => x.field.key === "security_need");
  ok("a facet counts each value, not each combination", facet.values.find((v) => v.value === "Integrity").count === 2 && facet.values.length === 3);
  ok("...and finds every record that has it", X.filterItems(rows, T, "", { security_need: ["Integrity"] }, X.displayValue).map((r) => r.id).join() === "a,b");
  const st = clone(fx), need = (n) => { st.entities.find((e) => e.id === "fx-ba-pay").values.security_need = n; return X.lintStudy(tax, st).find((k) => k.id === "impact-not-needed").affected.map((e) => e.id).join(); };
  ok("an impact outside the asset's needs is reported, an asset without needs is not judged",
    need(["Integrity"]) === "fx-fe-leak" && need(["Confidentiality"]) === "" && need([]) === "");
}

// ── the reason a record is out of scope ─────────────────────────────────────
{
  const T = tax.entityTypes.find((t) => t.key === "strategic_scenario");
  ok("a reason stays while the record is out of scope", X.settleScope(T, { scope: "out of scope", scope_reason: "deferred" }).scope_reason === "deferred");
  ok("...and goes when it comes back", !("scope_reason" in X.settleScope(T, { scope: "in scope", scope_reason: "deferred" })));
  ok("a new record has none", !("scope_reason" in X.emptyValues(T)));
  const rows = [{ id: "a", type: T.key, values: { name: "a", scope: "out of scope", scope_reason: "deferred" } }, { id: "b", type: T.key, values: { name: "b" } }];
  ok("one reason given is enough to filter by", X.facetsOf(T, rows, X.displayValue).some((x) => x.field.key === "scope_reason"));
  const st = clone(fx); Object.assign(st.entities.find((e) => e.id === "fx-ss-2").values, rows[0].values, { name: "Later" });
  ok("the report names it", /Reason out of scope:\*\* deferred/.test(X.reportMarkdown(tax, st)));
}

// ── a study from before schema 9 ────────────────────────────────────────────
{
  const added = { strategic_scenario: ["target_objective"], stakeholder: ["dependency", "penetration", "cyber_maturity", "trust"], business_asset: ["security_need"] };
  const old = clone(tax);
  old.schemaVersion = 8;
  for (const t of old.entityTypes) t.fields = t.fields.filter((f) => f.key !== "scope_reason" && !(added[t.key] ?? []).includes(f.key));
  const now = X.reconcileTaxonomy(old);
  ok("schema 8 grows every field of schema 9", now.schemaVersion === TAXONOMY_SCHEMA_VERSION && tax.entityTypes.every((t) =>
    t.fields.every((f) => now.entityTypes.find((x) => x.key === t.key).fields.some((x) => x.key === f.key))));
  ok("...and none of them is required", tax.entityTypes.every((t) => t.fields.every((f) => !f.required || old.entityTypes.find((x) => x.key === t.key).fields.some((x) => x.key === f.key))));
  ok("the derivation works on the migrated taxonomy too", X.scenarioCandidates(now, fx).length === 2 && !!X.strategicModel(now).objectiveF);
}

// ── two scenarios that are one attack ───────────────────────────────────────
{
  const st = Object.assign(X.parseBundle(SIBLINGS).studies[0], { quantScenarios: ["fs-op-2"] }), ids = (l) => l.map((e) => e.id).sort().join();
  const pair = X.mergeCandidates(st, tax);
  ok("scenarios with the same way in and another damage are found", pair.length === 1 && pair[0].shared === 2 && pair[0].keep.id === "fs-op-1", JSON.stringify(pair.map((x) => x.shared)));
  const other = clone(st); other.entities.find((e) => e.id === "fs-ss-2").values.stakeholder = null;
  ok("...not where they come in another way", X.mergeCandidates(other, tax).length === 0);
  const late = clone(st); late.entities.find((e) => e.id === "fs-b1").values.technique = "T1190 Exploit Public-Facing Application";
  ok("...nor where only a later step is alike", X.mergeCandidates(late, tax).length === 0);

  let n = 0;
  const before = JSON.stringify(st), plan = X.mergePlan(st, tax, "fs-op-1", "fs-op-2", () => `new-${++n}`, "2026-01-01T00:00:00.000Z");
  ok("the plan changes nothing by itself", JSON.stringify(st) === before);
  ok("the shared steps stay once, the rest comes along", ids(plan.shared) === "fs-a1,fs-a2" && plan.add.length === 1 && plan.add[0].values.name === "Encrypt the disks");
  const now = X.applyPlan(st, plan), get = (id) => now.entities.find((e) => e.id === id);
  ok("the new step follows the kept chain", plan.add[0].values.predecessors.join() === "fs-a2" && plan.add[0].values.operational_scenario === "fs-op-1");
  ok("a chain read in step order has its order written down", get("fs-a2").values.predecessors.join() === "fs-a1" && get("fs-a3").values.predecessors.join() === "fs-a2");
  ok("both damages are named where they happen", get("fs-a3").values.leads_to.join() === "fs-fe-leak" && plan.add[0].values.leads_to.join() === "fs-fe-stop");
  ok("measures of the second chain act on the joined one", get("fs-m-1").values.covers.includes("fs-a1") && get("fs-m-2").values.covers.includes("new-1") && ids(plan.extended) === "fs-m-1,fs-m-2");
  ok("the risk is as grave as its worst damage", get("fs-ss-1").values.gravity === 4);
  ok("the second scenario leaves with what hangs on it, the measures stay", [...plan.retire].sort().join() === "fs-b1,fs-b2,fs-b3,fs-op-2,fs-ss-2,fs-t-2", plan.retire.join());

  const done = clone(now); for (const e of done.entities) if (plan.retire.includes(e.id)) e.values.scope = "out of scope";
  ok("the joined attack is quantified where either was", done.quantScenarios.join() === "fs-op-1");
  ok("one risk now leads to both", ids(X.riskDamages(done, tax, done.entities.find((e) => e.id === "fs-ss-1"))) === "fs-fe-leak,fs-fe-stop");
  ok("...and is not offered again", X.mergeCandidates(done, tax).length === 0);
  const groups = X.scenarioGroups(tax, done);
  ok("the second damage is no longer a candidate through that stakeholder", !groups.some((g) => g.open.some((c) => c.feared.id === "fs-fe-stop")) && groups.some((g) => g.paths.some((p) => p.also.some((e) => e.id === "fs-fe-stop"))));
  const failing = (id, study) => X.lintStudy(tax, study).find((k) => k.id === id).affected.map((e) => e.id).join();
  ok("a feared event only a chain names is in use", failing("feared-unused", done) === "");
  ok("a gravity that matches the worst damage passes", failing("gravity-below-damage", done) === "");
  done.entities.find((e) => e.id === "fs-ss-1").values.gravity = 2;
  ok("...a lower one is named", failing("gravity-below-damage", done) === "fs-ss-1");
  const md = X.reportMarkdown(tax, done);
  ok("the report lists each damage with its frequency", /What one attack does/.test(md) && /also leads to Bottling line stands still/.test(md));

  const back = X.mergePlan(st, tax, "fs-op-2", "fs-op-1", () => `x-${++n}`, "2026-01-01T00:00:00.000Z");
  ok("it works the other way round", back.add.length === 1 && back.add[0].values.name === "Copy the orders" && back.add[0].values.predecessors.join() === "fs-b2");
}

console.log(`\n${pass}/${pass + fail} workshop-3 assertions passed · ${fail} failed`);
process.exit(fail ? 1 : 0);
