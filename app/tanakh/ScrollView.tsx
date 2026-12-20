"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { mapRange, shownText } from "@/lib/readerText";
import { compareRefs, type VerseRef } from "@/lib/divisions";
import { toHebrewNumeral, type SpecialLetterKind } from "@/lib/tanakh";
import { SPECIAL_LETTER_CLASS } from "@/lib/special-letters";
import type { PassageMark, PassageVerse } from "@/lib/passage";
import type { Custom } from "@/lib/custom";
import { HAAZINU_LINES } from "@/lib/scrollSongs";

// The passage laid out as a Torah scroll: columns of 42 lines (the count the Rema gives, cited in
// Arukh HaShulchan YD 273:22), each as wide as "למשפחותיכם" written three times (Menachot 30a).
// Lines are filled the way a scribe fills them: words with even spacing, and what is left at the
// end taken up by widening the letters ד ה ר ת ם, never by wide gaps. A closed section (ס) leaves a
// space of nine letters in the line, or indents the next line by nine when the line is full; an
// open one (פ) ends the line, and leaves a blank line when there was no room left to show it.
// Words are measured on a canvas in the same font, so the layout is exact for any text size.

const LINES_PER_COLUMN = 42;
const WIDTH_WORD = "למשפחותיכם";
const STRETCHABLE = new Set(["ד", "ה", "ר", "ת", "ם"]);
const MAX_STRETCH = 1.8; // a letter may grow to a little under twice its width
const MARK_SCALE: Record<SpecialLetterKind, number> = { large: 1.5, small: 0.65, suspended: 0.8, inverted: 1 };
const GUTTER = 0.14; // margin between columns, as a share of the column width
const FONT: Record<Custom, string> = { ashkenazi: "Shlomo Stam", sephardi: "Stam Sefarad CLM" };

type Mark = { start: number; end: number; kind: SpecialLetterKind };
type Word = { text: string; verse: string; first: boolean; marks: Mark[]; width: number };
type Cell = { word: Word; stretch?: { at: number; scale: number; width: number } } | { gap: number } | { fill: true };
type Line = { cells: Cell[]; spacing: number; indent: number; condense?: number };

const EMPTY_LINE: Line = { cells: [], spacing: 0, indent: 0 };
const isWordCell = (c: Cell): c is Extract<Cell, { word: Word }> => "word" in c;
const graphemes = (s: string) => [...s.matchAll(/[א-ת׆][ׅׄ]*|./g)].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }));

