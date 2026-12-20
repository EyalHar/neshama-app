import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import Sidebar from "./components/Sidebar";
import SessionWrapper from "./components/SessionWrapper";
import NotebookCollector from "./components/NotebookCollector";
import ServiceWorker from "./components/ServiceWorker";
import { THEME_SCRIPT } from "./components/theme";

const geist = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "שַׁלְהֶבֶתְ יָֽה",
  description: "חיבור אישי לתורה נביאים וכתובים",
  appleWebApp: { capable: true, title: "שלהבת יה", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#1c1917",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="he" suppressHydrationWarning className={`${geist.variable} h-full print:h-auto antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="h-full flex flex-col md:flex-row bg-stone-50 overflow-hidden print:h-auto print:overflow-visible print:block print:bg-white">
        <SessionWrapper>
          <main className="flex-1 h-full overflow-y-auto print:h-auto print:overflow-visible">{children}</main>
          <Sidebar />
          <NotebookCollector />
          <ServiceWorker />
        </SessionWrapper>
      </body>
    </html>
  );
}
