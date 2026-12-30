// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Unit test for the study change log: the hash chain, and what it does and does not
// detect. These are the claims the tool makes to an auditor, so they are pinned here
// rather than left to hold by accident.
//
// Run: npm run test:audit
import { pathToFileURL } from "node:url";

const need = (n) => { const v = process.env[n]; if (!v) { console.error(`set ${n}`); process.exit(2); } return v; };
const { sealLog, appendLog, appendAll, verifyLog, hashValues, entryOf, diffValues, entryKey, verdictText, deletedRefs } = await import(pathToFileURL(need("MOD_A")).href);
const { makeSampleStudy } = await import(pathToFileURL(need("MOD_S")).href);

let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? (pass++, console.log("✓", name)) : (fail++, console.log("✗", name, extra)); };
const clone = (o) => JSON.parse(JSON.stringify(o));

// A tiny study: two records, one of them edited once.
const recs = [
  { id: "a", values: { name: "Alpha", sev: 3 } },
  { id: "b", values: { name: "Beta", sev: 1 } },
];
const base = (id, kind, ts, extra = {}) => ({
  ts, editor: "Analyst A", kind, entity: id, entityType: "thing",
  title: recs.find((r) => r.id === id).values.name, ...extra,
});
const mkLog = () => sealLog([
  base("a", "create", "2026-01-01T00:00:00.000Z", { state: hashValues(recs[0].values) }),
  base("b", "create", "2026-01-02T00:00:00.000Z", { state: hashValues({ name: "Beta", sev: 2 }) }),
  base("b", "update", "2026-01-03T00:00:00.000Z", {
    changes: [{ field: "sev", from: 2, to: 1 }], comment: "lowered", state: hashValues(recs[1].values),
  }),
]);

// ── the chain itself ──────────────────────────────────────────────────────
{
  const log = mkLog();
  ok("a sealed log verifies", verifyLog(log, recs).ok);
  ok("entries are numbered from 1, consecutively", log.map((e) => e.seq).join() === "1,2,3");
  ok("the first entry has no predecessor", log[0].prevHash === "");
  ok("each entry links to the one before it", log[1].prevHash === log[0].hash && log[2].prevHash === log[1].hash);
  ok("appending keeps it valid", verifyLog(appendLog(log, base("a", "update", "2026-01-04T00:00:00.000Z",
    { changes: [{ field: "sev", from: 3, to: 4 }], state: hashValues({ ...recs[0].values, sev: 4 }) })),
    [{ id: "a", values: { ...recs[0].values, sev: 4 } }, recs[1]]).ok);
  ok("a record's own history is the log filtered by id", entryOf(log, "b").length === 2 && entryOf(log, "a").length === 1);
}

// ── what tampering with the log looks like ────────────────────────────────
{
  const t = (label, mutate, expect) => {
    const log = clone(mkLog());
    mutate(log);
    const v = verifyLog(log, recs);
    ok(label, expect(v), JSON.stringify({ chainBroken: v.chainBroken, brokenAt: v.brokenAt, drifted: v.drifted, untracked: v.untracked }));
  };
  const broken = (v) => v.chainBroken && !v.ok;
  t("rewriting an editor breaks the chain", (l) => { l[0].editor = "someone else"; }, broken);
  t("rewriting a recorded value breaks the chain", (l) => { l[2].changes[0].to = 99; }, broken);
  t("rewriting a comment breaks the chain", (l) => { l[2].comment = "tampered"; }, broken);
  t("back-dating an entry breaks the chain", (l) => { l[1].ts = "2020-01-01T00:00:00.000Z"; }, broken);
  t("deleting an entry from the middle breaks the chain", (l) => l.splice(1, 1), broken);
  t("reordering entries breaks the chain", (l) => { [l[0], l[1]] = [l[1], l[0]]; }, broken);
  t("renumbering to hide a gap breaks the chain", (l) => { l.splice(1, 1); l[1].seq = 2; }, broken);
  t("naively appending an entry breaks the chain",
    (l) => l.push({ seq: 4, ts: "2026-01-05T00:00:00.000Z", editor: "x", kind: "update", entity: "a", entityType: "thing", title: "Alpha", prevHash: "", hash: "" }), broken);
  t("the first broken entry is named", (l) => { l[1].editor = "x"; }, (v) => v.brokenAt === 2);
}

