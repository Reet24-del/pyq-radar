import { useEffect, useMemo, useRef, useState } from "react";
import type { Embedder, Mapping, Paper, Question, Topic } from "./lib/types";
import { parsePaper, parseSyllabus, uniquePapers } from "./lib/parse";
import { useOfflineState, WASM_PATHS } from "./lib/offline";
import { buildPlan, findRepeats, mapQuestions, scoreTopics, search, topicText } from "./lib/analyse";
import { createEmbedder, MODEL_ID } from "./lib/embedder";
import { SAMPLE_PAPERS, SAMPLE_SUBJECT, SAMPLE_SYLLABUS } from "./lib/sample";
import { DBMS_PAPERS, DBMS_SUBJECT, DBMS_SYLLABUS } from "./lib/sample2";
import { planToMarkdown } from "./lib/export";
import { planToIcs } from "./lib/ics";
import { guessYear, readTextFile } from "./lib/files";

type Tab = "radar" | "check" | "repeats" | "plan" | "ask";
// Local calendar date as YYYY-MM-DD (toISOString would shift to UTC and give yesterday in India before 5:30 AM).
const addDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
// Plan dates are plain calendar dates (YYYY-MM-DD). Format them as UTC so a browser west of UTC does not show the day before.
const dayLabel = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const SAMPLES = {
  os: { subject: SAMPLE_SUBJECT, syllabus: SAMPLE_SYLLABUS, papers: SAMPLE_PAPERS, button: "Operating Systems" },
  dbms: { subject: DBMS_SUBJECT, syllabus: DBMS_SYLLABUS, papers: DBMS_PAPERS, button: "Database Systems" },
};
const KEY = "pyq-radar:v1";
const download = (name: string, text: string, type: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
const smooth = () => (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth") as ScrollBehavior;

interface Saved { subject: string; syllabus: string; papers: Paper[]; examDate: string; hours: number; done: Record<string, boolean> }
function loadSaved(): Partial<Saved> { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; } }

let embedderPromise: Promise<Embedder> | null = null;

export default function App() {
  const saved = useMemo(loadSaved, []);
  const [subject, setSubject] = useState(saved.subject ?? "");
  const [syllabus, setSyllabus] = useState(saved.syllabus ?? "");
  const [papers, setPapers] = useState<Paper[]>(saved.papers?.length ? saved.papers : [{ label: "Paper 1", year: new Date().getFullYear() - 1, text: "" }]);
  const [examDate, setExamDate] = useState(saved.examDate && saved.examDate >= addDays(1) ? saved.examDate : addDays(14));
  const [hours, setHours] = useState(saved.hours ?? 4);
  const [done, setDone] = useState<Record<string, boolean>>(saved.done ?? {});
  const [status, setStatus] = useState<{ phase: "idle" | "model" | "embed" | "done" | "error"; msg: string; pct?: number }>({ phase: "idle", msg: "" });
  const [topics, setTopics] = useState<Topic[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [mappings, setMappings] = useState<Mapping[]>([]);
  const vecs = useRef<{ q: Float32Array[]; t: Float32Array[] }>({ q: [], t: [] });
  const [tab, setTab] = useState<Tab>("radar");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<{ index: number; score: number }[] | null>(null);
  const [fileNote, setFileNote] = useState("");
  const [announce, setAnnounce] = useState(""); // spoken by screen readers through the persistent live region below
  const [modelLoads, setModelLoads] = useState(0);
  const offline = useOfflineState(modelLoads);

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ subject, syllabus, papers, examDate, hours, done } satisfies Saved)); } catch { /* storage full or blocked: the app still works */ } }, [subject, syllabus, papers, examDate, hours, done]);

  const parsedTopics = useMemo(() => parseSyllabus(syllabus), [syllabus]);
  const paperCounts = useMemo(() => papers.map(p => parsePaper(p).length), [papers]);
  const distinctPapers = useMemo(() => uniquePapers(papers), [papers]);
  const totalQ = paperCounts.reduce((a, b) => a + b, 0);

  const loadSample = (k: keyof typeof SAMPLES) => { const s = SAMPLES[k]; setSubject(s.subject); setSyllabus(s.syllabus); setPapers(s.papers.map(p => ({ ...p }))); setDone({}); setFileNote(""); setAnnounce("Loaded the " + s.button + " sample: " + parseSyllabus(s.syllabus).length + " topics and " + s.papers.length + " papers. Press Analyse."); };
  const clearAll = () => { setSubject(""); setSyllabus(""); setPapers([{ label: "Paper 1", year: new Date().getFullYear() - 1, text: "" }]); setDone({}); setTopics([]); setQuestions([]); setMappings([]); setHits(null); setStatus({ phase: "idle", msg: "" }); setFileNote(""); setAnnounce("Everything cleared."); try { localStorage.removeItem(KEY); } catch { /* ignore */ } };

  async function pickFile(file: File | undefined, target: "syllabus" | number) {
    if (!file) return;
    try {
      setFileNote("Reading " + file.name + "…");
      const text = await readTextFile(file);
      if (target === "syllabus") setSyllabus(text);
      else setPapers(ps => ps.map((p, i) => (i === target ? { ...p, text, label: file.name.replace(/\.[^.]+$/, ""), year: guessYear(file.name) ?? p.year } : p)));
      setFileNote("Loaded " + file.name + ". Check the text below, then analyse.");
    } catch (e: any) { setFileNote(e?.message ?? "Could not read that file."); }
  }

  async function embedder() {
    if (!embedderPromise) {
      setStatus({ phase: "model", msg: "Downloading the AI model once (about 45 MB). It is cached in your browser for next time.", pct: 0 });
      embedderPromise = createEmbedder(p => { if (p.status === "progress" && p.progress != null) setStatus({ phase: "model", msg: "Downloading the AI model once (about 45 MB): " + Math.round(p.progress) + "%", pct: Math.round(p.progress) }); }, "fp16", WASM_PATHS);
      embedderPromise.then(() => { setModelLoads(n => n + 1); void navigator.storage?.persist?.(); }, () => {});
      embedderPromise.catch(() => { embedderPromise = null; });
    }
    try { return await embedderPromise; }
    catch { throw new Error("Could not load the AI model. If this is your first visit, connect to the internet and try again; once the model is saved on your device it works offline."); }
  }

  async function analyse() {
    try {
      const t = parsedTopics;
      const q = distinctPapers.flatMap(p => parsePaper(p, 0));
      if (t.length < 2) throw new Error("Paste a syllabus with at least two topics (for example: Unit 1: Name - topic, topic, topic), or load a sample.");
      if (q.length < 3) throw new Error("Paste at least one paper with a few numbered questions (Q1., 1. or (a)), or load a sample.");
      const e = await embedder();
      setStatus({ phase: "embed", msg: "Reading " + t.length + " topics and " + q.length + " questions on your device…", pct: 0 });
      const tv = await e.embed(t.map(topicText));
      const qv = await e.embed(q.map(x => x.text), (d, total) => setStatus({ phase: "embed", msg: "Reading questions " + d + " of " + total + " on your device…", pct: Math.round((100 * d) / total) }));
      vecs.current = { q: qv, t: tv };
      setTopics(t); setQuestions(q); setHits(null);
      const mp = mapQuestions(q, t, qv, tv);
      setMappings(mp); setStatus({ phase: "done", msg: "" }); setTab("radar");
      setAnnounce("Analysis finished: " + q.length + " questions mapped to " + t.length + " topics. " + mp.filter(m => !m.confident).length + " need your check.");
      setTimeout(() => { const h = document.getElementById("results-h"); h?.scrollIntoView({ behavior: smooth() }); h?.focus({ preventScroll: true }); }, 60);
    } catch (err: any) { setStatus({ phase: "error", msg: err?.message ?? String(err) }); }
  }

  const scores = useMemo(() => (questions.length ? scoreTopics(topics, questions, mappings) : []), [topics, questions, mappings]);
  const repeats = useMemo(() => (questions.length ? findRepeats(questions, vecs.current.q, mappings) : []), [questions, mappings]);
  const plan = useMemo(() => (scores.length ? buildPlan(scores, topics, new Date(addDays(0)), new Date(examDate), hours) : []), [scores, topics, examDate, hours]);
  const topicById = useMemo(() => new Map(topics.map(t => [t.id, t])), [topics]);
  const qById = useMemo(() => new Map(questions.map(q => [q.id, q])), [questions]);
  const review = mappings.filter(m => !m.confident);
  const years = [...new Set(questions.map(q => q.year))].sort();
  const sessions = plan.flatMap(d => d.items.map((it, k) => d.date + "|" + k + "|" + it.topicId));
  const doneCount = sessions.filter(s => done[s]).length;

  const correct = (qid: string, topicId: string) => {
    const left = mappings.filter(m => !m.confident && m.questionId !== qid).length;
    setMappings(ms => ms.map(m => (m.questionId === qid ? { ...m, topicId, confident: true, corrected: true } : m)));
    setAnnounce("Topic updated. " + (left ? left + " still need your check." : "Nothing left to check."));
  };

  async function ask() {
    if (!query.trim()) return;
    try { const e = await embedder(); const [v] = await e.embed([query]); setHits(search(v, vecs.current.q, 6)); setStatus(s => (s.phase === "model" ? { phase: "done", msg: "" } : s)); }
    catch (err: any) { setStatus({ phase: "error", msg: err?.message ?? String(err) }); }
  }

  const busy = status.phase === "model" || status.phase === "embed";
  const tabs: [Tab, string][] = [["radar", "Topic radar"], ["check", "Check mappings" + (review.length ? " (" + review.length + ")" : "")], ["repeats", "Repeated questions"], ["plan", "Study plan"], ["ask", "Ask the papers"]];
  useEffect(() => { const el = document.getElementById("tab-" + tab); el?.parentElement?.scrollTo({ left: Math.max(0, el.offsetLeft - 24), behavior: smooth() }); }, [tab]);
  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length][0]; setTab(next);
    setTimeout(() => document.getElementById("tab-" + next)?.focus(), 0);
  };
  const FileBtn = ({ target }: { target: "syllabus" | number }) => (
    <label className="filebtn">Upload .txt or .pdf
      <input type="file" accept=".txt,.md,.pdf,text/plain,application/pdf" onChange={e => { void pickFile(e.target.files?.[0], target); e.target.value = ""; }} />
    </label>);

  return (
    <div className="page">
      <a className="skip" href="#start">Skip to the tool</a>
      <div className="sr" role="status" aria-live="polite" aria-atomic="true">{announce}</div>
      <main>
      <header className="hero">
        <div className="herotext">
          <div className="eyebrow">Previous-year papers → study plan</div>
          <h1>PYQ Radar</h1>
          <p>Paste your syllabus and past exam papers. An AI model running on your own device maps every question to a syllabus topic, finds the questions that keep coming back, and turns it into a day-by-day plan up to your exam.</p>
          <div className="row cta">
            <button className="light" onClick={() => { loadSample("os"); document.getElementById("start")?.scrollIntoView({ behavior: smooth() }); }}>Try it with sample papers</button>
            <span className="badge">🔒 On-device AI · your papers never leave this browser</span>
            {offline.text && <span className={"badge offline " + offline.state} role="status" id="offline-status">{offline.text}</span>}
          </div>
        </div>
        <ol className="steps" aria-label="How it works">
          <li><b>1</b><span className="long">Paste or upload the syllabus and 2–5 past papers</span><span className="short" aria-hidden="true">Paste papers</span></li>
          <li><b>2</b><span className="long">The model maps questions to topics; you fix the unsure ones</span><span className="short" aria-hidden="true">Fix unsure ones</span></li>
          <li><b>3</b><span className="long">Get a ranked topic list and a dated plan for your calendar</span><span className="short" aria-hidden="true">Get your plan</span></li>
        </ol>
      </header>

      <section className="card inputs" id="start" aria-labelledby="h-exam">
        <div className="row between">
          <h2 id="h-exam">1 · Your exam</h2>
          <div className="row samples">
            <span className="hint">Try a sample:</span>
            {(Object.keys(SAMPLES) as (keyof typeof SAMPLES)[]).map(k => <button key={k} className="ghost small" onClick={() => loadSample(k)}>{SAMPLES[k].button}</button>)}
            <button className="ghost small clear" onClick={clearAll}>Clear all</button>
          </div>
        </div>
        <div className="row fields">
          <label className="grow">Subject<input value={subject} onChange={e => setSubject(e.target.value)} placeholder="e.g. Operating Systems" /></label>
          <label>Exam date<input type="date" value={examDate} min={addDays(1)} onChange={e => setExamDate(e.target.value)} /></label>
          <label>Hours a day<input type="number" min={1} max={14} value={hours} onChange={e => setHours(Math.min(14, Math.max(1, Number(e.target.value) || 1)))} /></label>
        </div>
        <div className="labelrow">
          <label htmlFor="syl">Syllabus <span className="hint">one unit per line: "Unit 1: Name - topic, topic, topic"</span></label>
          <FileBtn target="syllabus" />
        </div>
        <textarea id="syl" rows={6} value={syllabus} onChange={e => setSyllabus(e.target.value)} placeholder="Unit I: Introduction - Operating system services, System calls, ..." />
        <p className={"count " + (syllabus.trim() ? (parsedTopics.length >= 2 ? "ok" : "low") : "")}>{syllabus.trim() ? parsedTopics.length + " topics found" : "No syllabus yet"}</p>
        <div className="row between"><h2>2 · Past papers</h2><button className="ghost small" onClick={() => setPapers(ps => [...ps, { label: "Paper " + (ps.length + 1), year: (ps[ps.length - 1]?.year ?? 2024) + 1, text: "" }])}>+ Add another paper</button></div>
        <div className="papers">
          {papers.map((p, i) => (
            <div key={i} className="paper">
              <div className="row">
                <input className="grow" aria-label={"Name of paper " + (i + 1)} value={p.label} onChange={e => setPapers(ps => ps.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))} />
                <input type="number" className="year" aria-label={"Year of paper " + (i + 1)} value={p.year} onChange={e => setPapers(ps => ps.map((x, k) => (k === i ? { ...x, year: Number(e.target.value) } : x)))} />
                {papers.length > 1 && <button className="ghost small" aria-label={"Remove " + p.label} onClick={() => setPapers(ps => ps.filter((_, k) => k !== i))}>Remove</button>}
              </div>
              <textarea rows={6} aria-label={"Questions of " + p.label} value={p.text} placeholder={"Q1. Explain ... [7]\nQ2. ..."} onChange={e => setPapers(ps => ps.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)))} />
              <div className="row between"><span className={"count " + (p.text.trim() ? (paperCounts[i] >= 3 ? "ok" : "low") : "")}>{p.text.trim() ? paperCounts[i] + " questions found" : "Empty"}</span><FileBtn target={i} /></div>
            </div>
          ))}
        </div>
        {fileNote && <p className="hint" role="status">{fileNote}</p>}
        <div className={"status " + (status.msg ? status.phase : "empty")} role={status.phase === "error" ? "alert" : "status"} aria-live={status.phase === "error" ? "assertive" : "polite"} id="status">
          {status.msg}
          {busy && status.pct != null && <div className="progress" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={status.pct}><span style={{ width: status.pct + "%" }} /></div>}
        </div>
        <div className="actions"><button className="primary" disabled={busy} onClick={analyse}>{busy ? "Working…" : "Analyse " + (totalQ ? totalQ + " questions" : "papers")}</button></div>
        <p className="hint saved">Your text is saved only in this browser so you can come back to it.</p>
      </section>

      {status.phase === "done" || (questions.length > 0 && status.phase !== "error") ? (
        <section id="results" className="card" aria-labelledby="results-h">
          <h2 id="results-h" tabIndex={-1}>3 · Results{subject ? " for " + subject : ""}</h2>
          <div className="summary">
            <div><b>{questions.length}</b>questions</div><div><b>{years.length}</b>papers ({years.join(", ")})</div>
            <div><b>{scores.filter(s => s.questions > 0).length}/{topics.length}</b>topics ever asked</div>
            <div><b>{repeats.length}</b>repeated questions</div>
            <div className={review.length ? "warn" : ""}><b>{review.length}</b>need your check</div>
          </div>
          <div className="tabs" role="tablist" aria-label="Results">
            {tabs.map(([k, l], i) => (
              <button key={k} id={"tab-" + k} role="tab" aria-selected={tab === k} aria-controls="panel" tabIndex={tab === k ? 0 : -1} className={tab === k ? "on" : ""} onClick={() => setTab(k)} onKeyDown={e => onTabKey(e, i)}>{l}</button>))}
          </div>
          <div id="panel" role="tabpanel" aria-labelledby={"tab-" + tab}>

          {tab === "radar" && (
            <div className="radar">
              <div className="startcards">
                {scores.filter(s => s.questions).slice(0, 3).map((s, i) => { const t = topicById.get(s.topicId)!; return (
                  <div key={s.topicId} className="startcard"><span className="rank">#{i + 1} start here</span><b>{t.text}</b><small>asked {s.questions}× in {s.years.join(", ")} · {s.marks} marks</small></div>); })}
              </div>
              <p className="hint">Priority = marks asked, newer papers weigh more, and topics asked in more years get a bonus.</p>
              {scores.map(s => { const t = topicById.get(s.topicId)!; return (
                <div key={s.topicId} className={"topic" + (s.questions ? "" : " never")}>
                  <div className="tname"><span className="unit">Unit {t.unit}</span>{t.text}</div>
                  <div className="bar" role="img" aria-label={"Priority " + s.priority + " out of 100"}><span style={{ width: Math.max(2, s.priority) + "%" }} /></div>
                  <div className="years" role="img" aria-label={"Asked in " + (s.years.join(", ") || "no year")}>{years.map(y => <i key={y} className={s.years.includes(y) ? "hit" : ""}>{String(y).slice(2)}</i>)}</div>
                  <div className="meta">{s.questions ? s.questions + " Q · " + s.marks + " marks" : "never asked"}</div>
                </div>); })}
            </div>)}

          {tab === "check" && (
            <div className="check">
              {review.length === 0 && <p className="allgood" role="status">✓ Nothing is flagged. Every mapping was a confident match; skim the list below if you want to double-check.</p>}
              <p className="hint">The model is unsure about these, so it asks you. Pick the right topic and every view updates. {mappings.filter(m => m.corrected).length > 0 && <b>{mappings.filter(m => m.corrected).length} corrected so far.</b>}</p>
              {[...review, ...mappings.filter(m => m.confident)].map(m => { const q = qById.get(m.questionId)!; return (
                <div key={m.questionId} className={"qrow" + (m.confident ? "" : " unsure")}>
                  <div className="qtext"><span className="yr">{q.year}</span>{q.text}{q.marks ? <span className="marks"> [{q.marks}]</span> : null}</div>
                  <div className="qmap">
                    <span className={"conf " + (m.corrected ? "fixed" : m.confident ? "ok" : "low")}>{m.corrected ? "you set" : m.confident ? "match " + m.score.toFixed(2) : "unsure " + m.score.toFixed(2)}</span>
                    <select aria-label={"Topic for: " + q.text.slice(0, 60)} value={m.topicId} onChange={e => correct(m.questionId, e.target.value)}>
                      {topics.map(t => <option key={t.id} value={t.id}>{"U" + t.unit + " · " + t.text}{t.id === m.runnerUpId ? "  (2nd guess)" : ""}</option>)}
                    </select>
                  </div>
                </div>); })}
            </div>)}

          {tab === "repeats" && (
            <div className="repeats">
              {repeats.length === 0 && <p>No near-identical questions across papers.</p>}
              {repeats.map(r => (
                <div key={r.id} className="rep">
                  <div className="rephead"><b>Asked in {r.years.join(", ")}</b> · {topicById.get(r.topicId)?.text} · similarity ≥ {r.similarity.toFixed(2)}</div>
                  <ul>{r.questionIds.map(id => <li key={id}><span className="yr">{qById.get(id)!.year}</span>{qById.get(id)!.text}</li>)}</ul>
                </div>))}
            </div>)}

          {tab === "plan" && (
            <div>
              <div className="row between planhead">
                <p className="hint">{plan.length} days to {dayLabel(examDate)} at {hours} h/day. Tick sessions off as you go. <b>{doneCount}/{sessions.length} done.</b></p>
                <div className="row noprint">
                  <button className="primary" onClick={() => download("study-plan.md", planToMarkdown(subject || "My exam", examDate, plan, scores, topics), "text/markdown")}>Download .md</button>
                  <button className="ghost" onClick={() => download("study-plan.ics", planToIcs(subject || "My exam", plan, topics), "text/calendar")}>Add to calendar (.ics)</button>
                  <button className="ghost" onClick={() => window.print()}>Print</button>
                </div>
              </div>
              <div className="progress plan-progress noprint" role="progressbar" aria-label="Study sessions completed" aria-valuemin={0} aria-valuemax={sessions.length} aria-valuenow={doneCount} aria-valuetext={doneCount + " of " + sessions.length + " sessions done"}><span style={{ width: (sessions.length ? (100 * doneCount) / sessions.length : 0) + "%" }} /></div>
              <div className="plan">
                {plan.map(d => (
                  <div key={d.date} className="day">
                    <div className="date">{dayLabel(d.date)}</div>
                    {d.items.length === 0 ? <div className="item rest">Buffer / rest</div> : d.items.map((it, k) => { const id = d.date + "|" + k + "|" + it.topicId; return (
                      <label key={k} className={"item " + it.kind + (done[id] ? " ticked" : "")}>
                        <input type="checkbox" checked={!!done[id]} onChange={e => setDone(x => ({ ...x, [id]: e.target.checked }))} />
                        <span><b>{it.minutes} min</b> {it.kind === "learn" ? "" : it.kind + ": "}{topicById.get(it.topicId)?.text}<small>{it.why}</small></span>
                      </label>); })}
                  </div>))}
              </div>
            </div>)}

          {tab === "ask" && (
            <div className="ask">
              <p className="hint">Search by meaning, not exact words. Try "numericals on page faults" or "diagram questions".</p>
              <div className="row"><input className="grow" aria-label="Search the papers" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === "Enter" && ask()} placeholder="e.g. numericals on page faults" /><button className="primary" onClick={ask}>Search</button></div>
              {hits === null && <p className="hint">The first search may take a moment while the model loads.</p>}
              {(hits ?? []).map(h => { const q = questions[h.index]; const m = mappings[h.index]; return (
                <div key={h.index} className="qrow"><div className="qtext"><span className="yr">{q.year}</span>{q.text}</div><div className="meta">{topicById.get(m.topicId)?.text} · {h.score.toFixed(2)}</div></div>); })}
            </div>)}
          </div>
        </section>) : null}
      </main>

      <footer>Runs {MODEL_ID} locally with Transformers.js. Suggestions can be wrong: check the flagged ones. The sample papers are written for this demo, not official papers. <a href="https://github.com/Reet24-del/pyq-radar">Source code (MIT)</a></footer>
    </div>
  );
}