function layout(
  verses: PassageVerse[], marks: PassageMark[], breaks: { at: VerseRef; type: "פ" | "ס" }[], book: string,
  measure: (s: string) => number
) {
  const width = measure(WIDTH_WORD) * 3;
  const space = measure("י") * 1.15; // a scribe's space between words: about a yod
  const nine = (width * 9) / 30; // the column is 30 letters wide ("למשפחותיכם" ×3)
  const letterWidth = (w: Word, at: number) => measure(w.text.slice(at, graphemes(w.text).find((g) => g.start === at)!.end));

  // Words with their verse and special-letter marks (relative to the word)
  let items: (Word | "פ" | "ס" | { song: Line[] })[] = [];
  for (const v of verses) {
    const shown = shownText(v.text, "scroll", { book, chapter: v.chapter, verse: v.verse });
    const verseMarks = marks.filter((m) => m.chapter === v.chapter && m.verse === v.verse).map((m) => mapRange(m, shown.map));
    let first = true;
    for (const m of shown.text.matchAll(/\S+/g)) {
      const own = verseMarks.filter((k) => k.start >= m.index && k.end <= m.index + m[0].length).map((k) => ({ start: k.start - m.index, end: k.end - m.index, kind: k.kind }));
      const extra = own.reduce((sum, k) => sum + measure(m[0].slice(k.start, k.end)) * (MARK_SCALE[k.kind] - 1), 0);
      items.push({ text: m[0], verse: `${v.chapter}:${v.verse}`, first, marks: own, width: measure(m[0]) + extra });
      first = false;
    }
    const brk = breaks.find((b) => compareRefs(b.at, [v.chapter, v.verse]) === 0);
    if (brk && v !== verses.at(-1)) items.push(brk.type);
  }

  if (book === "Deuteronomy") items = withHaazinu(items, space, width, nine);

  const lines: Line[] = [];
  let cur: Line = { cells: [], spacing: space, indent: 0 };
  let used = 0;
  const lastIsWord = () => { const c = cur.cells.at(-1); return !!c && isWordCell(c); };
  const finish = (justify: boolean) => {
    if (justify) justifyLine(cur, width - used);
    lines.push(cur);
    cur = { cells: [], spacing: space, indent: 0 };
    used = 0;
  };

  // Spread what is left over: a little more space between words, the rest by widening letters
  function justifyLine(line: Line, left: number) {
    const words = line.cells.filter(isWordCell);
    const gaps = line.cells.filter((c, i) => i > 0 && isWordCell(c) && isWordCell(line.cells[i - 1])).length;
    const perGap = gaps ? Math.min(left / gaps, space * 0.5) : 0;
    let rest = left - perGap * gaps;
    line.spacing = space + perGap;
    // Candidates: the last stretchable letter of each word, from the end of the line
    const candidates = words.slice().reverse().flatMap((c) => {
      const g = graphemes(c.word.text).filter((x) => STRETCHABLE.has(x.text) && !c.word.marks.some((m) => m.start <= x.start && x.start < m.end)).at(-1);
      return g ? [{ cell: c, at: g.start }] : [];
    }).slice(0, 3);
    for (const [i, cand] of candidates.entries()) {
      const w = letterWidth(cand.cell.word, cand.at);
      const want = rest / (candidates.length - i);
      const scale = Math.min(MAX_STRETCH, 1 + want / w);
      cand.cell.stretch = { at: cand.at, scale, width: w };
      rest -= w * (scale - 1);
    }
    if (rest > 0.5 && gaps) line.spacing += rest / gaps;
  }

  for (const item of items) {
    if (item === "ס") {
      if (width - used >= nine + space) {
        cur.cells.push({ gap: nine });
        used += nine;
      } else {
        finish(false);
        cur.indent = nine;
        used = nine;
      }
      continue;
    }
    if (typeof item === "object" && "song" in item) {
      if (cur.cells.length) finish(false);
      lines.push(...item.song);
      continue;
    }
    if (item === "פ") {
      if (!cur.cells.length && !cur.indent && lines.at(-1)?.cells.some((c) => "fill" in c)) continue; // the song already ended its line
      const roomLeft = width - used;
      finish(false);
      if (roomLeft < nine) finish(false); // the line was full: an empty line marks the open section
      continue;
    }
    const need = (lastIsWord() ? space : 0) + item.width;
    if (used + need > width && cur.cells.length) {
      finish(cur.cells.some(isWordCell) && isWordCell(cur.cells.at(-1)!));
      cur.cells.push({ word: item });
      used = item.width;
    } else {
      cur.cells.push({ word: item });
      used += need;
    }
  }
  if (cur.cells.length) finish(false);

  const columns: Line[][] = [];
  for (let i = 0; i < lines.length; i += LINES_PER_COLUMN) columns.push(lines.slice(i, i + LINES_PER_COLUMN));
  return { width, columns };
}

// Ha'azinu as the Rambam sets it out: 70 lines, each in two halves with a gap between, the first half
// from the right edge and the second ending at the left. Only when the whole song is in the passage
// and every listed word is found in order; otherwise it is laid out like the rest of the text.
function withHaazinu<T>(items: (Word | T)[], space: number, width: number, nine: number): (Word | T | { song: Line[] })[] {
  const isWord = (x: Word | T): x is Word => typeof x === "object" && x !== null && "verse" in x;
  const from = items.findIndex((x) => isWord(x) && x.verse === "32:1");
  const to = items.findLastIndex((x) => isWord(x) && x.verse === "32:43");
  if (from < 0 || to < 0 || !(items[from] as Word).first) return items;
  const words = items.slice(from, to + 1).filter(isWord);
  if ((items[to + 1] && isWord(items[to + 1])) || words.at(-1)?.verse !== "32:43") return items; // 32:43 must be whole
  const letters = (w: Word) => w.text.replace(/[^א-ת]/g, "");
  const at: number[] = [];
  let k = 0;
  for (const expected of HAAZINU_LINES.flat()) {
    while (k < words.length && letters(words[k]) !== expected) k++;
    if (k >= words.length) return items;
    at.push(k);
    k += 2; // every half has at least two words (הלוא הוא | הוא עשך)
  }
  if (at[0] !== 0) return items;
  at.push(words.length);
  const halves = HAAZINU_LINES.map((_, i) => {
    const right = words.slice(at[2 * i], at[2 * i + 1]), left = words.slice(at[2 * i + 1], at[2 * i + 2]);
    return { right, left, inked: [...right, ...left].reduce((sum, w) => sum + w.width, 0), gaps: right.length + left.length - 2 };
  });
  // Its longest lines hold more than the column's 30 letters, so the whole song is written a little
  // narrower, evenly, until each line keeps at least a third of the nine-letter gap between its halves
  const tight = space * 0.75;
  const condense = Math.min(1, ...halves.map((h) => width / (h.inked + h.gaps * tight + nine / 3)));
  const room = width / condense;
  const song: Line[] = halves.map(({ right, left, inked, gaps }) => ({
    cells: [...right.map((word) => ({ word })), { fill: true as const }, ...left.map((word) => ({ word }))],
    spacing: Math.max(tight, Math.min(space, (room - inked - nine / 3) / Math.max(1, gaps))),
    indent: 0,
    condense: condense < 1 ? condense : undefined,
  }));
  return [...items.slice(0, from), { song }, ...items.slice(to + 1)];
}

