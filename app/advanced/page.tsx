"use client";

import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { toHebrewNumeral } from "@/lib/tanakh";
import VerseFilterChips, { NO_FILTERS, type VerseFilters } from "./VerseFilterChips";
import LetterSearch from "./LetterSearch";
import EventsSearch from "./EventsSearch";
import RootLetters from "./RootLetters";
import RootSenses from "./RootSenses";
import WordAnalysis from "./WordAnalysis";
import LeitwordSearch from "./LeitwordSearch";
import type { RootItem } from "@/lib/rootLetterPattern";
import type { RootSense, SenseMode } from "@/lib/rootSenses";
import PageHeader from "@/app/components/PageHeader";
import NikudKeyboard, { NikudToggle, sortMarks } from "@/app/components/NikudKeyboard";

const BINYANIM = [
  { id: "all", label: "כל הבניינים" },
  { id: "q", label: "קַל (Qal)" },
  { id: "N", label: "נִפְעַל (Niphal)" },
  { id: "p", label: "פִּיעֵל (Piel)" },
  { id: "P", label: "פֻּעַל (Pual)" },
  { id: "h", label: "הִפְעִיל (Hiphil)" },
  { id: "H", label: "הָפְעַל (Hophal)" },
  { id: "t", label: "הִתְפַּעֵל (Hitpael)" },
];

// Ids match VERB_FORMS in lib/rootFamily.ts
const VERB_FORM_OPTIONS = [
  { id: "all", label: "כל הצורות" },
  { id: "perfect", label: "עבר" },
  { id: "imperfect", label: "עתיד" },
  { id: "imperative", label: "ציווי" },
  { id: "participle", label: "בינוני" },
  { id: "infinitive", label: "שם הפועל (מקור נטוי)" },
  { id: "infAbsolute", label: "מקור מוחלט" },
];

type Result = {
  book: string; bookHe: string; chapter: number; verse: number;
  text: string; forms?: string[];
};

type Tab = "basic" | "substring" | "leitwords" | "root" | "analyze" | "rootLetters" | "etymology" | "mishkal" | "letters" | "events";

const TABS: { id: Tab; label: string }[] = [
  { id: "basic", label: "חיפוש בסיסי" },
  { id: "substring", label: "חיפוש תת-מחרוזת" },
  { id: "leitwords", label: "מילים מנחות" },
  { id: "root", label: "חיפוש לפי שורש ובניין" },
  { id: "analyze", label: "מה השורש?" },
  { id: "rootLetters", label: "שורשים לפי אותיות" },
  { id: "etymology", label: "קרובי מילה (אטימולוגיה)" },
  { id: "mishkal", label: "חיפוש לפי משקל" },
  { id: "letters", label: "אות ראשונה ואחרונה בפסוק" },
  { id: "events", label: "חיפוש לפי אירוע (AI)" },
];

type EtymGroup = { key: string; label: string; rootLabel: string | null; definition: string; total: number };

type MishkalOption = { mishkal: string; translit: string; gesenius: string; nouns: number; adjectives: number; tokens: number };
type MishkalWord = { strongs: string; form: string; kind: "noun" | "adjective"; tokens: number; uncertainRoot: boolean };

const MISHKAL_KINDS = [
  { id: "all", label: "שמות עצם ותארים" },
  { id: "noun", label: "שמות עצם" },
  { id: "adjective", label: "שמות תואר" },
];

// Gesenius' sections, in his order, for grouping the mishkal picker
const MISHKAL_SECTIONS = [
  { prefix: "§84a", label: "§84a — משקלים פשוטים" },
  { prefix: "§84b", label: "§84b — ע׳ הפועל כפולה" },
  { prefix: "§85", label: "§85 — תחיליות וסיומות" },
  { prefix: "§86", label: "§86 — סיומות של שמות מן השם" },
];

// Hebrew points/cantillation block — used to auto-toggle "חפש עם ניקוד מדויק" based on
// whether the typed query itself contains nikud, so the user doesn't have to remember
// to flip the checkbox manually.
const hasNikud = (s: string) => /[֑-ׇ]/.test(s);

// VerseText.text has its marks in one order and no qamats qatan (U+05C7) — it writes a plain
// qamats — so a typed or panel-made word is brought to the same form before an exact match
const pointedQuery = (s: string) => sortMarks(s.trim()).replace(/ׇ/g, "ָ");

const SCOPES = [
  { id: "tanakh", label: "כל התנ״ך" },
  { id: "torah", label: "תורה" },
  { id: "nevi", label: "נביאים" },
  { id: "ketuvim", label: "כתובים" },
] as const;

