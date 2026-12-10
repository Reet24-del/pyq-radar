// End-to-end smoke test in headless Chrome: loads the app, runs both samples through the real on-device model, uploads a PDF,
// and checks the plan dates in a US timezone. Works on the local preview or the live site.
// usage: URL=https://reet24-del.github.io/pyq-radar/ npm run smoke        (default: http://localhost:4173/)
import puppeteer from "puppeteer-core";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const url = process.env.URL ?? "http://localhost:4173/";
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; };
const click = (page, text) => page.evaluate(t => { const b = [...document.querySelectorAll("button")].find(x => x.textContent.trim().startsWith(t)); if (b) b.click(); return !!b; }, text);
const text = (page, sel) => page.$eval(sel, e => e.textContent);
async function newPage(tz) {
  const page = await browser.newPage(); const errors = [];
  page.on("pageerror", e => errors.push(String(e))); page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  if (tz) await page.emulateTimezone(tz);
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(url, { waitUntil: "networkidle0" });
  return { page, errors };
}
try {
  // 1. Operating Systems sample, in a US timezone (dates must not slip a day)
  { const { page, errors } = await newPage("America/New_York");
    check("page title", (await page.title()).includes("PYQ Radar"));
    await click(page, "Try it with sample papers");
    await page.waitForFunction(() => document.querySelector("#syl")?.value.length > 100);
    check("syllabus topics counted", (await text(page, ".count")).includes("26 topics"));
    const t0 = Date.now(); await click(page, "Analyse"); await page.waitForSelector("#results", { timeout: 240000 });
    console.log("  analysis took " + (Date.now() - t0) + " ms (includes first model download)");
    check("36 questions analysed", (await text(page, ".summary div")).startsWith("36"));
    check("3 repeated questions found", (await page.$$eval(".summary div", d => d[3].textContent)).startsWith("3"));
    await click(page, "Study plan"); await page.waitForSelector(".plan .day");
    const first = await text(page, ".plan .date"); const examIso = await page.$eval('input[type=date]', e => e.value);
    const today = await page.evaluate(() => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); });
    const expect = new Date(today + "T00:00:00Z").toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
    check("first plan day is today's local date", first.replace(/,/g, "") === expect.replace(/,/g, ""), first + " vs " + expect + " (exam " + examIso + ")");
    await page.click(".plan .item input"); check("plan session can be ticked", (await page.$$eval(".plan .ticked", e => e.length)) === 1);
    await click(page, "Ask the papers"); await page.type(".ask input", "numericals on page faults"); await click(page, "Search");
    await page.waitForSelector(".ask .qrow", { timeout: 60000 });
    check("semantic search returns page-replacement questions", (await page.$$eval(".ask .qrow .qtext", e => e.map(x => x.textContent.toLowerCase()).filter(t => t.includes("page") || t.includes("frame")).length)) >= 3);
    check("no console errors", errors.length === 0, errors.join(" | ").slice(0, 200));
    await page.close(); }
  // 2. Database Systems sample + reload keeps the text (saved in the browser)
  { const { page, errors } = await newPage();
    await click(page, "Database Systems"); await page.waitForFunction(() => document.querySelector("#syl")?.value.includes("Unit V"));
    await click(page, "Analyse"); await page.waitForSelector("#results", { timeout: 240000 });
    check("32 DBMS questions analysed", (await text(page, ".summary div")).startsWith("32"));
    await page.reload({ waitUntil: "networkidle0" });
    check("inputs restored after reload", (await page.$eval("#syl", e => e.value)).includes("Unit V"));
    check("no console errors (DBMS)", errors.length === 0, errors.join(" | ").slice(0, 200));
    await page.close(); }
  // 3. PDF upload (a text PDF made on the fly)
  { const { page } = await newPage();
    const maker = await browser.newPage();
    await maker.setContent("<html><body style='font:16px sans-serif'><h3>Endsem 2022</h3><p>Q1. Explain paging and page tables with a diagram. [7]</p><p>Q2. Apply the Banker's algorithm and find a safe sequence. [10]</p><p>Q3. Compare FCFS and SJF scheduling with a Gantt chart. [7]</p></body></html>");
    const pdf = join(mkdtempSync(join(tmpdir(), "pyq-")), "OS-endsem-2022.pdf"); writeFileSync(pdf, await maker.pdf()); await maker.close();
    const input = await page.$(".paper .filebtn input"); await input.uploadFile(pdf);
    await page.waitForFunction(() => document.querySelector(".paper textarea")?.value.includes("Banker"), { timeout: 30000 });
    check("PDF text extracted", true);
    check("year guessed from file name", (await page.$eval(".paper input.year", e => e.value)) === "2022");
    check("3 questions found in the PDF", (await text(page, ".paper .count")).startsWith("3 questions"), await text(page, ".paper .count"));
    await page.close(); }
  // 4. Mobile layout has no sideways scrolling
  { const { page } = await newPage(); await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
    await click(page, "Try it with sample papers"); await click(page, "Analyse"); await page.waitForSelector("#results", { timeout: 240000 });
    for (const t of ["Topic radar", "Check mappings", "Repeated questions", "Study plan"]) { await click(page, t); await new Promise(r => setTimeout(r, 200));
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); check("mobile: no horizontal overflow on " + t, over <= 1, "overflow " + over + "px"); }
    await page.close(); }
} catch (e) { console.log("ERROR", e); failed++; }
await browser.close();
console.log(failed ? failed + " check(s) failed" : "All checks passed");
process.exit(failed ? 1 : 0);
