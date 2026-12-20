"use client";

import HeartIcon from "@/app/components/HeartIcon";

export type VerseFilters = { favorites: boolean; unread: boolean };
export const NO_FILTERS: VerseFilters = { favorites: false, unread: false };

function Chip({ on, onClick, title, children }: { on: boolean; onClick: () => void; title: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={title}
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors ${
        on ? "border-amber-400 bg-amber-50 text-amber-900 shadow-sm" : "border-stone-200 bg-white text-stone-600 hover:border-amber-300 hover:text-stone-800"
      }`}
    >
      {children}
    </button>
  );
}

// The signed-in user's filters on verse results: only favorites, only verses not read yet. Both
// together = favorites still unread.
export default function VerseFilterChips({ value, onChange }: { value: VerseFilters; onChange: (f: VerseFilters) => void }) {
  return (
    <div className="flex items-center gap-2 sm:border-r sm:border-stone-200 sm:pr-3 sm:mr-1" role="group" aria-label="סינון התוצאות">
      <Chip on={value.favorites} onClick={() => onChange({ ...value, favorites: !value.favorites })} title="רק פסוקים שסימנת כאהובים">
        <HeartIcon filled={value.favorites} size={14} />
        רק באהובים
      </Chip>
      <Chip on={value.unread} onClick={() => onChange({ ...value, unread: !value.unread })} title="בלי פסוקים שסימנת כנקראו בקורא">
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`w-3.5 h-3.5 ${value.unread ? "text-amber-600" : "text-stone-400"}`}>
          <path d="M3 4.5h5a2 2 0 0 1 2 2V16a1.5 1.5 0 0 0-1.5-1.5H3zM17 4.5h-5a2 2 0 0 0-2 2V16a1.5 1.5 0 0 1 1.5-1.5H17z" />
        </svg>
        רק מה שעוד לא קראתי
      </Chip>
    </div>
  );
}
