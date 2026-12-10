import type { PlanDay, Topic } from "./types";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
/** RFC 5545 line folding: lines longer than 75 characters continue on the next line after a space. */
const fold = (l: string): string => (l.length <= 75 ? l : l.slice(0, 75) + "\r\n" + fold(" " + l.slice(75)));
const ymd = (iso: string) => iso.replace(/-/g, "");
const nextDay = (iso: string) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10).replace(/-/g, ""); };

/** The study plan as an iCalendar file (one all-day event per session) that Google Calendar, Apple Calendar and Outlook can import. */
export function planToIcs(subject: string, plan: PlanDay[], topics: Topic[], stamp = new Date()): string {
  const name = new Map(topics.map(t => [t.id, t.text]));
  const dtstamp = stamp.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//PYQ Radar//Study plan//EN", "CALSCALE:GREGORIAN", "X-WR-CALNAME:" + esc(subject + " study plan")];
  plan.forEach(d => d.items.forEach((it, k) => {
    const label = it.kind === "learn" ? "Study" : it.kind === "revise" ? "Revise" : "Practise";
    lines.push("BEGIN:VEVENT", "UID:" + ymd(d.date) + "-" + k + "-" + it.topicId + "@pyq-radar", "DTSTAMP:" + dtstamp,
      "DTSTART;VALUE=DATE:" + ymd(d.date), "DTEND;VALUE=DATE:" + nextDay(d.date),
      "SUMMARY:" + esc(label + ": " + (name.get(it.topicId) ?? "topic") + " (" + it.minutes + " min)"),
      "DESCRIPTION:" + esc(it.why), "TRANSP:TRANSPARENT", "END:VEVENT");
  }));
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
