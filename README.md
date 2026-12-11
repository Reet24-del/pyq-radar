# PYQ Radar 📡

**Past exam papers in, a ranked and dated study plan out, with an AI model that runs on your own device.**

[**Live demo**](https://reet24-del.github.io/pyq-radar/) · [Demo video (2 min 40 s)](https://github.com/Reet24-del/pyq-radar/releases/download/v1.0.0/pyq-radar-demo.mp4) · [Source](https://github.com/Reet24-del/pyq-radar) · Built for [SLAY HACKS 2026](https://slayy-hacks.devpost.com/)

Every semester, students in India revise from PYQs (previous year question papers). The usual way is to flip through five years of PDFs and guess which topics matter. PYQ Radar does the tedious part: paste (or upload) the syllabus and the papers, and it maps every question to a syllabus topic, finds the questions that keep coming back, ranks topics by how much they are actually worth, and turns that into a day-by-day plan up to the exam date. The AI runs in the browser, so papers and notes never leave the device, there is no account, and it costs nothing to run.

![PYQ Radar walkthrough on a phone with the network switched off](docs/demo.gif)

*The GIF above was recorded with the browser set to offline: sample papers in, ranked topics, a fixed mapping, and a ticked-off plan.*

![Topic radar](screenshots/03-topic-radar.png)

## Try it in 30 seconds

Open the [live demo](https://reet24-del.github.io/pyq-radar/), click **Try it with sample papers**, then **Analyse**. The first run downloads the model (about 45 MB, saved on your device afterwards) and takes around 15 seconds; after that it is instant. It works on a phone, and once that first analysis is done it also works with no connection at all (see [Offline and installable](#offline-and-installable)).

## What it does

1. **Reads your input.** Paste text, or upload a .txt or text-based PDF. It parses a syllabus ("Unit 2: Process Management - Process concept, CPU scheduling (FCFS, SJF), Threads") into topics, and papers ("Q1. … [7]", "2) …", "(a) …", wrapped lines, "10 marks") into questions with marks. It shows how many topics and questions it found, so a bad paste is obvious before you analyse.
2. **Maps each question to a topic** with sentence embeddings (all-MiniLM-L6-v2) and cosine similarity. The unit name is added to each topic's text for context.
3. **Asks you when it's unsure.** A mapping with a low score, or a near-tie with the runner-up topic, goes to a *Check mappings* queue with the second guess marked. Your correction updates every view instantly.
4. **Finds repeated questions**: near-identical questions from different years that land on the same topic (for example, the page-replacement numerical asked in 2023, 2024 and 2025).
5. **Ranks topics**: marks asked × recency (each older year counts 0.85×) × a bonus for being asked in more distinct years. The top three are shown as "start here".
6. **Builds a plan** from today to the exam at your hours per day: highest-priority topics first, a 20-minute skim for never-asked topics, the last ~20% of days for revision, and timed practice on the final day. Tick sessions off as you go, download it as a Markdown checklist, add it to your calendar (.ics), or print it.
7. **Ask the papers**: semantic search ("numericals on page faults") across every question.

Your text is kept in this browser's local storage so a refresh does not lose it; "Clear all" removes it.

## AI implementation

| Part | What | Why |
|---|---|---|
| Model | [Xenova/all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2), fp16 ONNX (~45 MB) | Small, fast sentence-embedding model that runs well on a laptop or phone CPU |
| Runtime | [Transformers.js](https://github.com/huggingface/transformers.js) v3 (ONNX Runtime Web, WebAssembly) | Runs in the browser: no server, no API key, no cost, private by design |
| Topic mapping | Cosine similarity, top-1 with score and margin thresholds | Transparent: every mapping shows its score, and weak ones go to the student |
| Repeat detection | Pairwise similarity ≥ 0.70 across papers, same mapped topic, grouped with union-find | Catches rephrased repeats, not just copy-paste |
| Search | Embedding of the query vs. all questions | Finds questions by meaning, not keywords |

### Measured accuracy (honest numbers)

`npm run eval` runs the same model in Node on two sample sets, where each question has the topic it was written for. The matching thresholds were tuned on the Operating Systems set only. The Database Systems set was written afterwards and no threshold was changed after seeing its result, so it is a (small) held-out check.

| Sample | Questions | Top-1 correct | Marked confident | Confident and correct |
|---|---|---|---|---|
| Operating Systems (tuned on) | 36 | 32 (88.9%) | 31 | 31 |
| Database Systems (held out) | 32 | 30 (93.8%) | 31 | 30 |

On the held-out set one question ("normalise to 1NF, 2NF and 3NF") was confidently mapped to BCNF, and one ambiguous functional-dependency question was sent to review but wrong. So the review queue does not catch every error; it caught all 4 wrong mappings on the first set and 1 of 2 on the second.

Caveats: these are small samples (68 questions, two subjects), written for this demo rather than taken from real papers, by the same author who wrote the thresholds. Expect lower accuracy on real papers with noisy text or very short questions; the review queue exists for exactly that. Full output: [docs/eval-output.txt](docs/eval-output.txt).

### Responsible use

- **Private by default**: the papers and the plan stay in the browser. The only network requests are the app itself and the one-time download of the model weights from Hugging Face (the ONNX runtime is served from the app's own origin); none of your text is sent anywhere.
- **Human in the loop**: uncertain mappings are surfaced, never hidden; the student's correction always wins.
- **Explainable**: every topic's priority shows the years and marks behind it, every plan item says why it's there.
- **No generated content**: it never writes answers or invents questions, so it can't hallucinate exam content.
- **Not a prediction**: it ranks what was asked before. It cannot know what will be asked, and the plan says so.

## Run it

Requires Node 20+.

```bash
npm install
npm run dev        # http://localhost:5173, click "Try it with sample papers", then "Analyse"
npm test           # 43 unit tests: parsing, mapping, repeats, scoring, planning limits, search, calendar export, PDF line rebuilding, manifest and service-worker behaviour
npm run eval       # model accuracy on both samples (downloads the model once)
npm run build      # static site in dist/ (deployable to GitHub Pages, Netlify, Vercel)
npm run preview    # serve dist/ on http://localhost:4173
npm run smoke      # end-to-end test in headless Chrome against the preview (or URL=<live site>); needs Chrome
npm run offline    # proves the built app works with the network off (serves dist/ under /pyq-radar/, analyses, shuts the server down, goes offline, analyses again)
npm run a11y       # axe-core audit (WCAG 2.1 A/AA + best practices) of every view on desktop and phone, plus keyboard and live-region checks
```

The `smoke` script runs both samples through the real model, uploads a PDF, checks plan dates in a US timezone and checks that the phone layout does not scroll sideways. `npm run shots` regenerates the screenshots.

## Offline and installable

PYQ Radar is a progressive web app. Open it once, run one analysis, and everything it needs is saved on your device: the page and scripts, the ONNX runtime, and the model. The hero shows the state in plain words ("Saving the app for offline use…", "Run one analysis to save the AI model for offline use", "✓ Saved for offline use", "✈ You are offline: everything still works"). You can then install it from the browser menu ("Install app" / "Add to Home Screen") and use it in a hostel with no signal.

- **How**: a small service worker is generated at build time from the real build output ([tools/sw-plugin.ts](tools/sw-plugin.ts)); it caches the app and the ONNX runtime. The model files are kept by Transformers.js in the browser's Cache API. The ONNX runtime used to load from a CDN; it is now copied into the build and served from the app's own origin, which is what makes offline possible.
- **Verified, not assumed**: `npm run offline` loads the build under the GitHub Pages path, analyses a sample, shuts its own web server down *and* switches the browser offline, reloads, and analyses both samples again. It checks that the results are identical to the online ones, that the semantic search and the study plan work, and that the page does not even try to contact another site. Seven service-worker behaviours (precache, install failure rules, offline navigation, cache clean-up, which requests it ignores) are also unit-tested in a sandbox.
- **Limits**: tested in Chrome only. A browser can clear saved data when the device is low on storage; the app asks the browser to keep it (`storage.persist`) but cannot force it, which is why the status line re-checks. The first visit always needs a connection.

## Accessibility

- Audited with axe-core on every view (empty form, sample loaded, all five result tabs) at desktop and phone size; the check is part of `npm run a11y` and currently reports 0 violations. Before this pass it reported a missing `main` landmark and 51 low-contrast labels.
- Keyboard: skip link, visible focus ring, arrow keys move between result tabs, and after **Analyse** focus moves to the results heading so keyboard and screen-reader users land on the answer.
- Screen readers: a persistent polite live region announces the sample loading, the analysis result ("Analysis finished: 36 questions mapped to 26 topics. 5 need your check."), and each correction; progress is a real `progressbar`; errors use an assertive alert.
- Text contrast meets WCAG AA; there is a high-contrast mode (`prefers-contrast`), forced-colors support, reduced-motion support, and print styles for the plan.
- Honest limit: this is automated testing plus keyboard checks. I have not tested with a real screen reader (NVDA, VoiceOver, TalkBack), and axe cannot judge everything.

## Mobile

Built phone-first because that is where students revise: inputs are 16 px (no zoom-on-focus on iOS), touch targets are at least 44 px on touch screens, the **Analyse** button stays pinned at the bottom of the form, the result tabs scroll sideways with an edge fade, and the first screen shows the three steps in one row. `npm run smoke` fails if any view scrolls sideways at 390 px.

## Screenshots

| | |
|---|---|
| ![Input](screenshots/02-sample-loaded.png) | ![Check mappings](screenshots/04-check-mappings.png) |
| ![Repeated questions](screenshots/06-repeated-questions.png) | ![Study plan](screenshots/07-study-plan.png) |
| ![Ask the papers](screenshots/08-ask.png) | ![Mobile](screenshots/10-mobile-radar.png) |
| ![Offline on a phone](screenshots/12-mobile-offline-home.png) | ![Results offline](screenshots/13-mobile-offline-results.png) |

## Project layout

- `src/lib/parse.ts`: syllabus and paper parsers
- `src/lib/analyse.ts`: mapping, repeat detection, topic scoring, plan builder, search
- `src/lib/embedder.ts`: Transformers.js embedding pipeline (browser and Node)
- `src/lib/offline.ts`: where the ONNX runtime is served from, and the offline status shown in the hero
- `tools/sw-plugin.ts`: Vite plugin that generates the service worker and copies the ONNX runtime into the build
- `src/lib/files.ts`, `src/lib/ics.ts`, `src/lib/export.ts`: file and PDF reading, calendar and Markdown export
- `src/lib/sample.ts`, `src/lib/sample2.ts`: two sample syllabi with sample papers (written for the demo, not official papers)
- `src/App.tsx`: the React UI
- `scripts/`: accuracy evaluation, screenshot and GIF drivers, and the end-to-end checks (smoke, offline, accessibility)
- `test/`: unit tests (analysis, parsing, papers that share a name, planning limits, manifest and service worker)

## Limitations and next steps

- Text and text-based PDF only. Scanned papers and phone photos need OCR (Tesseract.js in the browser), which is the next step.
- One subject at a time; next: several subjects sharing one calendar.
- English only. MiniLM is English; a multilingual model would cover Hindi-medium papers.
- The model (about 45 MB) is downloaded on first use, so the first visit needs internet. After one analysis the app works offline.
- The plan assumes the exam date and hours you give it and does not re-plan if you fall behind.

## How it was built

Built for SLAY HACKS 2026 with AI coding assistance: the code, tests and sample data were written with an AI assistant and reviewed and run by the author. The demo video uses a free synthetic voice (edge-tts). The sample papers are written for this demo and are not official papers.

License: MIT.