// ── what an edit made OUTSIDE the application looks like ──────────────────
{
  const log = mkLog();
  const edited = [{ id: "a", values: { name: "Alpha", sev: 4 } }, recs[1]];   // sev changed in the file
  const v = verifyLog(log, edited);
  ok("editing a value in the file leaves the chain intact", !v.chainBroken);
  ok("...but the record no longer matches the log", !v.ok && v.drifted.join() === "a");

  const added = [...recs, { id: "c", values: { name: "Gamma" } }];
  const v2 = verifyLog(log, added);
  ok("a record added to the file from outside is reported as untracked", !v2.ok && v2.untracked.join() === "c");

  // Truncating the tail keeps the chain consistent - it is the state fingerprint that
  // catches it, which is exactly why the log binds itself to the data.
  const v3 = verifyLog(log.slice(0, 2), recs);
  ok("truncating the log at the end still leaves a consistent chain", !v3.chainBroken);
  ok("...but the newest state no longer matches, so it is caught", !v3.ok && v3.drifted.join() === "b");
}

// ── deletes outlive their records ─────────────────────────────────────────
{
  const log = appendLog(mkLog(), { ts: "2026-01-05T00:00:00.000Z", editor: "Analyst B", kind: "delete",
    entity: "b", entityType: "thing", title: "Beta", comment: "out of scope" });
  const v = verifyLog(log, [recs[0]]);                    // "b" is gone from the study
  ok("a deleted record verifies once it is gone", v.ok);
  ok("its entries stay in the log", entryOf(log, "b").length === 3);
  ok("the entry still carries the title, so the timeline can name it", entryOf(log, "b").pop().title === "Beta");
  const stillThere = verifyLog(log, recs);
  ok("a record that was deleted but is still in the file is reported", !stillThere.ok && stillThere.untracked.join() === "b");
}

// ── re-sealing: what confirming an import does ────────────────────────────
{
  const tampered = clone(mkLog());
  tampered[0].editor = "forged";
  ok("the tampered log is rejected", verifyLog(tampered, recs).chainBroken);
  const resealed = sealLog(tampered.map(({ seq, hash, prevHash, ...rest }) => rest));
  ok("re-sealing makes it verify again", verifyLog(resealed, recs).ok);
  ok("...and re-sealing does NOT restore the original content", resealed[0].editor === "forged");
  const withImport = appendAll(resealed, recs.map((r) => ({
    ts: "2026-02-01T00:00:00.000Z", editor: "Analyst C", kind: "import", entity: r.id,
    entityType: "thing", title: r.values.name, comment: "Imported from “peer.json”.", state: hashValues(r.values),
  })));
  ok("the import is recorded as such", withImport.filter((e) => e.kind === "import").length === 2);
  ok("the study verifies after the import", verifyLog(withImport, recs).ok);
}

// ── fingerprints and diffs ────────────────────────────────────────────────
{
  ok("a value fingerprint ignores key order",
    hashValues({ a: 1, b: 2 }) === hashValues({ b: 2, a: 1 }));
  ok("...but not the values themselves", hashValues({ a: 1 }) !== hashValues({ a: 2 }));
  ok("nested values are covered", hashValues({ a: [1, 2] }) !== hashValues({ a: [2, 1] }));
  ok("a diff reports only what changed",
    diffValues({ a: 1, b: 2 }, { a: 1, b: 3 }).map((c) => c.field).join() === "b");
}

// ── the sample study ships a valid, complete log ──────────────────────────
{
  const s = makeSampleStudy();
  const v = verifyLog(s.log, s.entities);
  ok("the sample study's log verifies", v.ok, JSON.stringify({ drifted: v.drifted.length, untracked: v.untracked.length }));
  ok("every record in the sample is covered by the log",
    new Set(s.log.map((e) => e.entity)).size === s.entities.length,
    `${new Set(s.log.map((e) => e.entity)).size} of ${s.entities.length}`);
  ok("no record carries a legacy per-entity history any more", s.entities.every((e) => !e.history));
  ok("the sample shows real edits, not just creates", s.log.filter((e) => e.kind === "update").length >= 4);
}

// ── what an import must state about its source ────────────────────────────
{
  const good = mkLog();
  ok("a sound file is described as such", verdictText(verifyLog(good, recs)) === "change log complete and matching");

  const broken = clone(good); broken[0].editor = "forged";
  ok("a tampered log is named as broken", /broken at entry 1/.test(verdictText(verifyLog(broken, recs))));

  const edited = [{ id: "a", values: { name: "Alpha", sev: 9 } }, recs[1]];
  ok("an edited value is named", /1 record edited outside the app/.test(verdictText(verifyLog(good, edited))));

  const extra = [...recs, { id: "c", values: { name: "Gamma" } }];
  ok("a record missing from the log is named", /1 record missing from the log/.test(verdictText(verifyLog(good, extra))));

  // Adopting a colleague's entries must not duplicate what we already hold.
  const mine = mkLog();
  const theirs = appendLog(mkLog(), base("a", "update", "2026-01-06T00:00:00.000Z",
    { changes: [{ field: "sev", from: 3, to: 5 }], comment: "peer edit", state: hashValues({ name: "Alpha", sev: 5 }) }));
  const seen = new Set(mine.map(entryKey));
  const adopted = theirs.map(({ seq, hash, prevHash, ...r }) => r).filter((e) => !seen.has(entryKey(e)));
  ok("only the entries we do not already hold are adopted", adopted.length === 1 && adopted[0].comment === "peer edit");
  ok("the adopted entry keeps its author and date",
    adopted[0].editor === "Analyst A" && adopted[0].ts === "2026-01-06T00:00:00.000Z");
  const merged = appendAll(mine, adopted);
  ok("the merged chain verifies", verifyLog(merged, [{ id: "a", values: { name: "Alpha", sev: 5 } }, recs[1]]).ok);
  ok("...and is numbered without gaps", merged.map((e) => e.seq).join() === "1,2,3,4");
}

