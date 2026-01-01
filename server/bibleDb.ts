import { eq, and } from "drizzle-orm";
import { getDb } from "./db";
import { bibleBooks, bibleVerses } from "../drizzle/schema";

/**
 * Buscar todos os livros de uma versão da Bíblia
 */
export async function getBooks(version: string = "nvi") {
  const db = await getDb();
  if (!db) {
    console.warn("[BibleDb] Database not available");
    return [];
  }

  const books = await db
    .select()
    .from(bibleBooks)
    .where(eq(bibleBooks.version, version))
    .orderBy(bibleBooks.order);

  return books;
}

/**
 * Buscar versículos de um capítulo específico
 */
export async function getVersesFromChapter(
  bookAbbrev: string,
  chapter: number,
  version: string = "nvi"
) {
  const db = await getDb();
  if (!db) {
    console.warn("[BibleDb] Database not available");
    return [];
  }

  // Primeiro, encontrar o livro
  const [book] = await db
    .select()
    .from(bibleBooks)
    .where(
      and(
        eq(bibleBooks.version, version),
        eq(bibleBooks.abbrev, bookAbbrev)
      )
    )
    .limit(1);

  if (!book) {
    console.warn(`[BibleDb] Book not found: ${bookAbbrev} (${version})`);
    return [];
  }

  // Buscar versículos do capítulo
  const verses = await db
    .select()
    .from(bibleVerses)
    .where(
      and(
        eq(bibleVerses.bookId, book.id),
        eq(bibleVerses.chapter, chapter)
      )
    )
    .orderBy(bibleVerses.verse);

  return verses.map((v) => ({
    ...v,
    bookName: book.name,
    bookAbbrev: book.abbrev,
  }));
}

/**
 * Buscar um livro aleatório para geração automática
 * Prioriza livros populares como Salmos, Provérbios, João, etc.
 */
export async function getRandomChapter(version: string = "nvi") {
  const popularBooks = [
    { abbrev: "sl", chapters: [23, 91, 121, 1, 27, 37, 46, 100, 139, 150] }, // Salmos
    { abbrev: "pv", chapters: [3, 4, 16, 22, 31] }, // Provérbios
    { abbrev: "jo", chapters: [3, 14, 15, 17] }, // João
    { abbrev: "rm", chapters: [8, 12] }, // Romanos
    { abbrev: "1co", chapters: [13] }, // 1 Coríntios
    { abbrev: "fp", chapters: [4] }, // Filipenses
    { abbrev: "is", chapters: [40, 41, 43, 53] }, // Isaías
    { abbrev: "mt", chapters: [5, 6, 7] }, // Mateus
  ];

  const randomBook = popularBooks[Math.floor(Math.random() * popularBooks.length)];
  const randomChapter = randomBook.chapters[Math.floor(Math.random() * randomBook.chapters.length)];

  return {
    bookAbbrev: randomBook.abbrev,
    chapter: randomChapter,
  };
}

/**
 * Buscar informações de um livro específico
 */
export async function getBookInfo(bookAbbrev: string, version: string = "nvi") {
  const db = await getDb();
  if (!db) {
    console.warn("[BibleDb] Database not available");
    return null;
  }

  const [book] = await db
    .select()
    .from(bibleBooks)
    .where(
      and(
        eq(bibleBooks.version, version),
        eq(bibleBooks.abbrev, bookAbbrev)
      )
    )
    .limit(1);

  return book || null;
}
