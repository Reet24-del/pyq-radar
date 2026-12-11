import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

// Offline support (production builds only; the worker is generated at build time by tools/sw-plugin.ts).
if ("serviceWorker" in navigator && import.meta.env.PROD) window.addEventListener("load", () => { navigator.serviceWorker.register("./sw.js").catch(() => { /* the app works online without it */ }); });

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
