import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "שַׁלְהֶבֶתְ יָה: חיבור אישי לתנ״ך",
    short_name: "שלהבת יה",
    description: "קריאה בתנ״ך, מעקב התקדמות וכלי לימוד",
    lang: "he",
    dir: "rtl",
    start_url: "/tanakh",
    scope: "/",
    display: "standalone",
    background_color: "#1c1917",
    theme_color: "#1c1917",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
