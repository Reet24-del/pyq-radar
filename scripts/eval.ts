// Measures how well the on-device model maps sample questions to the topic each was written for.
// Run: npm run eval   (downloads all-MiniLM-L6-v2 once, ~45 MB, then runs offline)
// The thresholds in src/lib/analyse.ts were tuned on the Operating Systems sample only. The Database Systems sample
// was written afterwards and is a held-out check: no threshold was changed after seeing its result.
import { parseSyllabus, parsePaper } from "../src/lib/parse.ts";
import { mapQuestions, findRepeats, topicText, DEFAULTS, cosine } from "../src/lib/analyse.ts";
import { createEmbedder } from "../src/lib/embedder.ts";
import { SAMPLE_SYLLABUS, SAMPLE_PAPERS, SAMPLE_EXPECTED } from "../src/lib/sample.ts";
import { DBMS_SYLLABUS, DBMS_PAPERS, DBMS_EXPECTED } from "../src/lib/sample2.ts";

const emb = await createEmbedder(undefined, (process.env.DTYPE as "fp16" | "fp32") ?? "fp16");
const sets = [
  { name: "Operating Systems (thresholds were tuned on this one)", syllabus: SAMPLE_SYLLABUS, papers: SAMPLE_PAPERS, expected: SAMPLE_EXPECTED },
  { name: "Database Systems (held-out: written after tuning, never used to tune)", syllabus: DBMS_SYLLABUS, papers: DBMS_PAPERS, expected: DBMS_EXPECTED },
];
const total = { n: 0, ok: 0, conf: 0, confOk: 0 };
for (const s of sets) {
  const topics = parseSyllabus(s.syllabus);
  const questions = s.papers.flatMap(p => parsePaper(p));
  const t0 = performance.now();
  const tv = await emb.embed(topics.map(topicText));
  const qv = await emb.embed(questions.map(q => q.text));
  const ms = performance.now() - t0;
  const maps = mapQuestions(questions, topics, qv, tv);
  const ok = (m: typeof maps[number]) => topics.find(t => t.id === m.topicId)!.text.startsWith(s.expected[m.questionId]);
  const correct = maps.filter(ok).length;
  const conf = maps.filter(m => m.confident);
  total.n += maps.length; total.ok += correct; total.conf += conf.length; total.confOk += conf.filter(ok).length;
  console.log("\n=== " + s.name + " ===");
  console.log("topics " + topics.length + ", questions " + questions.length + ", embedding time " + Math.round(ms) + " ms");
  console.log("top-1 mapping accuracy: " + correct + "/" + maps.length + " = " + (100 * correct / maps.length).toFixed(1) + "%");
  console.log("marked confident: " + conf.length + "; of those correct: " + conf.filter(ok).length + "; sent to review: " + (maps.length - conf.length) + " (of which wrong: " + maps.filter(m => !m.confident && !ok(m)).length + ")");
  for (const m of maps.filter(m => !ok(m) || !m.confident)) {
    const q = questions.find(x => x.id === m.questionId)!;
    console.log((ok(m) ? "  review/right " : "  WRONG" + (m.confident ? "(conf) " : "        ")) + m.score.toFixed(2) + " margin " + (m.score - m.runnerUpScore).toFixed(3) + "  " + q.text.slice(0, 60) + "  -> " + topics.find(t => t.id === m.topicId)!.text + "  [expected " + s.expected[m.questionId] + "]");
  }
  const reps = findRepeats(questions, qv, maps);
  console.log("repeat groups (>= " + DEFAULTS.repeat + "): " + reps.length);
  for (const r of reps) console.log("  " + r.years.join("/") + "  sim>=" + r.similarity.toFixed(2) + "  " + r.questionIds.map(id => questions.find(q => q.id === id)!.text.slice(0, 50)).join(" | "));
  const all: number[] = [];
  for (let i = 0; i < questions.length; i++) for (let j = i + 1; j < questions.length; j++) if (questions[i].paper !== questions[j].paper && s.expected[questions[i].id] === s.expected[questions[j].id]) all.push(cosine(qv[i], qv[j]));
  console.log("same-topic cross-paper pair similarities: " + all.map(x => x.toFixed(2)).sort().join(" "));
}
console.log("\nBOTH SETS: " + total.ok + "/" + total.n + " correct (" + (100 * total.ok / total.n).toFixed(1) + "%); confident " + total.conf + ", of which correct " + total.confOk);
