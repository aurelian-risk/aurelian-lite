// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { sectorLabel } from "../domain/sectorLabels";
import { t as tr } from "../domain/i18n";
import { groupDescription, groupLabel, groupShort } from "../domain/taxonomy";
import { ecosystemType } from "../domain/ecosystem";
import { strategicModel } from "../domain/scenarios";
import { ScenarioGroups } from "./ScenarioGroups";
import { ThreatMap } from "./ThreatMap";
import type { Study, Taxonomy } from "../domain/types";
import { useActiveStudy, useStore } from "../domain/store";
import { workshopMarkdown, reportMarkdown, reportHtml, openReportHtml, downloadText, copyText } from "../domain/clipboard";
import { EntitySection, type Reveal } from "./EntitySection";
import { RiskMatrix } from "./RiskMatrix";
import { KillChainLane } from "./KillChainLane";
import { AttackPathsView } from "./AttackPathsView";
import { KillChainMitigation } from "./KillChainMitigation";
import { CoverageMatrix } from "./CoverageMatrix";
import { MitigationCharts } from "./MitigationCharts";
import { FrameworkRadar } from "./FrameworkRadar";
import { ThreatActorRadar } from "./ThreatActorRadar";
import { AssetHeatmap } from "./AssetHeatmap";
import { QuantificationView } from "./QuantificationView";
import { CalibrationView } from "./CalibrationView";
import { SectorSection } from "./SectorSection";
import { CatalogAdd } from "./CatalogAdd";
import { ModellingPanel } from "./ModellingPanel";
import { catalogTargets } from "../domain/catalog";
import { GraphView } from "./GraphView";
import { CompletenessView } from "./CompletenessView";
import { EMPTY_SEARCH, SearchSheet, type SearchState } from "./SearchSheet";
import { CanvasView } from "./CanvasView";
import { DataMenu } from "./DataMenu";
import { AnchoredMenu, Icon, useDismissOnEscape } from "./ui";

const reportSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "study";


function ReportMenu({ tax, study }: { tax: Taxonomy; study: Study }) {
  const [open, setOpen] = useState(false);
  useDismissOnEscape(open, () => setOpen(false));
  const [brief, setBrief] = useState(false);
  const slug = reportSlug(study.name) + (brief ? "-summary" : "-report");
  return (
    <div style={{ position: "relative" }}>
      <button className="btn sm" title={tr('ui.study.generate-a-report-of', 'Generate a report of this study')} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon.doc /> {tr('ui.study.report', 'Report')}
      </button>
      {open && (
        <>
          <div style={{ position: "fixed", inset: 0, zIndex: 40 }} onClick={() => setOpen(false)} />
          <AnchoredMenu>
            <div className="path-modes report-modes" role="group" aria-label={tr("ui.study.report", "Report")}>
              <button aria-pressed={!brief} onClick={() => setBrief(false)}>{tr("ui.report.full", "Full report")}</button>
              <button aria-pressed={brief} onClick={() => setBrief(true)}>{tr("ui.report.brief", "Risk summary")}</button>
            </div>
            <button className="menu-item stacked" onClick={() => { setOpen(false); openReportHtml(reportHtml(tax, study, brief), `${slug}.html`); }}>
              <Icon.doc />
              <span className="mi-text"><span>{tr('ui.study.open-in-browser-html', 'Open in browser (HTML)')}</span><span className="menu-hint">{tr("ui.study.print", "rendered · print-ready · new tab")}</span></span>
            </button>
            <button className="menu-item stacked" onClick={() => { setOpen(false); downloadText(`${slug}.html`, reportHtml(tax, study, brief), "text/html"); }}>
              <Icon.download />
              <span className="mi-text"><span>{tr("ui.report.save-html", "Download HTML")}</span><span className="menu-hint">{tr("ui.report.offline", "Single file with diagrams")}</span></span>
            </button>
            <button className="menu-item stacked" onClick={() => { setOpen(false); downloadText(`${slug}.md`, reportMarkdown(tax, study, brief)); }}>
              <Icon.download />
              <span className="mi-text"><span>{tr('ui.study.download-markdown', 'Download Markdown')}</span><span className="menu-hint">{brief ? tr("ui.report.text", "Text and tables") : tr("ui.report.svg", "With embedded SVG diagrams")}</span></span>
            </button>
          </AnchoredMenu>
        </>
      )}
    </div>
  );
}

