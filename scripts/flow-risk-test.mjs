// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Run against the portable build with node scripts/flow-risk-test.mjs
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
  await page.goto(url);
  await page.getByText("Beispielstudie laden").click();
  await tab(2);
  await page.getByRole("button", { name: "Vorher / Nachher" }).click();
  const entry = i => page.locator(".rm-entry").nth(i);
  assert.deepEqual(await page.locator(".rm-tabs button").allTextContents(),
    ["Inherent Risk", "Residual Risk", "Vorher / Nachher"]);
  assert.equal(await page.locator(".rm-guide button").count(), 0);
  const checkCells = async () => {
    await el(".rm-journey circle").waitFor();
    await page.evaluate(() => Promise.all(document.getAnimations().filter(a =>
      a.animationName?.startsWith("rm-")).map(a => a.finished)));
    const actual = await el(".rm-comparing").evaluate(grid => {
      const cells = Array.from(grid.querySelectorAll(".rm-cell"), e => e.getBoundingClientRect());
      const dots = Array.from(grid.querySelectorAll("circle"), e => e.getBoundingClientRect());
      return dots.map((dot, i) => {
        for (const other of dots.slice(i + 1)) {
          if (Math.hypot(dot.x + dot.width/2 - other.x - other.width/2,
            dot.y + dot.height/2 - other.y - other.height/2) < (dot.width + other.width)/2)
            throw Error("Overlapping risk markers");
        }
        return cells.findIndex(c => dot.left >= c.left && dot.top >= c.top &&
          dot.right <= c.right && dot.bottom <= c.bottom);
      });
    });
    // 01 and 04 move. 02 and 03 share a cell with the origin of 04.
    assert.deepEqual(actual, [2, 8, 5, 5, 5, 4]);
    assert.equal(await page.locator(".rm-vector").count(), 2);
    // Each tip should face its destination and stop just outside the circle.
    const arrows = await el(".rm-journey").evaluate(svg => {
      const targets = [...svg.querySelectorAll(".rm-arrival circle")];
      return Array.from(svg.querySelectorAll(".rm-arrow"), (arrow, i) => {
        const transform = arrow.getScreenCTM();
        const tip = new DOMPoint(0, 0).matrixTransform(transform);
        const back = new DOMPoint(-9, 0).matrixTransform(transform);
        const box = targets[i].getBoundingClientRect();
        const gap = p => Math.hypot(box.x + box.width/2 - p.x, box.y + box.height/2 - p.y) - box.width/2;
        return Math.abs(gap(tip) - 3) < 1 && gap(back) > gap(tip) + 8;
      });
    });
    assert.deepEqual(arrows, [true, true]);
  };
  await checkCells();
  const alignment = () => page.locator(".rm-entry strong").evaluateAll(nodes =>
    nodes.map(n => n.getBoundingClientRect().left));
  const before = await alignment();
  await entry(1).click();
  assert.deepEqual(await alignment(), before);
  await page.locator(".rm-destination").last().click();
  assert.equal(await entry(3).getAttribute("aria-expanded"), "true");
  assert.deepEqual(await alignment(), before);
  await checkCells();
  await entry(3).click();
  assert.equal(await page.locator(".rm-reason").count(), 0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await entry(0).click();
  await checkCells();
  assert.equal(await el(".rm-arrival").evaluate(e => e.getAnimations().length), 0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await tab(7);
  await el(".ff-entry").click();
  await el(".ff-group button").click();
  assert.ok(await el(".ff-history").isVisible());
  console.log("Risk endpoints, shared cells, alignment, reduced motion, narrow layout and Flow navigation passed.");
} finally {
  await browser.close();
}
