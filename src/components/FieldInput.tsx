// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Renders a single taxonomy field as the appropriate input control.
import { t as tr } from "../domain/i18n";
import type { FieldDef, FieldValue, EntityTypeDef } from "../domain/types";
import { fieldHelp, optionLabel, scaleLabel, scaleMax } from "../domain/taxonomy";
import { suggestTechniques, techniqueLabel } from "../domain/mitre";
import { MultiSelect, ScaleInput } from "./ui";

/** What the long text fields understand, in one line under the field. */
export const formatHint = (): string => tr("ui.richtext.hint", "Blank line = new paragraph, “- ” = bullet, “1. ” = numbered item, **bold**, *italic*");

export interface RefOption { id: string; label: string; group?: string }

export function FieldInput({
  field, type, value, onChange, refOptions, siblings, suggested, multirefOptions,
}: {
  field: FieldDef;
  /** The type this field belongs to, so a product may word one type's field its own way. */
  type?: EntityTypeDef;
  value: FieldValue;
  onChange: (v: FieldValue) => void;
  refOptions: (typeKey: string) => RefOption[];
  /** The record's other current field values (used to scope suggestions). */
  siblings?: Record<string, FieldValue>;
  /** ref: ids to surface first, in a "Scenario-linked" group (soft, non-restricting). */
  suggested?: Set<string>;
  /** multiref: grouped/filtered candidate override (e.g. kill-chain predecessors). */
  multirefOptions?: RefOption[];
}) {
  switch (field.type) {
    case "textarea":
      return <><textarea value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />
        <span className="hint">{formatHint()}</span></>;

    case "enum": {
      // A TWO-STATE SWITCH IS NEVER UNSET. Silence means the second state is in force, and
      // every count reads it that way - so offering a blank option here showed a dash for
      // something the study has already decided, and picking it would have written "no
      // answer" into a field that has no such value. The dash stays for ordinary optional
      // enums, where "not stated" is a real answer.
      const two = !!field.toggle && field.options?.length === 2;
      const shown = two && String(value ?? "") !== field.options![0] ? field.options![1] : String(value ?? "");
      // A stored value the vocabulary no longer lists - a tactic ATT&CK has since retired,
      // an option the user deleted - is shown as what it is, at the end and marked. A
      // select without that option would display the first one and say nothing, and the
      // record would read as changed the moment it was touched.
      const foreign = !two && shown !== "" && !(field.options ?? []).includes(shown);
      return (
        <select value={shown} onChange={(e) => onChange(e.target.value)}>
          {!two && (!field.required ? <option value="">—</option>
            : shown === "" && <option value="" disabled>{tr("ui.field.select", "select …")}</option>)}
          {(field.options ?? []).map((o) => <option key={o} value={o}>{optionLabel(field, o, type)}</option>)}
          {foreign && <option value={shown}>{shown} ({tr("ui.field.not-in-list", "not in the list")})</option>}
        </select>
      );
    }

    case "multienum": {
      const picked = Array.isArray(value) ? (value as string[]) : [];
      // In the vocabulary's order whatever the order of the clicks, so the same choice is
      // the same value - and a stored option the vocabulary has dropped stays visible.
      const options = [...(field.options ?? []), ...picked.filter((o) => !(field.options ?? []).includes(o))];
      return (
        <div className="multi">
          {options.map((o) => {
            const on = picked.includes(o);
            return <button key={o} type="button" aria-pressed={on} className={"btn sm" + (on ? " primary" : "")}
              onClick={() => onChange(options.filter((x) => (x === o ? !on : picked.includes(x))))}>{optionLabel(field, o, type)}</button>;
          })}
        </div>
      );
    }

    case "scale": {
      const max = scaleMax(field);
      // No step is marked until one is picked, so the form cannot show a rating the record
      // does not carry - and nothing is written for a scale nobody touched.
      const v = typeof value === "number" ? value : null;
      return <ScaleInput value={v} max={max} onChange={onChange}
        label={v === null ? tr("ui.field.not-rated", "not rated") : scaleLabel(field, v, type)} />;
    }

    case "number":
      return <input type="number" value={Number(value ?? 0)} onChange={(e) => onChange(Number(e.target.value))} />;

    case "boolean":
      return (
        <label className="multi" style={{ cursor: "pointer" }}>
          <input type="checkbox" style={{ width: "auto" }} checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)} />
          <span className="hint">{value ? "yes" : "no"}</span>
        </label>
      );

    case "ref": {
      const opts = refOptions(field.refType ?? "");
      const sug = suggested && suggested.size ? opts.filter((o) => suggested.has(o.id)) : [];
      const grouped = sug.length > 0 && sug.length < opts.length; // only when it's a meaningful subset
      const rest = grouped ? opts.filter((o) => !suggested!.has(o.id)) : opts;
      const opt = (o: RefOption) => <option key={o.id} value={o.id}>{o.label}</option>;
      return (
        <select value={typeof value === "string" ? value : ""} onChange={(e) => onChange(e.target.value || null)}>
          <option value="">{field.required ? "select …" : "(none)"}</option>
          {grouped ? (
            <>
              <optgroup label="Scenario-linked">{sug.map(opt)}</optgroup>
              <optgroup label="Other">{rest.map(opt)}</optgroup>
            </>
          ) : opts.map(opt)}
        </select>
      );
    }

    case "multiref":
      return (
        <MultiSelect options={multirefOptions ?? refOptions(field.refType ?? "")}
          selected={Array.isArray(value) ? (value as string[]) : []}
          onChange={(ids) => onChange(ids)} emptyHint={multirefOptions ? "no eligible steps — set this step's order and scenario first" : "no entities to link yet"} />
      );

    default:
      // TTP technique: a visible dropdown of the selected tactic's (kill-chain phase)
      // techniques to pick from, plus a free-text input (with datalist) for custom /
      // more specific TTPs. The suggestions are scoped to the chosen tactic.
      if (field.suggest === "mitre_technique") {
        const tactic = String(siblings?.tactic ?? "") || undefined;
        const techs = suggestTechniques(tactic);
        return (
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input style={{ flex: 1 }} list="dl-mitre-technique" value={String(value ?? "")}
              placeholder="type or pick a TTP…" onChange={(e) => onChange(e.target.value)} />
            <select value="" style={{ width: "auto", flex: "none" }}
              title={tactic ? `${tactic} techniques` : "techniques"}
              onChange={(e) => { if (e.target.value) onChange(e.target.value); e.currentTarget.value = ""; }}>
              <option value="">{tactic ? `＋ ${tactic}…` : "＋ TTP…"}</option>
              {techs.map((t) => <option key={t.id} value={techniqueLabel(t)}>{techniqueLabel(t)}</option>)}
            </select>
            <datalist id="dl-mitre-technique">
              {techs.map((t) => <option key={t.id} value={techniqueLabel(t)} />)}
            </datalist>
          </div>
        );
      }
      return <input value={String(value ?? "")} placeholder={fieldHelp(field, type)} onChange={(e) => onChange(e.target.value)} />;
  }
}
