"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import SignInNotice from "@/app/components/SignInNotice";
import { TANAKH_BOOKS, toHebrewNumeral } from "@/lib/tanakh";

// "חיפוש לפי אירוע (AI)": a biblical event → its source verses, from POST /api/events (Groq).
// Unlike the other tabs the answer is suggested by a language model, so the tab says so; every
// verse it returns was resolved on Sefaria, and unresolvable references were dropped by the API.

const STORAGE_KEY = "events-search-state";

type Source = {
  reference_he: string;
  sefaria_ref: string;
  text: string;
  context: string;
  book: string;
  chapter: number;
  verse: number;
  verseEnd?: number;
};
type Passage = { key: string; title: string; items: { source: Source; index: number }[] };

type EventResult = { event_title: string; event_summary: string; sources: Source[] };

const Spinner = ({ className = "h-4 w-4" }: { className?: string }) => (
  <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden>
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
  </svg>
);

const verseLabel = (s: Source) =>
  toHebrewNumeral(s.verse) + (s.verseEnd && s.verseEnd > s.verse ? `–${toHebrewNumeral(s.verseEnd)}` : "");

// All the sources are about one event, so those of the same chapter tell the same story: they are
// shown as one passage, in verse order. `index` is the source's place in the answer (read marks).
function toPassages(sources: Source[]): Passage[] {
  const passages = new Map<string, Passage>();
  sources.forEach((source, index) => {
    const key = source.book ? `${source.book} ${source.chapter}` : `${source.sefaria_ref} #${index}`;
    const passage = passages.get(key) ?? { key, title: "", items: [] };
    if (passage.items.some((it) => it.source.verse === source.verse && it.source.verseEnd === source.verseEnd)) return;
    passage.items.push({ source, index });
    passages.set(key, passage);
  });
  return [...passages.values()].map((p) => {
    const items = p.items.sort((a, b) => a.source.verse - b.source.verse);
    const { book, chapter, reference_he } = items[0].source;
    const bookHe = TANAKH_BOOKS.find((b) => b.id === book)?.he;
    const title = bookHe ? `${bookHe} ${toHebrewNumeral(chapter)}, ${items.map((it) => verseLabel(it.source)).join(", ")}` : reference_he;
    return { ...p, items, title };
  });
}

