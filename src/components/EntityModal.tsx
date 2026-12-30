// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Large popup for viewing + editing a single entity — the same fields as the
// workshop table's editor, plus its incoming relationships. Fixed header and
// footer, scrollable body, so nothing is ever cut off.
import { useEffect, useState } from "react";
import { t as tr } from "../domain/i18n";
import { createPortal } from "react-dom";
import type { EntityRecord, EntityTypeDef, FieldValue, Study, Taxonomy } from "../domain/types";
import { emptyValues, fieldHelp, fieldLabel, fieldRelation, getType, isSetBackIn, recordTitle, refFields, typeLabel, validateRecord } from "../domain/taxonomy";
import { stepFields, predecessorCandidates } from "../domain/killchain";
import { useStore } from "../domain/store";
import { getEditor, setEditor } from "../domain/audit";
import { FieldInput, type RefOption } from "./FieldInput";
import { Icon, Overlay } from "./ui";

export function EntityModal({ type, tax, study, record, onClose, onBack, backLabel, initialValues }: {
  type: EntityTypeDef; tax: Taxonomy; study: Study; record: EntityRecord | null; onClose: () => void;
  onBack?: () => void; backLabel?: string; initialValues?: Record<string, FieldValue>;
}) {
  const { addEntity, updateEntity, deleteEntity } = useStore();
  const [draft, setDraft] = useState<Record<string, FieldValue>>(() => record ? { ...record.values } : { ...emptyValues(type), ...(initialValues ?? {}) });
  const [error, setError] = useState<string | null>(null);
  const [refRec, setRefRec] = useState<EntityRecord | null>(null);
  const [editor, setEditorName] = useState(getEditor());
  const [note, setNote] = useState("");

  // Escape steps back one level (to the previous entity or the factor trace);
  // when a nested entity is open here, let that innermost modal handle it.
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape" && !refRec) { (onBack ?? onClose)(); } };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose, onBack, refRec]);

  const refOptions = (typeKey: string): RefOption[] =>
    study.entities.filter((e) => e.type === typeKey && e.id !== record?.id)
      .map((e) => ({ id: e.id, label: recordTitle(getType(tax, e.type)!, e) }));

  // Soft, non-restricting suggestions for a ref field: entities of the field's
  // target type reachable through this record's OTHER relationships (e.g. a
  // kill-chain step's target asset → via its operational scenario → strategic
  // scenario → stakeholder access). Surfaced first; everything stays selectable.
  const refIds = (vals: Record<string, FieldValue>, f: { type: string; key: string }): string[] => {
    const v = vals[f.key];
    return f.type === "multiref" ? (Array.isArray(v) ? (v as string[]) : []) : (typeof v === "string" && v ? [v] : []);
  };
  const suggestedFor = (field: { type: string; key: string; refType?: string }): Set<string> => {
    const out = new Set<string>();
    if (field.type !== "ref" || !field.refType) return out;
    const seen = new Set<string>();
    const queue: { id: string; d: number }[] = [];
    for (const f of type.fields) if ((f.type === "ref" || f.type === "multiref") && f.key !== field.key)
      for (const id of refIds(draft, f)) queue.push({ id, d: 1 });
    while (queue.length) {
      const { id, d } = queue.shift()!;
      if (seen.has(id) || d > 5) continue; seen.add(id);
      const e = study.entities.find((x) => x.id === id); if (!e) continue;
      if (e.type === field.refType) out.add(e.id);
      const et = getType(tax, e.type); if (!et) continue;
      for (const f of et.fields) if (f.type === "ref" || f.type === "multiref")
        for (const nid of refIds(e.values, f)) queue.push({ id: nid, d: d + 1 });
    }
    return out;
  };

  const save = () => {
    const err = validateRecord(type, draft);
    if (err) { setError(err); return; }
    setEditor(editor);                                   // remembered for next time; read by the store
    const comment = note.trim() || undefined;
    if (record) updateEntity(record.id, draft, comment);
    else addEntity(type.key, draft, undefined, comment);
    onClose();
  };
  const remove = () => { if (record) { deleteEntity(record.id); onClose(); } };

  const incoming: { rel: string; from: EntityRecord }[] = [];
  if (record) {
    for (const e of study.entities) {
      const et = getType(tax, e.type);
      if (!et || e.id === record.id) continue;
      for (const f of refFields(et)) {
        const v = e.values[f.key];
        const ids = f.type === "multiref" ? (Array.isArray(v) ? (v as string[]) : []) : v ? [v as string] : [];
        if (ids.includes(record.id)) incoming.push({ rel: fieldRelation(f), from: e });
      }
    }
  }

  // A reference whose target belongs to something this record names as well: a scenario's
  // objective belongs to a risk source, and the scenario names the source. Only the source's
  // own objectives are offered then, choosing one names the source, and changing the source
  // lets go of an objective that is not its.
  const owned = type.fields.flatMap((f) => {
    if (f.type !== "ref" || !f.refType) return [];
    for (const back of getType(tax, f.refType)?.fields ?? []) {
      const own = back.type === "ref" && back.required ? type.fields.find((g) => g !== f && g.type === "ref" && g.refType === back.refType) : undefined;
      if (own) return [{ field: f.key, owner: own.key, back: back.key }];
    }
    return [];
  });
  const ownerOf = (id: FieldValue, back: string): FieldValue => study.entities.find((e) => e.id === id)?.values[back] ?? null;
  const patch = (key: string, v: FieldValue) => setDraft((d) => {
    const next = { ...d, [key]: v };
    for (const o of owned) {
      if (key === o.field && v && !next[o.owner]) next[o.owner] = ownerOf(v, o.back);
      if (key === o.owner && next[o.field] && ownerOf(next[o.field], o.back) !== v) next[o.field] = null;
    }
    return next;
  });
  const optionsFor = (f: { key: string }) => {
    const o = owned.find((x) => x.field === f.key), owner = o && draft[o.owner];
    if (!o || !owner) return refOptions;
    // One already set stays in the list even where it belongs elsewhere: an imported record
    // should show its contradiction, not an empty field.
    return (typeKey: string) => refOptions(typeKey).filter((x) => x.id === draft[f.key] || ownerOf(x.id, o.back) === owner);
  };

  // B+ kill-chain predecessors: constrained, grouped candidate list (intra = earlier
  // steps of this scenario; cross = cascade from other scenarios; cycle-closing hidden).
  // Stored values that no longer qualify (e.g. legacy) are appended so their chips still
  // resolve — they're tolerated on read, only new picks are constrained.
  const sf = stepFields(type);
  const predOptions = (): RefOption[] => {
    if (!sf) return [];
    const cand = predecessorCandidates(tax, study, type, {
      id: record?.id, scenario: String(draft[sf.scenarioField.key] ?? ""), order: Number(draft[sf.orderField.key] ?? 0),
    });
    const have = new Set(cand.map((c) => c.id));
    const sel = Array.isArray(draft[sf.predField.key]) ? (draft[sf.predField.key] as string[]) : [];
    const extra = sel.filter((id) => !have.has(id)).map((id) => {
      const e = study.entities.find((x) => x.id === id);
      return { id, label: e ? recordTitle(type, e) : "(unknown)", group: "Currently set" };
    });
    return [...cand, ...extra];
  };

  return (<>
    {createPortal(
    <Overlay onClose={onClose}>
      <div className="modal-lg" onMouseDown={(e) => e.stopPropagation()}>
        <header className="modal-lg-head">
          {onBack && <button className="btn ghost sm em-back" onClick={onBack} title={tr('ui.entity.back', 'Back')}>‹ {backLabel ?? "Back"}</button>}
          <div style={{ flex: 1 }}>
            <div className="dialog-sub" style={{ margin: 0 }}>{typeLabel(type)}</div>
            <h2 style={{ fontSize: 19 }}>{record ? recordTitle(type, record) : `New ${typeLabel(type)}`}</h2>
            {record?.source && <div className="ent-source" title={tr('ui.entity.extracted-from-this-source', 'Extracted from this source')}><Icon.doc /> {record.source}</div>}
          </div>
          <button className="btn ghost sm" onClick={onClose} aria-label={tr('ui.entity.close', 'Close')}><Icon.close /></button>
        </header>

        <div className="modal-lg-body">
          <div className="form-grid">
            {type.fields.filter((f) => !f.onlySetBack || isSetBackIn(type, { ...(record ?? { id: "", type: type.key, createdAt: "", updatedAt: "" }), values: draft })).map((f) => (
              <div className={"field" + (f.type === "textarea" || f.type === "multiref" ? " span2" : "")} key={f.key}>
                <label>{fieldLabel(f, type)}{f.required && <span style={{ color: "var(--color-state-error)" }}> *</span>}</label>
                <FieldInput field={f} type={type} value={draft[f.key] ?? null} onChange={(v) => patch(f.key, v)} refOptions={optionsFor(f)} siblings={draft} suggested={f.type === "ref" ? suggestedFor(f) : undefined} multirefOptions={sf && f.key === sf.predField.key ? predOptions() : undefined} />
                {fieldHelp(f, type) && <span className="hint">{fieldHelp(f, type)}</span>}
              </div>
            ))}
          </div>

          {incoming.length > 0 && (
            <div className="detail-rels" style={{ marginTop: 8 }}>
              <span className="d-sub">{tr('ui.entity.referenced-by', 'Referenced by')}</span>
              <div className="multi">
                {incoming.map((r, i) => (
                  <span className="chip clickable" key={i} role="button" tabIndex={0} title={tr('ui.entity.open', 'Open')}
                    onClick={() => setRefRec(r.from)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setRefRec(r.from); } }}>
                    <span className="chip-lbl">{recordTitle(getType(tax, r.from.type)!, r.from)}</span>
                    <span className="gi-rel-lbl">{r.rel} →</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="audit-row">
            <label className="audit-fld"><span className="audit-k">{tr('ui.entity.editor', 'Editor')}</span>
              <input value={editor} onChange={(e) => setEditorName(e.target.value)} placeholder={tr("ui.entitymodal.your-name", "your name")} />
            </label>
            <label className="audit-fld"><span className="audit-k">{tr('ui.entity.change-note', 'Change note')} <span className="hint">optional</span></span>
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr("ui.entitymodal.why-this-change", "why this change")} />
            </label>
          </div>

          {error && <div className="guide warn" style={{ marginTop: 14 }}>{error}</div>}
        </div>

        <footer className="modal-lg-foot">
          {record && <button className="btn ghost danger" onClick={remove}><Icon.trash /> {tr('ui.entity.delete', 'Delete')}</button>}
          <span style={{ flex: 1 }} />
          <button className="btn ghost" onClick={onClose}>{tr('ui.entity.cancel', 'Cancel')}</button>
          <button className="btn primary" onClick={save}>{record ? "Save" : "Create"}</button>
        </footer>
      </div>
    </Overlay>,
    document.body,
    )}
    {refRec && <EntityModal type={getType(tax, refRec.type)!} tax={tax} study={study} record={refRec}
      onClose={onClose} onBack={() => setRefRec(null)} backLabel={record ? recordTitle(type, record) : "Back"} />}
  </>);
}
