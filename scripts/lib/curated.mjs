// Shared helpers for the curated-list checks (scripts/check-*.mjs): read-only access to dev.db,
// the "phrase in verse, prefixes allowed on its first word" test, Strong's lookups, and reporting.

import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const load = (rel) => import(pathToFileURL(path.join(root, rel)).href);

const db = new DatabaseSync(path.join(root, "prisma/dev.db"), { readOnly: true });
const verseStmt = db.prepare("SELECT plainText FROM VerseText WHERE book = ? AND chapter = ? AND verse = ?");
const strongsStmt = db.prepare("SELECT number, lemmaHe FROM StrongsEntry WHERE number = ?");
const lemmaStmt = db.prepare("SELECT book, chapter, verse, lemma, morph FROM WordEntry WHERE lemma LIKE ?");
const allPlainStmt = db.prepare("SELECT book, chapter, verse, plainText FROM VerseText");

const { TANAKH_BOOKS } = await load("lib/tanakh.ts");
const BOOKS = new Set(TANAKH_BOOKS.map((b) => b.id));
export const isBook = (book) => BOOKS.has(book);

export const PREFIX = /^[ובכלמהש]{0,3}$/;
export const NIKUD = /[֑-ׇ]/;
export const filled = (v) => typeof v === "string" && v.trim() !== "";
export const ref = (book, chapter, verse) => `${book} ${chapter}:${verse}`;

export function verseText(book, chapter, verse) {
  return verseStmt.get(book, chapter, verse)?.plainText ?? null;
}

// The phrase's words appear in a row in the verse; the first word may carry up to 3 prefix letters
export function holds(plainText, match) {
  const words = plainText.split(" ");
  const m = match.trim().split(/\s+/);
  for (let i = 0; i + m.length <= words.length; i++) {
    const w = words[i];
    if (!w.endsWith(m[0]) || !PREFIX.test(w.slice(0, w.length - m[0].length))) continue;
    if (m.slice(1).every((x, k) => words[i + 1 + k] === x)) return true;
  }
  return false;
}

// Same as parseWord() in lib/wordStats.ts: the Strong's number of the word's main segment
function mainNumber(lemma) {
  const seg = lemma.split("/").find((s) => /^\d/.test(s.trim()));
  return seg ? seg.trim().match(/^\d+/)[0] : null;
}

export const strongsEntry = (num) => strongsStmt.get(`H${String(num).replace(/^H/, "")}`) ?? null;

// Distinct verses ("book c:v") holding a word whose main Strong's number is `num`
export function lemmaVerses(num) {
  const n = String(num).replace(/^H/, "");
  const out = new Set();
  for (const r of lemmaStmt.all(`%${n}%`)) if (mainNumber(r.lemma) === n) out.add(ref(r.book, r.chapter, r.verse));
  return out;
}

let allPlain = null;
// Number of verses holding the phrase anywhere in the Tanakh (prefixes allowed)
export function phraseCount(phrase) {
  allPlain ??= allPlainStmt.all();
  return allPlain.filter((r) => holds(r.plainText, phrase)).length;
}

// Collects problems for one entry; `finish` prints them and sets the exit code
export function reporter() {
  const problems = [];
  const seen = new Set();
  return {
    problems,
    entry(tag) {
      return (msg) => problems.push(`${tag}: ${msg}`);
    },
    unique(id, bad) {
      if (seen.has(id)) bad("duplicate id");
      seen.add(id);
    },
    // A verse exists and holds `match` (when given)
    verse(bad, v, match) {
      const where = ref(v.book, v.chapter, v.verse);
      if (!isBook(v.book)) return bad(`unknown book ${v.book}`);
      const text = verseText(v.book, v.chapter, v.verse);
      if (text === null) return bad(`${where}: no such verse`);
      if (match === undefined) return;
      if (!filled(match)) return bad(`${where}: empty match`);
      if (NIKUD.test(match)) return bad(`${where}: match has nikud`);
      if (!holds(text, match)) bad(`${where}: "${match}" not in "${text}"`);
    },
    finish(summary) {
      for (const p of problems) console.log(p);
      console.log(`${summary}, ${problems.length} problem(s)`);
      process.exit(problems.length ? 1 : 0);
    },
  };
}
