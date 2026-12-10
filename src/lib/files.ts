/** Reading a syllabus or a past paper from a file the student picked. Everything happens in the browser. */

export interface PdfItem { str: string; x: number; y: number }

/** Rebuild text lines from positioned PDF text fragments: same baseline (within a tolerance) = same line, left to right. */
export function itemsToLines(items: PdfItem[], tolerance = 3): string[] {
  const rows: { y: number; parts: PdfItem[] }[] = [];
  for (const it of [...items].filter(i => i.str.trim()).sort((a, b) => b.y - a.y)) {
    const row = rows.find(r => Math.abs(r.y - it.y) <= tolerance);
    if (row) row.parts.push(it); else rows.push({ y: it.y, parts: [it] });
  }
  return rows.map(r => r.parts.sort((a, b) => a.x - b.x).map(p => p.str.trim()).join(" ").replace(/\s+/g, " ").trim());
}

/** Guess a four-digit exam year from a file name such as "OS-2023-endsem.pdf". */
export function guessYear(name: string): number | null {
  const m = /(?:^|[^0-9])((?:19|20)\d\d)(?![0-9])/.exec(name);
  return m ? Number(m[1]) : null;
}

async function pdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const content = await (await doc.getPage(p)).getTextContent();
    const items = content.items.filter((i: any) => typeof i.str === "string").map((i: any) => ({ str: i.str as string, x: i.transform[4] as number, y: i.transform[5] as number }));
    pages.push(itemsToLines(items).join("\n"));
  }
  return pages.join("\n");
}

/** Text from a .txt/.md file or a text-based PDF. Scanned PDFs and photos need OCR, which is not built yet. */
export async function readTextFile(file: File): Promise<string> {
  if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
    const text = await pdfText(file);
    if (text.replace(/\s/g, "").length < 20) throw new Error("This PDF has no selectable text (it looks scanned). Paste the text instead; photo and scan input is on the roadmap.");
    return text;
  }
  if (/^image\//.test(file.type)) throw new Error("Photos need OCR, which is not built yet. Paste the text instead.");
  return await file.text();
}
