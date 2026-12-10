import { describe, it, expect } from "vitest";
import { mapQuestions, findRepeats, scoreTopics, buildPlan, search } from "../src/lib/analyse";
import type { Question, Topic } from "../src/lib/types";

// A tiny deterministic "embedder": bag of words over a fixed vocabulary, so the logic is tested without the model.
const vocab = ["deadlock", "banker", "paging", "page", "fault", "disk", "scan", "semaphore", "thrashing", "safe"];
const vec = (s: string) => Float32Array.from(vocab.map(w => (s.toLowerCase().match(new RegExp(w, "g")) ?? []).length));

const topics: Topic[] = [
  { id: "a", unit: "1", unitName: "Deadlocks", text: "Deadlock avoidance banker safe" },
  { id: "b", unit: "2", unitName: "Memory", text: "Paging page fault" },
  { id: "c", unit: "3", unitName: "Disk", text: "Disk scan" },
  { id: "d", unit: "2", unitName: "Memory", text: "Thrashing" },
];
const questions: Question[] = [
  { id: "q1", paper: "P23", year: 2023, text: "Banker deadlock safe state", marks: 10 },
  { id: "q2", paper: "P24", year: 2024, text: "Banker deadlock safe sequence", marks: 10 },
  { id: "q3", paper: "P24", year: 2024, text: "Count page fault for paging", marks: 7 },
  { id: "q4", paper: "P25", year: 2025, text: "Disk scan head movement", marks: 5 },
  { id: "q5", paper: "P25", year: 2025, text: "Explain something vague", marks: null },
];
const qv = questions.map(q => vec(q.text)), tv = topics.map(t => vec(t.text));

describe("analysis", () => {
  const maps = mapQuestions(questions, topics, qv, tv);
  it("maps each question to the closest topic and flags weak matches", () => {
    expect(maps.map(m => m.topicId).slice(0, 4)).toEqual(["a", "a", "b", "c"]);
    expect(maps[4].confident).toBe(false);
    expect(maps[0].confident).toBe(true);
  });
  it("finds the same question asked in different papers", () => {
    const r = findRepeats(questions, qv, maps);
    expect(r).toHaveLength(1);
    expect(r[0].years).toEqual([2023, 2024]); expect(r[0].topicId).toBe("a");
  });
  it("ranks topics by marks, recency and spread across years", () => {
    const s = scoreTopics(topics, questions, maps);
    expect(s[0].topicId).toBe("a"); expect(s[0].priority).toBe(100);
    expect(s.find(x => x.topicId === "d")!.questions).toBe(0);
  });
  it("builds a dated plan that covers every asked topic and ends with revision", () => {
    const s = scoreTopics(topics, questions, maps);
    const plan = buildPlan(s, topics, new Date("2026-12-10"), new Date("2026-12-20"), 3);
    expect(plan).toHaveLength(10);
    expect(plan[0].date).toBe("2026-12-10");
    const learned = new Set(plan.flatMap(d => d.items.filter(i => i.kind === "learn").map(i => i.topicId)));
    for (const id of ["a", "b", "c", "d"]) expect(learned.has(id)).toBe(true);
    expect(plan[9].items.every(i => i.kind === "practice")).toBe(true);
    for (const d of plan) expect(d.items.reduce((a, i) => a + i.minutes, 0)).toBeLessThanOrEqual(180);
  });
  it("search returns the closest questions first", () => {
    expect(search(vec("thrashing page fault"), qv, 1)[0].index).toBe(2);
  });
});