// ── a destructive import belongs IN the chain, not instead of it ──────────
{
  // Our chain, then a file that replaces the study: one record dropped, one changed.
  const mine = mkLog();
  const dropped = { ts: "2026-03-01T00:00:00.000Z", editor: "Analyst C", kind: "delete", entity: "b",
    entityType: "thing", title: "Beta", comment: "Not present in “peer.json”; dropped when that file replaced this study." };
  const changedRec = { id: "a", values: { name: "Alpha", sev: 7 } };
  const fix = { ts: "2026-03-01T00:00:00.000Z", editor: "Analyst C", kind: "import", entity: "a",
    entityType: "thing", title: "Alpha", comment: "Taken over", state: hashValues(changedRec.values) };
  const marker = { ts: "2026-03-01T00:00:00.000Z", editor: "Analyst C", kind: "import", entity: "",
    entityType: "", title: "Study", comment: "Replaced by “peer.json”" };
  const after = appendAll(mine, [dropped, fix, marker]);
  ok("a destructive import keeps the entries that came before it", after.length === mine.length + 3);
  ok("...continues the numbering", after[after.length - 1].seq === mine.length + 3);
  ok("...and still verifies against the replaced contents", verifyLog(after, [changedRec]).ok);
  ok("the dropped record is recorded as a deletion, with its name",
    after.some((e) => e.kind === "delete" && e.title === "Beta"));
  ok("the study-scope entry never makes a record look tracked",
    verifyLog(after, [changedRec, { id: "", values: {} }]).untracked.join() === "");
}

// ── what a record lost to a deletion, read back out of the log ──────────────
// The mark shown where a reference used to be is derived from here rather than kept in the
// data: a deletion clears the reference, so the record itself no longer knows. The log has
// both halves - the delete entry with the title as of that moment, and the update entry
// written for the survivor.
{
  const log = [
    { seq: 1, ts: "t1", editor: "x", kind: "delete", entity: "gone-1", entityType: "supporting_asset", title: "HIS database server" },
    { seq: 2, ts: "t1", editor: "x", kind: "update", entity: "step-1", entityType: "kill_chain_step", title: "Phishing",
      changes: [{ field: "targets_asset", from: "gone-1", to: null }] },
    { seq: 3, ts: "t1", editor: "x", kind: "update", entity: "measure-1", entityType: "security_measure", title: "MFA",
      changes: [{ field: "protects", from: ["gone-1", "keep-1"], to: ["keep-1"] }] },
    { seq: 4, ts: "t1", editor: "x", kind: "update", entity: "step-2", entityType: "kill_chain_step", title: "Other",
      changes: [{ field: "targets_asset", from: "keep-1", to: null }] },
  ];
  const a = deletedRefs(log, "step-1");
  ok("a single reference that lost a deleted target is reported, with the title it had",
    a.get("targets_asset")?.[0]?.title === "HIS database server", JSON.stringify([...a]));
  const b2 = deletedRefs(log, "measure-1");
  ok("...and so is one entry dropped from a list", b2.get("protects")?.length === 1);
  const c = deletedRefs(log, "step-2");
  ok("a reference cleared for any OTHER reason is not marked as deleted", c.size === 0,
    "keep-1 was never deleted");
  ok("a record with no history at all has nothing to report", deletedRefs(log, "unknown").size === 0);
  ok("...and neither has an empty log", deletedRefs([], "step-1").size === 0);
}

