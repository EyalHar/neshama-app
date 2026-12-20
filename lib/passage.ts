import type { Leitword } from "./leitwords";
import type { Parashiya, VerseRef } from "./divisions";
import type { SpecialLetterMark, VersionNote } from "./tanakh";
import type { ReaderNikudMark } from "./readerNikudMarks";
import type { MitzvahMark } from "./mitzvot";

// Shapes returned by GET /api/tanakh for a chapter or a verse range (parasha / parashiya)

export type PassageVerse = { chapter: number; verse: number; text: string };
export type PassageMark = SpecialLetterMark & { chapter: number };
export type PassageNote = VersionNote & { chapter: number };
export type PassageNikudMark = ReaderNikudMark & { chapter: number };
export type PassageMitzvahMark = MitzvahMark & { chapter: number };
export type PassageSection = Parashiya & { leitwords: Leitword[] | null };

export type PassageResponse = {
  verses: PassageVerse[];
  chapterVerseCounts: Record<number, number>;
  specialLetters: PassageMark[];
  versionNotes: PassageNote[];
  nikudMarks: PassageNikudMark[];
  mitzvot: PassageMitzvahMark[];
  leitwords: Leitword[];
  sections: PassageSection[];
  breaks: { at: VerseRef; type: "פ" | "ס" }[]; // open / closed sections ending in the passage
  readVerses: string[]; // "chapter:verse"
  favoriteVerses: string[];
  completedChapters: number[];
  partialChapters: number[];
  completedBooks: string[];
  partialBooks: string[];
  favoriteChapters: number[];
  favoriteParashiyot: string[]; // "chapter:verse" each starts on
  notes: import("./notes").VerseNoteItem[];
};

// GET /api/tanakh/weekly: this week's parasha and haftarah
export type WeeklyReading = {
  name: string;
  book: string;
  start: VerseRef;
  end: VerseRef;
  // The range is exactly one parasha, so division mode shows it as a single unit
  isUnit: boolean;
};

export const inRef = (ref: VerseRef, start: VerseRef, end: VerseRef) =>
  (ref[0] > start[0] || (ref[0] === start[0] && ref[1] >= start[1])) &&
  (ref[0] < end[0] || (ref[0] === end[0] && ref[1] <= end[1]));
