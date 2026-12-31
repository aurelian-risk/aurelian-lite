// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Labels only. The stored strings are also calibration keys.
import { t as tr } from "./i18n";
import { SECTOR_NOTES } from "./calibration";

export function sectorLabel(value: string) {
  switch (value) {
    case "Healthcare": return tr("ui.industry.health", value);
    case "Public sector": return tr("ui.industry.public", value);
    case "Energy & utilities": return tr("ui.industry.energy", value);
    case "Finance & insurance": return tr("ui.industry.finance", value);
    case "Manufacturing": return tr("ui.industry.industry", value);
    case "Transport & logistics": return tr("ui.industry.transport", value);
    case "Retail & consumer": return tr("ui.industry.retail", value);
    case "Technology & telecom": return tr("ui.industry.tech", value);
    case "Education & research": return tr("ui.industry.education", value);
    case "Other / unspecified": return tr("ui.industry.other", value);
    default: return value;
  }
}

// The rate comes from the current calibration and is shown alongside this note.
export function sectorNote(value: string) {
  const note = SECTOR_NOTES[value];
  switch (value) {
    case "Healthcare": return tr("ui.industry.health-note", "Availability of clinical systems usually carries the loss rather than confidentiality. Published breach costs are USD 7.42M against a cross-sector average of USD 4.44M.");
    case "Public sector": return tr("ui.industry.public-note", "Service continuity and public trust carry the loss. Neither is well expressed as a single currency figure.");
    case "Energy & utilities": return tr("ui.industry.energy-note", "Engineering workstations and remote maintenance can expose operational technology. Monetary losses do not capture safety consequences.");
    case "Finance & insurance": return tr("ui.industry.finance-note", "Recovery alone cannot offset fraud losses or regulatory penalties. Published breach costs are USD 5.56M against a cross-sector average of USD 4.44M.");
    case "Manufacturing": return tr("ui.industry.industry-note", "Production stoppages usually account for most losses. Published breach costs are USD 5.00M against a cross-sector average of USD 4.44M.");
    case "Transport & logistics": return tr("ui.industry.transport-note", note);
    case "Retail & consumer": return tr("ui.industry.retail-note", note);
    case "Technology & telecom": return tr("ui.industry.tech-note", "Attackers may compromise a provider to reach its customers. Include this supply-chain risk in customer studies.");
    case "Education & research": return tr("ui.industry.education-note", "Open networks and frequent user turnover increase exposure. Attackers may seek research data rather than money.");
    case "Other / unspecified": return tr("ui.industry.other-note", note);
    default: return note;
  }
}

export function settingLabel(value: string) {
  switch (value) {
    case "Small (10-49)": return tr("ui.industry.small", value);
    case "Medium (50-249)": return tr("ui.industry.medium", value);
    case "Large (250-999)": return tr("ui.industry.large", value);
    case "Very large (1000+)": return tr("ui.industry.xl", value);
    case "No response capability": return tr("ui.industry.no-plan", value);
    case "Plan on paper": return tr("ui.industry.plan", value);
    case "Exercised plan": return tr("ui.industry.tested", value);
    case "24x7 response with authority to contain": return tr("ui.industry.always", value);
    case "Cybercriminals": return tr("ui.industry.crime", value);
    case "Hacktivist": return tr("ui.industry.activist", value);
    case "State actor": return tr("ui.industry.state", value);
    default: return value;
  }
}