// ── a study written outside the app, through the store's own import ─────────
{
  const { useStore, parseBundle, parseOscalCatalog, DEFAULT_TAXONOMY, catalogTargets } = await import(pathToFileURL(need("MOD_ST")).href);
  const { OUTSIDE_STUDY } = await import("./outside-study.mjs");
  const store = () => useStore.getState();
  const fx = () => store().studies.find((s) => s.id === "fx-study");
  const clean = (s) => s.log.every((e) => typeof e.ts === "string" && !Number.isNaN(Date.parse(e.ts)));

  store().applyBundle(parseBundle(OUTSIDE_STUDY), { studiesMode: "merge", source: "outside.yaml" });
  ok("no log entry is without a timestamp", clean(fx()), JSON.stringify(fx().log.filter((e) => !e.ts).length));
  ok("the chain verifies and accounts for every record", verifyLog(fx().log, fx().entities).ok);
  ok("the records are entered as imported, not as created by nobody",
    fx().log.length === 15 && fx().log.every((e) => e.kind === "import"), fx().log.map((e) => e.kind).join());
  ok("the closing entry says the file had no log, rather than vouching for one",
    /no change log in the file/.test(fx().log.at(-1).comment), fx().log.at(-1).comment);
  ok("unrated stays unrated", !("criticality" in fx().entities.find((e) => e.id === "fx-ba-pay").values));

  const before = fx().log.length;
  store().applyBundle(parseBundle(OUTSIDE_STUDY), { studiesMode: "merge", source: "outside.yaml" });
  ok("importing it again adds only the note that it was imported", fx().log.length === before + 1, `${before} → ${fx().log.length}`);

  store().applyBundle({ kind: "ebios-data", version: 2, studies: [{ id: "noid", name: "N", organization: "", scope: "",
    entities: [{ type: "business_asset", values: { name: "Nameless" } }] }] }, { studiesMode: "merge" });
  const noid = store().studies.find((s) => s.id === "noid");
  ok("a record without an id is accounted for under the one it is given", verifyLog(noid.log, noid.entities).ok && clean(noid));

  // ── requirements recorded under a publisher's internal identifier ─────────
  const uuid = "_0a1b2c3d-1111-4222-8333-444455556666";
  const fw = parseOscalCatalog(JSON.stringify({ catalog: { metadata: { title: "Invented" }, groups: [{
    id: "_0a1b2c3d-1111-4222-8333-000000000000", title: "Configuration", props: [{ name: "label", value: "CFG" }],
    controls: [
      { id: uuid, title: "First", props: [{ name: "label", value: "CFG.1" }], parts: [{ name: "statement", prose: "Text." }] },
      { id: "cfg-2", title: "Second", props: [{ name: "label", value: "CFG-2" }] },
    ] }] } }), "x");
  const target = catalogTargets(DEFAULT_TAXONOMY).find((t) => t.kind === "requirement");
  const rec = (id, ref_id, framework, more = {}) => ({ id, type: target.type.key, values: { name: "R " + id, ref_id, framework, ...more } });
  store().applyBundle({ kind: "ebios-data", version: 2, studies: [{ id: "old", name: "Old", organization: "", scope: "", entities: [
    rec("r1", uuid, "An earlier title", { category: "_0a1b2c3d-1111-4222-8333-000000000000 Configuration", description: `mine, ${uuid}` }),
    rec("r2", "cfg-2", "Invented"), rec("r3", "cfg-2", "Another framework"), rec("r4", "OWN.1", "House rules"),
  ] }] }, { studiesMode: "merge" });
  store().setActiveStudy("old");
  const old = () => store().studies.find((s) => s.id === "old");
  const val = (id, k = "ref_id") => old().entities.find((e) => e.id === id).values[k];
  const [first, second] = fw.items;
  ok("a record under the old identifier is recognised, so an import adds no duplicate",
    target.exists([{ ...old().entities[1] }], fw, second) && !target.exists([{ ...old().entities[2] }], fw, second));
  const n = old().log.length;
  store().relabelRequirements(fw);
  ok("a UUID becomes the label, whatever the framework was called then", val("r1") === "CFG.1", val("r1"));
  ok("...and the category with it", val("r1", "category") === "CFG Configuration", val("r1", "category"));
  ok("...while prose is left alone", val("r1", "description") === `mine, ${uuid}`);
  ok("a short id is only read inside its own framework", val("r2") === "CFG-2" && val("r3") === "cfg-2" && val("r4") === "OWN.1");
  ok("the change is in the log, as the system's", old().log.length === n + 2
    && old().log.slice(n).every((e) => e.editor === "system" && e.kind === "update" && e.changes.length) && verifyLog(old().log, old().entities).ok);
  store().relabelRequirements(fw);
  ok("a second run finds nothing", old().log.length === n + 2);
  ok("the relabelled record is the catalogue's", target.exists(old().entities, { ...fw, name: "Invented" }, second) && first.ref_id === "CFG.1");
}

console.log(`\n${pass}/${pass + fail} audit assertions passed · ${fail} failed`);
process.exit(fail ? 1 : 0);
