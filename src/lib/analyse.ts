import type { Topic, Question, Mapping, RepeatGroup, TopicScore, PlanDay, PlanItem } from "./types";

export function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export interface Thresholds { minScore: number; minMargin: number; repeat: number }
// Calibrated on the bundled sample with all-MiniLM-L6-v2 (see scripts/eval.ts); low scores go to the review queue.
export const DEFAULTS: Thresholds = { minScore: 0.35, minMargin: 0.03, repeat: 0.7 };

/** Topic text used for embedding: the unit name adds context ("Deadlock" under "Process Synchronization"). */
export const topicText = (t: Topic) => t.text + " (" + t.unitName + ")";

/** Each question goes to its most similar syllabus topic; weak or close calls are flagged for the student to check. */
export function mapQuestions(questions: Question[], topics: Topic[], qv: Float32Array[], tv: Float32Array[], th = DEFAULTS): Mapping[] {
  return questions.map((q, i) => {
    let best = -1, bestS = -2, second = -1, secondS = -2;
    for (let j = 0; j < topics.length; j++) {
      const s = cosine(qv[i], tv[j]);
      if (s > bestS) { second = best; secondS = bestS; best = j; bestS = s; }
      else if (s > secondS) { second = j; secondS = s; }
    }
    const confident = bestS >= th.minScore && bestS - secondS >= th.minMargin;
    return { questionId: q.id, topicId: topics[best]?.id ?? "", score: bestS, runnerUpId: second >= 0 ? topics[second].id : null,
      runnerUpScore: secondS, confident, corrected: false };
  });
}

/** Group near-identical questions asked in different papers (union-find over pairs above the threshold). */
export function findRepeats(questions: Question[], qv: Float32Array[], mappings: Mapping[], th = DEFAULTS): RepeatGroup[] {
  const parent = questions.map((_, i) => i);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const sims = new Map<string, number>();
  for (let i = 0; i < questions.length; i++) for (let j = i + 1; j < questions.length; j++) {
    if (questions[i].paper === questions[j].paper) continue;
    if (mappings[i]?.topicId !== mappings[j]?.topicId) continue; // repeats must land on the same topic
    const s = cosine(qv[i], qv[j]);
    if (s >= th.repeat) { parent[find(i)] = find(j); sims.set(i + ":" + j, s); }
  }
  const groups = new Map<number, number[]>();
  questions.forEach((_, i) => { const r = find(i); groups.set(r, [...(groups.get(r) ?? []), i]); });
  const out: RepeatGroup[] = [];
  for (const idx of groups.values()) {
    if (idx.length < 2) continue;
    let min = 1; for (const [k, s] of sims) { const [a, b] = k.split(":").map(Number); if (idx.includes(a) && idx.includes(b)) min = Math.min(min, s); }
    const years = [...new Set(idx.map(i => questions[i].year))].sort();
    const topicVotes = new Map<string, number>();
    for (const i of idx) { const t = mappings.find(m => m.questionId === questions[i].id)?.topicId ?? ""; topicVotes.set(t, (topicVotes.get(t) ?? 0) + 1); }
    out.push({ id: "r" + out.length, questionIds: idx.map(i => questions[i].id), years, similarity: min,
      topicId: [...topicVotes].sort((a, b) => b[1] - a[1])[0][0] });
  }
  return out.sort((a, b) => b.questionIds.length - a.questionIds.length || b.similarity - a.similarity);
}