function ResultCard({ r, num }: { r: Result; num: number }) {
  const text = r.text;
  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-mono text-stone-300 min-w-[2rem] text-left">{num}.</span>
            <p className="text-xs font-medium text-amber-700">
              {r.bookHe} {toHebrewNumeral(r.chapter)}&lrm;:{toHebrewNumeral(r.verse)}
            </p>
          </div>
          <p
            data-collect-source={`${r.bookHe} ${toHebrewNumeral(r.chapter)}:${toHebrewNumeral(r.verse)}`}
            data-collect-href={`/tanakh?book=${encodeURIComponent(r.book)}&chapter=${r.chapter}&verse=${r.verse}`}
            className="text-stone-700 leading-relaxed"
          >
            {text}
          </p>
          {r.forms && r.forms.length > 0 && (
            <p className="text-xs text-stone-400 mt-1">
              צורות: {r.forms.join("، ")}
            </p>
          )}
        </div>
        <Link
          href={`/tanakh?book=${encodeURIComponent(r.book)}&chapter=${r.chapter}&verse=${r.verse}`}
          className="shrink-0 text-xs text-amber-700 hover:text-amber-900 border border-amber-300 hover:bg-amber-50 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap"
        >
          קרא פרק ←
        </Link>
      </div>
    </div>
  );
}

function NotSeeded() {
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-center mt-4">
      <p className="text-amber-700 font-medium mb-1">הנתונים עוד לא נטענו</p>
      <Link href="/admin/seed" className="text-amber-700 underline text-sm">עבור לדף האכלוס</Link>
    </div>
  );
}

