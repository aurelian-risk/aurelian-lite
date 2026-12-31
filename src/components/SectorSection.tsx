// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// The study's sector, in the workshop that defines the scope.
//
// It is a quantification input, not a label: it selects which base-rate exceptions
// apply to the attack rate of every scenario. Shown with the exceptions it actually
// triggers, so the choice reads as consequential rather than administrative.
import type { Study } from "../domain/types";
import { settingLabel, sectorNote, sectorLabel } from "../domain/sectorLabels";
import { getLanguage, t as tr } from "../domain/i18n";
import { useStore } from "../domain/store";
import { ecosystemType, thresholdsOf } from "../domain/ecosystem";
import { DEFAULT_CALIBRATION, knownSector, READINESS, SECTORS, SIZES, sizeFactorOf } from "../domain/calibration";

/** Where the zones of the ecosystem map begin. Written when the field is left, not per key:
 *  "2." on the way to "2.5" is not a threshold, and each write is an entry in the log. */
function ThresholdInputs({ study }: { study: Study }) {
  const updateStudy = useStore((s) => s.updateStudy);
  const th = thresholdsOf(study);
  const field = (key: "threat_danger" | "threat_control", label: string, value: number) => (
    <label className="hint">{label}{" "}
      <input key={`${key}-${value}`} className="btn sm threat-pick" type="number" min={0.1} step={0.1} defaultValue={value}
        onBlur={(e) => {
          const n = Number(e.target.value), next = { ...th, [key === "threat_danger" ? "danger" : "control"]: n };
          if (n === value) return;
          if (!(next.control > 0 && next.danger > next.control)) { e.target.value = String(value); return; }
          updateStudy(study.id, { [key]: n });
        }} />
    </label>
  );
  return (
    <span className="sector-thresholds" title={tr("ui.sector.threat-title", "Threat level from which a stakeholder is in the danger and in the control zone of the ecosystem map")}>
      {field("threat_danger", tr("ui.sector.danger-from", "danger from"), th.danger)}
      {field("threat_control", tr("ui.sector.control-from", "control from"), th.control)}
    </span>
  );
}

export function SectorSection({ study, color }: { study: Study; color: string }) {
  const tax = useStore((s) => s.taxonomy);
  const updateStudy = useStore((s) => s.updateStudy);
  const cal = study.calibration ?? DEFAULT_CALIBRATION;
  const sector = study.sector ?? "";
  const factor = (n: number) => getLanguage() === "de" ? String(n).replace(".", ",") : String(n);
  const rows = cal.frequency.sector.filter((r) => r.sector === sector);
  // A study can arrive carrying a sector this calibration has never heard of - imported
  // from elsewhere, or edited in the file. Leaving it out of the list would show the study
  // as having no sector while it still has one, and the first touch of the select would
  // overwrite it. It stays in the list, and says what it is worth: nothing.
  const known = knownSector(cal.frequency, sector);

  return (
    <div className="panel ws-accent" style={{ ["--ws-color" as string]: color, marginBottom: 20 }}>
      <div className="panel-head">
        <h3><label htmlFor="sector">{tr('ui.sectorsection.sector', 'Sector')}</label></h3>
        <span className="hint">{tr("ui.sector.selects-the-exceptions", "selects the attack-rate exceptions applied to this study")}</span>
        <div className="sector-fields">
          <select id="sector" className="btn sm sect-pick" value={sector}
            onChange={(e) => updateStudy(study.id, { sector: e.target.value || undefined })}>
            <option value="">{tr('ui.sectorsection.not-set', 'Not set')}</option>
            {!known && <option value={sector}>{sector} — not in this calibration</option>}
            {SECTORS.map((s) => <option key={s} value={s}>{sectorLabel(s)}</option>)}
          </select>
          {/* Size beside sector: the two dimensions of the base rate, and the size is the
              stronger of the two in every source that has a denominator. */}
          <label className="hint">{tr("ui.sector.size", "size")}
            <select className="btn sm size-pick" value={study.size ?? ""} title={tr("ui.sector.size-title", "Headcount class - multiplies the attack rate; unset means medium")}
              onChange={(e) => updateStudy(study.id, { size: e.target.value || undefined })}>
              <option value="">{tr("ui.sector.size-unset", "Medium (unset)")}</option>
              {SIZES.map((z) => <option key={z} value={z}>{settingLabel(z)}{cal.frequency.size[z] && cal.frequency.size[z] !== 1 ? ` ×${factor(cal.frequency.size[z])}` : ""}</option>)}
            </select>
          </label>
          {/* Response readiness: the defender's side of the detection race, a fact about the
              organisation and not about any step - so it lives here with sector and size. */}
          <label className="hint">{tr("ui.sector.readiness", "response")}
            <select className="btn sm readiness-pick" value={study.readiness ?? ""}
              title={tr("ui.sector.readiness-title", "How fast the organisation acts on an alert - the defender's side of the detection race; unset reads as a plan on paper")}
              onChange={(e) => updateStudy(study.id, { readiness: e.target.value || undefined })}>
              <option value="">{tr("ui.sector.readiness-unset", "Plan on paper (unset)")}</option>
              {READINESS.map((r) => <option key={r} value={r}>{settingLabel(r)}</option>)}
            </select>
          </label>
          {ecosystemType(tax) && <ThresholdInputs study={study} />}
        </div>
      </div>
      <div className="panel-body sect-body">
        {sector ? (
          <>
            <p className={"sect-note" + (known ? "" : " warn")}>
              {known ? sectorNote(sector)
                : `The quantification matches a sector by name, and no rate exception is written for "${sector}". `
                  + "The published base rates are used unchanged - the same as no sector at all. "
                  + "Pick one from the list, or add the exception in Calibration."}
            </p>
            <p className="sect-eff">
              <span className="sect-eff-k">{tr('ui.sectorsection.applied-to-the-attack', 'Applied to the attack rate:')}</span>{" "}
              {rows.length
                ? rows.map((r) => `${settingLabel(r.actor)} ×${factor(r.factor)}`).join(" · ")
                : tr("ui.sector.none", "none")}
              {study.size && sizeFactorOf(cal.frequency, study.size) !== 1 && ` · ${tr("ui.sector.every-class", "every class")} ×${factor(sizeFactorOf(cal.frequency, study.size))} (${settingLabel(study.size)})`}
            </p>
          </>
        ) : (
          <p className="sect-note muted">
            {tr('ui.sectorsection.without-a-sector-the', 'Without a sector the quantification uses the published base rates unchanged.\n            Choosing one only changes the attack rate where a documented exception exists.')}
          </p>
        )}
      </div>
    </div>
  );
}
