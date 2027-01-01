// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
import type { Study, Taxonomy } from "../domain/types";
import { getType, isSetBack, recordTitle, typeLabelPlural } from "../domain/taxonomy";
import { t as tr } from "../domain/i18n";

const icons = [
  ["business_asset", "M4 13 21 5l17 8-17 8zM4 21l17 8 17-8M4 29l17 8 17-8"],
  ["strategic_scenario", "M5 6h10v10H5zM27 26h10v10H27zM15 11h11a6 6 0 0 1 6 6v9m-6-6 6 6 6-6M5 31h12m-6-6v12"],
  ["security_measure", "M21 4 36 10v10q0 11-15 18Q6 31 6 20V10zM14 20l5 5 10-11"],
] as const;

/** Independent counts. A study may have no linked attack paths yet. */
export function StudyPreview({ study, tax }: { study: Study; tax: Taxonomy }) {
  const active = study.entities.filter(e => !isSetBack(tax, e));
  const rows = icons.flatMap(([key, path]) => {
    const type = getType(tax, key);
    if (!type) return [];
    const items = active.filter(e => e.type === key);
    return [{ key, path, label: typeLabelPlural(type), count: items.length,
      examples: items.slice(0, 3).map(e => recordTitle(type, e)).join(" · ") }];
  });
  if (!rows.length) return null;
  return <details className="study-preview" onClick={e => e.stopPropagation()}>
    <summary>
      <span className="study-stats">
        {rows.map(r => <span key={r.key}>
          <svg viewBox="0 0 42 42" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={r.path} /></svg>
          <b>{r.count}</b>{r.label}
        </span>)}
      </span>
      <span className="study-peek">{tr("ui.path.show", "Preview")}</span>
    </summary>
    {rows.map(r => <p key={r.key}><strong>{r.label}</strong>{r.examples || tr("ui.path.empty", "No records yet")}{r.count > 3 && ' …'}</p>)}
  </details>;
}