// ?tab= opens a specific tab directly (e.g. /letters redirects to ?tab=letters); ?root= runs a root
// search on load (links from /letter-pairs)
export default function AdvancedPage({ searchParams }: { searchParams: Promise<{ tab?: string; root?: string }> }) {
  const { tab: tabParam, root: rootParam } = use(searchParams);
  const { data: session } = useSession();
  const [tab, setTab] = useState<Tab>(TABS.find((t) => t.id === tabParam)?.id ?? "basic");
  const [basicQ, setBasicQ] = useState("");
  const [scope, setScope] = useState<typeof SCOPES[number]["id"]>("tanakh");
  const [filters, setFilters] = useState<VerseFilters>(NO_FILTERS);
  const [lastFilters, setLastFilters] = useState<VerseFilters>(NO_FILTERS);
  const [nikudMode, setNikudMode] = useState(false);
  const [lastNikudMode, setLastNikudMode] = useState(false);
  const [nikudKeyboard, setNikudKeyboard] = useState(false);
  const basicInputRef = useRef<HTMLInputElement>(null);
  const substringInputRef = useRef<HTMLInputElement>(null);
  const [substringQ, setSubstringQ] = useState("");
  const [rootQ, setRootQ] = useState("");
  // For a typed 4+ letter "root" like כלכל: the triliteral roots its verb forms are filed under
  const [rootHint, setRootHint] = useState<RootItem[]>([]);
  const [stem, setStem] = useState("all");
  const [verbForm, setVerbForm] = useState("all");
  const [wordQ, setWordQ] = useState("");
  const [analyzeQ, setAnalyzeQ] = useState("");
  const [lastAnalyzeQ, setLastAnalyzeQ] = useState("");
  const [mishkalList, setMishkalList] = useState<MishkalOption[] | null>(null);
  const [mishkalQ, setMishkalQ] = useState("");
  const [mishkalKind, setMishkalKind] = useState("all");
  const [mishkalRoot, setMishkalRoot] = useState("");
  const [mishkalWords, setMishkalWords] = useState<MishkalWord[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [occurrences, setOccurrences] = useState<number | null>(null);
  const [rootView, setRootView] = useState<"direct" | "etymological">("direct");
  const [rootDirectTotal, setRootDirectTotal] = useState<number | null>(null);
  const [rootEtymTotal, setRootEtymTotal] = useState<number | null>(null);
  const [rootSenses, setRootSenses] = useState<RootSense[]>([]);
  // Ids of the chosen words of the root; empty = every meaning
  const [senseIds, setSenseIds] = useState<string[]>([]);
  const [senseMode, setSenseMode] = useState<SenseMode>("only");
  const [etymGroups, setEtymGroups] = useState<EtymGroup[]>([]);
  const [activeGroupKey, setActiveGroupKey] = useState<string | null>(null);
  const [lastActiveGroupKey, setLastActiveGroupKey] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [pageSize, setPageSize] = useState(500);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [lastBasicQ, setLastBasicQ] = useState("");
  const [lastScope, setLastScope] = useState<typeof SCOPES[number]["id"]>("tanakh");
  const [lastSubstringQ, setLastSubstringQ] = useState("");
  const [lastRootQ, setLastRootQ] = useState("");
  const [lastStem, setLastStem] = useState("all");
  const [lastVerbForm, setLastVerbForm] = useState("all");
  const [lastWordQ, setLastWordQ] = useState("");
  const [lastMishkal, setLastMishkal] = useState({ mishkal: "", kind: "all", root: "" });
  const abortRef = useRef<AbortController | null>(null);

  async function search(url: string, resetPage = true) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const isRoot = url.includes("/api/verses/root");
    const isEtymology = url.includes("/api/verses/etymology");
    const isMishkal = url.includes("/api/verses/mishkal");

    if (resetPage) setPage(1);
    setLoading(true);
    setSearched(true);
    setResults([]);
    setTotal(null);
    setOccurrences(null);

    try {
      const res = await fetch(url, { signal: controller.signal });
      const data = await res.json();
      if (abortRef.current !== controller) return; // superseded by a newer search
      setResults(data.results ?? []);
      setTotal(data.total ?? 0);
      setOccurrences(typeof data.occurrences === "number" ? data.occurrences : null);
      setPages(data.pages ?? 1);
      setPageSize(data.pageSize ?? 500);
      setRootDirectTotal(isRoot ? (data.directTotal ?? data.total ?? 0) : null);
      setRootEtymTotal(isRoot ? (data.etymologicalTotal ?? 0) : null);
      setRootSenses(isRoot ? (data.senses ?? []) : []);
      setMishkalWords(isMishkal ? (data.words ?? []) : []);
      if (isEtymology) {
        setEtymGroups(data.groups ?? []);
        const active = data.activeGroup ?? null;
        setActiveGroupKey(active);
        setLastActiveGroupKey(active);
      } else {
        setEtymGroups([]);
        setActiveGroupKey(null);
      }
      setLoading(false);
      abortRef.current = null;
    } catch (err) {
      if (abortRef.current !== controller) return; // superseded
      if (err instanceof DOMException && err.name === "AbortError") setSearched(false);
      setLoading(false);
      abortRef.current = null;
    }
  }

  function cancelSearch() {
    abortRef.current?.abort();
  }

  useEffect(() => {
    if (tab !== "mishkal" || mishkalList) return;
    fetch("/api/verses/mishkal")
      .then((r) => r.json())
      .then((d) => setMishkalList(d.mishkalim ?? []))
      .catch(() => setMishkalList([]));
  }, [tab, mishkalList]);

  function filterParam(f: VerseFilters) {
    return (f.favorites ? "&favoritesOnly=1" : "") + (f.unread ? "&unreadOnly=1" : "");
  }

  function applyFilters(params: URLSearchParams, f: VerseFilters) {
    if (f.favorites) params.set("favoritesOnly", "1");
    if (f.unread) params.set("unreadOnly", "1");
  }

  function nikudParam(n: boolean) {
    return n ? "&nikud=1" : "";
  }

  function rootUrl(rootValue: string, stemValue: string, formValue: string, scopeValue: string, view: "direct" | "etymological", p: number, f: VerseFilters, ids: string[] = [], mode: SenseMode = senseMode) {
    const params = new URLSearchParams({ scope: scopeValue, view, page: String(p) });
    if (rootValue) params.set("root", rootValue);
    if (stemValue && stemValue !== "all") params.set("stem", stemValue);
    if (formValue && formValue !== "all") params.set("form", formValue);
    if (ids.length) params.set(mode, ids.join(","));
    applyFilters(params, f);
    return `/api/verses/root?${params.toString()}`;
  }

  function mishkalUrl(m: typeof lastMishkal, scopeValue: string, p: number, f: VerseFilters) {
    const params = new URLSearchParams({ mishkal: m.mishkal, scope: scopeValue, page: String(p) });
    if (m.kind !== "all") params.set("kind", m.kind);
    if (m.root) params.set("root", m.root);
    applyFilters(params, f);
    return `/api/verses/mishkal?${params.toString()}`;
  }

  function etymologyUrl(wordValue: string, scopeValue: string, groupKey: string | null, p: number, f: VerseFilters) {
    const params = new URLSearchParams({ word: wordValue, scope: scopeValue, page: String(p) });
    if (groupKey) params.set("group", groupKey);
    applyFilters(params, f);
    return `/api/verses/etymology?${params.toString()}`;
  }

  function changeBasic(v: string) {
    setBasicQ(v);
    setNikudMode(hasNikud(v));
  }

  function changeSubstring(v: string) {
    setSubstringQ(v);
    setNikudMode(hasNikud(v));
  }

  function handleBasic(e: React.FormEvent, p = 1) {
    e.preventDefault();
    if (basicQ.trim().length < 2) return;
    setLastBasicQ(basicQ.trim());
    setLastScope(scope);
    setLastFilters(filters);
    setLastNikudMode(nikudMode);
    setPage(p);
    search(`/api/verses/substring?q=${encodeURIComponent(nikudMode ? pointedQuery(basicQ) : basicQ.trim())}&scope=${scope}&whole=1&page=${p}${filterParam(filters)}${nikudParam(nikudMode)}`, p === 1);
  }

  function handleSubstring(e: React.FormEvent, p = 1) {
    e.preventDefault();
    if (substringQ.trim().length < 2) return;
    setLastSubstringQ(substringQ.trim());
    setLastScope(scope);
    setLastFilters(filters);
    setLastNikudMode(nikudMode);
    setPage(p);
    search(`/api/verses/substring?q=${encodeURIComponent(nikudMode ? pointedQuery(substringQ) : substringQ.trim())}&scope=${scope}&page=${p}${filterParam(filters)}${nikudParam(nikudMode)}`, p === 1);
  }

  function goToPage(p: number) {
    setPage(p);
    if (tab === "basic" || tab === "substring") {
      const q = tab === "basic" ? lastBasicQ : lastSubstringQ;
      const whole = tab === "basic" ? "&whole=1" : "";
      search(`/api/verses/substring?q=${encodeURIComponent(lastNikudMode ? pointedQuery(q) : q)}&scope=${lastScope}${whole}&page=${p}${filterParam(lastFilters)}${nikudParam(lastNikudMode)}`, false);
    } else if (tab === "root") {
      search(rootUrl(lastRootQ, lastStem, lastVerbForm, lastScope, rootView, p, lastFilters, senseIds), false);
    } else if (tab === "etymology") {
      search(etymologyUrl(lastWordQ, lastScope, lastActiveGroupKey, p, lastFilters), false);
    } else if (tab === "mishkal") {
      search(mishkalUrl(lastMishkal, lastScope, p, lastFilters), false);
    }
  }

  function loadRootHint(root: string) {
    setRootHint([]);
    if ([...root].length < 4) return;
    fetch(`/api/verses/root-hint?root=${encodeURIComponent(root)}`)
      .then((r) => r.json())
      .then((d) => setRootHint(d.roots ?? []))
      .catch(() => {});
  }

  function handleRoot(e: React.FormEvent, p = 1) {
    e.preventDefault();
    const hasRoot = rootQ.trim().length > 0;
    if (!hasRoot && stem === "all" && verbForm === "all") return;
    if (p === 1) loadRootHint(rootQ.trim());
    // The chosen meanings stay when the same root is searched again with another binyan or scope
    const only = rootQ.trim() === lastRootQ ? senseIds : [];
    if (rootQ.trim() !== lastRootQ) setRootSenses([]);
    setSenseIds(only);
    setLastRootQ(rootQ.trim());
    setLastStem(stem);
    setLastVerbForm(verbForm);
    setLastScope(scope);
    setLastFilters(filters);
    setRootView("direct");
    setPage(p);
    search(rootUrl(rootQ.trim(), stem, verbForm, scope, "direct", p, filters, only), p === 1);
  }

  // From the roots-by-letters tab, the word analysis or a ?root= link: run the regular root
  // search for the picked root (the word analysis opens the whole family, "etymological")
  function pickRoot(root: string, view: "direct" | "etymological" = "direct") {
    setTab("root");
    setRootQ(root);
    loadRootHint(root);
    setRootSenses([]);
    setSenseIds([]);
    setStem("all");
    setVerbForm("all");
    setLastRootQ(root);
    setLastStem("all");
    setLastVerbForm("all");
    setLastScope(scope);
    setLastFilters(filters);
    setRootView(view);
    setPage(1);
    search(rootUrl(root, "all", "all", scope, view, 1, filters), true);
  }

  function pickFamily(root: string) {
    pickRoot(root, "etymological");
  }

  function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    if (analyzeQ.trim().length < 2) return;
    setLastAnalyzeQ(analyzeQ.trim());
    setLastScope(scope);
  }

  // Deferred to a microtask so no state is set in the effect body; the cleanup also keeps
  // StrictMode's double-run from searching twice
  useEffect(() => {
    const root = rootParam?.trim();
    if (!root || !/^[א-ת]+$/.test(root)) return;
    let cancelled = false;
    queueMicrotask(() => { if (!cancelled) pickRoot(root); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootParam]);

  function switchRootView(view: "direct" | "etymological") {
    if (view === rootView) return;
    setRootView(view);
    search(rootUrl(lastRootQ, lastStem, lastVerbForm, lastScope, view, 1, lastFilters), true);
  }

  function changeSenses(ids: string[], mode: SenseMode = senseMode) {
    setSenseIds(ids);
    setSenseMode(mode);
    if (ids.length === 0 && senseIds.length === 0) return;
    search(rootUrl(lastRootQ, lastStem, lastVerbForm, lastScope, rootView, 1, lastFilters, ids, mode), true);
  }

  function handleEtymology(e: React.FormEvent, p = 1) {
    e.preventDefault();
    if (wordQ.trim().length < 2) return;
    setLastWordQ(wordQ.trim());
    setLastScope(scope);
    setLastFilters(filters);
    setPage(p);
    search(etymologyUrl(wordQ.trim(), scope, null, p, filters), p === 1);
  }

  function handleMishkal(e: React.FormEvent) {
    e.preventDefault();
    if (!mishkalQ) return;
    const m = { mishkal: mishkalQ, kind: mishkalKind, root: mishkalRoot.trim() };
    setLastMishkal(m);
    setLastScope(scope);
    setLastFilters(filters);
    setPage(1);
    search(mishkalUrl(m, scope, 1, filters), true);
  }

  function switchGroup(key: string) {
    if (key === activeGroupKey) return;
    setActiveGroupKey(key);
    setLastActiveGroupKey(key);
    search(etymologyUrl(lastWordQ, lastScope, key, 1, lastFilters), true);
  }

  const narrowedBySense = tab === "root" && senseIds.length > 0;
  const isEmpty = searched && !loading && (
    tab === "root" && !narrowedBySense ? (rootDirectTotal ?? 0) + (rootEtymTotal ?? 0) === 0 : (total ?? 0) === 0
  );
  const showingEtym = tab === "root" && rootView === "etymological" && !narrowedBySense;
  const senseWordCount = rootSenses.reduce((sum, s) => sum + s.words.length, 0);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8" dir="rtl">
      <PageHeader title="חיפוש בתנ״ך" />
      <p className="text-stone-400 text-xs mb-6">Based on <a href="https://github.com/openscriptures/morphhb" target="_blank" rel="noopener noreferrer" className="underline hover:text-stone-600">Open Scriptures Hebrew Bible</a></p>

      {/* Tabs */}
      <div className="flex flex-wrap gap-x-1 gap-y-1 mb-6 border-b border-stone-200 pb-0">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => { setTab(t.id); setSearched(false); setResults([]); setEtymGroups([]); setActiveGroupKey(null); }}
            className={`whitespace-nowrap px-4 py-2 text-sm font-medium rounded-t-lg transition-colors -mb-px border-b-2 ${
              tab === t.id
                ? "border-amber-600 text-amber-700 bg-amber-50"
                : "border-transparent text-stone-500 hover:text-stone-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "letters" && <LetterSearch />}
      {tab === "events" && <EventsSearch />}

      {/* Scope filter — shared across the text/root tabs (the letter and event searches have no scope) */}
      <div className={`flex items-center gap-2 mb-6 flex-wrap ${tab === "letters" || tab === "events" ? "hidden" : ""}`}>
        <span className="text-stone-500 text-sm">חפש ב:</span>
        {SCOPES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setScope(s.id)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              scope === s.id ? "bg-amber-700 text-white" : "text-stone-600 hover:bg-stone-100"
            }`}
          >
            {s.label}
          </button>
        ))}

        {session && tab !== "rootLetters" && tab !== "analyze" && tab !== "leitwords" && (
          <VerseFilterChips value={filters} onChange={setFilters} />
        )}

        {(tab === "basic" || tab === "substring") && (
          <label className="flex items-center gap-1.5 text-sm text-stone-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={nikudMode}
              onChange={(e) => setNikudMode(e.target.checked)}
              className="w-4 h-4 accent-amber-700 cursor-pointer"
            />
            חפש עם ניקוד מדויק
          </label>
        )}
      </div>

      {/* Roots by letters — lists roots, not verses; picking one switches to the root tab */}
      {tab === "rootLetters" && <RootLetters scope={scope} onPick={pickRoot} />}
      {tab === "leitwords" && <LeitwordSearch scope={scope} />}

      {/* What is the root of a word */}
      {tab === "analyze" && (
        <div>
          <p className="text-stone-500 text-sm mb-4">
            הקלידו מילה כפי שהיא מופיעה בפסוק, גם עם תחיליות וסיומות (למשל רדידי, בעיר, וישמע), ותקבלו ממה היא בנויה ומה השורש שלה
          </p>
          <form onSubmit={handleAnalyze} className="flex gap-2 mb-6">
            <input
              type="text"
              value={analyzeQ}
              onChange={(e) => setAnalyzeQ(e.target.value)}
              placeholder="לדוגמה: רדידי"
              className="flex-1 border border-stone-300 rounded-xl px-4 py-2.5 text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-400 text-right"
              autoFocus
            />
            <button
              type="submit"
              disabled={analyzeQ.trim().length < 2}
              className="bg-amber-700 hover:bg-amber-800 disabled:opacity-40 text-white font-medium px-5 py-2.5 rounded-xl transition-colors"
            >
              נתח
            </button>
          </form>
          {lastAnalyzeQ && (
            <WordAnalysis key={`${lastAnalyzeQ}:${lastScope}`} q={lastAnalyzeQ} whole scope={lastScope} onPickRoot={pickFamily} />
          )}
        </div>
      )}

      {/* Basic */}
      {tab === "basic" && (
        <div>
          <p className="text-stone-500 text-sm mb-4">
            {nikudMode
              ? "חפש מילה או ביטוי בתנ״ך — התאמה מדויקת של הניקוד (טעמים יתעלמו)"
              : "חפש מילה או ביטוי בתנ״ך"}
          </p>
          <form onSubmit={handleBasic} className="flex gap-2 mb-4">
            <input
              type="text"
              ref={basicInputRef}
              value={basicQ}
              onChange={(e) => changeBasic(e.target.value)}
              placeholder={nikudMode ? "לדוגמה: בְּרֵאשִׁית" : "חפש מילה או ביטוי..."}
              className="flex-1 min-w-0 border border-stone-300 rounded-xl px-4 py-2.5 text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-400 text-right"
              autoFocus
            />
            <NikudToggle open={nikudKeyboard} onToggle={() => setNikudKeyboard((o) => !o)} controls="nikud-keyboard" />
            <button
              type="submit"
              disabled={basicQ.trim().length < 2 || loading}
              className="bg-amber-700 hover:bg-amber-800 disabled:opacity-40 text-white font-medium px-5 py-2.5 rounded-xl transition-colors"
            >
              חפש
            </button>
          </form>
          {nikudKeyboard && <NikudKeyboard id="nikud-keyboard" inputRef={basicInputRef} value={basicQ} onChange={changeBasic} />}
        </div>
      )}

      {/* Substring */}
      {tab === "substring" && (
        <div>
          <p className="text-stone-500 text-sm mb-4">
            {nikudMode
              ? "מוצא כל פסוק שמכיל את הרצף המבוקש — עם ניקוד מדויק (טעמים יתעלמו)"
              : "מוצא כל פסוק שמכיל את הרצף המבוקש — ללא ניקוד"}
          </p>
          <form onSubmit={handleSubstring} className="flex gap-2 mb-4">
            <input
              type="text"
              ref={substringInputRef}
              value={substringQ}
              onChange={(e) => changeSubstring(e.target.value)}
              placeholder={nikudMode ? "לדוגמה: רֵאשִׁי" : "לדוגמה: ראשי"}
              className="flex-1 min-w-0 border border-stone-300 rounded-xl px-4 py-2.5 text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-400 text-right"
              autoFocus
            />
            <NikudToggle open={nikudKeyboard} onToggle={() => setNikudKeyboard((o) => !o)} controls="nikud-keyboard" />
            <button
              type="submit"
              disabled={substringQ.trim().length < 2 || loading}
              className="bg-amber-700 hover:bg-amber-800 disabled:opacity-40 text-white font-medium px-5 py-2.5 rounded-xl transition-colors"
            >
              חפש
            </button>
          </form>
          {nikudKeyboard && <NikudKeyboard id="nikud-keyboard" inputRef={substringInputRef} value={substringQ} onChange={changeSubstring} />}
        </div>
      )}

      {/* Root + Binyan */}
      {tab === "root" && (
        <div>
          <p className="text-stone-500 text-sm mb-4">
            הקלד שורש (ללא ניקוד) ו/או בחר בניין וצורה — אפשר לשלב ביניהם כדי לצמצם לתוצאות שמתאימות לכל מה שנבחר.
          </p>
          <form onSubmit={handleRoot} className="flex gap-2 mb-4">
            <input
              type="text"
              value={rootQ}
              onChange={(e) => setRootQ(e.target.value)}
              placeholder="לדוגמה: ברא  אהב  שמר (אופציונלי)"
              className="flex-1 border border-stone-300 rounded-xl px-4 py-2.5 text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-400 text-right"
              autoFocus
            />
            <button
              type="submit"
              disabled={(!rootQ.trim() && stem === "all" && verbForm === "all") || loading}
              className="bg-amber-700 hover:bg-amber-800 disabled:opacity-40 text-white font-medium px-5 py-2.5 rounded-xl transition-colors"
            >
              חפש
            </button>
          </form>
          <div className="flex flex-wrap gap-2 mb-4">
            {BINYANIM.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setStem(b.id)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                  stem === b.id
                    ? "bg-amber-700 text-white"
                    : "bg-white border border-stone-200 text-stone-700 hover:border-amber-400"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <span className="text-stone-500 text-sm">צורה:</span>
            {VERB_FORM_OPTIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setVerbForm(f.id)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  verbForm === f.id
                    ? "bg-amber-700 text-white"
                    : "bg-white border border-stone-200 text-stone-700 hover:border-amber-400"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          {rootHint.length > 0 && (
            <div className="bg-sky-50 border border-sky-200 rounded-xl px-4 py-3 mb-4 text-sm text-sky-900">
              <p className="mb-2">
                ״{lastRootQ}״ היא צורת הכפלה של שורש תלת־אותי (כמו כִּלְכֵּל מ־כול, או חֳמַרְמַר מ־חמר), והפעלים בצורה הזו רשומים תחת השורש. החיפוש למטה מציג רק מילים שנכתבות ״{lastRootQ}״, כמו שמות ושמות עצם.
              </p>
              <div className="flex flex-wrap gap-2">
                {rootHint.map((h) => (
                  <button
                    key={h.letters}
                    type="button"
                    onClick={() => pickRoot(h.plain)}
                    className="bg-white border border-sky-300 hover:bg-sky-100 rounded-lg px-3 py-1 font-medium transition-colors"
                  >
                    חפש את השורש {[...h.letters].join("־")} <span className="text-xs text-sky-600">({h.count} פעלים בצורה זו)</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {searched && senseWordCount > 1 && (
            <RootSenses
              senses={rootSenses}
              selected={senseIds}
              mode={senseMode}
              onChange={(ids) => changeSenses(ids)}
              onModeChange={(mode) => changeSenses(senseIds, mode)}
              disabled={loading}
            />
          )}
        </div>
      )}

      {/* Etymology (word -> full etymological family) */}
      {tab === "etymology" && (
        <div>
          <p className="text-stone-500 text-sm mb-4">
            הקלד מילה (ללא ניקוד) — ימצאו כל המילים שקשורות אליה אטימולוגית: אם המילה עצמה שורש, יופיעו כל הנגזרים ממנה; אם היא צורה נגזרת, יופיעו גם המילים ה״אחיות״ שנגזרו מאותו שורש קדום, לא רק הנגזרות ממנה עצמה.
          </p>
          <form onSubmit={handleEtymology} className="flex gap-2 mb-4">
            <input
              type="text"
              value={wordQ}
              onChange={(e) => setWordQ(e.target.value)}
              placeholder="לדוגמה: תפוח"
              className="flex-1 border border-stone-300 rounded-xl px-4 py-2.5 text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-400 text-right"
              autoFocus
            />
            <button
              type="submit"
              disabled={wordQ.trim().length < 2 || loading}
              className="bg-amber-700 hover:bg-amber-800 disabled:opacity-40 text-white font-medium px-5 py-2.5 rounded-xl transition-colors"
            >
              חפש
            </button>
          </form>
        </div>
      )}

      {/* Mishkal (noun/adjective pattern) */}
      {tab === "mishkal" && (
        <div>
          <p className="text-stone-500 text-sm mb-4">
            בחר משקל ותקבל את כל הפסוקים שיש בהם שם עצם או שם תואר במשקל הזה. אפשר לצמצם לשמות עצם או לתארים בלבד, ולשורש מסוים.
          </p>
          <form onSubmit={handleMishkal} className="space-y-3 mb-4">
            <div className="flex gap-2">
              <select
                value={mishkalQ}
                onChange={(e) => setMishkalQ(e.target.value)}
                disabled={!mishkalList}
                className="flex-1 min-w-0 border border-stone-300 rounded-xl px-4 py-2.5 text-stone-800 bg-white focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                <option value="">{mishkalList ? "בחר משקל…" : "טוען משקלים…"}</option>
                {MISHKAL_SECTIONS.map((section) => (
                  <optgroup key={section.prefix} label={section.label}>
                    {(mishkalList ?? [])
                      .filter((m) => m.gesenius.startsWith(section.prefix))
                      .map((m) => (
                        <option key={m.mishkal} value={m.mishkal}>
                          {m.mishkal} · {m.translit} · {(m.nouns + m.adjectives).toLocaleString()} מילים
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
              <button
                type="submit"
                disabled={!mishkalQ || loading}
                className="bg-amber-700 hover:bg-amber-800 disabled:opacity-40 text-white font-medium px-5 py-2.5 rounded-xl transition-colors"
              >
                חפש
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {MISHKAL_KINDS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setMishkalKind(k.id)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    mishkalKind === k.id
                      ? "bg-amber-700 text-white"
                      : "bg-white border border-stone-200 text-stone-700 hover:border-amber-400"
                  }`}
                >
                  {k.label}
                </button>
              ))}
              <input
                type="text"
                value={mishkalRoot}
                onChange={(e) => setMishkalRoot(e.target.value)}
                placeholder="שורש (אופציונלי), למשל שפט"
                className="w-56 max-w-full border border-stone-300 rounded-lg px-3 py-1.5 text-sm text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-400 text-right"
              />
            </div>
          </form>
          <p className="text-stone-400 text-xs mb-4">
            הסיווג אוטומטי, לפי הדקדוק של גזניוס (§84–86), ומכסה כ־68% משמות העצם וכ־62% משמות התואר בתנ״ך.
          </p>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex flex-col items-center gap-3 py-10">
          <svg className="animate-spin h-7 w-7 text-amber-600" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <button
            type="button"
            onClick={cancelSearch}
            className="text-sm text-stone-500 hover:text-stone-700 underline underline-offset-2 transition-colors"
          >
            בטל חיפוש
          </button>
        </div>
      )}

      {/* Results */}
      {!loading && searched && (
        isEmpty ? (
          tab === "mishkal" ? (
            <p className="text-stone-500 text-center py-6">לא נמצאו מילים במשקל הזה בסינון שנבחר</p>
          ) : narrowedBySense ? (
            <p className="text-stone-500 text-center py-6">אין תוצאות במשמעויות שנבחרו</p>
          ) : lastFilters.favorites || lastFilters.unread ? (
            <p className="text-stone-500 text-center py-6">
              אין תוצאות {lastFilters.favorites && lastFilters.unread ? "באהובים שעוד לא קראת" : lastFilters.favorites ? "באהובים שלך" : "בפסוקים שעוד לא קראת"}
            </p>
          ) : (
            <NotSeeded />
          )
        ) : (
          <>
            {/* Sub-tabs: direct vs. etymologically-related results (root search only) */}
            {tab === "root" && !narrowedBySense && (rootEtymTotal ?? 0) > 0 && (
              <div className="flex gap-2 mb-4">
                <button
                  type="button"
                  onClick={() => switchRootView("direct")}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                    rootView === "direct" ? "bg-amber-700 text-white" : "bg-white border border-stone-200 text-stone-600 hover:border-amber-400"
                  }`}
                >
                  תוצאות ישירות · {rootDirectTotal?.toLocaleString()}
                </button>
                <button
                  type="button"
                  onClick={() => switchRootView("etymological")}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                    rootView === "etymological" ? "bg-amber-700 text-white" : "bg-white border border-stone-200 text-stone-600 hover:border-amber-400"
                  }`}
                >
                  קשר אטימולוגי · {rootEtymTotal?.toLocaleString()}
                </button>
              </div>
            )}

            {/* Group switcher (etymology tab only) — shown when the typed word matched more
                than one distinct word-sense/root family, so homograph families are never
                silently merged into one blob. */}
            {tab === "etymology" && etymGroups.length > 1 && (
              <div className="flex flex-wrap gap-2 mb-4">
                {etymGroups.map((g) => (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => switchGroup(g.key)}
                    className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors text-right ${
                      activeGroupKey === g.key ? "bg-amber-700 text-white" : "bg-white border border-stone-200 text-stone-600 hover:border-amber-400"
                    }`}
                  >
                    <span>{g.label}</span>
                    {g.rootLabel && <span className="opacity-75"> · מהשורש {g.rootLabel}</span>}
                    <span className="opacity-75"> · {g.total.toLocaleString()}</span>
                  </button>
                ))}
              </div>
            )}

            {tab === "mishkal" && mishkalWords.length > 0 && (
              <div className="bg-white border border-stone-200 rounded-xl p-4 mb-4">
                <p className="text-stone-600 text-sm font-medium mb-2">
                  {mishkalWords.length.toLocaleString()} מילים במשקל {lastMishkal.mishkal}
                </p>
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                  {mishkalWords.map((w) => (
                    <span
                      key={w.strongs}
                      title={w.uncertainRoot ? "השורש משוער, ולכן הסיווג פחות ודאי" : undefined}
                      className={`text-sm rounded-lg px-2 py-0.5 ${
                        w.uncertainRoot ? "bg-stone-50 text-stone-500 border border-dashed border-stone-300" : "bg-amber-50 text-stone-700"
                      }`}
                    >
                      {w.form}
                      <span className="text-xs text-stone-400 ms-1">{w.tokens}</span>
                    </span>
                  ))}
                </div>
                {mishkalWords.some((w) => w.uncertainRoot) && (
                  <p className="text-stone-400 text-xs mt-2">מילים במסגרת מקווקוות: השורש שלהן משוער, ולכן הסיווג פחות ודאי.</p>
                )}
              </div>
            )}

            {showingEtym && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4">
                <p className="text-stone-600 text-sm leading-relaxed">
                  הפסוקים ברשימה זו אינם מכילים את השורש שחיפשת עצמו, אלא מילים שמקורן בשורש קרוב או נגזר ממנו — קשר היסטורי-לשוני ולא התאמה ישירה.
                </p>
              </div>
            )}

            <div className="flex items-center justify-between flex-wrap gap-2 my-4">
              <p className="text-stone-500 text-sm">
                נמצאו {total?.toLocaleString()} פסוקים
                {occurrences != null && ` (${occurrences.toLocaleString()} מופעים)`}
                {pages > 1 && ` · עמוד ${page} מתוך ${pages}`}
              </p>
              {pages > 1 && (
                <div className="flex gap-2">
                  <button onClick={() => goToPage(page - 1)} disabled={page <= 1 || loading}
                    className="px-4 py-2 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 disabled:opacity-40 transition-colors text-sm">
                    → הקודם
                  </button>
                  <span className="px-4 py-2 text-stone-500 text-sm">{page} / {pages}</span>
                  <button onClick={() => goToPage(page + 1)} disabled={page >= pages || loading}
                    className="px-4 py-2 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 disabled:opacity-40 transition-colors text-sm">
                    הבא ←
                  </button>
                </div>
              )}
            </div>
            {tab === "substring" && (
              <WordAnalysis
                key={`${lastSubstringQ}:${lastScope}`}
                q={lastSubstringQ}
                whole={false}
                scope={lastScope}
                onPickRoot={pickFamily}
                compact
              />
            )}
            <div className="space-y-3">
              {results.map((r, i) => (
                <ResultCard key={`${r.book}-${r.chapter}-${r.verse}`} r={r} num={(page - 1) * pageSize + i + 1} />
              ))}
            </div>
            {pages > 1 && (
              <div className="flex gap-2 justify-center mt-6">
                <button onClick={() => goToPage(page - 1)} disabled={page <= 1 || loading}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 disabled:opacity-40 transition-colors text-sm">
                  → הקודם
                </button>
                <span className="px-4 py-2 text-stone-500 text-sm">{page} / {pages}</span>
                <button onClick={() => goToPage(page + 1)} disabled={page >= pages || loading}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 disabled:opacity-40 transition-colors text-sm">
                  הבא ←
                </button>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}
