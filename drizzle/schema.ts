import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, json, boolean } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Tabela de livros da Bíblia
 */
export const bibleBooks = mysqlTable("bible_books", {
  id: int("id").autoincrement().primaryKey(),
  version: varchar("version", { length: 10 }).notNull(), // nvi, acf
  abbrev: varchar("abbrev", { length: 10 }).notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  testament: mysqlEnum("testament", ["old", "new"]).notNull(),
  order: int("order").notNull(),
});

export type BibleBook = typeof bibleBooks.$inferSelect;
export type InsertBibleBook = typeof bibleBooks.$inferInsert;

/**
 * Tabela de versículos da Bíblia
 */
export const bibleVerses = mysqlTable("bible_verses", {
  id: int("id").autoincrement().primaryKey(),
  bookId: int("bookId").notNull(),
  chapter: int("chapter").notNull(),
  verse: int("verse").notNull(),
  text: text("text").notNull(),
});

export type BibleVerse = typeof bibleVerses.$inferSelect;
export type InsertBibleVerse = typeof bibleVerses.$inferInsert;

/**
 * Tabela de projetos (carrosséis)
 */
export const projects = mysqlTable("projects", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  platform: mysqlEnum("platform", ["instagram", "tiktok", "youtube-shorts"]).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Project = typeof projects.$inferSelect;
export type InsertProject = typeof projects.$inferInsert;

/**
 * Interface para elementos do slide (PROPRIEDADES SEPARADAS!)
 */
export interface SlideElement {
  id: string;
  type: "text" | "shape" | "image";
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  
  // Texto
  content?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string;
  color?: string;
  textAlign?: string;
  marginLeft?: number;
  marginRight?: number;
  lineHeight?: number;
  letterSpacing?: number;
  
  // Sombra (PROPRIEDADES SEPARADAS!)
  shadow?: boolean;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  
  // Stroke (PROPRIEDADES SEPARADAS!)
  textStroke?: boolean;
  textStrokeColor?: string;
  textStrokeWidth?: number;
  
  // Forma
  shapeType?: "rectangle" | "circle" | "line";
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  
  // Imagem
  imageUrl?: string;
  
  // Role (para "Aplicar a Todos")
  role?: "title" | "subtitle" | "body" | "cta" | "custom";
}

/**
 * Interface para dados do slide
 */
export interface SlideData {
  background: {
    type: "color" | "image" | "gradient";
    value: string;
    imageUrl?: string;
    brightness?: number;
    contrast?: number;
  };
  elements: SlideElement[];
  overlay?: {
    enabled: boolean;
    color: string;
    opacity: number;
  };
}

/**
 * Tabela de slides
 */
export const slides = mysqlTable("slides", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull(),
  order: int("order").notNull().default(0),
  data: json("data").$type<SlideData>().notNull(),
  verseReference: varchar("verseReference", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Slide = typeof slides.$inferSelect;
export type InsertSlide = typeof slides.$inferInsert;

/**
 * Tabela de imagens dos slides
 */
export const slideImages = mysqlTable("slide_images", {
  id: int("id").autoincrement().primaryKey(),
  slideId: int("slideId").notNull(),
  imageUrl: text("imageUrl").notNull(),
  fileKey: text("fileKey").notNull(),
  isActive: boolean("isActive").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type SlideImage = typeof slideImages.$inferSelect;
export type InsertSlideImage = typeof slideImages.$inferInsert;



