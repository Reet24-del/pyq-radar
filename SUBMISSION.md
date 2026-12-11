# Devpost submission: PYQ Radar (SLAY HACKS 2026)

Paste each block into the matching Devpost field, in this order. Blocks marked **[YOU]** need something only the submitter has.

- Contest: https://slayy-hacks.devpost.com/ (deadline on the Devpost page: Dec 25, 2026, 5:00 PM EST = Fri 26 Dec 2026, 3:30 AM IST. The overview text still says Dec 7, so submit as early as possible.)
- The rules ask for: project name and overview, problem and solution, AI implementation, working demo link, screenshots, source repository, a demo video of about 2 to 4 minutes, and accurate team information. Ours: video 2 min 40 s.
- Judging (100 points): Innovation and Creativity 30, Technical Execution and Complexity 30, Design and User Experience 20, Presentation and Impact 20.

---

## 1. Project name
PYQ Radar

## 2. Elevator pitch / tagline (56 characters; Devpost allows 60)
Past exam papers in, a dated study plan out. Private AI.

## 3. About the project (the story; paste as Markdown)

### Project overview
PYQ Radar turns a syllabus and a stack of previous-year question papers (PYQs) into a ranked, dated study plan. A sentence-embedding model runs inside the browser, maps every question to a syllabus topic, spots questions that repeat across years, ranks topics by marks, recency and spread, and builds a day-by-day plan up to the exam date. Questions it is unsure about go to the student to confirm. Nothing is uploaded: there is no server, no account and no paid API.

### Problem and solution
**Problem.** In Indian universities, previous-year papers are the main revision tool, especially in the last two weeks before semester exams. Students flip through years of PDFs and guess which topics matter. It takes hours, it is unreliable, and it is usually done in a panic.

**Who it is for.** College students preparing for theory exams with a fixed syllabus and past papers: B.Tech, B.Sc, diploma and similar.

**How it helps.** In under a minute the student sees which topics were asked in which years and for how many marks, which questions are near-repeats, and a realistic plan that fits their hours per day, with the highest-yield topics first and revision days at the end. The plan can be ticked off in the app, saved as a Markdown checklist, added to a calendar (.ics) or printed.

### AI implementation
- **Model:** all-MiniLM-L6-v2 (Xenova ONNX build, fp16, about 45 MB), a sentence-embedding model.
- **Runtime:** Transformers.js v3 on ONNX Runtime Web (WebAssembly), entirely in the browser. No server, no API key and no paid service. The only network requests are the app itself and the one-time download of the model from Hugging Face (the ONNX runtime is served from the app's own origin, so after one analysis the whole app works with no connection); the student's text is never sent anywhere.
- **Topic mapping:** cosine similarity between each question and each topic (topic text plus its unit name). Each mapping keeps its score and the runner-up. Low scores or near-ties go to a review queue.
- **Repeat detection:** pairwise similarity of at least 0.70 across different papers on the same mapped topic, grouped with union-find.
- **Semantic search** over all questions ("numericals on page faults").
- **Measured** (`npm run eval`): on the Operating Systems sample, 32 of 36 questions (88.9%) went to the right topic; the matching thresholds were tuned on this set. On a Database Systems sample written afterwards and never used for tuning, 30 of 32 (93.8%). Across both, 61 of 62 confident mappings were right; the review queue caught 5 of the 6 wrong ones. These are small samples that I wrote myself, so accuracy on real papers will probably be lower. That is why the student always has the last word.
- **Responsible AI:** private by design (on-device); human in the loop (the student's corrections always win); explainable (every priority shows the years and marks behind it); no generated answers, so no hallucinated exam content; the app says plainly that it ranks what was asked before and cannot predict a paper.

### Working demo
- Live app: https://reet24-del.github.io/pyq-radar/ . Click "Try it with sample papers", then "Analyse". The first run downloads the model (about 45 MB, saved on the device afterwards) and takes about 15 seconds. It works on a phone, installs like an app, and after one analysis works with no connection at all (tested with the network off).
- Video: see the video field below.
- Source: https://github.com/Reet24-del/pyq-radar (MIT licence, README with setup, 43 unit tests, an end-to-end smoke test, an offline test and an axe-core accessibility audit).

### How we built it
React 19, TypeScript and Vite. Parsing, mapping, scoring, planning and the calendar export are pure TypeScript functions covered by 43 unit tests (Vitest, using a deterministic fake embedder). The same embedding code runs in Node for the accuracy evaluation and in the browser for the app. PDF text is read in the browser with pdf.js. A Puppeteer smoke test drives the real app in headless Chrome against the live site: both samples through the real model, a PDF upload, plan dates in a US timezone, and the phone layout. An offline test serves the production build, analyses a sample, shuts the server down, switches the browser offline, reloads and analyses again; an axe-core audit checks every view on desktop and phone. GitHub Actions tests, builds and deploys the site to GitHub Pages and runs the browser checks.

This project was built with AI coding assistance: the code, tests and sample data were written with an AI assistant and then run and checked. The demo video uses a free synthetic voice-over (edge-tts). The sample syllabi and papers are written for this demo; they are not official university papers.

### Challenges we ran into
- **Quantised weights gave wrong results.** With the 8-bit build in my setup, most questions mapped to unrelated topics with high scores. I compared q8, fp16 and fp32 on the labelled sample; fp16 gave the same results as fp32 at half the download, so the app uses fp16 with an fp32 fallback. I also found that running the same model session concurrently corrupts vectors, so embedding runs in sequential batches.
- **Near-ties between neighbouring topics.** "Four necessary conditions for deadlock" sits between *deadlock characterization* and *deadlock avoidance*. Rather than hide that, the app shows the score margin and asks the student.
- **Messy paper formats:** Q1./1)/(a)/(ii) numbering, wrapped lines, marks written as [7], (5 marks) or "10 marks", "Section A / Attempt all" boilerplate, and text rebuilt from PDF fragments.
- **Dates:** converting the exam date with toISOString shifted it a day back in India, and showing plan dates in a US browser shifted them the other way. The app now uses plain calendar dates and a test checks it in a New York timezone.
- **"Works offline" was not true at first.** The README said the app works offline after the first download, but a test showed the ONNX runtime still loaded from a CDN and nothing saved the page. I now serve the runtime from the app's own origin, generate a service worker from the build output, and test it by shutting the server down and going offline. That test also exposed a cache bug (a server's Vary: Origin header made saved files miss), which is fixed.
- **Two papers with the same name hid repeated questions.** Question ids and the "different paper" check used the paper name, so two files both called "Endsem" shared ids. Papers now get unique labels, with tests (including Hindi names).
- **A second sample caught a blind spot.** My own syllabus line "First, second and third normal form" was split at the commas into two topics. Syllabus topics containing commas should go in brackets, and the app shows how many topics it found so this is visible.

