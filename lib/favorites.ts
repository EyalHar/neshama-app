import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

// Resolves the current session to a DB user id, or null if not signed in.
export async function getCurrentUserId(): Promise<string | null> {
  const session = await auth();
  if (!session?.user?.email) return null;
  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  return user?.id ?? null;
}

// Set of "book|chapter|verse" keys for every verse the user has favorited —
// used to filter search results down to favorites-only.
export async function getFavoriteVerseKeySet(userId: string): Promise<Set<string>> {
  const rows = await prisma.favoriteVerse.findMany({
    where: { userId },
    select: { book: true, chapter: true, verse: true },
  });
  return new Set(rows.map((r) => `${r.book}|${r.chapter}|${r.verse}`));
}

// The search pages' personal filters (`favoritesOnly=1`, `unreadOnly=1`). Unread = no ReadVerse row
// and its chapter not marked complete. "signedOut" when a filter is asked for without a user: the
// routes then answer with no results rather than an error.
export type VerseFilter = { userId: string; favorites: boolean; unread: boolean };

export async function getVerseFilter(params: URLSearchParams): Promise<VerseFilter | null | "signedOut"> {
  const favorites = params.get("favoritesOnly") === "1";
  const unread = params.get("unreadOnly") === "1";
  if (!favorites && !unread) return null;
  const userId = await getCurrentUserId();
  return userId ? { userId, favorites, unread } : "signedOut";
}

// SQL conditions on "VerseText" rows
export function verseFilterSql(f: VerseFilter | null): { clause: string; args: string[] } {
  if (!f) return { clause: "", args: [] };
  const same = (alias: string) => `${alias}.userId = ? AND ${alias}.book = "VerseText".book AND ${alias}.chapter = "VerseText".chapter`;
  const parts: string[] = [];
  const args: string[] = [];
  if (f.favorites) {
    parts.push(`AND EXISTS (SELECT 1 FROM "FavoriteVerse" fv WHERE ${same("fv")} AND fv.verse = "VerseText".verse)`);
    args.push(f.userId);
  }
  if (f.unread) {
    parts.push(`AND NOT EXISTS (SELECT 1 FROM "ReadVerse" rv WHERE ${same("rv")} AND rv.verse = "VerseText".verse)`);
    parts.push(`AND NOT EXISTS (SELECT 1 FROM "CompletedChapter" cc WHERE ${same("cc")})`);
    args.push(f.userId, f.userId);
  }
  return { clause: parts.join(" "), args };
}

// A predicate on "book|chapter|verse" keys, for routes that filter in memory
export async function verseFilterPredicate(f: VerseFilter | null): Promise<((key: string) => boolean) | null> {
  if (!f) return null;
  const favorites = f.favorites ? await getFavoriteVerseKeySet(f.userId) : null;
  let read: Set<string> | null = null;
  let done: Set<string> | null = null;
  if (f.unread) {
    const [rows, chapters] = await Promise.all([
      prisma.readVerse.findMany({ where: { userId: f.userId }, select: { book: true, chapter: true, verse: true } }),
      prisma.completedChapter.findMany({ where: { userId: f.userId }, select: { book: true, chapter: true } }),
    ]);
    read = new Set(rows.map((r) => `${r.book}|${r.chapter}|${r.verse}`));
    done = new Set(chapters.map((c) => `${c.book}|${c.chapter}`));
  }
  return (key) => {
    if (favorites && !favorites.has(key)) return false;
    if (read && (read.has(key) || done!.has(key.slice(0, key.lastIndexOf("|"))))) return false;
    return true;
  };
}
