// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Unit test for the additive taxonomy migration (reconcileTaxonomy).
//
// This path cannot be reached from the e2e run: that starts from empty storage and
// therefore always gets the current default taxonomy. A stored taxonomy from an older
// build only appears on a real upgrade - exactly the case where a mistake is silent and
// costs the user their customisations. Hence a dedicated test over the bundled module.
//
// Product-neutral on purpose. reconcileTaxonomy compares a stored taxonomy against the
// ACTIVE default one, so the test picks its subject out of that default - the first enum
// vocabulary with enough options to prune and regrow - rather than naming a type that only
// one product has. A sibling product built on this engine runs the same file unchanged.
//
// Run: npm run test:taxonomy   (esbuild bundles the pure module into node_modules/.cache)
import { pathToFileURL } from "node:url";

const MOD = process.env.MOD;
if (!MOD) { console.error("set MOD=<bundled taxonomy.mjs>"); process.exit(2); }
const { DEFAULT_TAXONOMY, TAXONOMY_SCHEMA_VERSION, isSetBack, reconcileTaxonomy, toggleStates, emptyValues } = await import(pathToFileURL(MOD).href);

let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? (pass++, console.log("✓", name)) : (fail++, console.log("✗", name)); };
const clone = (o) => JSON.parse(JSON.stringify(o));

/** Two enum vocabularies out of the active default: one to prune and regrow, a second to
 *  show the migration is not specific to the first. Both need at least three options. */
const enums = [];
for (const t of DEFAULT_TAXONOMY.entityTypes) {
  for (const f of t.fields) if (f.type === "enum" && (f.options?.length ?? 0) >= 3) enums.push({ type: t.key, field: f.key, full: [...f.options] });
}
if (enums.length < 2) { console.error("the active taxonomy has fewer than two enum vocabularies to test against"); process.exit(2); }
const SUBJECT = enums[0], OTHER = enums.find((e) => e.type !== SUBJECT.type || e.field !== SUBJECT.field);
const NEWEST = SUBJECT.full[SUBJECT.full.length - 1];        // stands in for the option a new build added
const KEPT = SUBJECT.full.slice(0, SUBJECT.full.length - 1);

const mt = (tax) => tax.entityTypes.find((t) => t.key === SUBJECT.type).fields.find((f) => f.key === SUBJECT.field).options;
const setMt = (tax, opts) => { mt(tax).length = 0; mt(tax).push(...opts); return tax; };
/** A taxonomy as an older build would have persisted it: an earlier schema, and the
 *  subject vocabulary without its most recent option. */
const stored = () => setMt(Object.assign(clone(DEFAULT_TAXONOMY), { schemaVersion: TAXONOMY_SCHEMA_VERSION - 1 }), KEPT);

// ── The upgrade case ──────────────────────────────────────────────────────
const old = stored();
const migrated = reconcileTaxonomy(old);
ok(`a stored vocabulary gains the option the default has since added (${SUBJECT.type}.${SUBJECT.field} → ${NEWEST})`,
  mt(migrated).length === SUBJECT.full.length && mt(migrated).includes(NEWEST));
ok("existing options keep their order", mt(migrated).slice(0, KEPT.length).join() === KEPT.join());
ok("the stored taxonomy is not mutated in place", mt(old).length === KEPT.length && old.schemaVersion === TAXONOMY_SCHEMA_VERSION - 1);
ok("schema version is stamped forward", migrated.schemaVersion === TAXONOMY_SCHEMA_VERSION);

// ── Customisations must survive ───────────────────────────────────────────
const custom = setMt(stored(), ["Eigenwert A", "Eigenwert B"]);
ok("a replaced vocabulary is left alone", mt(reconcileTaxonomy(custom)).join() === "Eigenwert A,Eigenwert B");
ok("a replaced vocabulary is still version-stamped", reconcileTaxonomy(custom).schemaVersion === TAXONOMY_SCHEMA_VERSION);

