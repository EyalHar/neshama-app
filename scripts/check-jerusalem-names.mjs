// Checks lib/jerusalemNames.ts against the data: "lemma" names have a Strong's number that exists and
// occurs (and each excluded verse really holds it), "phrase" names occur somewhere, "fixed" citations
// exist and hold the name's letters (ה׳ = יהוה, prefixes allowed). Run: node scripts/check-jerusalem-names.mjs

import { load, reporter, filled, NIKUD, strongsEntry, lemmaVerses, phraseCount, ref } from "./lib/curated.mjs";

const { JERUSALEM_NAMES } = await load("lib/jerusalemNames.ts");
const r = reporter();
const SOURCES = new Set(["lemma", "phrase", "fixed"]);

// The display name as letters only, the way VerseText.plainText writes it
const letters = (name) =>
  name.replace(/ה[\u0591-\u05C7]*['׳]/g, "יהוה").replace(/[\u0591-\u05C7]/g, "").replace(/[־]/g, " ").replace(/\s+/g, " ").trim();

for (const n of JERUSALEM_NAMES) {
  const bad = r.entry(n.id || "(no id)");
  r.unique(n.id, bad);
  if (!filled(n.name)) bad("empty name");
  if (!SOURCES.has(n.source)) bad(`unknown source ${n.source}`);
  if (n.source === "lemma") {
    if (!strongsEntry(n.strongsNumber)) { bad(`H${n.strongsNumber}: not in StrongsEntry`); continue; }
    const verses = lemmaVerses(n.strongsNumber);
    if (verses.size === 0) bad(`H${n.strongsNumber}: no words in WordEntry`);
    for (const v of n.exclude ?? [])
      if (!verses.has(ref(v.book, v.chapter, v.verse))) bad(`exclude ${ref(v.book, v.chapter, v.verse)}: holds no word of H${n.strongsNumber}`);
  } else if (n.source === "phrase") {
    if (!filled(n.phrase) || NIKUD.test(n.phrase)) bad("phrase must be letters only");
    else if (phraseCount(n.phrase) === 0) bad(`phrase "${n.phrase}" occurs nowhere`);
  } else if (n.source === "fixed") {
    if (!n.citations?.length) bad("no citations");
    for (const v of n.citations ?? []) r.verse(bad, v, letters(n.name));
  }
}
r.finish(`${JERUSALEM_NAMES.length} names`);
