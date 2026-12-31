// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Run after building the portable file: node scripts/workshop-ui-test.mjs
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { requireFreshBuild } from "./built.mjs";

const url = pathToFileURL(requireFreshBuild(process.cwd())).href;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ locale: "de-DE", viewport: { width: 1440, height: 960 } });
  page.setDefaultTimeout(6000);
  await page.goto(url);
  const find = (selector) => page.locator(selector);
  await find(".path-modes button").last().click();
  assert.match(await find(".sample-path").innerText(), /MFA/);
  await page.getByText("Beispielstudie laden").click();
  const bottom = (selector) => find(selector).evaluate((el) => el.getBoundingClientRect().bottom);
  assert(Math.abs(await bottom(".brand") - await bottom(".topbar")) < 2, "Header alignment");

  await find(".ws-tab").nth(2).click();
  await find(".rm-entry").first().hover();
  assert.equal(await find(".rm-chip[data-active=true]").count(), 1);
  await find(".scen-filters button").nth(2).click();
  assert(await find(".scen-gap").count() > 0);
  assert.equal(await find(".scen-path.cand").count(), 0);
  await find(".scen-filters button").first().click();
  assert(await find(".scen-path.cand").count() > 0);
  await find(".tm-row").first().hover();
  assert.equal(await find(".tm-point[data-active=true]").count(), 1);

  await page.setViewportSize({ width: 1024, height: 720 });
  await find(".ws-tab").nth(7).click();
  const count = await find(".flow-node").count();
  assert(count > 1);
  await find(".flow-node").first().click();
  await find("path[data-ribbon][d]").first().waitFor({ state: "attached" });
  assert(await bottom(".detail-dock") <= 720, "Detail panel fits inside the window");
  assert(await bottom(".flow-scroll") <= (await find(".detail-dock").boundingBox()).y + 1);
  const box = await find(".flow-scroll").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(250, 0);
  await page.waitForFunction(() => document.querySelector(".flow-scroll").scrollLeft > 0);
  const zoom = find(".flow-actions button").nth(1);
  assert.equal(await zoom.innerText(), "100%");
  await find(".flow-actions button").nth(2).click();
  assert.equal(await zoom.innerText(), "110%");
  await zoom.click();
  assert.equal(await zoom.innerText(), "100%");
  await page.keyboard.press("Escape");
  await find(".detail-dock").waitFor({ state: "detached" });
  assert.equal(await find(".flow-node.selected").count(), 0);
  assert.equal(await find(".flow-node").count(), count);
  console.log("German sample, header, strategic views and Flow controls passed.");
} finally {
  await browser.close();
}