const extended = stored();
mt(extended).push("Eigene Ergänzung");
const ext = mt(reconcileTaxonomy(extended));
ok("an own extra option survives alongside the new default", ext.includes("Eigene Ergänzung") && ext.includes(NEWEST));

// ── Runs at most once ─────────────────────────────────────────────────────
const pruned = setMt(stored(), KEPT.slice(0, 2));              // the user deleted some options
const once = reconcileTaxonomy(pruned);
ok("a pruned vocabulary is topped up once", mt(once).length === SUBJECT.full.length);
ok("a deleted option is not resurrected on the next load", reconcileTaxonomy(once) === once);
ok("the current default is returned unchanged", reconcileTaxonomy(DEFAULT_TAXONOMY) === DEFAULT_TAXONOMY);
ok("re-running on a migrated taxonomy is a no-op", reconcileTaxonomy(migrated) === migrated);
ok("a taxonomy with no schemaVersion migrates", reconcileTaxonomy({ ...stored(), schemaVersion: undefined }).schemaVersion === TAXONOMY_SCHEMA_VERSION);

// ── The generic meta-schema must not be assumed to be the default one ─────
const weird = stored();
weird.entityTypes.push({ key: "my_type", label: "X", labelPlural: "Xs", group: DEFAULT_TAXONOMY.groups[0].key, fields: [{ key: "k", label: "K", type: "enum", options: ["a"] }] });
ok("unknown entity types pass through untouched", reconcileTaxonomy(weird).entityTypes.find((t) => t.key === "my_type").fields[0].options.join() === "a");

const missing = stored();
missing.entityTypes = missing.entityTypes.filter((t) => t.key !== DEFAULT_TAXONOMY.entityTypes[0].key);
ok("a taxonomy missing a default type still migrates", reconcileTaxonomy(missing).entityTypes.length === stored().entityTypes.length - 1);

const noEnums = { ...stored(), entityTypes: [{ key: SUBJECT.type, label: "M", labelPlural: "Ms", group: DEFAULT_TAXONOMY.groups[0].key, fields: [{ key: "name", label: "Name", type: "text" }] }] };
ok("a type without enum fields is left as-is", reconcileTaxonomy(noEnums).entityTypes[0].fields.length === 1);

// Migration is generic: a second, unrelated vocabulary is reconciled the same way.
const second = stored();
const other = second.entityTypes.find((t) => t.key === OTHER.type).fields.find((f) => f.key === OTHER.field);
other.options = other.options.slice(0, 2);
ok(`any default enum vocabulary is reconciled, not just the first (${OTHER.type}.${OTHER.field})`,
  reconcileTaxonomy(second).entityTypes.find((t) => t.key === OTHER.type).fields.find((f) => f.key === OTHER.field).options.join() === OTHER.full.join());

// ── Where a field's values come from ──────────────────────────────────────
// A build may tell a field which published vocabulary it draws on. That declaration has
// to reach a taxonomy stored before it existed, or the field can never be refreshed from
// the source again. Driven by declaring it on the default for the length of this block,
// so the check holds whichever profile is active - and removed again afterwards.
const defField = DEFAULT_TAXONOMY.entityTypes.find((t) => t.key === SUBJECT.type).fields.find((f) => f.key === SUBJECT.field);
const hadVocabulary = defField.vocabulary;
defField.vocabulary = "test_source";
const fld = (tax) => tax.entityTypes.find((t) => t.key === SUBJECT.type).fields.find((f) => f.key === SUBJECT.field);
/** As a build that did not yet declare the source would have stored it. */
const beforeDeclared = () => { const t = stored(); delete fld(t).vocabulary; return t; };

ok("a stored field gains the declaration of where its values come from",
  fld(reconcileTaxonomy(beforeDeclared())).vocabulary === "test_source");
const ownOptions = setMt(beforeDeclared(), ["Eigenwert A", "Eigenwert B"]);
ok("...even where the user replaced the options, so the field stays refreshable",
  fld(reconcileTaxonomy(ownOptions)).vocabulary === "test_source"
  && fld(reconcileTaxonomy(ownOptions)).options.join() === "Eigenwert A,Eigenwert B");
