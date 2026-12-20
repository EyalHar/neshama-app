"use client";

import { useEffect } from "react";

// Registers public/sw.js (offline reading for the installed app). Production only: in development
// a cached page would hide fresh changes.
export default function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}

// The caches holding a user's pages and passages (with read status): dropped on sign-out
export function clearPersonalCaches() {
  if ("caches" in window) for (const name of ["pages-v1", "reader-v1"]) caches.delete(name);
}
