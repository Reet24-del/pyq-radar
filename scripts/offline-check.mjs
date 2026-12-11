// Proves the production build works with NO network: it visits once online (serving dist/ under the GitHub Pages path /pyq-radar/),
// analyses a sample, then shuts its own web server down AND switches the browser offline, reloads, and analyses two samples again.
// Also asserts the ONNX runtime is served from the app's own origin (no CDN request).
// usage: npm run build && npm run offline          (or URL=https://reet24-del.github.io/pyq-radar/ npm run offline for the live site; then only the browser goes offline)
import puppeteer from "puppeteer-core";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { join, extname } from "node:path";
const out = process.env.OUT ?? "screenshots";
mkdirSync(out, { recursive: true });
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".json": "application/json" };
let server, url = process.env.URL;
if (!url) {
  server = createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (!p.startsWith("/pyq-radar/")) { res.writeHead(404); return res.end("not found"); }
    let f = join("dist", p.slice("/pyq-radar/".length) || "index.html");
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, "index.html");
    if (!existsSync(f)) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "Content-Type": MIME[extname(f)] ?? "application/octet-stream" }); res.end(readFileSync(f));
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  url = "http://127.0.0.1:" + server.address().port + "/pyq-radar/";
}
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
const external = new Set(); const pageErrors = [];
page.on("request", r => { const u = new URL(r.url()); if (u.origin !== new URL(url).origin && /^https?:/.test(u.protocol)) external.add(u.host); });
page.on("pageerror", e => pageErrors.push(String(e)));
const click = t => page.evaluate(t => { const b = [...document.querySelectorAll("button")].find(x => x.textContent.trim().startsWith(t)); if (b) b.click(); return !!b; }, t);
const summary = () => page.$$eval(".summary div", d => d.map(x => x.textContent));
async function analyse(sampleButton, expectQuestions) {
  await click(sampleButton); await sleep(300);
  await click("Analyse"); await page.waitForSelector("#results", { timeout: 240000 });
  await page.waitForFunction(n => document.querySelector(".summary div")?.textContent.startsWith(n), { timeout: 60000 }, String(expectQuestions));
  return { sum: await summary(), top: await page.$eval(".startcard b", e => e.textContent) };
}
try {
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(url, { waitUntil: "networkidle0" });
  check("manifest is linked and valid", await page.evaluate(async () => { const l = document.querySelector('link[rel=manifest]'); if (!l) return false; const m = await (await fetch(l.href)).json(); return m.display === "standalone" && m.icons.length >= 3 && m.start_url === "./"; }));
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === "activated", { timeout: 60000 });
  check("service worker is active", true);
  // wait for the worker to finish saving the ONNX runtime too
  await page.waitForFunction(async () => !!(await caches.match(new URL("ort/ort-wasm-simd-threaded.jsep.wasm", document.baseURI).href)), { timeout: 120000 });
  check("ONNX runtime saved by the worker", true);
  const on = await analyse("Try it with sample papers", 36);
  console.log("online:", on.sum.slice(0, 2).join(" | "), "| top:", on.top);
  check("online analysis found 36 questions", on.sum[0].startsWith("36"));
  check("no CDN request: runtime and app come from the app's own origin (only huggingface hosts for the model)", [...external].every(h => /huggingface\.co$|hf\.co$/.test(h)), [...external].join(", "));
  await page.waitForFunction(async () => (await caches.has("transformers-cache")), { timeout: 20000 });
  await page.reload({ waitUntil: "networkidle0" }); // now the worker controls the page
  await page.waitForFunction(() => document.querySelector("#offline-status")?.textContent.includes("Saved for offline use"), { timeout: 60000 }).then(() => check("status says: Saved for offline use", true), () => check("status says: Saved for offline use", false, "text: " + page.evaluate(() => document.querySelector("#offline-status")?.textContent)));
  // ---- go dark ----
  if (server) await new Promise(r => server.close(r));
  await page.setOfflineMode(true);
  const before = external.size; external.clear();
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector(".hero h1", { timeout: 20000 });
  check("page loads offline", (await page.title()).includes("PYQ Radar"));
  await page.waitForFunction(() => document.querySelector("#offline-status")?.textContent.includes("offline: everything still works"), { timeout: 20000 })
    .then(() => check("status says: You are offline, everything still works", true), async () => check("status says offline", false, String(await page.evaluate(() => document.querySelector("#offline-status")?.textContent))));
  await page.screenshot({ path: out + "/12-mobile-offline-home.png" });
  const off = await analyse("Try it with sample papers", 36);
  console.log("OFFLINE OS:", off.sum.join(" | "), "| top:", off.top);
  check("OFFLINE: Operating Systems analysed (36 questions, 3 repeats)", off.sum[0].startsWith("36") && off.sum[3].startsWith("3"));
  check("OFFLINE: same top topic as online", off.top === on.top, off.top);
  await page.evaluate(() => document.getElementById("results-h").scrollIntoView()); await sleep(300);
  await page.screenshot({ path: out + "/13-mobile-offline-results.png" });
  const off2 = await analyse("Database Systems", 32);
  check("OFFLINE: Database Systems analysed (32 questions)", off2.sum[0].startsWith("32"));
  await click("Ask the papers"); await page.type(".ask input", "numericals on page faults"); await click("Search");
  await page.waitForSelector(".ask .qrow", { timeout: 60000 });
  check("OFFLINE: semantic search answers", (await page.$$eval(".ask .qrow", r => r.length)) >= 3);
  await click("Study plan"); await page.waitForSelector(".plan .day");
  check("OFFLINE: study plan renders", (await page.$$eval(".plan .day", d => d.length)) >= 5);
  check("while offline the page did not even try to reach another site", external.size === 0, [...external].join(", ") + " (" + before + " hosts were used on the first online visit)");
  check("no uncaught page errors", pageErrors.length === 0, pageErrors.join(" | ").slice(0, 200));
} catch (e) { console.log("ERROR", e); failed++; }
await browser.close(); server?.close();
console.log(failed ? failed + " check(s) failed" : "All offline checks passed");
process.exit(failed ? 1 : 0);
