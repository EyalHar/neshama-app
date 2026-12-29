import { type LemmaWordRow, type StrongsMeta } from "@/lib/rootFamily";

// The meanings behind one typed root, for narrowing the root search: שבע is "to swear" (H7650),
// "seven" (H7651) and "to be sated" (H7646), each with the words derived from it.

export type RootWord = { id: string; lemmaHe: string; definition: string; count: number; forms: string[] };
export type RootSense = {
  key: string;
  kind: "sense" | "mixed" | "names";
  lemmaHe: string;
  definition: string;
  words: RootWord[];
};
// "only" keeps the chosen words, "without" drops them
export type SenseMode = "only" | "without";

const SAMPLE_FORMS = 3;

// OSHB adds a letter to a Strong's number that covers several homographs ("6030 b" answer,
// "6030 c" sing), so the letter is part of the id: "H6030b"
export function wordId(lemma: string): string | null {
  const m = lemma.match(/^(?:[a-z]\/)*(\d+) ?([a-z]?)/);
  return m ? `H${m[1]}${m[2]}` : null;
}

const numberOf = (id: string) => id.replace(/[a-z]$/, "");
const isName = (definition: string) => /^[^A-Za-z]*[A-Z]/.test(definition);
const withoutMeteg = (word: string) => word.replace(/\u05BD/g, "");

// Each number's sense is the searched entry it comes from. A searched entry heads its own sense
// when it is a root or comes from outside the family. Numbers that come from two senses (שָׁבוּעַ,
// from both "swear" and "seven") get null: Strong's doesn't decide, so neither do we.
function senseHeads(family: Map<string, StrongsMeta>): Map<string, string | null> {
  const heads = new Map<string, string | null>();
  const visiting = new Set<string>();

  function headOf(number: string): string | null {
    const known = heads.get(number);
    if (known !== undefined) return known;
    const meta = family.get(number);
    if (!meta || visiting.has(number)) return number;
    visiting.add(number);
    const parents = meta.isPrimitive ? [] : meta.derivedFrom.split(",").filter((p) => family.has(p));
    const parentHeads = new Set(parents.map(headOf));
    const head = parentHeads.size === 0 ? number : parentHeads.size === 1 ? [...parentHeads][0] : null;
    visiting.delete(number);
    heads.set(number, head);
    return head;
  }

  for (const number of family.keys()) headOf(number);
  return heads;
}

// `selected` words are listed even with no occurrences left, so they can always be switched off
export function buildRootSenses(rows: LemmaWordRow[], family: Map<string, StrongsMeta>, selected: Set<string>): RootSense[] {
  const formCounts = new Map<string, Map<string, number>>([...selected].map((id) => [id, new Map()]));
  for (const row of rows) {
    const id = wordId(row.lemma);
    if (!id) continue;
    if (!formCounts.has(id)) formCounts.set(id, new Map());
    const forms = formCounts.get(id)!;
    const form = withoutMeteg(row.word);
    forms.set(form, (forms.get(form) ?? 0) + 1);
  }

  const heads = senseHeads(family);
  const senses = new Map<string, RootSense>();
  for (const [id, forms] of formCounts) {
    const meta = family.get(numberOf(id));
    if (!meta) continue;
    const head = heads.get(meta.number) ?? null;
    const kind = isName(meta.definition) ? "names" : head ? "sense" : "mixed";
    const key = kind === "sense" ? head! : kind;
    if (!senses.has(key)) {
      const headMeta = kind === "sense" ? family.get(head!) : undefined;
      senses.set(key, { key, kind, lemmaHe: headMeta?.lemmaHe ?? "", definition: headMeta?.definition ?? "", words: [] });
    }
    senses.get(key)!.words.push({
      id,
      lemmaHe: meta.lemmaHe,
      definition: meta.definition.replace(/^\{|\}$/g, ""),
      count: [...forms.values()].reduce((a, b) => a + b, 0),
      forms: [...forms].sort((a, b) => b[1] - a[1]).slice(0, SAMPLE_FORMS).map(([form]) => form),
    });
  }

  const total = (s: RootSense) => s.words.reduce((sum, w) => sum + w.count, 0);
  const kindOrder = { sense: 0, mixed: 1, names: 2 };
  for (const s of senses.values()) s.words.sort((a, b) => b.count - a.count);
  return [...senses.values()].sort((a, b) => kindOrder[a.kind] - kindOrder[b.kind] || total(b) - total(a));
}
