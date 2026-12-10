import { describe, it, expect } from "vitest";
import { planToIcs } from "../src/lib/ics";
import { itemsToLines, guessYear } from "../src/lib/files";
import { parsePaper, parseSyllabus } from "../src/lib/parse";
import { DBMS_SYLLABUS, DBMS_PAPERS, DBMS_EXPECTED } from "../src/lib/sample2";

describe("calendar export", () => {
  const topics = [{ id: "a", unit: "1", unitName: "U", text: "Paging, page tables; a very long topic name that needs folding because it is longer than seventy five characters" }];
  const ics = planToIcs("OS", [{ date: "2026-12-31", items: [{ topicId: "a", minutes: 45, kind: "learn" as const, why: "asked 3x" }] }, { date: "2027-01-01", items: [] }], topics, new Date("2026-12-10T00:00:00Z"));
  it("makes one all-day event per session and none for rest days", () => {
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231");
    expect(ics).toContain("DTEND;VALUE=DATE:20270101"); // crosses the year boundary
    expect(ics.startsWith("BEGIN:VCALENDAR")).toBe(true);
  });
  it("escapes commas and semicolons and folds long lines", () => {
    expect(ics.replace(/\r\n /g, "")).toContain("Paging\\, page tables\\; a very");
    for (const l of ics.split("\r\n")) expect(l.length).toBeLessThanOrEqual(75);
  });
});

describe("file reading helpers", () => {
  it("rebuilds lines from positioned PDF fragments", () => {
    const lines = itemsToLines([
      { str: "Q2.", x: 40, y: 700 }, { str: "Explain paging", x: 70, y: 701 }, { str: "[7]", x: 500, y: 700 },
      { str: "Q1.", x: 40, y: 740 }, { str: "What is an OS?", x: 70, y: 740 }, { str: "  ", x: 300, y: 740 },
    ]);
    expect(lines).toEqual(["Q1. What is an OS?", "Q2. Explain paging [7]"]);
  });
  it("guesses the year from a file name", () => {
    expect(guessYear("OS-2023-endsem.pdf")).toBe(2023);
    expect(guessYear("paper_final.pdf")).toBeNull();
    expect(guessYear("roll12345.pdf")).toBeNull();
  });
});

describe("second sample (database systems)", () => {
  it("parses every question and has a label for each", () => {
    const topics = parseSyllabus(DBMS_SYLLABUS);
    expect(topics.length).toBe(21);
    const qs = DBMS_PAPERS.flatMap(p => parsePaper(p));
    expect(qs).toHaveLength(32);
    expect(qs.every(q => DBMS_EXPECTED[q.id])).toBe(true);
    expect(qs.every(q => q.marks != null)).toBe(true);
    for (const e of Object.values(DBMS_EXPECTED)) expect(topics.some(t => t.text.startsWith(e))).toBe(true);
  });
});
