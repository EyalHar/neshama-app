import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { scopeBookIds } from "@/lib/tanakh";
import { getVerseFilter, verseFilterPredicate } from "@/lib/favorites";
import {
  stripDiacritics,
  collectRootFamily,
  findLemmaEntries,
  fetchWordRows,
  fetchWordRowsByMorph,
  fetchStrongsMeta,
  groupByVerse,
  filterVerses,
  resolveVerseGroup,
  parseVerbForm,
  verbGlob,
  PAGE_SIZE,
  type LemmaWordRow,
  type WordRow,
} from "@/lib/rootFamily";
import { buildRootSenses, wordId } from "@/lib/rootSenses";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const root = stripDiacritics(searchParams.get("root")?.trim() ?? "");
  const stem = searchParams.get("stem")?.trim() || null;
  const form = parseVerbForm(searchParams.get("form"));
  const morphGlob = stem || form ? verbGlob(stem, form) : null;
  const scope = searchParams.get("scope") ?? "tanakh";
  const view = searchParams.get("view") === "etymological" ? "etymological" : "direct";
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1") || 1);
  // Words of the root family to keep or to drop (ids of lib/rootSenses.ts); both empty = no narrowing
  const wordIds = (param: string) =>
    new Set((searchParams.get(param) ?? "").split(",").filter((id) => /^H\d+[a-z]?$/.test(id)));
  const only = wordIds("only");
  const without = wordIds("without");
  const hasRoot = root.length >= 2;
  if (!hasRoot && !morphGlob) return NextResponse.json({ results: [] });

  const bookIds = scopeBookIds(scope);

  // The user's filters: only favorites, only verses not read yet
  const filter = await getVerseFilter(searchParams);
  if (filter === "signedOut") return NextResponse.json({ results: [], total: 0, pages: 1, page, pageSize: PAGE_SIZE, directTotal: 0, etymologicalTotal: 0 });
  const keep = await verseFilterPredicate(filter);

  // Binyan/form-only search: no root given, filter by the verb morph alone — no root family,
  // so no etymological view is possible.
  if (!hasRoot) {
    const wordRows = await fetchWordRowsByMorph(morphGlob!);
    const grouped = groupByVerse(wordRows, bookIds, new Set());
    const { map: verseMap, occurrences } = filterVerses(grouped.verseMap, grouped.occurrences, keep);
    const { results, total, pages } = await resolveVerseGroup(verseMap, page);
    return NextResponse.json({ results, total, occurrences, pages, page, pageSize: PAGE_SIZE, directTotal: total, etymologicalTotal: 0 });
  }

  // Step 1: find seed Strong's numbers by lemmaPlain match
  type LemmaRow = { number: string };
  const seedRows = await findLemmaEntries<LemmaRow>("number", root);

  // Fallback: old method via WordEntry.plain if Strong's not seeded — direct match only, no etymological expansion
  if (seedRows.length === 0) {
    type OldLemmaRow = { lemma: string };
    const lemmaRows = await prisma.$queryRawUnsafe<OldLemmaRow[]>(
      `SELECT DISTINCT lemma FROM "WordEntry" WHERE plain = ?`, root
    );
    if (lemmaRows.length === 0) {
      return NextResponse.json({ results: [], total: 0, pages: 1, page, pageSize: PAGE_SIZE, directTotal: 0, etymologicalTotal: 0 });
    }

    const nums = [...new Set(lemmaRows.map((r) => r.lemma.replace(/^[a-z/]+/, "").trim()).filter(Boolean))];
    const morphFilter = morphGlob ? ` AND morph GLOB ?` : "";
    const wordRows = await prisma.$queryRawUnsafe<WordRow[]>(
      `SELECT book, chapter, verse, word FROM "WordEntry" WHERE (${nums.map(() => `lemma LIKE ?`).join(" OR ")})${morphFilter}`,
      ...nums.map((n) => `%${n}`), ...(morphGlob ? [morphGlob] : [])
    );
    const grouped = groupByVerse(wordRows, bookIds, new Set());
    const { map: verseMap, occurrences } = filterVerses(grouped.verseMap, grouped.occurrences, keep);
    const { results, total, pages } = await resolveVerseGroup(verseMap, page);
    return NextResponse.json({ results, total, occurrences, pages, page, pageSize: PAGE_SIZE, directTotal: total, etymologicalTotal: 0 });
  }

  // Step 2: BFS to collect the full root family, keeping track of which numbers were directly
  // seeded by the search vs. reached only through the derivation-chain expansion
  const seedNumbers = seedRows.map((r) => r.number);
  const seedSet = new Set(seedNumbers);
  const family = await collectRootFamily(seedNumbers);
  const etymNumbers = family.filter((n) => !seedSet.has(n));

  // Step 3: fetch direct matches and etymologically-expanded matches separately
  const [directWordRows, etymWordRows, familyMeta] = await Promise.all([
    fetchWordRows(seedNumbers, morphGlob),
    fetchWordRows(etymNumbers, morphGlob),
    fetchStrongsMeta(family),
  ]);
  const familyRows = [...directWordRows, ...etymWordRows].filter(
    (w) => (!bookIds || bookIds.includes(w.book)) && (!keep || keep(`${w.book}|${w.chapter}|${w.verse}`))
  );
  const senses = buildRootSenses(familyRows, familyMeta, new Set([...only, ...without]));

  const directGrouped = groupByVerse(directWordRows, bookIds, new Set());
  // A verse that already appears among the direct matches stays there — etymological list only
  // holds verses reached exclusively through the expanded (non-seed) family
  const etymGrouped = groupByVerse(etymWordRows, bookIds, new Set(directGrouped.verseMap.keys()));

  const { map: directVerseMap, occurrences: directOccurrences } = filterVerses(directGrouped.verseMap, directGrouped.occurrences, keep);
  const { map: etymVerseMap, occurrences: etymOccurrences } = filterVerses(etymGrouped.verseMap, etymGrouped.occurrences, keep);

  // Chosen meanings cut across the direct/etymological split (שָׁבַע "swear" and שְׁבוּעָה "oath"),
  // so they come back as one list
  if (only.size > 0 || without.size > 0) {
    const isChosen = (w: LemmaWordRow) => {
      const id = wordId(w.lemma) ?? "";
      return (only.size === 0 || only.has(id)) && !without.has(id);
    };
    const chosen = groupByVerse(familyRows.filter(isChosen), null, new Set());
    const { results, total, pages } = await resolveVerseGroup(chosen.verseMap, page);
    return NextResponse.json({
      results,
      total,
      occurrences: chosen.occurrences,
      pages,
      page,
      pageSize: PAGE_SIZE,
      directTotal: directVerseMap.size,
      etymologicalTotal: etymVerseMap.size,
      senses,
    });
  }

  // Only resolve (fetch verse text + paginate) the view the client is currently displaying
  const activeMap = view === "etymological" ? etymVerseMap : directVerseMap;
  const activeOccurrences = view === "etymological" ? etymOccurrences : directOccurrences;
  const { results, total, pages } = await resolveVerseGroup(activeMap, page);

  return NextResponse.json({
    results,
    total,
    occurrences: activeOccurrences,
    pages,
    page,
    pageSize: PAGE_SIZE,
    directTotal: directVerseMap.size,
    etymologicalTotal: etymVerseMap.size,
    senses,
  });
}