function CopyButton({ getText }: { getText: () => string }) {
  const [done, setDone] = useState(false);
  const onClick = async () => {
    const ok = await copyText(getText());
    setDone(ok);
    setTimeout(() => setDone(false), 1800);
  };
  return (
    <button className="btn sm" onClick={onClick} title={tr('ui.study.copy-this-workshop-as', 'Copy this workshop as LLM-ready context')}>
      {done ? <><Icon.check /> {tr("ui.study.copied", "Copied")}</> : <><Icon.copy /> {tr("ui.study.copy", "Copy for LLM")}</>}
    </button>
  );
}

export function StudyView({ onBack }: { onBack: () => void }) {
  const study = useActiveStudy();
  const tax = useStore((s) => s.taxonomy);
  const setActiveStudy = useStore((s) => s.setActiveStudy);
  const [tab, setTab] = useState<string>(tax.groups[0]?.key ?? "graph");
  // One search across every workshop. Ctrl/Cmd-K because that is where a reader's hand
  // already goes; the button beside the title is for the reader who has never been told.
  const [searching, setSearching] = useState(false);
  // The last search, kept across closings - see SearchState. Per study, because a word
  // searched in one analysis is not a question about the next.
  const [search, setSearch] = useState<SearchState>(EMPTY_SEARCH);
  // The record requested by search or Flow. The tab switch mounts the sections fresh, so the
  // target is state here rather than an event: a section that mounts later still reads it.
  const [reveal, setReveal] = useState<Reveal | null>(null);
  // Keep the live Flow mounted during a workshop visit. Only the view and its
  // scroll offsets are retained, so edits in the workshop use the current study.
  const main = useRef<HTMLDivElement>(null);
  const flow = useRef<HTMLDivElement>(null);
  const [returnToFlow, setReturnToFlow] = useState(false);
  const saved = useRef<{ source: HTMLElement | null; offsets: [HTMLElement, number, number][] } | null>(null);
  const fromFlow = (group: string, id: string) => {
    const source = document.activeElement;
    const elements = [main.current!, ...flow.current!.querySelectorAll<HTMLElement>(".ff-board, .ff-group, .info-panel")];
    saved.current = {
      source: source instanceof HTMLElement && flow.current?.contains(source) ? source : null,
      offsets: elements.map(el => [el, el.scrollLeft, el.scrollTop]),
    };
    setReturnToFlow(true);
    showRecord(group, id);
  };
  useLayoutEffect(() => {
    if (tab !== "canvas" || !saved.current) return;
    const { source, offsets } = saved.current;
    saved.current = null;
    for (const [el, left, top] of offsets) {
      if (el.isConnected) el.scrollTo({ left, top, behavior: "instant" });
    }
    if (source?.isConnected) source.focus({ preventScroll:true });
  }, [tab]);
  const showRecord = (group: string, id: string) => {
    setTab(group);
    setReveal(previous => ({ id, n: (previous?.n ?? 0) + 1 }));
  };
  // A later manual workshop visit must not replay the previous jump.
  const switchTab = (next: string) => {
    if (tab !== next) {
      setReveal(null);
      setReturnToFlow(false);
      if (next !== "canvas") saved.current = null;
    }
    setTab(next);
  };
  // The feared event the scenario panel is narrowed to; a finding on the checks tab sets it.
  const [feared, setFeared] = useState("");
  const [toScenarios, setToScenarios] = useState(false);
  const jumped = useCallback(() => setToScenarios(false), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearching(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!study) return null;
  const back = () => { setActiveStudy(null); onBack(); };
  const activeGroup = tax.groups.find((g) => g.key === tab);

  // Which extra panels a group gets is derived from the taxonomy, never from a group key.
  // A profile is free to name its groups; a hard-coded key drops the panel without a word.
  // The kill-chain step type is the one that both points at a parent and carries an order;
  // the group that owns something pointing at it is the one where measures are recorded.
  const stepType = tax.entityTypes.find((t) => t.fields.some((f) => f.type === "ref" && f.refType)
    && t.fields.some((f) => f.type === "number"));
  const groupHasMeasures = !!activeGroup && tax.entityTypes.some((t) => t.group === activeGroup.key
    && t.key !== stepType?.key && t.fields.some((f) => f.type === "multiref" && f.refType === stepType?.key));
  // Sector belongs to the first group: it qualifies the organization being studied.
  const isFirstGroup = !!activeGroup && tax.groups[0]?.key === activeGroup.key;

  return (
    <div className="main" ref={main}>
      <div className="topbar">
        {returnToFlow && <button className="btn sm flow-return" onClick={() => switchTab("canvas")}>
          ← {tr("ui.ff.return", "Back to Flow")}
        </button>}
        <button className="btn ghost sm" onClick={back}>← {tr("ui.nav.studies", "Studies")}</button>
        <div>
          <div className="title">{study.name}</div>
          <div className="sub">{study.organization || tr("ui.study.no-org", "no organization")}{study.sector ? ` · ${sectorLabel(study.sector)}` : ""}</div>
        </div>
        <button className="btn ghost sm gs-open" onClick={() => setSearching(true)}
          title={tr("ui.search.open-title", "Search every workshop of this study (Ctrl K)")}>
          <Icon.search /> {tr("ui.search.search", "Search")}
        </button>
        <ReportMenu tax={tax} study={study} />
        <DataMenu studyScope={study} label={tr("ui.study.export-import", "Import / Export")} />
      </div>

      {searching && <SearchSheet tax={tax} study={study} state={search} onState={setSearch} onClose={() => setSearching(false)}
        onGoto={showRecord} />}

      <nav className="ws-tabs" aria-label={tr("ui.study.workshops", "Workshops")}>
        <div className="ws-steps" role="tablist">
          {tax.groups.map((g, i) => (
            <button key={g.key} role="tab" aria-label={groupLabel(g)} aria-selected={tab === g.key} className={"ws-tab" + (tab === g.key ? " active" : "")}
              style={{ ["--ws" as string]: g.color }} onClick={() => switchTab(g.key)} title={groupDescription(g) || groupLabel(g)}>
              <span className="num">{i + 1}</span>
              <span className="t-title">{groupLabel(g)}</span>
              <span className="t-short">{groupShort(g)}</span>
            </button>
          ))}
        </div>
        <div className="ws-views" role="tablist">
          <button role="tab" aria-selected={tab === "canvas"} className={"ws-tab plain" + (tab === "canvas" ? " active" : "")} onClick={() => switchTab("canvas")} title={tr('ui.study.event-chains', 'Event chains')}>
            <span className="num"><Icon.canvas /></span>
            <span className="t-title">{tr('ui.study.flow', 'Flow')}</span>
          </button>
          <button role="tab" aria-selected={tab === "graph"} className={"ws-tab plain" + (tab === "graph" ? " active" : "")} onClick={() => switchTab("graph")} title={tr('ui.study.relationships', 'Relationships')}>
            <span className="num"><Icon.graph /></span>
            <span className="t-title">{tr('ui.study.graph', 'Graph')}</span>
          </button>
          <button role="tab" aria-selected={tab === "checks"} className={"ws-tab plain" + (tab === "checks" ? " active" : "")} onClick={() => switchTab("checks")} title={tr('ui.study.analysis-completeness-checks', 'Analysis completeness checks')}>
            <span className="num"><Icon.check /></span>
            <span className="t-title">{tr('ui.study.checks', 'Checks')}</span>
          </button>
        </div>
      </nav>

      <div className="content">
        {(tab === "canvas" || returnToFlow) && <div ref={flow} hidden={tab !== "canvas"}>
          <CanvasView tax={tax} study={study} onGoto={fromFlow} />
        </div>}
        {tab === "graph" ? (
          <GraphView tax={tax} study={study} />
        ) : tab === "checks" ? (
          <CompletenessView tax={tax} study={study} onCandidates={(id) => {
            const group = strategicModel(tax)?.scenario.group;
            if (group) { setFeared(id); setToScenarios(true); setTab(group); }
          }} />
        ) : activeGroup ? (
          <>
            <div className="group-toolbar">
              {groupDescription(activeGroup) && (
                <div className="guide" style={{ flex: 1, marginBottom: 0 }}>
                  <strong>{groupLabel(activeGroup)}</strong> {groupDescription(activeGroup)}.
                </div>
              )}
              <CopyButton getText={() => workshopMarkdown(tax, study, activeGroup.key)} />
            </div>
            {isFirstGroup && <SectorSection study={study} color={activeGroup.color} />}
            {(() => {
              // Risk matrix: only for the strategic-scenario workshop (WS3).
              const mt = tax.entityTypes.find((t) => t.group === activeGroup.key
                && /scenario/i.test(t.key) && !/operational/i.test(t.key)
                && t.fields.filter((f) => f.type === "scale").length >= 2);
              return mt ? <RiskMatrix tax={tax} study={study} type={mt} color={activeGroup.color} /> : null;
            })()}
            {strategicModel(tax)?.scenario.group === activeGroup.key && <ScenarioGroups tax={tax} study={study} color={activeGroup.color}
              feared={feared} onFeared={setFeared} jump={toScenarios} onJumped={jumped} />}
            {ecosystemType(tax)?.group === activeGroup.key && <ThreatMap tax={tax} study={study} color={activeGroup.color} />}
            {/* The measure workshop: coverage overview (ring + tactic heatmap), the
                parameters that decide what those measures are worth, and the per-step
                assignment — all ABOVE the tables. */}
            {groupHasMeasures && <MitigationCharts tax={tax} study={study} color={activeGroup.color} />}
            {groupHasMeasures && <CalibrationView study={study} color={activeGroup.color} scope="measures" />}
            {groupHasMeasures && <KillChainMitigation tax={tax} study={study} color={activeGroup.color} />}
            {(() => {
              // WS4: the kill-chain lane is embedded in each operational scenario's
              // expanded row; the kill-chain-steps table stays and its rows are
              // draggable onto the tactic tiles.
              const opKey = stepType?.fields.find((f) => f.type === "ref" && f.refType)?.refType;
              // WS1: the asset-criticality heatmap sits BETWEEN the business-asset
              // table and its supporting-asset table. "business" = a type with a
              // scale that a sibling's multiref points at (its supporting assets).
              const gts = tax.entityTypes.filter((t) => t.group === activeGroup.key);
              const biz = gts.find((t) => t.fields.some((f) => f.type === "scale") && gts.some((o) => o.fields.some((f) => f.type === "multiref" && f.refType === t.key)));
              const supp = biz ? (gts.find((t) => t.fields.some((f) => f.type === "multiref" && f.refType === biz.key)) ?? null) : null;
              // Catalog-backed types (requirement, security measure) get the "+ Add"
              // catalog picker in place of the plain add button — treated analogously.
              const targets = catalogTargets(tax);
              return gts.map((t) => {
                const target = targets.find((tg) => tg.type.key === t.key);
                return (
                  <Fragment key={t.key}>
                    <EntitySection type={t} study={study} tax={tax} color={activeGroup.color} reveal={reveal}
                      draggableRows={t.key === stepType?.key}
                      hideAdd={!!target}
                      headerExtra={target ? <CatalogAdd tax={tax} study={study} target={target} /> : undefined}
                      renderDetailExtra={t.key === opKey ? (r) => <KillChainLane tax={tax} study={study} op={r} color={activeGroup.color} /> : undefined} />
                    {biz && t.key === biz.key && (
                      <AssetHeatmap tax={tax} study={study} businessType={biz} supportingType={supp} color={activeGroup.color} />
                    )}
                  </Fragment>
                );
              });
            })()}
            {/* Integrated attack-paths projection — all kill chains of this study
                converging on the target assets, as a sub-section below the tables. Shown
                only in the workshop that owns the kill-chain step type. */}
            {stepType?.group === activeGroup.key
              && <AttackPathsView tax={tax} study={study} color={activeGroup.color} />}
            {/* Risk Quantification: the derived Monte-Carlo tuner. Purely parametric
                (from the qualitative model), so the group needs no manual entity. */}
            {activeGroup.key === "quant" && <>
              {/* The parameters everything below is computed from, at the top of the
                  workshop: they are inputs to this study like any other. */}
              <CalibrationView study={study} color={activeGroup.color} />
              <QuantificationView tax={tax} study={study} color={activeGroup.color} />
            </>}
            {(() => {
              // WS2: threat-landscape radar over the risk-source actors.
              const actorT = tax.entityTypes.find((t) => t.group === activeGroup.key && t.fields.some((f) => f.type === "scale" && f.key === "capability"));
              return actorT ? <ThreatActorRadar study={study} actorType={actorT} color={activeGroup.color} /> : null;
            })()}
            {/* Where the catalogue-backed records live: what the catalogue itself says
                applies here, derived and accounted for, above the table it writes into. */}
            {(() => {
              const t = catalogTargets(tax).find((x) => x.type.group === activeGroup.key);
              return t ? <ModellingPanel tax={tax} study={study} color={activeGroup.color} /> : null;
            })()}
            {(() => {
              // Compliance: framework-coverage radar ABOVE the traceability matrix.
              const reqType = tax.entityTypes.find((t) => t.group === activeGroup.key && t.fields.some((f) => f.key === "framework"));
              return reqType ? <FrameworkRadar tax={tax} study={study} reqType={reqType} color={activeGroup.color} /> : null;
            })()}
            {(() => {
              // Compliance: coverage / traceability matrix, rendered BELOW the requirements table.
              const reqType = tax.entityTypes.find((t) => t.group === activeGroup.key && t.fields.some((f) => f.key === "framework"));
              return reqType ? <CoverageMatrix tax={tax} study={study} reqType={reqType} color={activeGroup.color} /> : null;
            })()}
          </>
        ) : null}
      </div>
    </div>
  );
}
