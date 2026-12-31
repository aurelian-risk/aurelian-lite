// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Quality-checks dashboard: runs the completeness linter and lists the gaps
// (failing checks first) with the affected entities as click-through chips and a
// fix hint; passing checks collapse into a compact green list.
import { Fragment, useState } from "react";
import { t as tr, tn } from "../domain/i18n";
import type { EntityRecord, Study, Taxonomy } from "../domain/types";
import { getType, recordTitle } from "../domain/taxonomy";
import { lintStudy, sortChecks, type Severity } from "../domain/lint";
import { openCandidates } from "../domain/scenarios";
import { EntityModal } from "./EntityModal";

// Read through the lookup at CALL time, not built once at import: a table built when the
// module loads holds whatever language was current then, and never changes again.
const sevLabel = (s: Severity): string =>
  ({ high: tr("ui.checks.sev-high", "High"), medium: tr("ui.checks.sev-medium", "Medium"), low: tr("ui.checks.sev-low", "Low") })[s];

export function CompletenessView({ tax, study, onCandidates }: {
  tax: Taxonomy; study: Study;
  /** Open the scenario candidates of a feared event. */
  onCandidates: (fearedId: string) => void;
}) {
  const [rec, setRec] = useState<EntityRecord | null>(null);
  const checks = sortChecks(lintStudy(tax, study));
  const failing = checks.filter((c) => c.affected.length > 0);
  const passing = checks.filter((c) => c.affected.length === 0);
  const counts: Record<Severity, number> = { high: 0, medium: 0, low: 0 };
  for (const c of failing) counts[c.severity]++;
  // What the links already offer for a feared event no scenario uses.
  const offered = new Map<string, number>();
  if (failing.some((c) => c.id === "feared-unused"))
    for (const c of openCandidates(tax, study)) offered.set(c.feared.id, (offered.get(c.feared.id) ?? 0) + 1);
  const totalIssues = failing.reduce((n, c) => n + c.affected.length, 0);

  return (
    <div className="lint">
      <div className="lint-head">
        <h2>{tr('ui.completeness.quality-checks', 'Quality checks')}</h2>
        <p className="hint">{tr('ui.completeness.completeness-gaps-in-the', 'Completeness gaps in the analysis, with the affected items and how to close them. Everything here is derived from the study - fixing the data clears the check.')}</p>
        <div className="lint-summary">
          <span className={"lint-pill " + (totalIssues ? "warn" : "ok")}>{totalIssues ? tn("ui.checks.open", totalIssues, "{0} open item", "{0} open items") : tr("ui.checks.clear", "No gaps found")}</span>
          {counts.high > 0 && <span className="lint-pill sev-high">{counts.high} {sevLabel("high").toLowerCase()}</span>}
          {counts.medium > 0 && <span className="lint-pill sev-medium">{counts.medium} {sevLabel("medium").toLowerCase()}</span>}
          {counts.low > 0 && <span className="lint-pill sev-low">{counts.low} {sevLabel("low").toLowerCase()}</span>}
        </div>
      </div>

      <div className="lint-list">
        {failing.map((c) => (
          <div key={c.id} className={"lint-card sev-" + c.severity}>
            <div className="lint-card-h">
              <span className={"lint-sev sev-" + c.severity}>{sevLabel(c.severity)}</span>
              <span className="lint-title">{c.title}</span>
              <span className="lint-count mono">{c.affected.length} / {c.total}</span>
            </div>
            <div className="lint-hint">{c.hint}</div>
            <div className="lint-chips">
              {c.affected.map((e) => {
                const t = getType(tax, e.type);
                const n = c.id === "feared-unused" ? offered.get(e.id) : undefined;
                return (
                  <Fragment key={e.id}>
                    <button type="button" className="chip link" onClick={() => setRec(e)}>{t ? recordTitle(t, e) : e.type}</button>
                    {n && <button type="button" className="btn ghost sm lint-cand" onClick={() => onCandidates(e.id)}>{tn("ui.checks.candidates", n, "{0} candidate →", "{0} candidates →")}</button>}
                  </Fragment>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {passing.length > 0 && (
        <div className="lint-passing">
          <div className="lint-sub">{tr("ui.checks.passed", "Passing checks")} ({passing.length})</div>
          <div className="lint-pass-grid">
            {passing.map((c) => <div key={c.id} className="lint-pass">✓ {c.title}</div>)}
          </div>
        </div>
      )}

      {rec && <EntityModal type={getType(tax, rec.type)!} tax={tax} study={study} record={rec} onClose={() => setRec(null)} />}
    </div>
  );
}
