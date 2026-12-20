"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

// Offline, the installed app shows passages saved on earlier visits (public/sw.js); marking
// verses read needs the network
export default function OfflineNotice() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  if (online) return null;
  return (
    <div role="status" className="mb-4 flex items-center gap-2.5 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm text-stone-600 shadow-sm">
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" className="w-4 h-4 shrink-0 text-amber-600">
        <path d="M2.5 7.5a11 11 0 0 1 15 0M5 10.5a7 7 0 0 1 10 0M7.6 13.4a3 3 0 0 1 4.8 0M3 3l14 14" />
      </svg>
      אין חיבור לרשת. מוצגים פרקים שכבר נפתחו במכשיר הזה; סימון קריאה יחזור כשהחיבור יחזור.
    </div>
  );
}
