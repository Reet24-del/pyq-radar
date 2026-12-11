import { describe, it, expect } from "vitest";
import { parsePaper, parseSyllabus, uniquePapers, slug } from "../src/lib/parse";
import { findRepeats, mapQuestions, scoreTopics, buildPlan } from "../src/lib/analyse";
import { planToMarkdown } from "../src/lib/export";
import type { Topic } from "../src/lib/types";

const text = "Q1. Explain paging with a neat diagram [7]\nQ2. Compare FCFS and SJF scheduling [5]\nQ3. State the Banker's algorithm steps [10]";

describe("papers that share a name", () => {
  const same = [{ label: "Endsem", year: 2023, text }, { label: "Endsem", year: 2024, text }, { label: "endsem", year: 2025, text }];
  it("get distinct labels, so question ids never collide", () => {
    const papers = uniquePapers(same);
    expect(new Set(papers.map(p => p.label)).size).toBe(3);
    const ids = papers.flatMap(p => parsePaper(p, 0).map(q => q.id));
    expect(new Set(ids).size).toBe(9);
  });
  it("keep the original label when it is already unique", () => {
    expect(uniquePapers([{ label: "Mid-sem 2023", year: 2023, text }, { label: "Endsem 2023", year: 2023, text }]).map(p => p.label)).toEqual(["Mid-sem 2023", "Endsem 2023"]);
  });
  it("name an empty label and survive a label that already looks like a generated one", () => {
    const labels = uniquePapers([{ label: "", year: 2022, text }, { label: "A", year: 2023, text }, { label: "A (2024)", year: 2024, text }, { label: "A", year: 2024, text }]).map(p => p.label);
    expect(labels[0]).toBe("Paper 1");
    expect(new Set(labels.map(l => slug(l).toLowerCase())).size).toBe(4);
  });
  it("tell Hindi-named papers apart (ids used to collapse to '-q1')", () => {
    const papers = uniquePapers([{ label: "परीक्षा 2023", year: 2023, text }, { label: "परीक्षा 2024", year: 2024, text }]);
    const ids = papers.flatMap(p => parsePaper(p, 0).map(q => q.id));
    expect(new Set(ids).size).toBe(6);
    expect(ids[0]).toContain("परीक्षा");
  });
  it("still find a repeated question between two papers that had the same name", () => {
    const [p1, p2] = uniquePapers([{ label: "Endsem", year: 2023, text }, { label: "Endsem", year: 2024, text }]);
    const qs = [...parsePaper(p1, 0), ...parsePaper(p2, 0)];
    const v = (q: string) => Float32Array.from(q.includes("paging") ? [1, 0, 0] : q.includes("FCFS") ? [0, 1, 0] : [0, 0, 1]);
    const topics: Topic[] = [0, 1, 2].map(i => ({ id: "t" + i, unit: "1", unitName: "U", text: "t" + i }));
    const maps = mapQuestions(qs, topics, qs.map(q => v(q.text)), [Float32Array.from([1, 0, 0]), Float32Array.from([0, 1, 0]), Float32Array.from([0, 0, 1])]);
    expect(findRepeats(qs, qs.map(q => v(q.text)), maps)).toHaveLength(3);
  });
});

describe("parsing edge cases", () => {
  it("accepts Windows line endings, tabs and 'Question 3:' style numbering", () => {
    const qs = parsePaper({ label: "W", year: 2024, text: "Question 1: Explain deadlock prevention [8]\r\nQuestion 2: Describe thrashing and its cure [6 marks]\r\n" });
    expect(qs.map(q => q.marks)).toEqual([8, 6]);
    expect(qs[0].text.startsWith("Explain deadlock")).toBe(true);
  });
  it("ignores section headings and instructions, and drops one-word fragments", () => {
    const qs = parsePaper({ label: "S", year: 2024, text: "Section A\nAttempt any two\nQ1. Define a process and its states [4]\nNote: figures are for illustration\n2. ok" });
    expect(qs).toHaveLength(1);
  });
  it("returns no topics for an empty syllabus and no questions for an empty paper", () => {
    expect(parseSyllabus("")).toEqual([]);
    expect(parsePaper({ label: "E", year: 2024, text: "   \n\n" })).toEqual([]);
  });
});

