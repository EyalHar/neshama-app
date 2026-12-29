# The curated lists and their rules

Each list has a check script in `scripts/` (shared helpers in `scripts/lib/curated.mjs`). All checks: ids unique, book ids known, every verse exists in VerseText, every `match` is letters only and found in its verse (prefixes allowed on the first word).

## Idioms — `lib/idioms.ts` → `/idioms`
Check: `node scripts/check-idioms.mjs`
- `type`: `verbatim` (the verse's own words), `adapted` (shortened/reworded), `later` (built later on a biblical story; its wording isn't in the verse).
- `later: { source, sefariaRef }` only when the saying's wording was found in that text on Sefaria. Not found → leave it out.
- `meaning` (today) and `context` (in its verse) are one line each, in our own words, not copied from idiom dictionaries.
- `changed`: true when today's meaning differs from the original.

## Uplifting verses — `lib/uplifting.ts` → `/uplifting`
Check: `node scripts/check-uplifting.mjs`
- 7 moods (`MOODS`); the user chose a checked hand-made list over AI.
- `match` = the words shown bold; `note` = a short line in our own words.
- No verse twice. The verse of the day depends on the list length, so adding entries changes it.

## Names of God — `lib/divineNames.ts` → `/divine-names`
Check: `node scripts/check-divine-names.mjs` (prints each name's count to compare with the page)
- `name` in full with nikud (the user's choice); `match` letters only, found by `findMatch()` in each key verse (a verse's own `match` overrides the name's).
- `count`: Strong's numbers (`{ strongs: [...] }`, counted as distinct verses) or an exact phrase. The Name = H3068 + H3069 + H3071 (5,790 verses). Add a `note` when the lexeme also covers other gods.
- `seven`: only the seven names that may not be erased (Rambam, Yesodei HaTorah 6:2); the check expects exactly 7.
- Claims in `about` (אֱלוֹהַּ mostly in Job, יְהוָה צְבָאוֹת first in I Sam 1:3 and never in the Torah) are counted from the data.

## Prayers and songs — `lib/prayersSongs.ts` → `/prayers-songs`
Check: `node scripts/check-prayers-songs.mjs`
- Outside Psalms only (the psalms are read from the text by `readPsalmTitle()`, not curated).
- `kind`: שירה / תפילה / קינה / ברכה. `opening` (letters only) must be in the first verse; every verse of `from`–`to` must exist.
- `layout` only with a checked source (Megillah 16b, Rambam Hilchot Sefer Torah 8).

## Word shifts — `lib/wordShifts.ts` → `/word-shifts`
Check: `node scripts/check-word-shifts.mjs`
- Each entry is a Strong's number. Add a word only after reading its Strong's definition and its verses in the data, not from memory.
- `then` follows Strong's definition and the verses; `now` is today's everyday meaning.
- `ref` (optional) must hold a word of that Strong's number; without it the page shows the first occurrence.

## Names of Jerusalem — `lib/jerusalemNames.ts` → `/jerusalem-names`
Check: `node scripts/check-jerusalem-names.mjs`
- Names from the ~70 of Midrash Bamidbar Rabba 14:12, each verified in the data.
- `lemma`: a Strong's number of its own, all occurrences resolved live; `exclude` verses where the number means something else.
- `phrase`: a multi-word phrase found live by substring. `fixed`: listed citations only, for homographs (בשן) or phrases found only there; the check verifies the name's letters are in each cited verse (ה׳ = יהוה).

## Doublets — `lib/doublets.ts` → `/doublets` (hidden: `PUBLISHED = false`)
Check: `node scripts/check-doublets.mjs` (add `--sefaria` to also check each `quote` against its `sefariaRef`)
- Every cited `match` checked against VerseText (Gen 20:12 is written "בת אבי הוא").
- Every commentator's view read on Sefaria before it is summarized; `quote` verbatim.
- Tradition and academic criticism side by side (the user's choice): neutral, no verdicts, keep the caveat that the documentary hypothesis is disputed.
- `diffs[].cells` has one list per side, in the order of `sides`.

## The 13 middot — `lib/middot.ts` → `/middot`
Check: `node scripts/check-middot.mjs`
- 13 middot numbered 1–13, each with the baraita's wording and the Sifra's own example.
- Extra examples only from sources checked on Sefaria (Bereshit Rabbah 92:7, Pesachim 66a, Kiddushin 2a, Mishnah Bava Kamma 1:1…), each with `sefariaRef`.
- No LLM-suggested examples: Groq's citations and quotes did not match the sources in testing.
- Text from Sefaria is shown only from editions in `ALLOWED_LICENSES`.