const ownSource = beforeDeclared();
fld(ownSource).vocabulary = "meine_quelle";
ok("...but a source the user set is not overwritten",
  fld(reconcileTaxonomy(ownSource)).vocabulary === "meine_quelle");
if (hadVocabulary === undefined) delete defField.vocabulary; else defField.vocabulary = hadVocabulary;
ok("the default is left as this check found it", defField.vocabulary === hadVocabulary);

// The same silent kind of loss, one level down: a record stored before the switch existed
// carries no value for it. Reading that as "set back" would empty an existing study's
// coverage matrix, framework radar and quantification on the first load after an upgrade.
{
  const hasSwitch = (t) => t.fields.find((f) => f.toggle && f.type === "enum" && f.options?.length === 2);
  const type = DEFAULT_TAXONOMY.entityTypes.find(hasSwitch);
  const f = type && hasSwitch(type);
  if (!f) ok("the active default declares a two-state switch", false);
  else {
    const r = (values) => ({ id: "r", type: type.key, values, createdAt: "", updatedAt: "" });
    ok("a record saying nothing about its switch is in play", isSetBack(DEFAULT_TAXONOMY, r({})) === false);
    ok("...as is one whose value was cleared", isSetBack(DEFAULT_TAXONOMY, r({ [f.key]: "" })) === false);
    ok("a record recorded on the first option is set back", isSetBack(DEFAULT_TAXONOMY, r({ [f.key]: f.options[0] })) === true);
    ok("...and one on the second is in play", isSetBack(DEFAULT_TAXONOMY, r({ [f.key]: f.options[1] })) === false);
  }
}

// ── a new record starts inside the perimeter ────────────────────────────────
// The switch reads its FIRST option as "taken out", and emptyValues gave every enum its
// first option - so a record was created outside the analysis, seen by no count and
// announced by nothing. The check is written against the taxonomy's own switch rather than
// the literal string, so it holds for a profile that words the two states differently.
{
  const withSwitch = DEFAULT_TAXONOMY.entityTypes.filter((t) => toggleStates(t));
  ok("the sample taxonomy has types with a scope switch", withSwitch.length > 0, `${withSwitch.length} of ${DEFAULT_TAXONOMY.entityTypes.length}`);
  const wrong = withSwitch.filter((t) => {
    const st = toggleStates(t);
    return emptyValues(t)[st.field.key] !== st.on;
  });
  ok("a new record starts in the perimeter, not out of it",
    wrong.length === 0, wrong.map((t) => `${t.key}: ${emptyValues(t)[toggleStates(t).field.key]}`).join(", "));
  // Every other enum is a choice, so a new record has none until somebody makes it.
  const plain = DEFAULT_TAXONOMY.entityTypes.flatMap((t) => (t.fields || [])
    .filter((f) => f.type === "enum" && !f.toggle && !f.onlySetBack && f.options?.length)
    .map((f) => [t, f]));
  ok("...while an ordinary enum starts unanswered",
    plain.length > 0 && plain.every(([t, f]) => emptyValues(t)[f.key] === ""),
    `${plain.length} plain enum field(s)`);
  // A rating is a judgement, so a new record has none until somebody gives it.
  const scales = DEFAULT_TAXONOMY.entityTypes.flatMap((t) => t.fields.filter((f) => f.type === "scale").map((f) => [t, f]));
  ok("a new record carries no rating", scales.length > 0 && scales.every(([t, f]) => !(f.key in emptyValues(t))), `${scales.length} scale field(s)`);
}