function WordText({ cell, bookHe }: { cell: Extract<Cell, { word: Word }>; bookHe: string }) {
  const { word, stretch } = cell;
  const parts: ReactNode[] = [];
  let plain = "";
  for (const g of graphemes(word.text)) {
    const mark = word.marks.find((m) => m.start <= g.start && g.start < m.end);
    if (stretch?.at === g.start) {
      if (plain) parts.push(plain);
      plain = "";
      parts.push(
        <span key={g.start} className="scroll-stretch" style={{ width: stretch.width * stretch.scale, transform: `scaleX(${stretch.scale})` }}>
          {g.text}
        </span>
      );
    } else if (mark) {
      if (plain) parts.push(plain);
      plain = "";
      parts.push(<span key={g.start} className={SPECIAL_LETTER_CLASS[mark.kind]}>{g.text}</span>);
    } else {
      plain += g.text;
    }
  }
  if (plain) parts.push(plain);
  const [c, v] = word.verse.split(":").map(Number);
  return (
    <span
      data-v={word.verse}
      id={word.first ? `verse-${c}-${v}` : undefined}
      title={`${bookHe} ${toHebrewNumeral(c)}:${toHebrewNumeral(v)}`}
      className="scroll-word"
    >
      {parts}
    </span>
  );
}

