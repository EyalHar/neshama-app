// Checks lib/doublets.ts against the data: every side's range exists, every cited verse exists and holds
// its `match` (prefixes allowed on the first word; a cell may cite a verse outside its side's range, as
// the flood's length), each diff has one cell list per side, views are well formed (a quote needs its
// Sefaria ref).
// With --sefaria, also fetches each view's sefariaRef from Sefaria and checks that its `quote` is in it
// (compared as letters only). Run: node scripts/check-doublets.mjs [--sefaria]

import { load, reporter, filled, verseText, ref } from "./lib/curated.mjs";

const { DOUBLETS, VIEW_KINDS } = await load("lib/doublets.ts");
const kinds = new Set(VIEW_KINDS.map((k) => k.kind));
const withSefaria = process.argv.includes("--sefaria");
const r = reporter();

const pos = (c, v) => c * 1000 + v;
const lettersOnly = (s) => s.replace(/<[^>]+>/g, " ").replace(/[^\u05D0-\u05EA]+/g, "");

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// The ref's Hebrew text, or null if Sefaria has none; throws if Sefaria keeps refusing (429 = rate limit)
async function sefariaText(tref) {
  let res;
  for (let wait = 2000; ; wait *= 2) {
    await sleep(500);
    res = await fetch(`https://www.sefaria.org/api/v3/texts/${encodeURIComponent(tref)}?version=hebrew`);
    if (res.status !== 429 && res.status < 500) break;
    if (wait > 30000) throw new Error(`Sefaria answered ${res.status}`);
    await sleep(wait);
  }
  if (!res.ok) return null;
  const data = await res.json();
  const flat = (t) => (Array.isArray(t) ? t.map(flat).join(" ") : String(t ?? ""));
  return (data.versions ?? []).map((v) => flat(v.text)).join(" ");
}

let quotes = 0;
for (const d of DOUBLETS) {
  const bad = r.entry(d.id || "(no id)");
  r.unique(d.id, bad);
  for (const f of ["title", "question"]) if (!filled(d[f])) bad(`empty ${f}`);
  for (const s of d.sides) {
    const { book, from, to } = s.range;
    if (pos(...to) < pos(...from)) bad(`${s.label}: range ends before it starts`);
    if (verseText(book, ...from) === null) bad(`${s.label}: no verse ${ref(book, ...from)}`);
    if (verseText(book, ...to) === null) bad(`${s.label}: no verse ${ref(book, ...to)}`);
  }
  for (const diff of d.diffs) {
    if (diff.cells.length !== d.sides.length) bad(`"${diff.aspect}": ${diff.cells.length} cells for ${d.sides.length} sides`);
    for (const c of diff.cells.flat()) r.verse(bad, c, c.match);
  }
  for (const v of d.views) {
    const vBad = (msg) => bad(`view of ${v.who}: ${msg}`);
    if (!kinds.has(v.kind)) vBad(`unknown kind ${v.kind}`);
    for (const f of ["who", "text"]) if (!filled(v[f])) vBad(`empty ${f}`);
    if (v.quote && !v.sefariaRef) vBad("quote without sefariaRef");
    if (withSefaria && v.quote && v.sefariaRef) {
      quotes++;
      let text;
      try {
        text = await sefariaText(v.sefariaRef);
      } catch (e) {
        vBad(`could not check on Sefaria (${e.message}), try again later`);
        continue;
      }
      if (text === null) vBad(`Sefaria has no text for "${v.sefariaRef}"`);
      else if (!lettersOnly(text).includes(lettersOnly(v.quote))) vBad(`quote not found in ${v.sefariaRef}: "${v.quote}"`);
    }
  }
}
r.finish(`${DOUBLETS.length} doublets${withSefaria ? `, ${quotes} quotes checked on Sefaria` : ""}`);