/** Priority = marks-weighted frequency, newer papers count more, and topics asked in more distinct years get a bonus. */
export function scoreTopics(topics: Topic[], questions: Question[], mappings: Mapping[], defaultMarks = 5, decay = 0.85): TopicScore[] {
  const latest = Math.max(...questions.map(q => q.year));
  const byId = new Map(questions.map(q => [q.id, q]));
  const scores = topics.map<TopicScore>(t => ({ topicId: t.id, weight: 0, questions: 0, years: [], marks: 0, priority: 0, lastSeen: null }));
  const at = new Map(scores.map(s => [s.topicId, s]));
  for (const m of mappings) {
    const q = byId.get(m.questionId); const s = at.get(m.topicId); if (!q || !s) continue;
    const marks = q.marks ?? defaultMarks;
    s.weight += marks * Math.pow(decay, latest - q.year); s.questions++; s.marks += marks;
    if (!s.years.includes(q.year)) s.years.push(q.year);
    s.lastSeen = Math.max(s.lastSeen ?? 0, q.year);
  }
  const papers = new Set(questions.map(q => q.year)).size || 1;
  for (const s of scores) { s.years.sort(); s.weight *= 1 + 0.5 * (s.years.length / papers); }
  const max = Math.max(...scores.map(s => s.weight), 1e-9);
  for (const s of scores) s.priority = Math.round((s.weight / max) * 100);
  return scores.sort((a, b) => b.weight - a.weight);
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Days until the exam -> a dated plan. High-priority topics get study time in proportion to their priority, the
 * never-asked ones get a short skim, and the last ~20% of days go to revising and practising the top topics.
 */
export function buildPlan(scores: TopicScore[], topics: Topic[], start: Date, exam: Date, hoursPerDay: number): PlanDay[] {
  const days = Math.max(1, Math.round((exam.getTime() - start.getTime()) / 86400000));
  const reviseDays = days >= 5 ? Math.max(1, Math.round(days * 0.2)) : 0;
  const learnDays = days - reviseDays;
  const minutesPerDay = Math.round(hoursPerDay * 60);
  const asked = scores.filter(s => s.questions > 0), skim = scores.filter(s => s.questions === 0);
  const totalW = asked.reduce((a, s) => a + s.weight, 0) || 1;
  const learnBudget = learnDays * minutesPerDay - skim.length * 20;
  // Highest priority first, so if time runs out it is the rarely-asked topics that get dropped.
  const queue: PlanItem[] = [...asked].sort((a, b) => b.weight - a.weight)
    .map(s => ({ topicId: s.topicId, kind: "learn" as const, minutes: Math.max(20, Math.round((Math.max(learnBudget, asked.length * 20) * s.weight / totalW) / 5) * 5),
      why: "asked " + s.questions + "x in " + s.years.join(", ") + " · priority " + s.priority }));
  for (const s of skim) queue.push({ topicId: s.topicId, kind: "learn", minutes: 20, why: "not asked in these papers: skim only" });
  const plan: PlanDay[] = [];
  for (let d = 0; d < days; d++) plan.push({ date: iso(new Date(start.getTime() + d * 86400000)), items: [] });
  let day = 0, left = minutesPerDay;
  for (const item of queue) {
    let need = item.minutes;
    while (need > 0 && day < learnDays) {
      const take = Math.min(need, left);
      if (take >= 15 || take === need) { plan[day].items.push({ ...item, minutes: take }); need -= take; left -= take; }
      if (left < 15 || need > 0) { day++; left = minutesPerDay; }
    }
    if (day >= learnDays && need > 0) { (plan[Math.max(0, learnDays - 1)].items).push({ ...item, minutes: need, why: item.why + " · over budget" }); }
  }
  const top = asked.slice(0, Math.max(3, Math.ceil(asked.length * 0.3)));
  for (let d = learnDays; d < days; d++) {
    const per = Math.max(15, Math.floor(minutesPerDay / Math.min(top.length, 4) / 5) * 5);
    const pick = top.slice(((d - learnDays) * 4) % top.length).concat(top).slice(0, Math.min(top.length, 4));
    plan[d].items = pick.map(s => ({ topicId: s.topicId, kind: (d === days - 1 ? "practice" : "revise") as PlanItem["kind"], minutes: per,
      why: d === days - 1 ? "timed practice on repeated questions" : "revise: high priority (" + s.priority + ")" }));
  }
  return plan;
}

/** Semantic search over questions. */
export function search(qv: Float32Array, vectors: Float32Array[], k = 6): { index: number; score: number }[] {
  return vectors.map((v, index) => ({ index, score: cosine(qv, v) })).sort((a, b) => b.score - a.score).slice(0, k);
}
