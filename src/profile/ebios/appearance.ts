// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Kept as text: the same profile also loads in the offline Node-based tools.
export const appearance = `
body { background: var(--bg-0); }
.sidebar {
  --fg: #fffaf0; --fg-muted: #e0e5e9; --fg-subtle: #b6c3ce;
  --primary: #efbe76; --bg-hover: #ffffff10; --hairline: #ffffff24;
  --bg-panel: #ffffff0a; --border: #ffffff35;
  background: #182b39; color: var(--fg);
}
.brand { gap: 5px; padding-inline: 0; border-bottom: 1px solid var(--hairline); }
.brand .name, .studies h1, .study-start h3, .group-toolbar .guide strong {
  font-family: var(--editorial); font-weight: 500; letter-spacing: -.025em; line-height: 1.15;
}
.brand .name { font-size: 23px; }
.brand .tag { margin-top: 4px; line-height: 1.25; }
.brand .logo-mark { background: transparent; width: 36px; height: 36px; }
@media (min-width: 951px) {
  .app { --header-height: 80px; }
  .sidebar { padding-top: 0; }
  .brand { min-height: var(--header-height); padding: 8px 0; flex-shrink: 0; }
  .topbar { min-height: var(--header-height); padding-block: 10px; }
  .studies { padding-top: 0; }
  .studies .page-head { min-height: var(--header-height); padding-block: 10px; }
}
.logo-mark > path { stroke: var(--primary); }
.nav-section { font: 11px var(--font-mono); letter-spacing: .13em; padding-block: 24px 12px; }
.nav-item { padding: 11px 9px; gap: 14px; border-radius: 2px; font-size: 14px; }
.nav-item .num, .nav-item.active .num { width: 18px; height: 18px; background: none; color: inherit; }
.nav-item.active .num, .nav-item.active { color: var(--primary); }
.nav-item.active { background: #efbe7610; }
.nav-item.active::before { left: 0; height: 100%; width: 2px; box-shadow: none; }
.colophon { padding-inline: 9px; }
.topbar { background: var(--bg-0); border-color: var(--border); }
.topbar .title { font-size: 17px; }
.btn, .btn.sm, select, input, textarea, .facet-btn, .tbl-search, .chip, .guide,
.seg-btn, .qt-toggle, .rm-cell, .rm-chip, .ws-views .ws-tab { border-radius: var(--radius-sm); }
.btn, .btn.primary, .btn.primary:hover, .card, .card.clickable:hover, .panel, .ws-tabs {
  box-shadow: none; transform: none;
}
.btn:not(.ghost):not(.primary) { border-color: var(--border-strong); }
.btn:hover:not(:disabled) { transform: none; }
.btn.primary:hover { filter: brightness(1.15); }
.card.clickable::before, .ws-accent::before { display: none; }
.card.clickable:hover { border-color: var(--primary); }
.panel, .card { border: 0; border-top: 1px solid var(--border-strong); }
.panel-head h3 { font-size: 16px; font-weight: 650; }
.panel-head > .badge { background: none; padding: 0; border: 0; font: 13px var(--font-mono); }
.panel-head > .badge::before { content: "/"; color: var(--fg-subtle); }
.sector-fields .hint { font-weight: 500; }
.sect-body { background: var(--bg-sheet); }
.sect-note { font-size: 13px; }
.tbl th { background: var(--bg-sheet); font-weight: 650; color: var(--fg-muted); }
.tbl td { border-color: var(--border); }
.tbl .badge:not(.gone):not(.pending) { font-size: 12px; border-color: transparent; }
.tbl .chip.link { background: transparent; border-color: transparent; color: var(--primary);
  text-decoration: underline; text-decoration-color: color-mix(in srgb, currentColor 40%, transparent);
  text-underline-offset: 3px; padding-inline: 0; }
.tbl .chip.link:hover { text-decoration-color: currentColor; }
.scale i.on { box-shadow: none; }
.ws-tabs { margin-top: 0; padding: 0; border: 0; border-radius: 0;
  background: transparent; border-bottom: 1px solid var(--border-strong); }
.ws-steps .ws-tab { gap: 6px; padding: 14px 6px; }
.ws-steps .num, .ws-steps .ws-tab.active .num {
  font: 12px var(--font-mono); color: var(--fg-subtle); box-shadow: none;
  background: none; width: auto; height: auto; display: inline;
}
.ws-steps .ws-tab:nth-child(-n+9) .num::before { content: "0"; }
.ws-steps .ws-tab::after { background: var(--rule); left: 4px; right: 4px; border-radius: 0; }
.ws-steps .ws-tab.active { background: none; }
.ws-steps .ws-tab.active .num { color: var(--primary); font-weight: bold; }
.ws-tab:hover, .ws-steps .ws-tab.active:hover { background: var(--bg-hover); }
.ws-views .ws-tab.active { color: var(--primary); box-shadow: none; }
.group-toolbar { align-items: center; margin-block: 4px 24px; }
.group-toolbar .guide { font-size: 14px; }
.group-toolbar .guide strong { font-size: clamp(26px, 2.4vw, 38px); margin-bottom: 5px; overflow-wrap: anywhere; }
.group-toolbar .btn { align-self: center; }
.studies .page-head { align-items: center; padding-bottom: 20px; border-bottom: 1px solid var(--border-strong); }
.studies .grad-text { -webkit-text-fill-color: currentColor; color: var(--fg); background: none; font-size: clamp(30px, 3vw, 44px); }
.study-intro { display: grid; grid-template-columns: minmax(0, .93fr) minmax(340px, 1fr);
  gap: clamp(32px, 5vw, 88px); align-items: center; text-align: left; margin: 8vh auto;
  padding: 0 3%; background: none; border: 0; box-shadow: none; max-width: 1200px;
  font-size: 16px; line-height: 1.65; }
.study-start > div { flex-wrap: wrap; }
.study-start h3 { font-size: 32px; margin: 0 0 12px; }
.sample-path { margin: 0; border-top: 2px solid var(--primary); padding: 18px 0 0; font-size: 14px; }
.sample-path figcaption { font: 24px/1.2 var(--editorial); color: var(--fg); }
.sample-path ol { padding: 0; margin: 0; list-style: none; }
.sample-path li { position: relative; display: grid; grid-template-columns: 58px 1fr; gap: 18px;
  align-items: center; padding: 14px 0; min-height: 104px; line-height: 1.5; }
.sample-path li:not(:last-child)::after { content: ""; position: absolute; top: calc(50% + 28px);
  height: calc(100% - 56px); left: 28px; border-left: 1px dashed var(--rule); }
.sample-path li strong { display: block; color: var(--fg); font-size: 16px; }
.sample-path li svg { width: 58px; color: var(--primary); }
.sample-path figcaption small { display:block; font:600 12px/1.5 system-ui; color:var(--primary); margin-bottom:5px; }
.sample-path > button { margin-top:14px; }
.path-modes { display: flex; flex-wrap: wrap; gap: 4px 20px; margin: 10px 0 6px; border-bottom: 1px solid var(--border); }
.path-modes button { font: inherit; font-weight: 600; color: var(--fg-muted); background: transparent;
  cursor: pointer; border: 0; padding: 8px 0; border-bottom: 3px solid transparent; }
.path-modes button[aria-pressed=true] { border-color: var(--rule); color: var(--primary); }
.path-modes button:hover { color: var(--primary); text-decoration: underline; text-underline-offset: 4px; }
@media (max-width: 1050px) {
  .study-intro { grid-template-columns: minmax(0, 1fr); margin: 32px auto; max-width: 600px; }
}
@media (max-width: 950px) {
  .brand { border: none; }
  .brand .name { font-size: 20px; }
  .ws-steps .ws-tab { padding-block: 10px; }
}
`;
