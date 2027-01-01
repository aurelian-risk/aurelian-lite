// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Follow a real step from the attack path, then check the animated neighbourhood.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { requireFreshBuild } from "./built.mjs";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ locale: "en-US", viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL(requireFreshBuild(process.cwd())).href);
  await page.getByText("Load sample study").click();
  await page.locator(".ws-tab").nth(7).click();
  await page.locator('[data-view="paths"]').click();
  const ids = () => page.locator(".ap-node .ap-nm").allTextContents();
  const before = await ids();
  assert.ok(before.length > 1);
  await page.locator(".ap-scroll").hover();
  await page.mouse.wheel(0, 100);
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector(".ap-graph")).zoom) < 1);
  assert.deepEqual(await ids(), before);
  await page.locator(".ap-zoom").click();
  await page.locator(".ap-node").first().click();
  const map = page.locator(".ff-map");
  const animations = await map.evaluate(e => e.getAnimations({ subtree:true }).map(a => a.animationName));
  assert.ok(animations.includes("ff-arrive") && animations.includes("ff-unfold"));
  assert.ok(animations.includes("ff-leftward") || animations.includes("ff-rightward"));
  // Interrupt a reveal before it can finish. No old wires may survive.
  await page.locator(".ff-bar select").selectOption({ index: 1 });
  await page.locator(".ff-bar select").selectOption({ index: 0 });
  await map.evaluate(e => Promise.all(e.getAnimations({ subtree:true }).map(a => a.finished)));
  assert.equal(await map.locator(".ff-wires > path").count(), await map.locator(".ff-group").count());
  assert.equal(await map.locator(".ff-card h2").innerText(), await page.locator(".ff-bar option:checked").innerText());
  console.log("Attack path zoom, animated branches and interrupted navigation passed.");
} finally {
  await browser.close();
}