describe("study plan limits", () => {
  const topics: Topic[] = ["a", "b", "c", "d", "e", "f"].map((id, i) => ({ id, unit: String(i), unitName: "U", text: "Topic " + id }));
  const qs = topics.slice(0, 4).map((t, i) => ({ id: "q" + i, paper: "P", year: 2024, text: "x y z " + i, marks: 5 + i }));
  const maps = qs.map((q, i) => ({ questionId: q.id, topicId: topics[i].id, score: 0.8, runnerUpId: null, runnerUpScore: 0, confident: true, corrected: false }));
  const scores = scoreTopics(topics, qs, maps);
  it("plans one day when the exam is tomorrow and never produces an empty calendar", () => {
    const plan = buildPlan(scores, topics, new Date("2026-12-10"), new Date("2026-12-11"), 2);
    expect(plan).toHaveLength(1);
    expect(plan[0].items.length).toBeGreaterThan(0);
  });
  it("does not schedule past the exam date and keeps dates consecutive", () => {
    const plan = buildPlan(scores, topics, new Date("2026-12-28"), new Date("2027-01-05"), 4);
    expect(plan.map(d => d.date)).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"]);
  });
  it("gives more time to higher-priority topics", () => {
    const plan = buildPlan(scores, topics, new Date("2026-12-01"), new Date("2026-12-21"), 4);
    const minutes = (id: string) => plan.flatMap(d => d.items).filter(i => i.kind === "learn" && i.topicId === id).reduce((a, i) => a + i.minutes, 0);
    expect(minutes(scores[0].topicId)).toBeGreaterThan(minutes(scores[3].topicId));
  });
  it("labels work that does not fit in the hours available instead of hiding it", () => {
    const plan = buildPlan(scores, topics, new Date("2026-12-10"), new Date("2026-12-12"), 1);
    expect(plan.flatMap(d => d.items).some(i => i.why.includes("over budget"))).toBe(true);
  });
  it("a topic nobody asked about gets only a short skim", () => {
    const plan = buildPlan(scores, topics, new Date("2026-12-01"), new Date("2026-12-21"), 4);
    const skim = plan.flatMap(d => d.items).filter(i => i.topicId === "f");
    expect(skim.reduce((a, i) => a + i.minutes, 0)).toBe(20);
  });
});

describe("scoring and export", () => {
  const topics: Topic[] = [{ id: "a", unit: "1", unitName: "U", text: "Old favourite" }, { id: "b", unit: "1", unitName: "U", text: "Recent topic" }];
  it("a topic asked in the latest paper outranks one asked equally long ago", () => {
    const qs = [{ id: "1", paper: "P1", year: 2020, text: "a a a", marks: 10 }, { id: "2", paper: "P2", year: 2025, text: "b b b", marks: 10 }];
    const maps = [{ questionId: "1", topicId: "a" }, { questionId: "2", topicId: "b" }].map(m => ({ ...m, score: 0.9, runnerUpId: null, runnerUpScore: 0, confident: true, corrected: false }));
    const s = scoreTopics(topics, qs, maps);
    expect(s[0].topicId).toBe("b");
  });
  it("uses default marks for questions without marks", () => {
    const qs = [{ id: "1", paper: "P1", year: 2025, text: "a a a", marks: null }];
    const s = scoreTopics(topics, qs, [{ questionId: "1", topicId: "a", score: 1, runnerUpId: null, runnerUpScore: 0, confident: true, corrected: false }], 5);
    expect(s.find(x => x.topicId === "a")!.marks).toBe(5);
  });
  it("the markdown checklist has a tick box for every session and the honesty note", () => {
    const md = planToMarkdown("OS", "2026-12-20", [{ date: "2026-12-10", items: [{ topicId: "a", minutes: 30, kind: "learn", why: "asked 2x" }] }, { date: "2026-12-11", items: [] }],
      [{ topicId: "a", weight: 1, questions: 2, years: [2024, 2025], marks: 10, priority: 100, lastSeen: 2025 }], topics);
    expect(md).toContain("- [ ] 30 min · Old favourite");
    expect(md).toContain("Buffer / rest");
    expect(md).toContain("can be wrong");
  });
});
