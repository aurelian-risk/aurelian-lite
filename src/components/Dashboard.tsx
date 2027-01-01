// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
import { useMemo, useState } from "react";
import { DEFAULT_TAXONOMY } from "../domain/taxonomy";
import { SamplePath } from "./SamplePath";
import { StudyPreview } from "./StudyPreview";
import { formatHint } from "./FieldInput";
import { RichText } from "./RichText";
import { Sentence } from "./Sentence";
import { sectorLabel } from "../domain/sectorLabels";
import { t as tr } from "../domain/i18n";
import { useStore } from "../domain/store";
import { makeSampleStudy } from "../profile";
import { clearStorage } from "../domain/persistence";
import { deleteDocsForStudy } from "../domain/documents";
import { SECTORS } from "../domain/calibration";
import { Dialog, Icon, useLanguage } from "./ui";
import { DataMenu } from "./DataMenu";

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

export function Dashboard({ onOpen }: { onOpen: () => void }) {
  const studies = useStore((s) => s.studies);
  const { createStudy, updateStudy, setActiveStudy, deleteStudy, mergeStudies, resetTaxonomy } = useStore();
  const tax = useStore(s => s.taxonomy);
  const language = useLanguage();
  const offerSample = studies.length > 0 && !studies.some(s => s.sample) && JSON.stringify(tax) === JSON.stringify(DEFAULT_TAXONOMY);
  const sample = useMemo(() => offerSample ? makeSampleStudy() : null, [offerSample, language]);
  const cards = sample ? [...studies, sample] : studies;
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", organization: "", scope: "", sector: "" });

  const open = (id: string) => { setActiveStudy(id); onOpen(); };
  const loadSample = () => {
    if (!studies.length) resetTaxonomy(); // ensure the full EBIOS taxonomy (scenarios/kill-chains/risk quantification) is active
    const s = makeSampleStudy();
    mergeStudies([s]);
    setActiveStudy(s.id);
    onOpen();
  };
  const hardReset = async () => {
    if (!confirm(tr("ui.dashboard.reset-warning", "Reset ALL local data (all studies + taxonomy) and reload? This clears the browser's stored data and cannot be undone."))) return;
    await clearStorage();
    location.reload();
  };
  const submit = () => {
    if (!form.name.trim()) return;
    const id = createStudy(form.name.trim(), form.organization.trim(), form.scope.trim());
    if (form.sector) updateStudy(id, { sector: form.sector });
    setForm({ name: "", organization: "", scope: "", sector: "" });
    setCreating(false);
    onOpen();
  };

  return (
    <div className="content studies">
      <div className="page-head">
        <div style={{ flex: 1 }}>
          <h1 className="grad-text">{tr('ui.dashboard.risk-studies', 'Risk Studies')}</h1>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn ghost danger" onClick={hardReset} title={tr('ui.dashboard.clear-all-locally-stored', 'Clear all locally stored data and reload')}>{tr('ui.dashboard.reset', 'Reset')}</button>
          <DataMenu label={tr("ui.datamenu.data", "Data")} />
          {studies.length > 0 && <button className="btn primary" onClick={() => setCreating(true)}><Icon.plus /> {tr('ui.dashboard.new-study', 'New study')}</button>}
        </div>
      </div>

      {!studies.length ? (
        <div className="empty study-intro">
          <div className="study-start">
            <h3>{tr("ui.dashboard.start", "Start a risk analysis")}</h3>
            <Sentence k="ui.dashboard.create-your-first" parts={[<span className="mono">.json</span>, <span className="mono">.yaml</span>]} en="Start your own study or import a {0} or {1} file. Or explore the sample study." />
            <div style={{ marginTop: 18 }}><button className="btn primary" onClick={() => setCreating(true)}><Icon.plus /> {tr("ui.dashboard.new-study", "New study")}</button></div>
          </div>
          <SamplePath onLoad={loadSample} />
        </div>
      ) : (
        <div className="grid-cards">
          {cards.map(s => {
            const offered = s === sample;
            return (
              <article key={s.id} className={`card library-card${offered ? "" : " clickable"}`}
                onClick={offered ? undefined : () => open(s.id)}>
                <header>
                  <span className="meta">{offered ? tr("ui.path.preview", "Sample study · not loaded") : fmt(s.updatedAt)}</span>
                  {!offered && <button className="btn ghost sm danger" title={tr('ui.dashboard.delete', 'Delete')}
                    onClick={(e) => { e.stopPropagation(); if (confirm(`Delete study "${s.name}"?`)) { deleteStudy(s.id); void deleteDocsForStudy(s.id); } }}>
                    <Icon.trash />
                  </button>}
                </header>
                <div className="study-description">
                  <h3>{s.name}</h3>
                  {s.organization && <div className="meta">{s.organization}</div>}
                  {s.scope && <RichText className="meta" text={s.scope} clamp />}
                </div>
                <StudyPreview study={s} tax={offered ? DEFAULT_TAXONOMY : tax} />
                <footer>
                  <span className="meta">{s.entities.length} {tr("ui.path.records", "records")}</span>
                  <button className="btn sm" onClick={e => { e.stopPropagation(); offered ? loadSample() : open(s.id); }}>
                    {offered ? tr("ui.dashboard.load-sample-study", "Load sample study") : tr("ui.path.open", "Open study")}
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      )}

      {creating && (
        <Dialog title={tr('ui.dashboard.new-study', 'New study')} subtitle={tr("ui.dashboard.scope", "Define the analysis scope and perimeter")} onClose={() => setCreating(false)}>
          <div className="field"><label>{tr('ui.dashboard.study-name', 'Study name')}</label>
            <input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Riverside General Hospital — Core Systems"
              onKeyDown={(e) => e.key === "Enter" && submit()} /></div>
          <div className="field"><label>{tr('ui.dashboard.organization', 'Organization')}</label>
            <input value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })}
              placeholder="e.g. Riverside General Hospital Trust" /></div>
          <div className="field"><label>{tr('ui.dashboard.sector', 'Sector')}</label>
            <select value={form.sector} onChange={(e) => setForm({ ...form, sector: e.target.value })}>
              <option value="">{tr('ui.dashboard.not-set-no-sector', 'Not set — no sector adjustment')}</option>
              {SECTORS.map((s) => <option key={s} value={s}>{sectorLabel(s)}</option>)}
            </select>
            <span className="hint">{tr('ui.dashboard.some-kinds-of-attacker', 'Some kinds of attacker go after some sectors far more than others. Used by the quantification&apos;s base rates; changeable later in Calibration.')}</span></div>
          <div className="field"><label>{tr('ui.dashboard.analysis-perimeter-scope', 'Analysis perimeter / scope')}</label>
            <textarea value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}
              placeholder={tr('ui.dashboard.what-is-in-scope', 'What is in scope? Which systems, processes, boundaries?')} />
            <span className="hint">{formatHint()}</span></div>
          <div className="dialog-actions">
            <button className="btn ghost" onClick={() => setCreating(false)}>{tr('ui.dashboard.cancel', 'Cancel')}</button>
            <button className="btn primary" onClick={submit} disabled={!form.name.trim()}>{tr('ui.dashboard.create', 'Create')}</button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
