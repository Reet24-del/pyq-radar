import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { renderServiceWorker } from "../tools/sw-plugin.ts";

const read = (f: string) => readFileSync(f, "utf8");
const png = (f: string) => { const b = readFileSync(f); return { sig: b.subarray(1, 4).toString(), w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };

describe("installable app metadata", () => {
  const manifest = JSON.parse(read("public/manifest.webmanifest"));
  it("manifest is installable: name, standalone, relative start_url, theme colour", () => {
    expect(manifest.name).toBe("PYQ Radar"); expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("./"); expect(manifest.scope).toBe("./"); // relative, so it works under /pyq-radar/ on GitHub Pages
    expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
  });
  it("every icon exists with the size the manifest claims, and there is a maskable one", () => {
    for (const i of manifest.icons) { const [w, h] = i.sizes.split("x").map(Number); expect(existsSync("public/" + i.src)).toBe(true); expect(png("public/" + i.src)).toEqual({ sig: "PNG", w, h }); }
    expect(manifest.icons.some((i: any) => i.purpose === "maskable")).toBe(true);
    expect(manifest.icons.some((i: any) => i.sizes === "512x512" && i.purpose === "any")).toBe(true);
  });
  it("index.html links the manifest, icons and mobile viewport, with a language set", () => {
    const html = read("index.html");
    for (const s of ['rel="manifest" href="manifest.webmanifest"', 'rel="apple-touch-icon"', 'name="theme-color"', 'name="viewport"', '<html lang="en">']) expect(html).toContain(s);
    expect(png("public/apple-touch-icon.png")).toEqual({ sig: "PNG", w: 180, h: 180 });
  });
  it("source never loads the ONNX runtime from a CDN (that would break offline use)", () => {
    for (const f of ["src/App.tsx", "src/lib/embedder.ts", "src/lib/offline.ts", "index.html"]) expect(read(f)).not.toMatch(/jsdelivr|unpkg|cdnjs/);
  });
});

// --- run the generated service worker in a sandbox with a small fake Cache API ---
function sandbox(opts: { network: (url: string, init?: any) => Promise<Response> }) {
  const stores = new Map<string, Map<string, Response>>(); const matchOpts: any[] = [];
  const key = (r: any) => (typeof r === "string" ? r : r.url);
  const cacheOf = (n: string) => { if (!stores.has(n)) stores.set(n, new Map()); const m = stores.get(n)!; return {
    async addAll(urls: string[]) { const res = await Promise.all(urls.map(u => opts.network(u))); res.forEach((r, i) => { if (!r.ok) throw new Error("bad " + urls[i]); }); urls.forEach((u, i) => m.set(u, res[i])); },
    async add(u: string) { const r = await opts.network(u); if (!r.ok) throw new Error("bad " + u); m.set(u, r); },
    async put(r: any, res: Response) { m.set(key(r), res); }, async match(r: any, o?: any) { matchOpts.push(o); return m.get(key(r))?.clone(); } }; };
  const caches = { open: async (n: string) => cacheOf(n), keys: async () => [...stores.keys()], delete: async (n: string) => stores.delete(n),
    match: async (r: any) => { for (const m of stores.values()) if (m.has(key(r))) return m.get(key(r))!.clone(); } };
  const handlers: Record<string, (e: any) => void> = {};
  const self: any = { registration: { scope: "https://reet24-del.github.io/pyq-radar/" }, location: new URL("https://reet24-del.github.io/pyq-radar/sw.js"),
    addEventListener: (t: string, h: any) => { handlers[t] = h; }, clients: { claim: async () => {} } };
  const fetchFn = (req: any, init?: any) => opts.network(typeof req === "string" ? req : req.url, init);
  return { stores, handlers, matchOpts, ctx: { self, caches, fetch: fetchFn, URL, Response, Promise, AbortController, setTimeout, clearTimeout, Request } };
}
const ok = (body = "x") => new Response(body, { status: 200 });
const run = (sb: ReturnType<typeof sandbox>, src: string) => runInNewContext(src, sb.ctx);
const files = ["./", "index.html", "assets/app.js", "assets/app.css", "ort/runtime.wasm", "assets/pdf.worker.mjs"];
const src = renderServiceWorker(files, "v1");
const lifecycle = async (sb: ReturnType<typeof sandbox>, name: "install" | "activate") => { let p: Promise<any> = Promise.resolve(); sb.handlers[name]({ waitUntil: (x: Promise<any>) => { p = x; } }); await p; };
const navigate = async (sb: ReturnType<typeof sandbox>, url: string, mode = "navigate", method = "GET") => { let out: any = "not handled"; sb.handlers.fetch({ request: { url, mode, method }, respondWith: (p: any) => { out = p; } }); return out === "not handled" ? out : await out; };

describe("generated service worker", () => {
  it("precaches the app and the offline runtime relative to its own scope (works under /pyq-radar/)", async () => {
    const asked: string[] = []; const sb = sandbox({ network: async u => { asked.push(u); return ok(); } }); run(sb, src);
    await lifecycle(sb, "install");
    expect(asked).toContain("https://reet24-del.github.io/pyq-radar/index.html");
    expect(asked).toContain("https://reet24-del.github.io/pyq-radar/ort/runtime.wasm");
    expect(asked).toContain("https://reet24-del.github.io/pyq-radar/");
    expect(asked.every(u => u.startsWith("https://reet24-del.github.io/pyq-radar/"))).toBe(true);
  });
  it("fails the install if a core file cannot be saved, but not if only an optional one fails", async () => {
    const bad = (needle: string) => sandbox({ network: async u => (u.includes(needle) ? new Response("no", { status: 404 }) : ok()) });
    const core = bad("assets/app.js"); run(core, src); await expect(lifecycle(core, "install")).rejects.toThrow();
    const opt = bad("runtime.wasm"); run(opt, src); await expect(lifecycle(opt, "install")).resolves.toBeUndefined();
  });
  it("serves assets from the cache with no network, and opens the cached page when a navigation fails", async () => {
    let online = true; const sb = sandbox({ network: async u => { if (!online) throw new TypeError("offline"); return ok("body of " + u); } }); run(sb, src);
    await lifecycle(sb, "install"); online = false;
    const asset = await navigate(sb, "https://reet24-del.github.io/pyq-radar/assets/app.js", "no-cors");
    expect(await asset.text()).toContain("assets/app.js");
    const page = await navigate(sb, "https://reet24-del.github.io/pyq-radar/?utm=1", "navigate");
    expect(page.ok).toBe(true); expect(await page.text()).toContain("pyq-radar/");
  });
  it("looks files up with ignoreVary, so a server's Vary: Origin header cannot make a saved file miss", async () => {
    const sb = sandbox({ network: async () => ok() }); run(sb, src); await lifecycle(sb, "install");
    await navigate(sb, "https://reet24-del.github.io/pyq-radar/assets/app.js", "cors");
    expect(sb.matchOpts.length).toBeGreaterThan(0); expect(sb.matchOpts.every(o => o?.ignoreVary === true)).toBe(true);
  });
  it("leaves other sites (the model host) and non-GET requests alone", async () => {
    const sb = sandbox({ network: async () => ok() }); run(sb, src); await lifecycle(sb, "install");
    expect(await navigate(sb, "https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/main/config.json", "cors")).toBe("not handled");
    expect(await navigate(sb, "https://reet24-del.github.io/pyq-radar/assets/app.js", "cors", "POST")).toBe("not handled");
  });
  it("on activate removes caches of older versions only", async () => {
    const sb = sandbox({ network: async () => ok() }); run(sb, src);
    await sb.ctx.caches.open("pyq-radar-old"); await sb.ctx.caches.open("someone-elses-cache"); await sb.ctx.caches.open("pyq-radar-v1");
    await lifecycle(sb, "activate");
    expect([...sb.stores.keys()].sort()).toEqual(["pyq-radar-v1", "someone-elses-cache"]);
  });
  it("the version changes when the file list changes, so users get updates", () => {
    expect(renderServiceWorker(files, "a")).not.toBe(renderServiceWorker(files, "b"));
  });
});
