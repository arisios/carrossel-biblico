import mysql from "mysql2/promise";
import fs from "fs";
import dotenv from "dotenv";

dotenv.config();

const BIBLE_BOOKS_INFO = [
  { abbrev: "gn", name: "Gênesis", testament: "old", order: 1 },
  { abbrev: "ex", name: "Êxodo", testament: "old", order: 2 },
  { abbrev: "lv", name: "Levítico", testament: "old", order: 3 },
  { abbrev: "nm", name: "Números", testament: "old", order: 4 },
  { abbrev: "dt", name: "Deuteronômio", testament: "old", order: 5 },
  { abbrev: "js", name: "Josué", testament: "old", order: 6 },
  { abbrev: "jz", name: "Juízes", testament: "old", order: 7 },
  { abbrev: "rt", name: "Rute", testament: "old", order: 8 },
  { abbrev: "1sm", name: "1 Samuel", testament: "old", order: 9 },
  { abbrev: "2sm", name: "2 Samuel", testament: "old", order: 10 },
  { abbrev: "1rs", name: "1 Reis", testament: "old", order: 11 },
  { abbrev: "2rs", name: "2 Reis", testament: "old", order: 12 },
  { abbrev: "1cr", name: "1 Crônicas", testament: "old", order: 13 },
  { abbrev: "2cr", name: "2 Crônicas", testament: "old", order: 14 },
  { abbrev: "ed", name: "Esdras", testament: "old", order: 15 },
  { abbrev: "ne", name: "Neemias", testament: "old", order: 16 },
  { abbrev: "et", name: "Ester", testament: "old", order: 17 },
  { abbrev: "jó", name: "Jó", testament: "old", order: 18 },
  { abbrev: "sl", name: "Salmos", testament: "old", order: 19 },
  { abbrev: "pv", name: "Provérbios", testament: "old", order: 20 },
  { abbrev: "ec", name: "Eclesiastes", testament: "old", order: 21 },
  { abbrev: "ct", name: "Cânticos", testament: "old", order: 22 },
  { abbrev: "is", name: "Isaías", testament: "old", order: 23 },
  { abbrev: "jr", name: "Jeremias", testament: "old", order: 24 },
  { abbrev: "lm", name: "Lamentações", testament: "old", order: 25 },
  { abbrev: "ez", name: "Ezequiel", testament: "old", order: 26 },
  { abbrev: "dn", name: "Daniel", testament: "old", order: 27 },
  { abbrev: "os", name: "Oséias", testament: "old", order: 28 },
  { abbrev: "jl", name: "Joel", testament: "old", order: 29 },
  { abbrev: "am", name: "Amós", testament: "old", order: 30 },
  { abbrev: "ob", name: "Obadias", testament: "old", order: 31 },
  { abbrev: "jn", name: "Jonas", testament: "old", order: 32 },
  { abbrev: "mq", name: "Miquéias", testament: "old", order: 33 },
  { abbrev: "na", name: "Naum", testament: "old", order: 34 },
  { abbrev: "hc", name: "Habacuque", testament: "old", order: 35 },
  { abbrev: "sf", name: "Sofonias", testament: "old", order: 36 },
  { abbrev: "ag", name: "Ageu", testament: "old", order: 37 },
  { abbrev: "zc", name: "Zacarias", testament: "old", order: 38 },
  { abbrev: "ml", name: "Malaquias", testament: "old", order: 39 },
  { abbrev: "mt", name: "Mateus", testament: "new", order: 40 },
  { abbrev: "mc", name: "Marcos", testament: "new", order: 41 },
  { abbrev: "lc", name: "Lucas", testament: "new", order: 42 },
  { abbrev: "jo", name: "João", testament: "new", order: 43 },
  { abbrev: "at", name: "Atos", testament: "new", order: 44 },
  { abbrev: "rm", name: "Romanos", testament: "new", order: 45 },
  { abbrev: "1co", name: "1 Coríntios", testament: "new", order: 46 },
  { abbrev: "2co", name: "2 Coríntios", testament: "new", order: 47 },
  { abbrev: "gl", name: "Gálatas", testament: "new", order: 48 },
  { abbrev: "ef", name: "Efésios", testament: "new", order: 49 },
  { abbrev: "fp", name: "Filipenses", testament: "new", order: 50 },
  { abbrev: "cl", name: "Colossenses", testament: "new", order: 51 },
  { abbrev: "1ts", name: "1 Tessalonicenses", testament: "new", order: 52 },
  { abbrev: "2ts", name: "2 Tessalonicenses", testament: "new", order: 53 },
  { abbrev: "1tm", name: "1 Timóteo", testament: "new", order: 54 },
  { abbrev: "2tm", name: "2 Timóteo", testament: "new", order: 55 },
  { abbrev: "tt", name: "Tito", testament: "new", order: 56 },
  { abbrev: "fm", name: "Filemom", testament: "new", order: 57 },
  { abbrev: "hb", name: "Hebreus", testament: "new", order: 58 },
  { abbrev: "tg", name: "Tiago", testament: "new", order: 59 },
  { abbrev: "1pe", name: "1 Pedro", testament: "new", order: 60 },
  { abbrev: "2pe", name: "2 Pedro", testament: "new", order: 61 },
  { abbrev: "1jo", name: "1 João", testament: "new", order: 62 },
  { abbrev: "2jo", name: "2 João", testament: "new", order: 63 },
  { abbrev: "3jo", name: "3 João", testament: "new", order: 64 },
  { abbrev: "jd", name: "Judas", testament: "new", order: 65 },
  { abbrev: "ap", name: "Apocalipse", testament: "new", order: 66 },
];

