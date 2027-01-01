// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// Long texts on screen, and the stakeholder table's ratings.
// Run after building the portable file: npm run test:richtextui
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { requireFreshBuild } from "./built.mjs";

const url = pathToFileURL(requireFreshBuild(process.cwd())).href;
const TEXT = ["**Role:** keeps the *ward plan*.", "Second line.", "", "Reasons:", "- first <img src=x onerror=window.hit=1>", "- second",
  "", "1. one", "2. two", "", "# literal | a_b_c", "", "Last paragraph."].join("\n");
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ locale: "en-US", viewport: { width: 1440, height: 960 } });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(url);
  await page.getByText("Load sample study").first().click();
  const find = (s) => page.locator(s);
  const panel = (name) => find(".panel.ws-accent").filter({ has: page.locator("h3", { hasText: new RegExp(`^${name}$`) }) });

  // ── written in the form, read in the table ──
  await find(".ws-tab").nth(0).click();
  const assets = panel("Business Assets"), row = assets.locator("tr.row-clickable").first();
  await row.locator(".name").click();
  await assets.locator(".detail-actions .btn").first().click();
  const area = find(".modal-lg textarea").first();
  assert.match(await area.locator("xpath=..").innerText(), /bullet/, "the field names its format");
  await area.fill(TEXT);
  await find(".modal-lg").getByRole("button", { name: "Save" }).click();
  await find(".modal-lg").waitFor({ state: "detached" });

  const desc = row.locator(".desc");
  assert.equal(await desc.locator("strong").first().innerText(), "Role:");
  assert.equal(await desc.locator("em").innerText(), "ward plan");
  assert.equal(await desc.locator("ul li").count(), 2);
  assert.equal(await desc.locator("ol li").count(), 2);
  assert.equal(await desc.locator("img, h1, table").count(), 0, "text is text");
  assert.match(await desc.innerText(), /<img src=x[\s\S]*# literal \| a_b_c/);

  // ── four lines, and the rest on a press that does not open the row ──
  const box = desc.locator(".rich-clamp"), height = () => box.evaluate((e) => e.clientHeight);
  const line = await box.evaluate((e) => parseFloat(getComputedStyle(e).lineHeight));
  const small = await height();
  assert(small <= 4 * line + 1 && small >= 3 * line, `clamped to four lines, is ${small / line}`);
  const wasOpen = await row.evaluate((e) => e.classList.contains("expanded"));
  await desc.locator(".rich-more").click();
  assert(await height() > small * 2);
  assert.equal(await row.evaluate((e) => e.classList.contains("expanded")), wasOpen, "the row stays as it was");
  assert.equal(await desc.locator(".rich-more").innerText(), "less");
  await desc.locator(".rich-more").click();
  assert.equal(await height(), small);
  // A text that fits offers nothing.
  assert.equal(await panel("Supporting Assets").locator("tr.row-clickable").first().locator(".rich-more").count(), 0);

  // ── the detail shows all of it, the form what was typed ──
  if (!wasOpen) await row.locator(".name").click();
  const full = assets.locator(".detail .d-desc");
  assert.equal(await full.locator(".rich-clamp").count(), 0);
  assert.equal(await full.locator("li").count(), 4);
  const type = (l) => l.evaluate((e) => { const c = getComputedStyle(e); return [c.fontSize, c.lineHeight, c.color].join(" "); });
  assert.equal(await type(full), await type(desc), "the same text is set the same, folded and open");
  assert.equal((await type(desc)).split(" ")[0], (await type(row.locator(".name"))).split(" ")[0], "...in the size of its record's name");
  await assets.locator(".detail-actions .btn").first().click();
  assert.equal(await find(".modal-lg textarea").first().inputValue(), TEXT, "stored as written");
  await page.keyboard.press("Escape");

  // ── the report ──
  const html = await page.evaluate(() => new Promise((done) => {
    const make = URL.createObjectURL; const open = window.open;
    URL.createObjectURL = (b) => { b.text().then((t) => { URL.createObjectURL = make; window.open = open; done(t); }); return "about:blank"; };
    window.open = () => window;
    [...document.querySelectorAll("button")].find((b) => /^(Report|Export|Study|Share)/.test(b.innerText.trim()))?.click();
    setTimeout(() => [...document.querySelectorAll(".menu-item")].find((b) => /HTML|report/i.test(b.innerText))?.click(), 200);
  }));
  const rep = await browser.newPage();
  await rep.setContent(html);
  assert.equal(await rep.locator("img").count(), 0);
  // One script, the contents' scrolling, and the document lets in no other.
  const nonce = /script-src 'nonce-([0-9a-f]{32})'/.exec(html)?.[1];
  assert(nonce && (html.match(/<script/g) ?? []).length === 1 && html.includes(`<script nonce="${nonce}">`));
  assert(await rep.locator(".ent .rt li").count() >= 4);
  assert.equal(await rep.evaluate(() => window.hit), undefined);

  // ── stakeholders: the ratings that are there, and only those ──
  await find(".ws-tab").nth(2).click();
  const people = panel("Stakeholders");
  const heads = async () => (await people.locator("thead th").allInnerTexts()).map((x) => x.replace(/[↕↑↓]/g, "").trim());
  assert.deepEqual((await heads()).slice(1, 6), ["Threat level", "Dependency", "Penetration", "Cyber maturity", "Trust"]);
  assert((await heads()).includes("Exposure"), "the sample rates both ways");
  assert.match(await people.locator(".rate").first().getAttribute("title"), /^\d\/4 · \w+/);
  await people.locator("thead th", { hasText: "Dependency" }).click();
  assert.equal(await people.locator("th[aria-sort=ascending]").count(), 1);
  assert.equal(await page.evaluate(() => window.hit), undefined);
  assert.deepEqual(errors, []);
  console.log("Formatted texts in table, detail, form and report, and the stakeholder ratings passed.");
} finally {
  await browser.close();
}
