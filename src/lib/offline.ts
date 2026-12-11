import { useEffect, useState } from "react";

/** Where the ONNX runtime lives in the production build (copied there by tools/sw-plugin.ts). Undefined in dev, where the CDN default is used. */
export const WASM_PATHS = import.meta.env.PROD
  ? { mjs: new URL("ort/ort-wasm-simd-threaded.jsep.mjs", document.baseURI).href, wasm: new URL("ort/ort-wasm-simd-threaded.jsep.wasm", document.baseURI).href }
  : undefined;

/** Is the AI model saved in this browser (Transformers.js keeps it in the Cache API under "transformers-cache")? */
export async function modelIsCached(): Promise<boolean> {
  try {
    if (!("caches" in globalThis) || !(await caches.has("transformers-cache"))) return false;
    const keys = await (await caches.open("transformers-cache")).keys();
    return keys.some(r => /all-MiniLM-L6-v2/.test(r.url) && /\.onnx$/.test(new URL(r.url).pathname));
  } catch { return false; }
}

/** Are the page, scripts and the ONNX runtime saved by the service worker? */
export async function shellIsCached(): Promise<boolean> {
  try {
    if (!WASM_PATHS || !("serviceWorker" in navigator)) return false;
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg?.active) return false;
    const has = async (u: string) => !!(await caches.match(u, { ignoreVary: true }));
    return (await has(WASM_PATHS.wasm)) && (await has(WASM_PATHS.mjs)) && (await has(new URL("./", document.baseURI).href));
  } catch { return false; }
}

export type OfflineState = "ready" | "ready-offline" | "needs-model" | "needs-model-offline" | "unsupported";

/** The offline status the student sees. Re-checks until everything is saved, then stops. */
export function useOfflineState(modelLoadedCount: number): { state: OfflineState; text: string } {
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  const [shell, setShell] = useState(false);
  const [model, setModel] = useState(false);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  useEffect(() => {
    let stop = false, timer: number | undefined;
    const check = async () => { const [s, m] = await Promise.all([shellIsCached(), modelIsCached()]); if (stop) return; setShell(s); setModel(m); if (!(s && m)) timer = window.setTimeout(check, 4000); };
    void check();
    return () => { stop = true; clearTimeout(timer); };
  }, [modelLoadedCount]);
  const supported = !!WASM_PATHS && typeof navigator !== "undefined" && "serviceWorker" in navigator;
  const ready = shell && model;
  const state: OfflineState = !supported ? "unsupported" : ready ? (online ? "ready" : "ready-offline") : online ? "needs-model" : "needs-model-offline";
  const text = { ready: "✓ Saved for offline use", "ready-offline": "✈ You are offline: everything still works",
    "needs-model": shell ? "Run one analysis to save the AI model for offline use" : "Saving the app for offline use…",
    "needs-model-offline": "You are offline, and the AI model is not saved yet. Connect once and run an analysis.", unsupported: "" }[state];
  return { state, text };
}
