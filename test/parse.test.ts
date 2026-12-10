import { describe, it, expect } from "vitest";
import { parseSyllabus, parsePaper, splitTopics } from "../src/lib/parse";
import { SAMPLE_SYLLABUS, SAMPLE_PAPERS } from "../src/lib/sample";

describe("parseSyllabus", () => {
  it("reads units and keeps bracketed lists inside one topic", () => {
    const t = parseSyllabus("Unit II: Process Management - Process concept, CPU scheduling (FCFS, SJF, RR); Threads");
    expect(t.map(x => x.text)).toEqual(["Process concept", "CPU scheduling (FCFS, SJF, RR)", "Threads"]);
    expect(t[0].unit).toBe("II"); expect(t[0].unitName).toBe("Process Management");
  });
  it("handles a heading line followed by topic lines", () => {
    const t = parseSyllabus("Module 3 Memory\nPaging, Segmentation\nVirtual memory");
    expect(t.map(x => [x.unit, x.text])).toEqual([["3", "Paging"], ["3", "Segmentation"], ["3", "Virtual memory"]]);
  });
  it("parses the sample syllabus", () => { expect(parseSyllabus(SAMPLE_SYLLABUS)).toHaveLength(26); });
  it("splitTopics ignores separators inside brackets", () => { expect(splitTopics("a b (c, d), e f")).toEqual(["a b (c, d)", "e f"]); });
});

describe("parsePaper", () => {
  it("splits numbered questions, reads marks and joins wrapped lines", () => {
    const q = parsePaper({ label: "P", year: 2024, text: "Section A\nAttempt all questions.\nQ1. Explain paging with a\n neat diagram. [7]\n2) What is thrashing? (5 marks)\n(a) Define a semaphore and its uses 10 marks" });
    expect(q.map(x => [x.text, x.marks])).toEqual([["Explain paging with a neat diagram.", 7], ["What is thrashing?", 5], ["Define a semaphore and its uses", 10]]);
  });
  it("parses all sample papers", () => { expect(SAMPLE_PAPERS.flatMap(p => parsePaper(p))).toHaveLength(36); });
});
