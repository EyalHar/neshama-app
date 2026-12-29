// Quick check while writing an entry: does the verse exist, and is the phrase in it (prefixes allowed
// on its first word)? Usage: node .claude/skills/curated-entry/check-verse.mjs <Book> <chapter> <verse> ["phrase"]
// A book with a space is quoted: "I Samuel".

import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const { verseText, holds, isBook, NIKUD } = await import(pathToFileURL(path.join(root, "scripts/lib/curated.mjs")).href);

const [book, chapter, verse, phrase] = process.argv.slice(2);
if (!book || !chapter || !verse) {
  console.log('usage: check-verse.mjs <Book> <chapter> <verse> ["phrase"]');
  process.exit(2);
}
if (!isBook(book)) {
  console.log(`unknown book "${book}" (use the English ids of TANAKH_BOOKS in lib/tanakh.ts)`);
  process.exit(1);
}
const text = verseText(book, Number(chapter), Number(verse));
if (text === null) {
  console.log(`${book} ${chapter}:${verse}: no such verse`);
  process.exit(1);
}
console.log(text);
if (phrase === undefined) process.exit(0);
if (NIKUD.test(phrase)) {
  console.log("the phrase has nikud: write it letters only");
  process.exit(1);
}
const ok = holds(text, phrase);
console.log(ok ? `found: "${phrase}"` : `NOT found: "${phrase}"`);
process.exit(ok ? 0 : 1);
