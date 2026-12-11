// Renders public/favicon.svg and public/icon-maskable.svg to the PNG sizes the manifest and iOS need. usage: node scripts/icons.mjs
import puppeteer from "puppeteer-core";
import { readFileSync } from "node:fs";
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
for (const [svg, size, out] of [["favicon.svg", 192, "icon-192.png"], ["favicon.svg", 512, "icon-512.png"], ["icon-maskable.svg", 512, "icon-maskable-512.png"], ["icon-maskable.svg", 180, "apple-touch-icon.png"]]) {
  await page.setViewport({ width: size, height: size });
  await page.setContent("<body style='margin:0'><img width=" + size + " height=" + size + " src='data:image/svg+xml;base64," + readFileSync("public/" + svg).toString("base64") + "'></body>");
  await page.screenshot({ path: "public/" + out, omitBackground: true });
  console.log("wrote public/" + out);
}
await browser.close();