async function importBible() {
  const connection = await mysql.createConnection(process.env.DATABASE_URL);
  
  console.log("Conectado ao banco de dados");

  // Limpar tabelas existentes
  console.log("Limpando tabelas...");
  await connection.execute("DELETE FROM bible_verses");
  await connection.execute("DELETE FROM bible_books");

  // Importar NVI
  console.log("Importando NVI...");
  await importVersion(connection, "nvi", "./nvi.json");

  // Importar ACF
  console.log("Importando ACF...");
  await importVersion(connection, "acf", "./acf.json");

  console.log("Importação concluída!");
  await connection.end();
}

async function importVersion(connection, version, filePath) {
  const rawData = fs.readFileSync(filePath, "utf8");
  const cleanData = rawData.replace(/^\uFEFF/, "");
  const bibleData = JSON.parse(cleanData);

  let totalVerses = 0;
  const bookIds = {};

  // Inserir todos os livros primeiro
  const bookValues = [];
  for (let i = 0; i < bibleData.length; i++) {
    const bookInfo = BIBLE_BOOKS_INFO[i];
    if (bookInfo) {
      bookValues.push([version, bookInfo.abbrev, bookInfo.name, bookInfo.testament, bookInfo.order]);
    }
  }

  if (bookValues.length > 0) {
    const placeholders = bookValues.map(() => "(?, ?, ?, ?, ?)").join(", ");
    await connection.execute(
      `INSERT INTO bible_books (version, abbrev, name, testament, \`order\`) VALUES ${placeholders}`,
      bookValues.flat()
    );
  }

  // Obter IDs dos livros
  const [rows] = await connection.execute(
    `SELECT id, abbrev FROM bible_books WHERE version = ?`,
    [version]
  );
  for (const row of rows) {
    bookIds[row.abbrev] = row.id;
  }

  // Inserir versículos em batches
  const BATCH_SIZE = 500;
  let verseBatch = [];

  for (let i = 0; i < bibleData.length; i++) {
    const bookData = bibleData[i];
    const bookInfo = BIBLE_BOOKS_INFO[i];
    if (!bookInfo) continue;

    const bookId = bookIds[bookInfo.abbrev];

    for (let chapterIndex = 0; chapterIndex < bookData.chapters.length; chapterIndex++) {
      const chapter = bookData.chapters[chapterIndex];
      const chapterNum = chapterIndex + 1;

      for (let verseIndex = 0; verseIndex < chapter.length; verseIndex++) {
        const verseText = chapter[verseIndex];
        const verseNum = verseIndex + 1;

        verseBatch.push([bookId, chapterNum, verseNum, verseText]);
        totalVerses++;

        if (verseBatch.length >= BATCH_SIZE) {
          await insertVersesBatch(connection, verseBatch);
          verseBatch = [];
        }
      }
    }
  }

  // Inserir versículos restantes
  if (verseBatch.length > 0) {
    await insertVersesBatch(connection, verseBatch);
  }

  console.log(`Total de versículos importados (${version}): ${totalVerses}`);
}

async function insertVersesBatch(connection, batch) {
  const placeholders = batch.map(() => "(?, ?, ?, ?)").join(", ");
  await connection.execute(
    `INSERT INTO bible_verses (bookId, chapter, verse, text) VALUES ${placeholders}`,
    batch.flat()
  );
}

importBible().catch(console.error);