export default function ScrollView({ book, bookHe, verses, marks, breaks, custom, fontSize, highlightedVerse }: {
  book: string;
  bookHe: string;
  verses: PassageVerse[];
  marks: PassageMark[];
  breaks: { at: VerseRef; type: "פ" | "ס" }[];
  custom: Custom;
  fontSize: number; // rem, the reader's setting
  highlightedVerse: string | null; // "c:v", flashed after a jump to a verse
}) {
  const family = FONT[custom];
  const sheetRef = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);
  const [available, setAvailable] = useState(0);
  const [loadedFont, setLoadedFont] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [page, setPage] = useState({ of: verses, at: 0 });

  useEffect(() => {
    let live = true;
    document.fonts.load(`20px "${family}"`, "אבג").then(() => { if (live) setLoadedFont(family); });
    return () => { live = false; };
  }, [family]);

  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAvailable(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const result = useMemo(() => {
    if (loadedFont !== family || !available) return null;
    const ctx = document.createElement("canvas").getContext("2d")!;
    // Desktop size from the reader's setting; shrunk when one column and its margins wouldn't fit
    let px = fontSize * 16 * 1.05;
    ctx.font = `${px}px "${family}"`;
    const full = ctx.measureText(WIDTH_WORD).width * 3 * (1 + GUTTER);
    if (full > available) px *= available / full;
    ctx.font = `${px}px "${family}"`;
    const cache = new Map<string, number>();
    const measure = (s: string) => cache.get(s) ?? (cache.set(s, ctx.measureText(s).width), cache.get(s)!);
    const letter = ctx.measureText("ה").actualBoundingBoxAscent;
    const pitch = Math.round(letter * 2.25 * 10) / 10; // letters and the space between lines about equal
    return { px, pitch, letter, ...layout(verses, marks, breaks, book, measure) };
  }, [loadedFont, family, available, fontSize, verses, marks, breaks, book]);

  // As many columns as the sheet holds side by side, never more: no inner scrolling
  const gutter = result ? Math.floor(result.width * GUTTER) : 0;
  const perView = result ? Math.max(1, Math.floor(available / (result.width + gutter))) : 1;
  const columnsCount = result?.columns.length ?? 0;
  const views = Math.max(1, Math.ceil(columnsCount / perView));
  const view = Math.min(page.of === verses ? page.at : 0, views - 1);
  const go = (i: number) => setPage({ of: verses, at: Math.max(0, Math.min(views - 1, i)) });

  // A jump to a verse turns to the columns that hold it, before the reader scrolls to it
  const target = highlightedVerse && result
    ? result.columns.findIndex((lines) => lines.some((l) => l.cells.some((c) => isWordCell(c) && c.word.verse === highlightedVerse)))
    : -1;
  const [shownTarget, setShownTarget] = useState<string | null>(null);
  if (target >= 0 && shownTarget !== highlightedVerse) {
    setShownTarget(highlightedVerse);
    setPage({ of: verses, at: Math.floor(target / perView) });
  } else if (!highlightedVerse && shownTarget) {
    setShownTarget(null);
  }

  const first = view * perView;
  const shown = result?.columns.slice(first, first + perView) ?? [];
  const label = shown.length > 1 ? `עמודים ${first + 1}–${first + shown.length}` : `עמוד ${first + 1}`;
  const lit = [hovered, highlightedVerse].filter(Boolean).map((v) => `.scroll-strip [data-v="${v}"]`).join(",");

  return (
    <div
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") go(view + 1);
        else if (e.key === "ArrowRight") go(view - 1);
      }}
    >
      {lit && <style>{`${lit}{background-color:var(--verse-tint)}`}</style>}
      {views > 1 && (
        <div className="mb-3 flex items-center justify-between text-sm text-stone-500">
          <button type="button" onClick={() => go(view - 1)} disabled={view === 0} className="rounded-lg px-3 py-1 transition-colors hover:bg-stone-100 hover:text-amber-800 disabled:opacity-30">
            → הקודם
          </button>
          <span className="tabular-nums">{label} מתוך {columnsCount}</span>
          <button type="button" onClick={() => go(view + 1)} disabled={view >= views - 1} className="rounded-lg px-3 py-1 transition-colors hover:bg-stone-100 hover:text-amber-800 disabled:opacity-30">
            הבא ←
          </button>
        </div>
      )}
      <div className="scroll-frame">
        <span className="scroll-roller" aria-hidden="true" />
        <div ref={sheetRef} className="scroll-sheet min-w-0 flex-1">
          {!result ? (
            <div className="h-64" />
          ) : (
            <div
              lang="he"
              className="scroll-strip"
              style={{ gap: gutter, padding: `${result.pitch * 1.6}px ${gutter / 2}px` }}
              onMouseOver={(e) => setHovered((e.target as HTMLElement).closest<HTMLElement>("[data-v]")?.dataset.v ?? null)}
              onMouseLeave={() => setHovered(null)}
              onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
              onTouchEnd={(e) => {
                if (touchX.current === null) return;
                const dx = e.changedTouches[0].clientX - touchX.current;
                touchX.current = null;
                if (Math.abs(dx) > 50) go(dx > 0 ? view + 1 : view - 1); // the scroll rolls on to the left
              }}
            >
              {shown.map((lines, ci) => (
                <div
                  key={first + ci}
                  className="scroll-col"
                  style={{
                    width: result.width,
                    height: result.pitch * LINES_PER_COLUMN,
                    fontFamily: `"${family}", serif`,
                    fontSize: result.px,
                    lineHeight: `${result.pitch}px`,
                    "--rule-top": `${-Math.round(result.letter + 2)}px`,
                    "--rule-width": `${result.width}px`,
                  } as CSSProperties}
                >
                  {Array.from({ length: LINES_PER_COLUMN }, (_, li) => lines[li] ?? EMPTY_LINE).map((line, li) => (
                    <div
                      key={li}
                      className="scroll-line"
                      style={line.condense ? {
                        height: result.pitch, width: result.width / line.condense, transform: `scaleX(${line.condense})`, transformOrigin: "right",
                        "--rule-width": `${result.width / line.condense}px`,
                      } as CSSProperties : { height: result.pitch }}
                    >
                      {/* the scored line (sirtut) the letters hang from, placed from the baseline */}
                      <span className="scroll-rule" aria-hidden="true" />
                      {"\u200B" /* gives an empty line its baseline, so its rule sits where the others do */}
                      {line.indent > 0 && <span className="inline-block" style={{ width: line.indent }} />}
                      {line.cells.map((cell, i) =>
                        isWordCell(cell) ? (
                          <span key={i} className="contents">
                            {i > 0 && isWordCell(line.cells[i - 1]) && <span className="inline-block" style={{ width: line.spacing }} />}
                            <WordText cell={cell} bookHe={bookHe} />
                          </span>
                        ) : "fill" in cell ? (
                          <span key={i} className="flex-1" />
                        ) : (
                          <span key={i} className="inline-block" style={{ width: cell.gap }} aria-label="פרשה סתומה" />
                        )
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
        <span className="scroll-roller" aria-hidden="true" />
      </div>
    </div>
  );
}
