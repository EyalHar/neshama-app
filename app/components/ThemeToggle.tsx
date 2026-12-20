"use client";

import { useEffect, useSyncExternalStore } from "react";
import { THEME_EVENT, THEME_KEY, parseTheme, type Theme } from "./theme";

const OPTIONS: { id: Theme; label: string; icon: React.ReactNode }[] = [
  {
    id: "light",
    label: "בהיר",
    icon: (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" className="w-3.5 h-3.5">
        <circle cx="10" cy="10" r="3.2" />
        <path d="M10 2.5v1.8M10 15.7v1.8M2.5 10h1.8M15.7 10h1.8M4.7 4.7l1.3 1.3M14 14l1.3 1.3M4.7 15.3 6 14M14 6l1.3-1.3" />
      </svg>
    ),
  },
  {
    id: "system",
    label: "לפי המכשיר",
    icon: (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="w-3.5 h-3.5">
        <rect x="3" y="4" width="14" height="9.5" rx="1.5" />
        <path d="M7.5 16.5h5M10 13.5v3" />
      </svg>
    ),
  },
  {
    id: "dark",
    label: "כהה",
    icon: (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true" className="w-3.5 h-3.5">
        <path d="M15.5 12.3A6 6 0 0 1 7.7 4.5a6 6 0 1 0 7.8 7.8Z" />
      </svg>
    ),
  },
];

function subscribe(onChange: () => void) {
  const media = matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener("storage", onChange);
  media.addEventListener("change", onChange);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onChange);
    media.removeEventListener("change", onChange);
  };
}

// The theme switch in the sidebar footer: light / device / dark
export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, () => parseTheme(localStorage.getItem(THEME_KEY)), () => "system" as const);
  const systemDark = useSyncExternalStore(subscribe, () => matchMedia("(prefers-color-scheme: dark)").matches, () => false);
  const dark = theme === "dark" || (theme === "system" && systemDark);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  function choose(id: Theme) {
    if (id === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, id);
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  return (
    <div role="radiogroup" aria-label="ערכת צבעים" className="flex rounded-lg bg-stone-800/80 p-0.5">
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={theme === o.id}
          title={o.label}
          onClick={() => choose(o.id)}
          className={`flex-1 flex items-center justify-center gap-1 rounded-md py-1 text-[11px] transition-colors ${
            theme === o.id ? "bg-stone-700 text-amber-200 shadow-sm" : "text-stone-400 hover:text-amber-200"
          }`}
        >
          {o.icon}
          <span className={o.id === "system" ? "sr-only" : ""}>{o.label}</span>
        </button>
      ))}
    </div>
  );
}
