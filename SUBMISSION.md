# Devpost submission draft: SLAY HACKS 2026

Deadline shown on the Devpost page: Dec 25, 2026, 5:00 PM EST = **Fri 26 Dec 2026, 3:30 AM IST**. The overview text still says "December 7" and a judging period of Dec 8-14, but the rules say the deadline on the Devpost page governs. To be safe, submit as early as possible.

## Project name
PYQ Radar

## Tagline
Past exam papers in, a ranked and dated study plan out, with an AI model that runs on your own device.

## 1. Project overview
PYQ Radar turns a syllabus and a stack of previous-year question papers into a study plan. An on-device sentence-embedding model maps every question to a syllabus topic, spots questions that repeat across years, ranks topics by marks, recency and spread, and builds a day-by-day plan up to the exam date. Uncertain mappings go to the student to confirm.

## 2. Problem and solution
**Problem.** In Indian universities, previous-year papers (PYQs) are the main revision tool, especially in the last two weeks before semester exams. Students flip through years of PDFs and guess which topics matter. It takes hours, it's unreliable, and it is usually done in a panic.

**Who it's for.** College students preparing for theory exams with a fixed syllabus and past papers: B.Tech, B.Sc, diploma, and similar.

**How it helps.** In under a minute, the student sees which topics were asked in which years and for how many marks, which questions are near-repeats, and a realistic plan that fits their hours per day, with the highest-yield topics first and revision days at the end.

## 3. AI implementation
- **Model:** all-MiniLM-L6-v2 (Xenova ONNX build, fp16, ~45 MB), a sentence-embedding model.
- **Runtime:** Transformers.js v3 on ONNX Runtime Web (WebAssembly), entirely in the browser. No server, no API key, no paid service, and the papers never leave the device.
- **Topic mapping:** cosine similarity between each question and each topic (topic text plus its unit name). Each mapping keeps its score and the runner-up; low scores or near-ties go to a review queue.
- **Repeat detection:** pairwise similarity ≥ 0.70 across different papers on the same mapped topic, grouped with union-find.
- **Semantic search** over all questions.
- **Measured** (`npm run eval`, 36 sample questions): 32/36 (88.9%) top-1 topic accuracy; all 31 mappings marked confident were correct, and 4 of the 5 sent to review were the wrong ones. This is a small sample I wrote for the demo, with thresholds chosen on it, so real-paper accuracy will be lower; that's why the review queue exists.
- **Responsible AI:** private by design (on-device), human in the loop (the student's corrections always win), explainable (every priority shows its years and marks), and no generated answers, so there is no hallucinated exam content.

## 4. Working demo
- Live app: <GitHub Pages URL after deploying, e.g. https://<username>.github.io/pyq-radar/>. Click "Load sample: Operating Systems", then "Analyse papers".
- Video: <YouTube link to demo/pyq-radar-demo.mp4>
- Source: <GitHub repo URL>

## 5. Screenshots
Upload from `screenshots/`: 03-topic-radar, 04-check-mappings, 06-repeated-questions, 07-study-plan, 08-ask, 09-mobile.

## How we built it
React 19 + TypeScript + Vite. Parsing, mapping, scoring and planning are pure TypeScript functions with 11 unit tests (Vitest, using a deterministic fake embedder). The same embedding code runs in Node for the accuracy evaluation and in the browser for the app. Headless Chrome (Puppeteer) drives the real app to produce the screenshots.

## Challenges we ran into
- **Quantised weights gave wrong results.** With the 8-bit build in my setup, most questions were mapped to unrelated topics with high scores. I compared q8, fp16 and fp32 against the labelled sample; fp16 gave exactly the same results as fp32 at half the download, so the app uses fp16 with an fp32 fallback. I also found that running the same model session concurrently corrupts vectors, so embedding runs in sequential batches.
- **Near-ties between neighbouring topics.** "Four necessary conditions for deadlock" sits between *deadlock characterization* and *deadlock avoidance*. Rather than hiding that, the app shows the score margin and asks the student.
- **Messy paper formats:** Q1./1)/(a)/(ii) numbering, wrapped lines, marks written as [7], (5 marks) or "10 marks", and "Section A / Attempt all" boilerplate.
- **Dates:** converting the exam date with toISOString shifted it a day back in India; the app now uses local calendar dates.

## Accomplishments that we're proud of
A useful AI tool that costs nothing to run, needs no account, and keeps every student's papers private, with measured accuracy and every mistake in the sample caught by the review queue.

## What we learned
Small on-device models are good enough for a real task when the product is designed around their uncertainty instead of pretending they are always right.

## What's next
PDF and photo input with in-browser OCR, multilingual papers (Hindi-medium), several subjects on one calendar, and sharing anonymised topic statistics across a class.

## Built with
react, typescript, vite, transformers.js, onnx-runtime-web, all-minilm-l6-v2, vitest, puppeteer
