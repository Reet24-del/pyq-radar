import type { PlanDay, Topic, TopicScore } from "./types";

export function planToMarkdown(subject: string, examDate: string, plan: PlanDay[], scores: TopicScore[], topics: Topic[]): string {
  const t = new Map(topics.map(x => [x.id, x]));
  const lines = ["# " + subject + ": study plan to " + examDate, "", "## Top topics by priority", ""];
  scores.filter(s => s.questions).slice(0, 10).forEach((s, i) => lines.push((i + 1) + ". " + t.get(s.topicId)!.text + " (priority " + s.priority + ", asked " + s.questions + "x in " + s.years.join(", ") + ")"));
  lines.push("", "## Day by day", "");
  for (const d of plan) {
    lines.push("### " + d.date);
    if (!d.items.length) lines.push("- Buffer / rest");
    for (const it of d.items) lines.push("- [ ] " + it.minutes + " min · " + (it.kind === "learn" ? "" : it.kind + ": ") + t.get(it.topicId)!.text + " (" + it.why + ")");
    lines.push("");
  }
  lines.push("_Made with PYQ Radar. Topic suggestions come from an on-device AI model and can be wrong._");
  return lines.join("\n");
}
