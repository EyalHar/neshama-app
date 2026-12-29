// Checks lib/divineNames.ts against the data: every key verse exists and holds its `match` (the verse's
// own or the name's; prefixes allowed on the first word), every Strong's number in `count` exists and
// occurs, every counted phrase occurs, ids are unique, exactly seven names are marked `seven`.
// Prints each name's count, to compare with the page. Run: node scripts/check-divine-names.mjs

import { load, reporter, filled, NIKUD, strongsEntry, lemmaVerses, phraseCount } from "./lib/curated.mjs";

const { DIVINE_NAMES, DIVINE_NAME_GROUPS } = await load("lib/divineNames.ts");
const groups = new Set(DIVINE_NAME_GROUPS.map((g) => g.id));
const r = reporter();

for (const n of DIVINE_NAMES) {
  const bad = r.entry(n.id || "(no id)");
  r.unique(n.id, bad);
  if (!groups.has(n.group)) bad(`unknown group ${n.group}`);
  if (!filled(n.about)) bad("empty about");
  if (!NIKUD.test(n.name)) bad("name has no nikud (the user chose full forms with nikud)");
  if (!filled(n.match) || NIKUD.test(n.match)) bad("match must be letters only");
  if (!n.verses?.length) bad("no key verses");
  for (const v of n.verses ?? []) r.verse(bad, v, v.match ?? n.match);

  let total = null;
  if (n.count && "strongs" in n.count) {
    const verses = new Set();
    for (const s of n.count.strongs) {
      if (!strongsEntry(s)) bad(`${s}: not in StrongsEntry`);
      const found = lemmaVerses(s);
      if (found.size === 0) bad(`${s}: no words in WordEntry`);
      found.forEach((x) => verses.add(x));
    }
    total = verses.size;
  } else if (n.count && "phrase" in n.count) {
    total = phraseCount(n.count.phrase);
    if (total === 0) bad(`phrase "${n.count.phrase}" occurs nowhere`);
  }
  console.log(`${n.id}: ${total ?? "-"}`);
}

const seven = DIVINE_NAMES.filter((n) => n.seven).length;
if (seven !== 7) r.problems.push(`${seven} names marked seven, expected 7`);
r.finish(`${DIVINE_NAMES.length} names`);
