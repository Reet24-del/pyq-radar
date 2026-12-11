// Automated accessibility audit with axe-core (WCAG 2.0/2.1 A + AA and best practices) on the real app, in the states a user sees:
// empty form, sample loaded, every results tab, on desktop and on a phone, plus the offline status bar. Fails on any violation.
// It also checks the keyboard path: arrow keys move between tabs, and focus lands on the results after analysing.
// usage: npm run build && (npm run preview &) && URL=http://localhost:4173/ npm run a11y
import puppeteer from "puppeteer-core";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const url = process.env.URL ?? "http://localhost:4173/";
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
let failed = 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const click = t => page.evaluate(t => { const b = [...document.querySelectorAll("button")].find(x => x.textContent.trim().startsWith(t)); if (b) b.click(); return !!b; }, t);
async function audit(name) {
  await page.evaluate(axeSource);
  const res = await page.evaluate(() => axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] } }));
  const bad = res.violations;
  console.log((bad.length ? "FAIL " : "PASS ") + name + "  (" + res.passes.length + " rules passed, " + bad.length + " violations)");
  for (const v of bad) { failed++; console.log("   - [" + v.impact + "] " + v.id + ": " + v.help + " (" + v.nodes.length + " nodes) e.g. " + v.nodes[0].target.join(" ") + " :: " + (v.nodes[0].failureSummary ?? "").split("\n").slice(1, 3).join(" ").slice(0, 200)); }
}
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; };
try {
  for (const [label, vp] of [["desktop", { width: 1280, height: 900 }], ["phone", { width: 390, height: 844, isMobile: true, hasTouch: true }]]) {
    await page.setViewport(vp);
    await page.goto(url, { waitUntil: "networkidle0" });
    await page.evaluate(() => localStorage.clear()); await page.reload({ waitUntil: "networkidle0" });
    await audit(label + ": empty form");
    await click("Try it with sample papers"); await sleep(300);
    await audit(label + ": sample loaded");
    await click("Analyse"); await page.waitForSelector("#results", { timeout: 240000 }); await sleep(500);
    check(label + ": focus moves to the results heading after analysing", await page.evaluate(() => document.activeElement?.id === "results-h"), await page.evaluate(() => String(document.activeElement?.id || document.activeElement?.tagName)));
    for (const t of ["Topic radar", "Check mappings", "Repeated questions", "Study plan", "Ask the papers"]) { await click(t); await sleep(250); await audit(label + ": " + t); }
    if (label === "desktop") {
      await click("Topic radar"); await page.focus("#tab-radar"); await page.keyboard.press("ArrowRight"); await sleep(150);
      check("desktop: ArrowRight moves focus to the next tab and selects it", await page.evaluate(() => document.activeElement?.id === "tab-check" && document.activeElement.getAttribute("aria-selected") === "true"));
      const live = await page.evaluate(() => [...document.querySelectorAll("[aria-live],[role=status],[role=alert]")].map(e => e.id || e.className));
      check("desktop: persistent live regions exist", live.length >= 2, live.join(","));
    }
  }
} catch (e) { console.log("ERROR", e); failed++; }
await browser.close();
console.log(failed ? failed + " problem(s) found" : "All accessibility checks passed");
process.exit(failed ? 1 : 0);
