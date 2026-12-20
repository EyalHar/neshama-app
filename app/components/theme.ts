// Site theme: "light", "dark" or "system" (follows the device), kept in localStorage. The dark
// theme is a class on <html> that remaps Tailwind's palette (app/theme-dark.css).
export type Theme = "light" | "dark" | "system";
export const THEME_KEY = "theme";
export const THEME_EVENT = "theme-change";

export const parseTheme = (v: string | null): Theme => (v === "light" || v === "dark" ? v : "system");

// Runs in <head> before the first paint, so a dark page never flashes light
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;
