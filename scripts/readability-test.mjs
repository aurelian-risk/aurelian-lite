// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Run after building the portable file: node scripts/readability-test.mjs
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { requireFreshBuild } from "./built.mjs";

const url = pathToFileURL(requireFreshBuild(process.cwd())).href;
const browser = await chromium.launch();
const failures = [];
const inspect = () => {
  const clipped = [];
  for (const e of document.querySelectorAll(".main, .sidebar, .panel, .tbl th, .tbl td, .chip, .badge, .ws-tab, .t-title, .t-short, .lane-label, .node-name, .gi-e, .ah-name, .qt-prov-txt, .rm-chip, .hm-rowlbl, .tm-name")) {
    if (!e.clientWidth) continue;
    const css = getComputedStyle(e);
    const wide = e.scrollWidth > e.clientWidth + 2;
    const tall = e.scrollHeight > e.clientHeight + 2;
    if ((wide && (e.matches(".main, .sidebar") || !["auto", "scroll"].includes(css.overflowX))) ||
        (tall && ["clip", "hidden"].includes(css.overflowY))) {
      clipped.push([e.className || e.tagName, e.innerText.slice(0, 50)]);
    }
  }
  return clipped;
};
try {
  for (const lang of ["en", "de"]) {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    await page.goto(url);
    if (lang === "de") await page.locator(".nav-item[lang=de]").click();
    await page.getByText(lang === "de" ? "Beispielstudie laden" : "Load sample study").click();
    const tabs = page.locator(".ws-tab");
    await tabs.first().waitFor();
    assert.equal(await tabs.count(), 10);
    for (const width of [1440, 1280, 1024, 768, 390]) {
      await page.setViewportSize({ width, height: 800 });
      if (width <= 950) {
        const toggle = page.locator(".nav-toggle");
        await toggle.click();
        assert(await page.locator(".nav-item").first().isVisible());
        await page.keyboard.press("Escape");
        assert(await page.locator(".nav-item").first().isHidden());
      }
      for (const tab of await tabs.all()) {
        await tab.click();
        assert.equal(await tab.getAttribute("aria-selected"), "true");
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const issues = await page.evaluate(inspect);
        if (issues.length) failures.push({lang, width, tab: await tab.innerText(), issues});
      }
      console.log(lang, width, "10 views checked");
    }
    await page.close();
  }
} finally {
  await browser.close();
}
assert.deepEqual(failures, []);
