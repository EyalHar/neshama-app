---
name: curated-entry
description: Use when adding, editing or removing an entry in one of the Neshama app's hand-made lists — idioms/sayings (ניבים, פתגמים, lib/idioms.ts), uplifting verses (פסוקים מעודדים, lib/uplifting.ts), names of God (שמות ה׳, lib/divineNames.ts), prayers and songs (תפילות ושירות, lib/prayersSongs.ts), word shifts (גלגולי מילים, lib/wordShifts.ts), names of Jerusalem (שמות ירושלים, lib/jerusalemNames.ts), doublets (סיפורים כפולים, lib/doublets.ts) or the 13 middot (י״ג מידות, lib/middot.ts) — and when writing any claim about the text (a verse ref, a count, "first"/"only", a commentator's view) into one of them.
---

# Curated entry: every claim checked against the data

These lists show claims about the Tanakh. A wrong verse, a quote that is almost right or a guessed count is false information on the site. **Nothing in an entry is written from memory**: verses, wording, counts and sources are all checked.

## Process

1. **Find the list and read its rules** in [lists.md](lists.md): fields, rules of its own, its check script. Read the list's file too: match the style of the entries already there.

2. **Check every verse against VerseText** while writing, not only at the end:
   ```
   node .claude/skills/curated-entry/check-verse.mjs Genesis 1 2 "תהו ובהו"
   ```
   It prints the verse's letters and whether the phrase is in it. `match` is letters only (no nikud), words in a row; only the first word may carry prefixes (ובכלמהש, up to 3). Book ids are English, as in `TANAKH_BOOKS` (`lib/tanakh.ts`).

3. **Count every number from dev.db.** Any "appears N times", "mostly in Job", "first in…", "never in the Torah" is counted with a query (WordEntry by Strong's number via the `parseWord()` rule, or VerseText for a phrase). The Name is counted by its letters (see `NAME_VARIANTS` in `lib/frequencies.ts`). Say in the explanation what was counted (verses or words).

4. **Read every outside source on Sefaria before citing it.** A commentator, midrash, Talmud passage or the first appearance of a later saying: fetch the text from Sefaria's API, read it, keep the exact ref (`sefariaRef`). A `quote` is copied verbatim. If the source isn't found, leave the field out rather than guess (״לא דובים ולא יער״ has no `later`).

5. **Write in our own words.** Explanations, notes and meanings are written fresh: not copied from idiom dictionaries, websites or modern copyrighted commentaries (Steinsaltz, Kehot…). No LLM-suggested examples or citations (they did not match the sources in testing).

6. **Run the list's check** and fix every problem it reports:
   ```
   node scripts/check-<list>.mjs
   ```
   Report the result to the user as it is, including failures. `node scripts/check-curated.mjs` runs all of them.

7. **Update the counts in the docs.** If PROJECT.md or the list's page states how many entries there are ("127 sayings", "78 verses", "33 names"), update the number.

## Don't

- Don't widen a list's inclusion rules or add a category without the user: the rules in lists.md are the user's decisions.
- Don't publish a hidden list (`/doublets` stays `PUBLISHED = false` until the user asks).
- Lists built by a script (synonyms, who-said, timeline, parallels…) are not covered here: change the build script and rebuild the snapshot instead.
