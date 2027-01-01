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
  await find(".sample-path .path-modes button").last().click();
  assert.match(await find(".sample-path").innerText(), /MFA/);
  await page.getByText("Beispielstudie laden").click();
  const bottom = (selector) => find(selector).evaluate((el) => el.getBoundingClientRect().bottom);
  assert(Math.abs(await bottom(".brand") - await bottom(".topbar")) < 2, "Header alignment");

  await find(".ws-tab").nth(2).click();
  const sameBand = async (item, point) => {
    const band = selector => find(selector).evaluate(node => getComputedStyle(node).getPropertyValue("--band").trim());
    assert(await band(item));
    assert.equal(await band(item), await band(point));
  };
  await find(".rm-entry").first().hover();
  assert.equal(await find(".rm-chip[data-active=true]").count(), 1);
  await sameBand(".rm-entry[data-active=true]", ".rm-chip[data-active=true]");
  await find(".scen-filters button").nth(2).click();
  assert(await find(".scen-gap").count() > 0);
  assert.equal(await find(".scen-path.cand").count(), 0);
  await find(".scen-filters button").first().click();
  assert(await find(".scen-path.cand").count() > 0);
  await find(".tm-row").first().hover();
  assert.equal(await find(".tm-point[data-active=true]").count(), 1);

  await sameBand(".tm-row[data-active=true]", ".tm-point[data-active=true]");
  assert.equal(await find(".tm-row[data-active=true] .tm-factor").count(), 4);
  assert.equal(await find(".tm-orbit").count(), 1);
  await page.mouse.move(0, 0);
  assert.equal(await find(".tm-orbit").count(), 0);

  await page.setViewportSize({ width: 1024, height: 720 });
  await find(".ws-tab").nth(7).click();
  assert.equal(await find(".ff-columns > section").count(), 5);
  await find(".ff-entry").first().click();
  assert.match(await find(".ff-card h2").innerText(), /Patientenakten/);
  await find(".ff-back").click();
  assert.ok(await find(".ff-board").isVisible());
  console.log("German sample, header, strategic views and Flow controls passed.");
} finally {
  await browser.close();
}
