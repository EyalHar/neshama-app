// Checks lib/prayersSongs.ts against the data: `opening` is in the first verse (prefixes allowed on its
// first word), every verse of the range exists, the range runs forward, kinds and ids are valid.
// Run: node scripts/check-prayers-songs.mjs

import { load, reporter, filled, verseText } from "./lib/curated.mjs";

const { PRAYERS_SONGS } = await load("lib/prayersSongs.ts");
const KINDS = new Set(["שירה", "תפילה", "קינה", "ברכה"]);
const r = reporter();

for (const p of PRAYERS_SONGS) {
  const bad = r.entry(p.id || "(no id)");
  r.unique(p.id, bad);
  if (!filled(p.title)) bad("empty title"); // `who` may be empty: an anonymous speaker
  if (!KINDS.has(p.kind)) bad(`unknown kind ${p.kind}`);
  const [fc, fv] = p.from;
  const [tc, tv] = p.to;
  if (tc < fc || (tc === fc && tv < fv)) bad("range ends before it starts");
  r.verse(bad, { book: p.book, chapter: fc, verse: fv }, p.opening);
  r.verse(bad, { book: p.book, chapter: tc, verse: tv });
  // Every verse in between: walk each chapter until its last verse
  for (let c = fc; c <= tc; c++) {
    const last = c === tc ? tv : Infinity;
    for (let v = c === fc ? fv : 1; v <= last; v++) {
      if (verseText(p.book, c, v) !== null) continue;
      if (last !== Infinity) bad(`${p.book} ${c}:${v}: no such verse`);
      break;
    }
  }
}
r.finish(`${PRAYERS_SONGS.length} prayers and songs`);
