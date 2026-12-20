"use client";

import type { ReactNode } from "react";
import GematriaSettings from "./GematriaSettings";
import { CUSTOMS, type Custom } from "@/lib/custom";
import type { KetivQere } from "@/lib/tanakh";
import type { GematriaMethod } from "@/lib/gematria";
import { FONT_SIZES, TEXT_VIEWS, type TextView } from "@/lib/readerText";

export type ReaderPrefs = {
  textView: TextView;
  fontSizeIndex: number;
  showSpecialLetters: boolean;
  showQamatsQatan: boolean;
  graySilent: boolean;
  showSpecialNikud: boolean;
  showMitzvot: boolean;
  showGematria: boolean;
  gematriaMethods: GematriaMethod[];
  ketivQere: KetivQere;
  custom: Custom;
};

// The preference each control writes (localStorage key → value) is decided by the reader
export type ReaderPrefSetters = {
  textView: (v: TextView) => void;
  fontSize: (i: number) => void;
  specialLetters: (on: boolean) => void;
  qamatsQatan: (on: boolean) => void;
  silent: (on: boolean) => void;
  specialNikud: (on: boolean) => void;
  mitzvot: (on: boolean) => void;
  gematria: (on: boolean) => void;
  gematriaMethods: (m: GematriaMethod[]) => void;
  ketivQere: (v: KetivQere) => void;
  custom: (v: Custom) => void;
};

const KETIV_QERE_OPTIONS: { id: KetivQere; label: string; title: string }[] = [
  { id: "both", label: "שניהם", title: "הכתיב בסוגריים עגולים והקרי בסוגריים מרובעים" },
  { id: "qere", label: "קרי", title: "רק המילים כפי שקוראים אותן" },
  { id: "ketiv", label: "כתיב", title: "רק המילים כפי שהן כתובות" },
];

// A sample of each view, on the first words of Genesis 1:3
const VIEW_SAMPLE: Record<TextView, string> = {
  full: "יְהִ֣י א֑וֹר",
  nikud: "יְהִי אוֹר",
  punct: "יְהִי אוֹר,",
  scroll: "יהי אור",
};

function Section({ title, children, note }: { title: string; children: ReactNode; note?: string }) {
  return (
    <section className="py-2.5 first:pt-0.5 last:pb-0.5 border-b last:border-b-0 border-stone-100">
      <h3 className="text-[11px] font-semibold tracking-wide text-stone-400 mb-1.5">{title}</h3>
      {children}
      {note && <p className="mt-1.5 text-[11px] leading-snug text-stone-400">{note}</p>}
    </section>
  );
}