// ── A field the default has since added ──────────────────────────────────
// Schema 4 added the measure's "fails_with"; the engine reads it by key, so a stored
// study has to be able to enter it. Appended, and only where the stored type still
// carries most of the default's fields - a rebuilt type is the user's.
{
  const withField = DEFAULT_TAXONOMY.entityTypes.find((t) => t.fields.some((f) => f.key === "fails_with"));
  if (!withField) ok("the default taxonomy has a type with fails_with to test with", false);
  else {
    const drop = (tax, key) => { const t = tax.entityTypes.find((x) => x.key === withField.key); t.fields = t.fields.filter((f) => f.key !== key); return tax; };
    const before = drop(Object.assign(clone(DEFAULT_TAXONOMY), { schemaVersion: TAXONOMY_SCHEMA_VERSION - 1 }), "fails_with");
    const after = reconcileTaxonomy(before);
    const fields = after.entityTypes.find((t) => t.key === withField.key).fields;
    ok("a stored type gains the field the default has since added", fields.some((f) => f.key === "fails_with"));
    ok("...appended at the end, nothing reordered", fields[fields.length - 1].key === "fails_with"
      && fields.slice(0, -1).map((f) => f.key).join() === before.entityTypes.find((t) => t.key === withField.key).fields.map((f) => f.key).join());
    ok("...carrying the default's label and help", fields[fields.length - 1].help === withField.fields.find((f) => f.key === "fails_with").help);
    // A type the user rebuilt keeps its shape: fewer than half the default's fields left.
    const rebuilt = Object.assign(clone(DEFAULT_TAXONOMY), { schemaVersion: TAXONOMY_SCHEMA_VERSION - 1 });
    const rt = rebuilt.entityTypes.find((x) => x.key === withField.key);
    rt.fields = rt.fields.slice(0, 2);
    ok("a type rebuilt by the user is left alone", reconcileTaxonomy(rebuilt).entityTypes.find((x) => x.key === withField.key).fields.length === 2);
    ok("an up-to-date taxonomy is returned unchanged", reconcileTaxonomy(DEFAULT_TAXONOMY) === DEFAULT_TAXONOMY);
  }
}

// ── A vocabulary that is an order ─────────────────────────────────────────
// Schema 8 moved the tactics to ATT&CK v19, which split Defense Evasion into Stealth and
// Defense Impairment. The lanes of the kill chain are that vocabulary in that order, so a
// new option has to land where the matrix puts it, not at the end - and the retired one
// stays: a step recorded under it is the analyst's to move.
{
  const tacticF = () => DEFAULT_TAXONOMY.entityTypes.flatMap((t) => t.fields).find((f) => f.key === "tactic");
  const v18 = ["Reconnaissance", "Resource Development", "Initial Access", "Execution", "Persistence",
    "Privilege Escalation", "Defense Evasion", "Credential Access", "Discovery", "Lateral Movement",
    "Collection", "Command and Control", "Exfiltration", "Impact"];
  const before = Object.assign(clone(DEFAULT_TAXONOMY), { schemaVersion: TAXONOMY_SCHEMA_VERSION - 1 });
  before.entityTypes.flatMap((t) => t.fields).find((f) => f.key === "tactic").options = v18;
  const after = reconcileTaxonomy(before).entityTypes.flatMap((t) => t.fields).find((f) => f.key === "tactic").options;
  ok("the default tactic vocabulary is ATT&CK v19's", tacticF().options.includes("Stealth") && tacticF().options.includes("Defense Impairment") && !tacticF().options.includes("Defense Evasion"));
  ok("a stored v18 vocabulary gains the two new tactics", after.includes("Stealth") && after.includes("Defense Impairment"));
  ok("...in matrix position, after Privilege Escalation", after.indexOf("Stealth") === after.indexOf("Privilege Escalation") + 1 && after.indexOf("Defense Impairment") === after.indexOf("Stealth") + 1);
  ok("...and keeps Defense Evasion where it was", after.indexOf("Defense Evasion") === after.indexOf("Defense Impairment") + 1);
  ok("...nothing else moved", after.filter((o) => !["Stealth", "Defense Impairment"].includes(o)).join() === v18.join());
}

console.log(`\n${pass}/${pass + fail} taxonomy-migration assertions passed · ${fail} failed`);
process.exit(fail ? 1 : 0);
