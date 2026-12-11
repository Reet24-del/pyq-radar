import type { Topic, Question, Paper } from "./types";

const UNIT_RE = /^\s*(?:unit|module|chapter)\s*[-–:.]?\s*([ivxlc\d]+)\b\s*[-–:.)]?\s*(.*)$/i;

/** Split topics on commas/semicolons, but not inside brackets: "Scheduling (FCFS, SJF)" stays one topic. */
export function splitTopics(s: string): string[] {
  const out: string[] = []; let depth = 0, cur = "";
  for (const ch of s) {
    if (ch === "(" || ch === "[") depth++;
    if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
    if ((ch === "," || ch === ";" || ch === "•") && depth === 0) { out.push(cur); cur = ""; } else cur += ch;
  }
  out.push(cur);
  return out.map(t => t.replace(/^[\s\-–*.]+|[\s.]+$/g, "")).filter(t => t.length > 2);
}

/**
 * Syllabus text -> topics. Accepts "Unit 1: Name - topic, topic" style lines, and plain topic lines under a unit heading.
 * A unit heading with a dash/colon after the name keeps the name and splits the rest into topics.
 */
export function parseSyllabus(text: string): Topic[] {
  const topics: Topic[] = []; let unit = "1", unitName = "General", n = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim(); if (!line) continue;
    const m = UNIT_RE.exec(line);
    let rest = line;
    if (m) {
      unit = m[1].toUpperCase();
      const body = m[2];
      const sep = body.search(/\s[-–:]\s|:\s/);
      if (sep >= 0) { unitName = body.slice(0, sep).trim(); rest = body.slice(sep).replace(/^\s*[-–:]\s*/, ""); }
      else { unitName = body.trim() || "Unit " + unit; rest = ""; }
    }
    for (const t of splitTopics(rest)) topics.push({ id: "t" + (++n), unit, unitName, text: t });
  }
  return topics;
}

/**
 * Give every paper a distinct label. Question ids and "same paper" checks use the label, so two papers both called
 * "Endsem" (or two Hindi names that reduce to nothing) would otherwise share ids and hide repeated questions.
 */
export const slug = (label: string) => label.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-");
export function uniquePapers(papers: Paper[]): Paper[] {
  const used = new Set<string>();
  return papers.map((p, i) => {
    const base = p.label.trim() || "Paper " + (i + 1);
    let label = base, n = 1;
    while (used.has(slug(label).toLowerCase())) { n++; label = base + " (" + (n === 2 ? p.year : p.year + ", " + n) + ")"; }
    used.add(slug(label).toLowerCase());
    return { ...p, label };
  });
}

const Q_START = /^\s*(?:Q(?:ue(?:stion)?)?\s*\.?\s*\d+[a-z]?\s*[.):-]?|\d{1,2}\s*[.)]|\(?[a-h]\)|\(?[ivx]{1,4}\))\s*/i;
const MARKS = /(?:\[\s*(\d{1,2})\s*(?:marks?|m)?\s*\]|\(\s*(\d{1,2})\s*(?:marks?|m)\s*\)|\b(\d{1,2})\s*marks?\b)\s*$/i;

/** Paper text -> questions. A new question starts at "Q1.", "1.", "(a)", "b)" or "(ii)"; other lines continue the previous one. */
export function parsePaper(p: Paper, startIndex = 0): Question[] {
  const qs: { text: string }[] = [];
  for (const raw of p.text.split(/\r?\n/)) {
    const line = raw.trim(); if (!line) continue;
    if (/^(section|part)\s+[a-z0-9]+\b/i.test(line) || /^(attempt|answer)\s+(any|all)\b/i.test(line) || /^note\s*:/i.test(line)) continue;
    if (Q_START.test(line) || qs.length === 0) qs.push({ text: line.replace(Q_START, "") });
    else qs[qs.length - 1].text += " " + line;
  }
  return qs.map((q, i) => {
    const m = MARKS.exec(q.text);
    const marks = m ? Number(m[1] ?? m[2] ?? m[3]) : null;
    const text = (m ? q.text.slice(0, m.index) : q.text).trim();
    return { id: slug(p.label) + "-q" + (startIndex + i + 1), paper: p.label, year: p.year, text, marks };
  }).filter(q => q.text.split(/\s+/).length >= 3);
}