### Accomplishments that we're proud of
A useful AI tool that costs nothing to run, needs no account and keeps every student's papers private, with accuracy measured on a held-out set, honest limits, and a flagged-for-review path for the model's doubtful answers. It is live, works on a phone, installs like an app, keeps working with no connection after one analysis, passes an automated accessibility audit (axe-core, 0 violations on every view), and has automated checks against the live site.

### What we learned
Small on-device models are good enough for a real task when the product is designed around their uncertainty instead of pretending they are always right. Testing on a second, unseen subject was more useful than polishing the first.

### What's next
Photo and scanned-PDF input with in-browser OCR, multilingual papers (Hindi-medium), several subjects on one calendar, and sharing anonymised topic statistics across a class. Validation with real papers and real students, which this entry has not had.

## 4. Built with (tags)
react, typescript, vite, transformers.js, onnx-runtime-web, all-minilm-l6-v2, pdf.js, service-worker, pwa, axe-core, vitest, puppeteer, github-pages, github-actions

## 5. "Try it out" links
- Source code: https://github.com/Reet24-del/pyq-radar
- Live demo: https://reet24-del.github.io/pyq-radar/
- Demo video file, also on the GitHub release: https://github.com/Reet24-del/pyq-radar/releases/download/v1.0.0/pyq-radar-demo.mp4

## 6. Video demo link (Devpost wants a YouTube, Vimeo or similar link) **[YOU]**
Upload demo/pyq-radar-demo.mp4 (2 min 40 s, with captions in demo/pyq-radar-demo.srt) as a public video, then paste its link here: <YOUTUBE LINK HERE>
(Fallback if YouTube is not possible: the release link above opens without a login.)

## 7. Image gallery
Upload these, in this order: docs/demo.gif, screenshots/03-topic-radar, 04-check-mappings, 06-repeated-questions, 07-study-plan, 08-ask, 10-mobile-radar, 12-mobile-offline-home, 13-mobile-offline-results (all regenerated on 11 Dec 2026 from the current app). Optional thumbnail: public/og.png.

## 8. Team and eligibility **[YOU]**
- Team members: Reet Singh (solo). Only you can add yourself on Devpost and confirm the eligibility and rules checkboxes (student, age of majority, country).
- Best Beginner Hack ($500) is only for first-time hackathon participants, so do not claim it.
