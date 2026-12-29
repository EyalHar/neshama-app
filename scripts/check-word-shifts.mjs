// Checks lib/wordShifts.ts against the data: each Strong's number exists and occurs in the Tanakh, no
// number is listed twice, and a given `ref` holds a word of that number (else the page would silently
// fall back to the first occurrence). Run: node scripts/check-word-shifts.mjs

import { load, reporter, filled, strongsEntry, lemmaVerses, ref, isBook } from "./lib/curated.mjs";

const { WORD_SHIFTS } = await load("lib/wordShifts.ts");
const r = reporter();

for (const w of WORD_SHIFTS) {
  const bad = r.entry(w.strongs || "(no strongs)");
  r.unique(w.strongs, bad);
  if (!/^H\d+$/.test(w.strongs ?? "")) bad("strongs must look like H1234");
  for (const f of ["then", "now"]) if (!filled(w[f])) bad(`empty ${f}`);
  const entry = strongsEntry(w.strongs);
  if (!entry) { bad("not in StrongsEntry"); continue; }
  const verses = lemmaVerses(w.strongs);
  if (verses.size === 0) bad(`${entry.lemmaHe}: no words in WordEntry`);
  if (w.ref) {
    const [book, chapter, verse] = w.ref;
    if (!isBook(book)) bad(`unknown book ${book}`);
    else if (!verses.has(ref(book, chapter, verse))) bad(`${ref(book, chapter, verse)} has no word of ${w.strongs} (${entry.lemmaHe})`);
  }
}
r.finish(`${WORD_SHIFTS.length} word shifts`);
