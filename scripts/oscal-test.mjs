// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Reading an OSCAL catalog. Offline half.
//
// The fixture is invented, for the reason given in listimport-test.mjs: no publisher's
// catalogue is committed here. What it reproduces is the SHAPE OSCAL allows - nested
// groups, a control inside a control, prose split across nested parts, properties on the
// statement rather than the control, a repeated property name. The half that runs against
// the BSI's own 5.2 MB catalogue is `npm run test:corpus`.
//
// Run: npm run test:oscal
import { pathToFileURL } from "node:url";

const need = (n) => { const v = process.env[n]; if (!v) { console.error(`set ${n}`); process.exit(2); } return v; };
const { parseOscalCatalog, looksLikeOscal } = await import(pathToFileURL(need("MOD_O")).href);

let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? (pass++, console.log("✓", name)) : (fail++, console.log("✗", name, extra)); };

const FIXTURE = {
  catalog: {
    uuid: "0000",
    metadata: { title: "Invented catalogue", version: "2026-01-01", "oscal-version": "1.1.3" },
    groups: [{
      id: "ZZ", title: "Outer practice",
      groups: [{
        id: "ZZ.1", title: "Inner group",
        controls: [{
          id: "ZZ.1.1", title: "First requirement",
          props: [
            { name: "effort_level", value: "3" },
            { name: "tags", value: "alpha" },
            { name: "tags", value: "beta" },
          ],
          parts: [
            { name: "statement", prose: "Outer MUSS something do.", props: [{ name: "modal_verb", value: "MUSS" }] },
            { name: "guidance", parts: [{ name: "item", prose: "Guidance one." }, { name: "item", prose: "Guidance two." }] },
            { name: "example", prose: "An example nobody should lose." },
          ],
          controls: [{ id: "ZZ.1.1.1", title: "Nested requirement", parts: [{ name: "statement", prose: "Nested statement." }] }],
        }],
      }],
    }],
  },
};
const text = JSON.stringify(FIXTURE);
const fw = parseOscalCatalog(text, "fallback");
const byId = Object.fromEntries(fw.items.map((i) => [i.ref_id, i]));

ok("recognises an OSCAL catalog", looksLikeOscal(text) === "catalog", String(looksLikeOscal(text)));
ok("takes the catalogue's own title over the file name", fw.name === "Invented catalogue", fw.name);
ok("reads a control nested inside a control", fw.items.length === 2 && !!byId["ZZ.1.1.1"], `${fw.items.length} items`);
ok("records the group path as a section", byId["ZZ.1.1"]?.section === "ZZ Outer practice / ZZ.1 Inner group", byId["ZZ.1.1"]?.section);
ok("carries the control's properties", byId["ZZ.1.1"]?.props?.effort_level === "3", JSON.stringify(byId["ZZ.1.1"]?.props));
ok("carries properties that sit on the statement", byId["ZZ.1.1"]?.props?.modal_verb === "MUSS", JSON.stringify(byId["ZZ.1.1"]?.props));
ok("accumulates a repeated property instead of overwriting", byId["ZZ.1.1"]?.props?.tags === "alpha, beta", byId["ZZ.1.1"]?.props?.tags);
ok("joins prose from nested parts", /Guidance one\./.test(byId["ZZ.1.1"]?.description ?? "") && /Guidance two\./.test(byId["ZZ.1.1"]?.description ?? ""));
ok("keeps parts that are neither statement nor guidance", /nobody should lose/.test(byId["ZZ.1.1"]?.description ?? ""));

// A profile selects controls from a catalogue; reading it as one would yield nothing and
// look like an empty catalogue, so it is refused by name.
try {
  parseOscalCatalog(JSON.stringify({ profile: { imports: [] } }), "x");
  ok("refuses an OSCAL profile", false, "no error thrown");
} catch (e) {
  ok("refuses an OSCAL profile, saying why", /profile/.test(e.message), e.message);
}
try {
  parseOscalCatalog(JSON.stringify({ something: 1 }), "x");
  ok("refuses JSON that is not OSCAL", false, "no error thrown");
} catch (e) {
  ok("refuses JSON that is not OSCAL", /no OSCAL catalog/.test(e.message), e.message);
}
ok("does not claim plain JSON is OSCAL", looksLikeOscal('{"name":"x","items":[]}') === null);