export default function EventsSearch() {
  const { data: session, status } = useSession();
  const [eventInput, setEventInput] = useState("");
  const [searchedEvent, setSearchedEvent] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [noMoreResults, setNoMoreResults] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EventResult | null>(null);
  const [markingSet, setMarkingSet] = useState<Set<number>>(new Set());
  const [markedSet, setMarkedSet] = useState<Set<number>>(new Set());
  const [hydrated, setHydrated] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Bumped by every new search and reset, so an answer that arrives late is dropped
  const requestRef = useRef(0);

  // Restore the last search when coming back (e.g. from a verse opened in the reader), so it
  // doesn't have to be run again
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setEventInput(parsed.eventInput ?? "");
        setSearchedEvent(parsed.searchedEvent ?? "");
        setResult(parsed.result ?? null);
        setNoMoreResults(!!parsed.noMoreResults);
        setMarkedSet(new Set(parsed.marked ?? []));
      }
    } catch {}
    setHydrated(true);
  }, []);

  // Saved only after restoring, so "חיפוש חדש" (which clears this state) clears the copy too
  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ eventInput, searchedEvent, result, noMoreResults, marked: [...markedSet] })
      );
    } catch {}
  }, [hydrated, eventInput, searchedEvent, result, noMoreResults, markedSet]);

  async function ask(event: string, exclude?: string[]): Promise<EventResult> {
    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(exclude ? { event, exclude } : { event }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "שגיאה");
    return data;
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const event = eventInput.trim();
    if (!event) return;
    const request = ++requestRef.current;
    setLoading(true);
    setLoadingMore(false);
    setError(null);
    setResult(null);
    setMarkedSet(new Set());
    setNoMoreResults(false);
    setSearchedEvent(event);
    try {
      const data = await ask(event);
      if (request !== requestRef.current) return;
      setResult(data);
      if (!data.sources?.length) setNoMoreResults(true);
    } catch (err) {
      if (request === requestRef.current) setError(err instanceof Error ? err.message : "אירעה שגיאה, נסה שוב");
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }

  async function handleLoadMore() {
    if (!result || loadingMore) return;
    const request = requestRef.current;
    setLoadingMore(true);
    setError(null);
    try {
      const data = await ask(searchedEvent, result.sources.map((s) => s.sefaria_ref));
      if (request !== requestRef.current) return;
      if (!data.sources?.length) setNoMoreResults(true);
      else setResult((prev) => prev && { ...prev, sources: [...prev.sources, ...data.sources] });
    } catch (err) {
      if (request === requestRef.current) setError(err instanceof Error ? err.message : "אירעה שגיאה, נסה שוב");
    } finally {
      if (request === requestRef.current) setLoadingMore(false);
    }
  }

  function handleReset() {
    requestRef.current++;
    setLoading(false);
    setLoadingMore(false);
    setResult(null);
    setError(null);
    setEventInput("");
    setSearchedEvent("");
    setNoMoreResults(false);
    setMarkedSet(new Set());
    inputRef.current?.focus();
  }

  // completeRange only adds read marks; POST /api/tanakh toggles, and would unmark verses already read
  async function handleMarkPassage({ items }: Passage) {
    const indexes = items.map((it) => it.index);
    const { book, chapter } = items[0].source;
    const verses = items.flatMap(({ source: s }) =>
      Array.from({ length: Math.max(1, (s.verseEnd ?? s.verse) - s.verse + 1) }, (_, i) => [chapter, s.verse + i])
    );
    setMarkingSet((prev) => new Set([...prev, ...indexes]));
    try {
      const res = await fetch("/api/tanakh/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "completeRange", book, verses }),
      });
      if (!res.ok) return;
      setMarkedSet((prev) => new Set([...prev, ...indexes]));
      window.dispatchEvent(new CustomEvent("tanakh-stats-update"));
    } finally {
      setMarkingSet((prev) => new Set([...prev].filter((i) => !indexes.includes(i))));
    }
  }

  const passages = result ? toPassages(result.sources) : [];
  const verseCount = passages.reduce((sum, p) => sum + p.items.length, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900 leading-relaxed">
        <span aria-hidden className="text-base leading-5">✦</span>
        <p>
          כאן התוצאות מוצעות על ידי בינה מלאכותית, לא נמצאות בחיפוש מדויק בטקסט כמו בשאר הלשוניות. כל פסוק נבדק שהוא
          קיים, אבל ייתכן שחסרים מקורות או שהקשר של פסוק לאירוע רופף: כדאי לבדוק בפסוקים עצמם.
        </p>
      </div>

      <form onSubmit={handleSearch} className="flex flex-col gap-3">
        <label htmlFor="event-input" className="text-sm font-medium text-stone-600">
          שם האירוע
        </label>
        <textarea
          id="event-input"
          ref={inputRef}
          value={eventInput}
          onChange={(e) => setEventInput(e.target.value)}
          placeholder="לדוגמה: עליית אליהו השמיימה, מעמד מתן תורה, קריעת ים סוף..."
          rows={2}
          className="w-full resize-none rounded-xl border border-stone-300 bg-white p-3 text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-300 text-base leading-relaxed"
        />
        {error && !result && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">{error}</div>}
        {status === "unauthenticated" && <SignInNotice what="חיפוש לפי אירוע" />}
        <div className="flex flex-wrap gap-2">
          {status !== "unauthenticated" && (
            <button
              type="submit"
              disabled={loading || !eventInput.trim()}
              className="bg-amber-600 hover:bg-amber-700 disabled:bg-stone-300 text-white font-medium px-6 py-2 rounded-lg transition-colors flex items-center gap-2"
            >
              {loading ? (
                <>
                  <Spinner /> מחפש מקורות...
                </>
              ) : (
                "חפש מקורות"
              )}
            </button>
          )}
          {(eventInput || result || loading) && (
            <button
              type="button"
              onClick={handleReset}
              className="bg-white border border-stone-300 hover:border-amber-400 text-stone-700 font-medium px-5 py-2 rounded-lg transition-colors"
            >
              {loading ? "בטל" : result ? "חיפוש חדש" : "נקה"}
            </button>
          )}
        </div>
      </form>

      {result && (
        <div className="flex flex-col gap-4">
          <div className="bg-white border border-stone-200 rounded-2xl p-5">
            <h2 className="text-xl font-bold text-stone-800">{result.event_title}</h2>
            <p className="text-stone-600 leading-relaxed mt-1">{result.event_summary}</p>
            <p className="text-stone-400 text-sm mt-2">
              {passages.length === verseCount ? `נמצאו ${verseCount} מקורות` : `נמצאו ${verseCount} מקורות ב־${passages.length} פרקים`}
            </p>
          </div>

          <ol className="flex flex-col gap-3">
            {passages.map((passage, i) => {
              const first = passage.items[0].source;
              const isMarking = passage.items.some((it) => markingSet.has(it.index));
              const isMarked = passage.items.every((it) => markedSet.has(it.index));
              const canMark = !!session && !!first.book && first.verse > 0;
              const hrefOf = (s: Source) => `/tanakh?book=${encodeURIComponent(s.book)}&chapter=${s.chapter}&verse=${s.verse}`;
              return (
                <li key={passage.key} className="bg-white border border-stone-200 rounded-2xl p-4 flex flex-col gap-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-amber-800 font-semibold">{passage.title}</span>
                    <span className="text-stone-400 text-xs shrink-0">
                      {passage.items.length > 1 ? `${passage.items.length} מקורות יחד` : `מקור ${i + 1}`}
                    </span>
                  </div>
                  {passage.items.map(({ source, index }) => (
                    <div key={index} className="border-r-2 border-amber-200 pr-3">
                      <p
                        data-collect-source={source.reference_he}
                        data-collect-href={source.book ? hrefOf(source) : undefined}
                        className="text-stone-800 text-lg leading-loose"
                      >
                        {passage.items.length > 1 && (
                          <span data-collect-skip className="text-amber-700 text-sm font-semibold me-2">{verseLabel(source)}</span>
                        )}
                        {source.text}
                      </p>
                      <p className="text-stone-500 text-sm leading-relaxed">{source.context}</p>
                    </div>
                  ))}
                  {first.book && first.chapter > 0 && (
                    <div className="flex gap-2 flex-wrap pt-1">
                      {canMark && (
                        <button
                          type="button"
                          onClick={() => handleMarkPassage(passage)}
                          disabled={isMarking || isMarked}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors ${
                            isMarked
                              ? "bg-green-50 text-green-700 border border-green-200 cursor-default"
                              : "bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 disabled:opacity-50"
                          }`}
                        >
                          {isMarking ? <Spinner /> : isMarked ? "✓ סומן כנקרא" : passage.items.length > 1 ? "סמן הכול כנקרא" : "סמן כנקרא"}
                        </button>
                      )}
                      <Link href={hrefOf(first)} className="px-3 py-1.5 rounded-lg text-sm bg-stone-50 hover:bg-stone-100 text-stone-700 border border-stone-200 transition-colors">
                        לקורא ←
                      </Link>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">{error}</div>}

          {!noMoreResults && (
            <button
              type="button"
              onClick={handleLoadMore}
              disabled={loadingMore}
              className="self-center text-sm text-amber-700 border border-amber-300 rounded-lg px-4 py-2 hover:bg-amber-50 disabled:opacity-60 flex items-center gap-2"
            >
              {loadingMore ? (
                <>
                  <Spinner /> מחפש עוד מקורות...
                </>
              ) : (
                "חפש עוד מקורות"
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
