// Checks lib/middot.ts against the data: 13 middot numbered 1-13, ids unique, every example verse
// exists and holds its `match` (prefixes allowed on the first word), every example names its source
// and Sefaria ref. Run: node scripts/check-middot.mjs

import { load, reporter, filled } from "./lib/curated.mjs";

const { MIDDOT } = await load("lib/middot.ts");
const r = reporter();

const numbers = MIDDOT.map((m) => m.n).sort((a, b) => a - b).join(",");
if (numbers !== Array.from({ length: 13 }, (_, i) => i + 1).join(",")) r.problems.push(`middot numbered ${numbers}, expected 1-13`);

let verses = 0;
for (const m of MIDDOT) {
  const bad = r.entry(m.id || `(middah ${m.n})`);
  r.unique(m.id, bad);
  for (const f of ["name", "baraita", "explain"]) if (!filled(m[f])) bad(`empty ${f}`);
  if (!m.search?.length || !m.search.every(filled)) bad("empty search wording");
  if (!m.examples?.length) bad("no example from the baraita");
  for (const ex of [...(m.examples ?? []), ...(m.more ?? [])]) {
    const exBad = (msg) => bad(`${ex.title}: ${msg}`);
    for (const f of ["title", "source", "sefariaRef", "explain"]) if (!filled(ex[f])) exBad(`empty ${f}`);
    for (const v of ex.verses ?? []) {
      verses++;
      r.verse(exBad, v, v.match);
    }
  }
}
r.finish(`${MIDDOT.length} middot, ${verses} verses`);