function Segmented<T extends string>({ label, options, value, onChange, disabled }: {
  label: string;
  options: { id: T; label: string; title?: string }[];
  value: T;
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
      {label}
      <div className={`flex rounded-lg bg-stone-100 p-0.5 ${disabled ? "opacity-50" : ""}`} role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={value === o.id}
            title={o.title}
            disabled={disabled}
            onClick={() => onChange(o.id)}
            className={`px-2 py-0.5 rounded-md transition-colors ${value === o.id ? "bg-white text-amber-800 font-medium shadow-sm" : "hover:text-stone-700"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Check({ checked, onChange, accent, title, children }: {
  checked: boolean;
  onChange: (on: boolean) => void;
  accent: string;
  title?: string;
  children: ReactNode;
}) {
  return (
    <label className="flex items-center gap-2 py-0.5 text-xs text-stone-600 cursor-pointer select-none" title={title}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className={`${accent} w-3.5 h-3.5`} />
      <span>{children}</span>
    </label>
  );
}

// The reader's display settings, in three groups: how the text looks, what is marked on it, and
// reading customs
export default function ReaderSettings({ prefs, set }: { prefs: ReaderPrefs; set: ReaderPrefSetters }) {
  const scroll = prefs.textView === "scroll";
  return (
    <div className="w-[17.5rem] max-w-[calc(100vw-2.5rem)]">
      <Section
        title="תצוגת הטקסט"
        note={prefs.textView === "punct" ? "הפיסוק נגזר מהטעמים המפסיקים: אתנחתא, וזקף או סגולתא בסוף משפט של שלוש מילים ומעלה." : scroll ? "כתב סת״ם עם תגים, הכתיב בלבד. עמודות של 42 שורות ברוחב ״למשפחותיכם״ שלוש פעמים, שורות מיושרות במתיחת אותיות, פרשות פתוחות וסתומות. ריחוף על מילה מראה את מקום הפסוק." : undefined}
      >
        <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="תצוגת הטקסט">
          {TEXT_VIEWS.map((o) => {
            const on = prefs.textView === o.id;
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={on}
                title={o.title}
                onClick={() => set.textView(o.id)}
                className={`flex flex-col items-center gap-0.5 rounded-xl border px-2 py-1.5 transition-colors ${
                  on ? "border-amber-400 bg-amber-50 text-amber-900 ring-1 ring-amber-300" : "border-stone-200 text-stone-600 hover:border-amber-300 hover:bg-stone-50"
                }`}
              >
                <span className={`text-base leading-tight ${o.id === "scroll" ? "font-stam-ashkenaz text-lg" : ""}`}>{VIEW_SAMPLE[o.id]}</span>
                <span className="text-[11px]">{o.label}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-stone-500">
          גודל הטקסט
          <div className="flex items-end rounded-lg bg-stone-100 p-0.5" role="radiogroup" aria-label="גודל הטקסט">
            {FONT_SIZES.map((size, i) => (
              <button
                key={size}
                type="button"
                role="radio"
                aria-checked={prefs.fontSizeIndex === i}
                title={["קטן", "רגיל", "גדול", "גדול מאוד"][i]}
                onClick={() => set.fontSize(i)}
                style={{ fontSize: `${0.7 + i * 0.17}rem` }}
                className={`w-8 h-7 rounded-md leading-none transition-colors ${
                  prefs.fontSizeIndex === i ? "bg-white text-amber-800 font-semibold shadow-sm" : "text-stone-500 hover:text-stone-700"
                }`}
              >
                א
              </button>
            ))}
          </div>
        </div>
      </Section>

      <Section title="סימונים על הטקסט" note={scroll ? "בתצוגת ספר תורה מוצגות רק האותיות המיוחדות, כמו בספר עצמו." : undefined}>
        <div className={`flex flex-col ${scroll ? "opacity-45 pointer-events-none" : ""}`} aria-disabled={scroll}>
          <Check checked={prefs.showSpecialLetters} onChange={set.specialLetters} accent="accent-amber-600">
            אותיות מיוחדות <span className="text-stone-400">(רבתי, זעירא, תלויה)</span>
          </Check>
          <Check checked={prefs.showQamatsQatan} onChange={set.qamatsQatan} accent="accent-sky-600" title="אות שמתחתיה קמץ קטן (קָמָץ חָטוּף) נצבעת בכחול">
            קמץ קטן <span className="text-sm text-stone-700">(<span className="text-sky-700">כׇּ</span>ל)</span>
          </Check>
          <Check
            checked={prefs.graySilent}
            onChange={set.silent}
            accent="accent-stone-500"
            title="אות שנכתבת ואינה נשמעת, כשזה לא מובן מאליו, נצבעת באפור: א׳ אחרי אות שימוש, כמו וֵאלֹהֵי ולֵאמֹר. א׳ רגילה כמו ברֹאשׁ ובלֹא נשארת רגילה"
          >
            אותיות שאינן נהגות <span className="text-sm text-stone-700">(וֵ<span className="text-stone-400">א</span>לֹהֵי)</span>
          </Check>
          <Check checked={prefs.showSpecialNikud} onChange={set.specialNikud} accent="accent-rose-600" title="דגש באותיות גרוניות, נקודות על האותיות, חטף תחת אות שאינה גרונית, דחיק ואתי מרחיק; העבר את העכבר על האות לפירוט">
            ניקוד מיוחד
          </Check>
          <Check
            checked={prefs.showMitzvot}
            onChange={set.mitzvot}
            accent="accent-emerald-600"
            title="המילים שמהן נלמדת כל אחת מתרי״ג המצוות לפי ספר החינוך: קו ירוק למצוות עשה, אדום למצוות לא תעשה; ריחוף מציג את המצווה. מקור: ספר החינוך, מהדורת ספריא המנוקדת (CC0)"
          >
            מקור המצוות (<a href="https://www.sefaria.org/Sefer_HaChinukh?lang=he" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="underline decoration-dotted hover:text-emerald-700">ספר החינוך</a>)
          </Check>
          <div className="py-0.5">
            <GematriaSettings enabled={prefs.showGematria} methods={prefs.gematriaMethods} onToggle={set.gematria} onMethodsChange={set.gematriaMethods} />
          </div>
        </div>
      </Section>

      <Section title="נוסח ומנהג">
        <div className="flex flex-col gap-1.5">
          <Segmented label="קרי וכתיב" options={KETIV_QERE_OPTIONS} value={scroll ? "ketiv" : prefs.ketivQere} onChange={set.ketivQere} disabled={scroll} />
          <div title="קובע את הפטרת השבוע, את שמות הטעמים בעץ הטעמים ואת כתב הסת״ם">
            <Segmented label="מנהג" options={CUSTOMS} value={prefs.custom} onChange={set.custom} />
          </div>
        </div>
      </Section>
    </div>
  );
}
