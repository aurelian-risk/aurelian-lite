// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { requireFreshBuild } from "./built.mjs";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ locale: "de-DE", viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const find = s => page.locator(s);
  const mode = key => find(`.ff-tabs [data-view="${key}"]`).click();
  await page.goto(pathToFileURL(requireFreshBuild(process.cwd())).href);
  await page.getByText("Beispielstudie laden").click();
  await find(".ws-tab").nth(7).click();
  assert.equal(await find(".ff-columns > .ff-column").count(), 5);
  const count = await find(".ff-entry").count();
  assert.ok(count > 40);
  const first = find(".ff-entry").first();
  const before = await first.boundingBox();
  await first.hover();
  assert.ok(await find(".ff-entry[data-linked=true]").count() > 0);
  const after = await first.boundingBox();
  for (const k of ["x", "y", "width", "height"]) assert.ok(Math.abs(after[k] - before[k]) < 1);
  await find(".ff-tools button").click();
  assert.equal(await find(".ff-entry").count(), 0);
  await find(".ff-tools button").click();
  assert.equal(await find(".ff-entry").count(), count);
  await page.setViewportSize({ width: 390, height: 840 });
  for (let i = 0; i < 5; i++) {
    await find(".ff-jump button").nth(i).click();
    assert.equal(await find(".ff-columns > .ff-column:visible").count(), 1);
    assert.ok(await find(".ff-columns > .ff-column").nth(i).isVisible());
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await find(".ff-search").fill("Lateral Movement");
  await find(".ff-entry").click();
  const focus = find(".ff-card h2");
  assert.match(await focus.innerText(), /Lateral Movement/);
  // Verify contrast rather than tying the title to a specific theme colour.
  for (let theme = 0; theme < 2; theme++) {
    const contrast = await find(".ff-card").evaluate(card => {
      const ctx = document.createElement("canvas").getContext("2d");
      const luminance = color => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, n => {
          const v = n / 255;
          return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
        });
        return .2126 * r + .7152 * g + .0722 * b;
      };
      const bg = luminance(getComputedStyle(card).backgroundColor);
      return Array.from(card.querySelectorAll("small,h2,p,.ff-tech,button"), node => {
        const fg = luminance(getComputedStyle(node).color);
        return (Math.max(bg, fg) + .05) / (Math.min(bg, fg) + .05);
      });
    });
    assert.ok(Math.min(...contrast) >= 4.5, "Focus card contrast: " + contrast);
    await find(".nav-item").last().click();
  }
  assert.equal(await find(".ff-bar option").count(), count);
  assert.equal(await find(".ff-group[data-kind=step] button").count(), 4);
  assert.equal(await find(".ff-wires path[marker-end]").count(), 2);
  assert.equal(await find(".ff-group[data-kind=control] button").count(), 2);
  await find(".ff-right [data-kind=step] button").first().click();
  assert.match(await focus.innerText(), /Exfiltration/);
  await find(".ff-back").click();
  assert.match(await focus.innerText(), /Lateral Movement/);
  await find(".ff-card footer button").first().click();
  assert.match(await find(".ff-details").innerText(), /Kliniknetz/);
  await mode("paths");
  await find(".ap-node").first().click();
  await focus.waitFor();
  await mode("start");
  assert.equal(await find(".ff-search").inputValue(), "Lateral Movement");
  await find(".ff-search").fill("");
  await mode("focus");
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 840 });
    for (let index = 0; index < count; index++) {
      await find(".ff-bar select").selectOption({ index });
      assert.ok(await focus.innerText());
      assert.ok(await page.evaluate(() => {
        const panel = document.querySelector(".ff-view");
        return panel.scrollWidth <= panel.clientWidth + 1 &&
          [...panel.querySelectorAll(".ff-card, .ff-group button")].every(e => e.scrollWidth <= e.clientWidth + 1);
      }), "Overflow at " + width + " for entry " + index);
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  assert.deepEqual(await find(".ff-tabs button").evaluateAll(nodes => nodes.map(n => n.dataset.view)), ["start", "focus", "paths"]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await find(".ff-bar select").selectOption({ index: 0 });
  assert.equal(await find(".ff-map").evaluate(el => el.getAnimations({ subtree:true }).length), 0);
  assert.deepEqual(errors, []);
  console.log("Five workshops, navigation, paths, reduced motion and " + count + " focus cards at both widths passed.");
} finally {
  await browser.close();
}
