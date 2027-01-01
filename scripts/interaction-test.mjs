// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Run against the portable build with node scripts/interaction-test.mjs
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { requireFreshBuild } from "./built.mjs";

const url = pathToFileURL(requireFreshBuild(process.cwd())).href;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ locale: "de-DE", viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(7500);
  const el = s => page.locator(s).first();
  const tab = i => page.locator(".ws-tab").nth(i).click();
  // Select with a real drag. A scripted Range alone would miss click and drag handlers.
  const selectText = async s => {
    const target = el(s);
    await target.scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    const [x, y, end] = await target.evaluate(node => {
      const t = document.createTreeWalker(node, NodeFilter.SHOW_TEXT).nextNode();
      const range = document.createRange();
      range.setStart(t, 0);
      range.setEnd(t, Math.min(t.length, 10));
      const r = range.getClientRects()[0];
      return [r.left + 1, r.top + r.height / 2, r.right - 1];
    });
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(end, y, { steps: 10 });
    await page.mouse.up();
    const text = await page.evaluate(() => getSelection().toString());
    assert(text.trim().length >= 3, s + " selectable");
    const color = await target.evaluate(n => getComputedStyle(n, "::selection").backgroundColor);
    assert(!["rgba(0, 0, 0, 0)", "transparent"].includes(color));
    return text;
  };

  await page.goto(url);
  await el(".sample-path").waitFor();
  assert.equal(await page.locator(".library-card").count(), 0);
  assert.equal(await page.locator(".sample-path li svg").count(), 3);
  await page.getByText("Beispielstudie laden").click();
  await tab(3);
  const text = await selectText(".row-clickable .desc");
  assert.equal(await el(".detail-row").count(), 0);
  await page.keyboard.press("Control+c");
  await tab(8);
  await el(".graph-search").click();
  await page.keyboard.press("Control+v");
  assert.equal(await el(".graph-search").inputValue(), text);
  console.log("Preview and mouse selection, copy and paste passed");

  await el(".graph-search").fill("");
  await page.locator(".gi-e").filter({ hasText: "KIS-Datenbankserver" }).first().click();
  const labels = page.locator(".graph-wrap g[transform] text[aria-label]");
  await labels.first().waitFor();
  assert(await labels.count() > 9);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(300);
    const valid = await labels.evaluateAll(nodes => {
      const area = document.querySelector(".graph-wrap svg").getBoundingClientRect();
      const bounds = nodes.map(n => n.getBoundingClientRect());
      return nodes.length > 9 && nodes.every((n, i) => {
        const r = bounds[i];
        const full = n.getAttribute("aria-label").replace(/\s/g, "");
        return n.textContent.replace(/\s/g, "").startsWith(full) &&
          r.left >= area.left && r.right <= area.right && r.top >= area.top && r.bottom <= area.bottom &&
          !bounds.some((b, j) => i !== j && b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top);
      });
    });
    assert(valid, "Full node names fit the graph at " + width);
  }
  await el(".graph-compact").click();
  assert(await el(".graph-key").isVisible());
  await el(".graph-compact").click();
  assert(await labels.count() > 9);
  await page.setViewportSize({ width: 1440, height: 900 });
  console.log("Graph names and optional compact view passed");

  await tab(3);
  await el(".row-clickable .name").click();
  await selectText(".kc-sequence .kc-step-name");
  assert.equal(await el(".modal-lg").count(), 0);
  await el(".kc-toolbar button:last-child").click();
  assert(await page.locator(".kc-tiles .kc-tile").count() > 5);
  const source = el(".kc-tiles .kc-step .drag-grip");
  const dest = el(".kc-tiles .kc-tile:not(:has(.kc-step))");
  const tactic = await dest.locator(".kc-tile-head span").nth(1).innerText();
  await source.dragTo(dest);
  assert(await page.locator(".kc-tile").filter({ hasText: tactic }).first().locator(".kc-step").count());
  await page.setViewportSize({ width: 390, height: 844 });
  await el(".kc-toolbar button").click();
  const detail = await el(".detail-row .detail").boundingBox();
  assert(detail.x >= 0 && detail.x + detail.width <= 390, JSON.stringify(detail));
  console.log("Kill Chain selection, drag & drop and narrow details passed");

  await el(".cols-btn").click();
  const menu = el(".facet-pop");
  const rect = await menu.boundingBox();
  assert(rect.x >= 0 && rect.x + rect.width <= 390 && rect.y >= 0 && rect.y + rect.height <= 844);
  assert(await menu.evaluate(e => {
    const box = e.getBoundingClientRect();
    return e.contains(document.elementFromPoint(box.left + 15, box.bottom - 12));
  }), "The last menu option is not clipped by the panel");
  await page.keyboard.press("Escape");
  assert.equal(await menu.count(), 0);

  await tab(1);
  await el(".radar-legend button").click();
  const polygons = page.locator(".radar-svg g");
  await page.locator(".radar-legend .rl-item").nth(1).hover();
  assert.equal(await polygons.nth(1).getAttribute("data-highlight"), "true");
  await page.mouse.move(0, 0);
  assert.equal(await polygons.first().getAttribute("data-highlight"), "true", "Hover restores the pinned series");
  assert.equal(await el(".radar-legend button").getAttribute("aria-pressed"), "true");
  await tab(2);
  const colors = async selector => page.locator(selector).evaluateAll(items =>
    new Set(items.map(n => getComputedStyle(n)[n instanceof SVGElement ? "fill" : "backgroundColor"])).size);
  assert.equal(await colors(".rm-cell"), 4);
  assert.equal(await colors(".tm-zone"), 3);
  console.log("Menu bounds, radar selection and colour bands passed");

  await tab(5);
  await el(".qv-dist").waitFor();
  await el(".qt-toggle button").click();
  assert.equal(await el(".qt-toggle button").getAttribute("aria-pressed"), "true");
  const knob = el(".qt .di-h-mode");
  const before = await knob.getAttribute("aria-valuenow");
  await knob.press("ArrowRight");
  assert.notEqual(await knob.getAttribute("aria-valuenow"), before);
  await el(".cal .panel-head .btn").click();
  await el(".cal-chapter-h").click();
  const sector = el(".cal-sel");
  assert((await sector.boundingBox()).width > 160);
  await sector.selectOption({ index: 1 });
  console.log("Simulation, keyboard adjustments and calibration menu passed");

  await tab(7);
  await el(".ff-entry").click();
  await selectText(".ff-card h2");
  assert.ok(await el(".ff-map").isVisible());
  console.log("Flow text selection passed");
} finally {
  await browser.close();
}