// ── Parameters ────────────────────────────────────────────────────────────
// OSCAL leaves blanks in the prose for the reader: `{{ insert: param, id }}`. Left alone,
// that markup is what the user reads. A published catalogue can carry hundreds of them.
{
  const cat = JSON.stringify({ catalog: { metadata: { title: "P", version: "1" }, groups: [{ id: "A", title: "Alpha", controls: [
    { id: "A.1", title: "Set by the publisher",
      params: [{ id: "a1-p1", label: "a suggestion", values: ["every quarter"] }],
      parts: [{ name: "statement", prose: "Alpha MUSS the review {{ insert: param, a1-p1 }} carry out." }] },
    { id: "A.2", title: "Left open",
      params: [{ id: "a2-p1", label: "a competent role" }],
      parts: [{ name: "statement", prose: "Alpha MUSS {{ insert: param, a2-p1 }} appoint." }] },
    { id: "A.3", title: "A choice",
      params: [{ id: "a3-p1", select: { choice: ["daily", "weekly"] } }],
      parts: [{ name: "statement", prose: "Alpha SOLLTE {{ insert: param, a3-p1 }} check." }] },
    { id: "A.4", title: "Referenced but not declared",
      parts: [{ name: "statement", prose: "Alpha KANN {{ insert: param, nowhere }} do." }] },
  ] }] } });
  const fw = parseOscalCatalog(cat, "P");
  const by = (id) => fw.items.find((i) => i.ref_id === id);
  ok("a parameter the publisher set is substituted", by("A.1").description.includes("every quarter"));
  ok("an open parameter keeps its wording, marked as one to set", by("A.2").description.includes("«a competent role»"));
  ok("a choice is offered in the prose", by("A.3").description.includes("«daily / weekly»"));
  ok("a parameter nothing declares is dropped, not shown as markup", !by("A.4").description.includes("{{"));
  ok("no item keeps the insert markup", fw.items.every((i) => !/\{\{\s*insert/.test(i.description ?? "")));
  ok("what is left open is reported separately", by("A.2").params === "a2-p1 = a competent role"
    && by("A.1").params === undefined, JSON.stringify({ open: by("A.2").params, set: by("A.1").params }));
}

// ── Identifiers: the one for machines and the one people cite ─────────────
// `id` only has to be unique. Publishers put UUIDs or slugs there and the readable form in
// a `label` property; taken as the reference, the id makes the register unreadable.
{
  const u = (n) => `_0000000${n}-aaaa-4bbb-8ccc-00000000000${n}`;
  const cat = JSON.stringify({ catalog: { metadata: { title: "L", version: "1" }, groups: [{
    id: u(1), title: "Configuration", props: [{ name: "label", value: "CFG" }],
    controls: [
      { id: u(2), title: "Labelled", props: [{ name: "label", value: "CFG.1" }, { name: "alt-identifier", value: u(2).slice(1) }] },
      { id: "cfg-2", title: "Two labels", props: [{ name: "label", class: "zero-padded", value: "CFG-02" }, { name: "label", value: "CFG-2" }] },
      { id: "CFG.3", title: "No label" },
    ],
  }] } });
  const { items } = parseOscalCatalog(cat, "L");
  ok("a control's label is its reference, not its id", items[0].ref_id === "CFG.1", items[0].ref_id);
  ok("a group's label heads the category", items[0].category === "CFG Configuration", items[0].category);
  ok("the id stays available as a property, beside the alternative", items[0].props.id === u(2) && items[0].props["alt-identifier"] === u(2).slice(1));
  ok("of two labels the unclassed one is cited", items[1].ref_id === "CFG-2", items[1].ref_id);
  ok("without a label the id is the reference, and not repeated", items[2].ref_id === "CFG.3" && items[2].props === undefined);
}

console.log(`\n${pass}/${pass + fail} OSCAL assertions passed · ${fail} failed`);
process.exit(fail ? 1 : 0);
