"use client";

import type { RootSense, RootWord, SenseMode } from "@/lib/rootSenses";

const MODES: { id: SenseMode; label: string }[] = [
  { id: "only", label: "רק במשמעות" },
  { id: "without", label: "ללא המשמעות" },
];

const KIND_TITLES = {
  mixed: "קשורות ליותר ממשמעות אחת",
  names: "שמות אנשים ומקומות",
};

const sumCounts = (words: RootWord[]) => words.reduce((sum, w) => sum + w.count, 0);

// The meanings of the searched root. Nothing chosen = no narrowing; choosing a meaning, or single
// words of it, leaves only their verses ("only") or drops those words ("without").
export default function RootSenses({ senses, selected, mode, onChange, onModeChange, disabled }: {
  senses: RootSense[];
  selected: string[];
  mode: SenseMode;
  onChange: (ids: string[]) => void;
  onModeChange: (mode: SenseMode) => void;
  disabled: boolean;
}) {
  const chosen = new Set(selected);

  function toggle(ids: string[]) {
    const allOn = ids.every((id) => chosen.has(id));
    onChange(allOn ? selected.filter((id) => !ids.includes(id)) : [...new Set([...selected, ...ids])]);
  }

  return (
    <section aria-label="סינון לפי משמעות" className="bg-white border border-stone-200 rounded-2xl p-4 mb-4 shadow-sm">
      <div className="flex items-baseline justify-between gap-3 mb-1">
        <h2 className="font-semibold text-stone-800">סינון לפי משמעות</h2>
        {selected.length > 0 && (
          <button type="button" onClick={() => onChange([])} disabled={disabled} className="text-sm text-amber-700 hover:underline disabled:opacity-40">
            נקה סינון
          </button>
        )}
      </div>
      <div role="group" aria-label="אופן הסינון" className="flex gap-2 my-2">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={mode === m.id}
            disabled={disabled}
            onClick={() => onModeChange(m.id)}
            className={`rounded-lg border px-3 py-1 text-sm transition-colors disabled:opacity-60 ${
              mode === m.id ? "bg-amber-700 border-amber-700 text-white" : "bg-white border-stone-200 text-stone-600 hover:border-amber-400"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="text-stone-500 text-xs mb-3">
        בחרו משמעות שלמה, או רק מילים מסוימות מתוכה. ליד כל מילה: מספר המופעים. החלוקה וההגדרות (באנגלית) לפי מילון Strong&apos;s.
      </p>

      <div className="space-y-2 max-h-96 overflow-y-auto">
        {senses.map((s) => {
          const ids = s.words.map((w) => w.id);
          const onCount = ids.filter((id) => chosen.has(id)).length;
          const state = onCount === 0 ? false : onCount === ids.length ? true : "mixed";
          return (
            <div key={s.key} className={`rounded-xl border p-3 transition-colors ${state ? "border-amber-400 bg-amber-50" : "border-stone-200"}`}>
              <button
                type="button"
                role="checkbox"
                aria-checked={state}
                disabled={disabled}
                onClick={() => toggle(ids)}
                className="w-full flex items-start gap-2.5 text-right disabled:opacity-60"
              >
                <span
                  aria-hidden="true"
                  className={`mt-1 shrink-0 w-4 h-4 rounded border flex items-center justify-center text-[11px] leading-none ${
                    state ? "bg-amber-700 border-amber-700 text-white" : "border-stone-300 bg-white"
                  }`}
                >
                  {state === true ? "✓" : state === "mixed" ? "–" : ""}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="font-medium text-stone-800">{s.kind === "sense" ? s.lemmaHe : KIND_TITLES[s.kind]}</span>
                  <span className="text-xs text-stone-500 ms-2">{sumCounts(s.words).toLocaleString()} מופעים</span>
                  {s.definition && (
                    <span dir="ltr" title={s.definition} className="block text-xs text-stone-500 text-left line-clamp-2">{s.definition}</span>
                  )}
                </span>
              </button>

              <div className="flex flex-wrap gap-1.5 mt-2 ms-6">
                {s.words.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    aria-pressed={chosen.has(w.id)}
                    disabled={disabled}
                    onClick={() => toggle([w.id])}
                    title={w.definition}
                    className={`rounded-lg border px-2.5 py-1 text-sm transition-colors disabled:opacity-60 ${
                      chosen.has(w.id) ? "bg-amber-700 border-amber-700 text-white" : "bg-white border-stone-200 text-stone-700 hover:border-amber-400"
                    }`}
                  >
                    {w.lemmaHe}
                    <span className="text-xs opacity-75 ms-1.5">{w.count.toLocaleString()}</span>
                    {w.forms.length > 0 && <span className="block text-xs opacity-75">{w.forms.join(", ")}</span>}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
