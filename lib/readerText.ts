// How the reader shows a verse: the full Masoretic text, nikud without the accents, nikud with
// punctuation derived from the accents, or letters only as in a Torah scroll. Every view is the
// same text with characters dropped or added, so `map` carries any offset (special letters,
// version notes, mitzvah words) from the full text into the shown one. Client-safe.

import { usesProseAccents } from "./taamim";

export type TextView = "full" | "nikud" | "punct" | "scroll";

export const TEXT_VIEWS: { id: TextView; label: string; title: string }[] = [
  { id: "full", label: "טעמים", title: "ניקוד וטעמי המקרא, כפי שהם בכתר ארם צובא" },
  { id: "nikud", label: "ניקוד", title: "ניקוד בלבד, בלי טעמי המקרא" },
  { id: "punct", label: "פיסוק", title: "ניקוד עם פסיקים ונקודות, שנגזרו מהטעמים המפסיקים" },
  { id: "scroll", label: "ספר תורה", title: "אותיות בלבד בכתב סת״ם, הכתיב, ופרשות פתוחות וסתומות כמו בספר תורה" },
];
export const parseTextView = (v: string | null): TextView => TEXT_VIEWS.find((o) => o.id === v)?.id ?? "full";

const ACCENT = /[֑-ֽ֯]/; // ta'amim and meteg
const POINT = /[֑-׃ׇ͏]/; // every mark but the dots over letters (U+05C4/5), which a scroll keeps
const PASEQ = "׀";
const MAQAF = "־";
const SOF_PASUQ = "׃";

export type ShownText = { text: string; map: number[] }; // map[i]: where the full text's offset i lands

// Rebuilds `text` character by character: `put(ch, i)` returns what to emit for it ("" drops it),
// and `after` adds text after the character at an offset
function rebuild(text: string, put: (ch: string, i: number) => string, after: Map<number, string> = new Map()): ShownText {
  let out = "";
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    map.push(out.length);
    out += put(text[i], i);
    const extra = after.get(i);
    if (extra) out += extra;
  }
  map.push(out.length);
  return { text: out, map };
}

// Paseq (׀) stands between words with a space on each side; it goes with the space before it
const isPaseqSpace = (text: string, i: number) => text[i] === " " && text[i + 1] === PASEQ;

// Where a comma goes, by the disjunctive accents. Prose: אתנחתא, and the second-rank dividers
// (סגולתא, זקף, שלשלת with paseq; not טפחא, which comes just before the verse's main stops) when
// the clause they close has at least three words. Poetry (טעמי אמ״ת): אתנחתא and עולה ויורד.
function commaOffsets(text: string, prose: boolean): Map<number, string> {
  const commas = new Map<number, string>();
  const words = [...text.matchAll(/[^\s׀]+/g)];
  let clause = 0;
  words.forEach((w, wi) => {
    clause += 1;
    if (wi === words.length - 1) return;
    const marks = w[0];
    const paseqAfter = text.slice(w.index + marks.length).trimStart().startsWith(PASEQ);
    const major = marks.includes("֑") || (!prose && marks.includes("֫"));
    const minor = prose && (/[֒֔֕]/.test(marks) || (marks.includes("֓") && paseqAfter));
    if ((major && clause >= 2) || (minor && clause >= 3)) {
      commas.set(w.index + marks.length - 1, ",");
      clause = 0;
    }
  });
  return commas;
}

export function shownText(text: string, view: TextView, ref: { book: string; chapter: number; verse: number }): ShownText {
  if (view === "full") return { text, map: Array.from({ length: text.length + 1 }, (_, i) => i) };
  if (view === "scroll") {
    return rebuild(text, (ch, i) =>
      ch === MAQAF ? " " : POINT.test(ch) || ch === PASEQ || isPaseqSpace(text, i) ? "" : ch
    );
  }
  const commas = view === "punct" ? commaOffsets(text, usesProseAccents(ref.book, ref.chapter, ref.verse)) : undefined;
  return rebuild(
    text,
    (ch, i) =>
      ACCENT.test(ch) || ch === PASEQ || isPaseqSpace(text, i) ? "" : view === "punct" && ch === SOF_PASUQ ? "." : ch,
    commas
  );
}

// A range of the full text → the shown text
export const mapRange = <T extends { start: number; end: number }>(r: T, map: number[]): T => ({ ...r, start: map[r.start], end: map[r.end] });

// Reader font sizes (rem), smallest to largest; the second is the default
export const FONT_SIZES = [1, 1.125, 1.375, 1.625] as const;
export const parseFontSize = (v: string | null) => {
  const i = Number(v);
  return Number.isInteger(i) && i >= 0 && i < FONT_SIZES.length && v !== null && v !== "" ? i : 1;
};
