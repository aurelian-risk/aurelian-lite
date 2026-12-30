# Requirement catalogs

Aurelian Lite maps your security measures to **requirements** (a compliance/traceability matrix).
Some catalogs are **built in** and can be seeded from the app; others you **import** from a file — this
folder holds importable catalogs and a template, and is meant to be **community-extended** (PRs
welcome).

## Built in (seed from the app)

**Compliance → Requirements → Add → seed** offers these catalogs directly:

- **NIS2** — Directive (EU) 2022/2555, Art. 21(2) measures.
- **NIST CSF 2.0** — Functions & Categories (US-Gov, public domain).
- **NIST SP 800-53 Rev.5** — the 20 control families (US-Gov, public domain).

## Import a catalog

**Documents → Import framework** reads a catalog from a file; the picker on the requirements
table points there. It shows what it read before anything is added, and an entry the study
already holds is marked and left out.

| Format | Read as |
|---|---|
| JSON | the shape below |
| CSV, TSV, XLSX | a table; columns are matched to reference, title, category and description, and can be changed |
| PDF, DOCX, text | a numbered list of requirements |
| OSCAL catalog (JSON) | groups, controls, prose, parameters and properties |

From an OSCAL catalog the reference ID is the control's `label` property where it has one -
"AC-1", "KONF.2.9" - and its `id` otherwise; the category takes the group's label the same
way. Publishers put UUIDs or slugs into `id`, and nobody cites those. The id stays with the
entry, so a requirement recorded under it is recognised and can be brought to the label.

A JSON catalog looks like this:

```json
{
  "name": "IEC 62443-3-3",
  "source": "…where the content came from…",
  "items": [
    { "ref_id": "FR 1", "title": "Identification and authentication control", "category": "Foundational Requirement", "description": "" }
  ]
}
```

- A bare array of items is also accepted (the file name becomes the framework name).
- Field aliases are tolerated: `ref_id`/`id`/`control`, `title`/`name`/`label`.
- `category` and `description` are optional.

### `iec-62443-3-3.json`

A **structure-only starter**: the seven Foundational Requirements (FR 1–FR 7); extend it with the
detailed System Requirements as needed.

### `template.json`

A minimal example you can copy to start a new catalog.
