// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// A control catalogue published only as STIX, for the import tests. Every control, threat
// and property in it is invented; the shape is what matters: numbers in the publisher's own
// `x_…_id` properties, a property tree, and the way property → threat → control.
const n = (t, i) => `${t}--00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const base = { spec_version: "2.1", created: "2026-01-01T00:00:00.000Z", modified: "2026-01-01T00:00:00.000Z", x_example_devices_version: "1.0" };
const obj = (type, i, more) => ({ type, id: n(type, i), ...base, ...more });
const rel = (i, relationship_type, source_ref, target_ref) => obj("relationship", i, { relationship_type, source_ref, target_ref });
const P = "x-example-property", T = "vulnerability", C = "course-of-action";
const control = (i, name, level, more = {}) => obj(C, i, { name, description: `${name}, described.`, created_by_ref: n("identity", 1),
  x_example_devices_control_id: `EC-0${i}`, x_example_devices_control_level: level, ...more });

export const CATALOG_IDS = { board: n(P, 1), radio: n(P, 2), short: n(P, 3), flash: n(T, 1), jam: n(T, 2), sniff: n(T, 3), c: (i) => n(C, i) };
export const STIX_CATALOG = JSON.stringify({ type: "bundle", id: n("bundle", 1), objects: [
  obj("identity", 1, { name: "Example Institute", identity_class: "organization" }),
  obj(P, 1, { name: "Has a circuit board", x_example_devices_property_id: "EP-1" }),
  obj(P, 2, { name: "Has a radio", x_example_devices_property_id: "EP-2" }),
  obj(P, 3, { name: "Has a short-range radio", x_example_devices_property_id: "EP-3" }),
  obj(T, 1, { name: "Flash contents read out", x_example_devices_threat_id: "ET-1" }),
  obj(T, 2, { name: "Radio jammed", x_example_devices_threat_id: "ET-2" }),
  obj(T, 3, { name: "Pairing overheard", x_example_devices_threat_id: "ET-3" }),
  control(1, "Encrypt the flash", "basic", { x_example_devices_control_mapping: "Example Norm 4.1", x_example_devices_control_notes: "- None" }),
  control(2, "Close the debug port", "basic"),
  control(3, "Detect jamming", "advanced"),
  control(4, "Fall back to wire", "advanced"),
  control(5, "Pair by comparison", "basic"),
  control(6, "Label the device", "basic"),
  rel(1, "relates-to", n(P, 1), n(T, 1)), rel(2, "relates-to", n(P, 2), n(T, 2)), rel(3, "relates-to", n(P, 3), n(T, 3)),
  rel(4, "subproperty-of", n(P, 3), n(P, 2)),
  rel(5, "mitigates", n(C, 1), n(T, 1)), rel(6, "mitigates", n(C, 2), n(T, 1)), rel(7, "mitigates", n(C, 3), n(T, 2)),
  rel(8, "mitigates", n(C, 4), n(T, 2)), rel(9, "mitigates", n(C, 5), n(T, 3)),
] });

/** The same catalogue, two of its controls, as OSCAL. */
export const OSCAL_CATALOG = JSON.stringify({ catalog: { uuid: "00000000-0000-4000-8000-0000000000aa",
  metadata: { title: "Example devices", version: "1.0", "oscal-version": "1.1.3", "last-modified": "2026-01-01T00:00:00Z" },
  groups: [{ id: "basic", title: "Basic", controls: [[1, "Encrypt the flash"], [2, "Close the debug port"]].map(([i, title]) =>
    ({ id: `ec-${i}`, title, props: [{ name: "label", value: `EC-0${i}` }], parts: [{ id: `ec-${i}_smt`, name: "statement", prose: `${title}, described.` }] })) }] } });
