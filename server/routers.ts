import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { nanoid } from "nanoid";
import { getDb } from "./db";
import { projects, slides, slideImages, bibleBooks, bibleVerses, SlideData, SlideElement } from "../drizzle/schema";
import { getVersesFromChapter, getBooks, getRandomChapter, getBookInfo } from "./bibleDb";
import { generateImage } from "./_core/imageGeneration";
import { generateSpeech, listVoices, getUsage, VOICES } from "./elevenLabsTTS";
import { slideImagesRouter } from "./routers-slideimages";
import { ENV } from "./_core/env";
import { eq, and } from "drizzle-orm";

export const appRouter = router({
  system: systemRouter,
  slideImages: slideImagesRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // Router da Bíblia
  bible: router({
    getBooks: publicProcedure
      .input(z.object({ version: z.string().default("nvi") }))
      .query(async ({ input }) => {
        return await getBooks(input.version);
      }),

    getChapter: publicProcedure
      .input(z.object({
        bookAbbrev: z.string(),
        chapter: z.number(),
        version: z.string().default("nvi"),
      }))
      .query(async ({ input }) => {
        return await getVersesFromChapter(input.bookAbbrev, input.chapter, input.version);
      }),
  }),

  // Router de projetos
  projects: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      
      const userProjects = await db
        .select()
        .from(projects)
        .where(eq(projects.userId, ctx.user.id))
        .orderBy(projects.createdAt);
      
      return userProjects;
    }),

    get: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return null;
        
        const [project] = await db
          .select()
          .from(projects)
          .where(eq(projects.id, input.id))
          .limit(1);
        
        return project || null;
      }),

    getSlides: publicProcedure
      .input(z.object({ projectId: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        
        const projectSlides = await db
          .select()
          .from(slides)
          .where(eq(slides.projectId, input.projectId))
          .orderBy(slides.order);
        
        return projectSlides;
      }),

    updateSlide: protectedProcedure
      .input(z.object({
        slideId: z.number(),
        data: z.any(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");
        
        await db.update(slides)
          .set({ data: input.data as any })
          .where(eq(slides.id, input.slideId));
        
        return { success: true };
      }),

    // Listar projetos com thumbnail do primeiro slide
    listWithThumbnails: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      
      // Buscar projetos do usuário
      const userProjects = await db
        .select()
        .from(projects)
        .where(eq(projects.userId, ctx.user.id))
        .orderBy(projects.createdAt);
      
      // Para cada projeto, buscar o primeiro slide para thumbnail
      const projectsWithThumbnails = await Promise.all(
        userProjects.map(async (project) => {
          const [firstSlide] = await db
            .select()
            .from(slides)
            .where(eq(slides.projectId, project.id))
            .orderBy(slides.order)
            .limit(1);
          
          let thumbnail = null;
          if (firstSlide && firstSlide.data) {
            const slideData = firstSlide.data as SlideData;
            if (slideData.background?.type === 'image') {
              thumbnail = slideData.background.value;
            }
          }
          
          // Contar slides
          const slideCount = await db
            .select()
            .from(slides)
            .where(eq(slides.projectId, project.id));
          
          return {
            ...project,
            thumbnail,
            slideCount: slideCount.length,
          };
        })
      );
      
      return projectsWithThumbnails.reverse(); // Mais recentes primeiro
    }),

    // Duplicar projeto para reutilização
    duplicate: protectedProcedure
      .input(z.object({ projectId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");
        
        // Buscar projeto original
        const [originalProject] = await db
          .select()
          .from(projects)
          .where(and(eq(projects.id, input.projectId), eq(projects.userId, ctx.user.id)))
          .limit(1);
        
        if (!originalProject) {
          throw new Error("Projeto não encontrado");
        }
        
        // Criar novo projeto
        const [newProjectResult] = await db.insert(projects).values({
          userId: ctx.user.id,
          name: `${originalProject.name} (cópia)`,
          platform: originalProject.platform,
        });
        
        const newProjectId = newProjectResult.insertId;
        
        // Copiar slides
        const originalSlides = await db
          .select()
          .from(slides)
          .where(eq(slides.projectId, input.projectId))
          .orderBy(slides.order);
        
        for (const slide of originalSlides) {
          await db.insert(slides).values({
            projectId: newProjectId,
            order: slide.order,
            data: slide.data,
          });
        }
        
        return { newProjectId };
      }),

    // Deletar projeto
    delete: protectedProcedure
      .input(z.object({ projectId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");
        
        // Verificar se o projeto pertence ao usuário
        const [project] = await db
          .select()
          .from(projects)
          .where(and(eq(projects.id, input.projectId), eq(projects.userId, ctx.user.id)))
          .limit(1);
        
        if (!project) {
          throw new Error("Projeto não encontrado");
        }
        
        // Deletar slides primeiro
        await db.delete(slides).where(eq(slides.projectId, input.projectId));
        
        // Deletar projeto
        await db.delete(projects).where(eq(projects.id, input.projectId));
        
        return { success: true };
      }),
  }),

  // Router de geracao
  generate: router({
    // Geração automática (sistema escolhe o trecho)
    auto: protectedProcedure
      .input(z.object({
        platform: z.enum(["instagram", "tiktok", "youtube-shorts"]).default("instagram"),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");

        // Escolher um capítulo aleatório
        const { bookAbbrev, chapter } = await getRandomChapter("nvi");
        const bookInfo = await getBookInfo(bookAbbrev, "nvi");
        
        if (!bookInfo) {
          throw new Error("Book not found");
        }

        // Buscar versículos
        const verses = await getVersesFromChapter(bookAbbrev, chapter, "nvi");
        
        if (verses.length === 0) {
          throw new Error("No verses found");
        }

        // Criar projeto
        const [projectResult] = await db.insert(projects).values({
          userId: ctx.user.id,
          name: `${bookInfo.name} ${chapter}`,
          platform: input.platform,
        });

        const projectId = projectResult.insertId;

        // Gerar slides
        const slideCount = await generateSlides(db, projectId, verses, bookInfo.name, chapter, input.platform);

        return { projectId, slideCount, bookName: bookInfo.name, chapter };
      }),

    // Geração manual (usuário escolhe o trecho)
    manual: protectedProcedure
      .input(z.object({
        bookAbbrev: z.string(),
        chapter: z.number(),
        version: z.string().default("nvi"),
        platform: z.enum(["instagram", "tiktok", "youtube-shorts"]).default("instagram"),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");

        const bookInfo = await getBookInfo(input.bookAbbrev, input.version);
        
        if (!bookInfo) {
          throw new Error("Book not found");
        }

        // Buscar versículos
        const verses = await getVersesFromChapter(input.bookAbbrev, input.chapter, input.version);
        
        if (verses.length === 0) {
          throw new Error("No verses found");
        }

        // Criar projeto
        const [projectResult] = await db.insert(projects).values({
          userId: ctx.user.id,
          name: `${bookInfo.name} ${input.chapter}`,
          platform: input.platform,
        });

        const projectId = projectResult.insertId;

        // Gerar slides
        const slideCount = await generateSlides(db, projectId, verses, bookInfo.name, input.chapter, input.platform);

        return { projectId, slideCount, bookName: bookInfo.name, chapter: input.chapter };
      }),
  }),

  // Router de Text-to-Speech (ElevenLabs)
  tts: router({
    // Gerar áudio para um texto
    generate: protectedProcedure
      .input(z.object({
        text: z.string(),
        voiceId: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const apiKey = ENV.elevenLabsApiKey;
        if (!apiKey) {
          throw new Error("API Key da ElevenLabs não configurada");
        }
        const { url } = await generateSpeech({
          text: input.text,
          voiceId: input.voiceId,
          apiKey,
        });
        return { audioUrl: url };
      }),

    // Listar vozes disponíveis
    listVoices: protectedProcedure
      .query(async () => {
        const apiKey = ENV.elevenLabsApiKey;
        if (!apiKey) {
          throw new Error("API Key da ElevenLabs não configurada");
        }
        const voices = await listVoices(apiKey);
        return voices;
      }),

    // Verificar uso de créditos
    getUsage: protectedProcedure
      .query(async () => {
        const apiKey = ENV.elevenLabsApiKey;
        if (!apiKey) {
          throw new Error("API Key da ElevenLabs não configurada");
        }
        const usage = await getUsage(apiKey);
        return usage;
      }),

    // Vozes pré-definidas
    getPresetVoices: publicProcedure.query(() => {
      return [
        { id: VOICES.rachel, name: "Rachel", gender: "feminina", description: "Clara e profissional" },
        { id: VOICES.bella, name: "Bella", gender: "feminina", description: "Suave e acolhedora" },
        { id: VOICES.elli, name: "Elli", gender: "feminina", description: "Jovem e animada" },
        { id: VOICES.adam, name: "Adam", gender: "masculina", description: "Profunda e séria" },
        { id: VOICES.josh, name: "Josh", gender: "masculina", description: "Jovem e dinâmica" },
        { id: VOICES.sam, name: "Sam", gender: "masculina", description: "Narrativa e calma" },
      ];
    }),
  }),
});

// Função auxiliar para gerar slides
async function generateSlides(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  projectId: number,
  verses: Array<{ verse: number; text: string; bookName: string }>,
  bookName: string,
  chapter: number,
  platform: string
) {
  // Distribuição de versículos
  let versesPerSlide = 1;
  if (verses.length > 10 && verses.length <= 20) {
    versesPerSlide = 2;
  }

  // Agrupar versículos
  const groups: Array<Array<{ verse: number; text: string }>> = [];
  for (let i = 0; i < verses.length; i += versesPerSlide) {
    groups.push(verses.slice(i, i + versesPerSlide));
  }

  // Limitar a 10 slides por carrossel
  const slidesToCreate = groups.slice(0, 10);

  for (let i = 0; i < slidesToCreate.length; i++) {
    const group = slidesToCreate[i];
    const verseText = group.map(v => v.text).join(" ");
    const verseRef = group.length === 1 
      ? `${bookName} ${chapter}:${group[0].verse}`
      : `${bookName} ${chapter}:${group[0].verse}-${group[group.length - 1].verse}`;

    try {
      // Gerar imagem com IA - Primeiro slide é close/retrato, demais são paisagens
      const isFirstSlide = i === 0;
      
      const promptFirstSlide = `RETRATO CINEMATOGRÁFICO em close-up de Jesus Cristo ou figura bíblica sagrada, 8K, qualidade de arte sacra renascentista moderna. Rosto sereno e divino, olhar compassivo e amoroso, iluminação dourada celestial, auréola sutil de luz. Contexto BÍBLICO CRISTÃO explícito - DEUS, JESUS, ESPÍRITO SANTO. Baseado em: "${verseText}". SEM TEXTO, SEM PALAVRAS, SEM LETRAS. Estilo: pintura sacra clássica encontra fotografia cinematográfica, cores quentes douradas e celestiais, profundidade espiritual, impacto emocional forte.`;
      
      const promptOtherSlides = `PAISAGEM BÍBLICA cinematográfica de alta qualidade, 8K, profissional. Cena do Oriente Médio antigo - Israel, Jerusalém, deserto, Mar da Galileia, oliveiras, vinhedos. Contexto BÍBLICO CRISTÃO explícito - terra santa, presença divina. Baseado em: "${verseText}". SEM TEXTO, SEM PALAVRAS, SEM LETRAS. Estilo cinematográfico épico, iluminação dourada divina, cores quentes e celestiais, atmosfera sagrada e reverente, composição visual impactante.`;
      
      const prompt = isFirstSlide ? promptFirstSlide : promptOtherSlides;
      
      const { url: imageUrl } = await generateImage({
        prompt,
      });

      // Criar slide com imagem
      const slideData: SlideData = {
        background: {
          type: "image",
          value: imageUrl || "#1e3a8a",
          brightness: 100,
          contrast: 100,
        },
        overlay: {
          enabled: true,
          color: "#000000",
          opacity: 45,
        },
        elements: [
          // Elemento 1: Texto do versículo (role: body)
          {
            id: nanoid(),
            type: "text",
            role: "body",
            content: verseText,
            x: 15,
            y: 60,
            width: 350,
            height: 280,
            fontSize: 16,
            fontFamily: "Inter",
            fontWeight: "bold",
            color: "#FFFFFF",
            textAlign: "center",
            lineHeight: 1.2,
            letterSpacing: 0.5,
            marginLeft: 20,
            marginRight: 20,
            rotation: 0,
            shadow: true,
            shadowColor: "#000000",
            shadowBlur: 12,
            shadowOffsetX: 2,
            shadowOffsetY: 2,
            textStroke: false,
            textStrokeColor: "#000000",
            textStrokeWidth: 0,
          } as SlideElement,
          // Elemento 2: Referência (role: subtitle)
          {
            id: nanoid(),
            type: "text",
            role: "subtitle",
            content: verseRef,
            x: 15,
            y: 445,
            width: 350,
            height: 20,
            fontSize: 14,
            fontFamily: "Inter",
            fontWeight: "600",
            color: "#FFFFFF",
            textAlign: "center",
            lineHeight: 1.2,
            letterSpacing: 0.5,
            marginLeft: 40,
            marginRight: 40,
            rotation: 0,
            shadow: true,
            shadowColor: "#000000",
            shadowBlur: 10,
            shadowOffsetX: 1,
            shadowOffsetY: 1,
            textStroke: false,
            textStrokeColor: "#000000",
            textStrokeWidth: 0,
          } as SlideElement,
        ],
      };

      const slideResult = await db.insert(slides).values({
        projectId,
        order: i + 1,
        data: slideData,
        verseReference: `${verseRef} (NVI)`,
      }) as any;

      // Salvar imagem no banco com slideId correto
      if (imageUrl && slideResult.insertId) {
        await db.insert(slideImages).values({
          slideId: slideResult.insertId,
          imageUrl,
          fileKey: `generated/${Date.now()}-${i}.png`,
          isActive: true,
        });
      }

    } catch (error) {
      console.error(`Erro ao gerar slide ${i + 1}:`, error);
      
      // Fallback: slide com fundo azul
      const slideData: SlideData = {
        background: {
          type: "color",
          value: "#1e3a8a",
          brightness: 100,
          contrast: 100,
        },
        overlay: {
          enabled: false,
          color: "#000000",
          opacity: 0,
        },
        elements: [
          {
            id: nanoid(),
            type: "text",
            role: "body",
            content: verseText,
            x: 50,
            y: 40,
            width: 300,
            height: 200,
            fontSize: 32,
            fontFamily: "Inter",
            fontWeight: "bold",
            color: "#FFFFFF",
            textAlign: "center",
            lineHeight: 1.5,
            letterSpacing: 0.5,
            marginLeft: 30,
            marginRight: 30,
            rotation: 0,
            shadow: true,
            shadowColor: "#000000",
            shadowBlur: 8,
            shadowOffsetX: 2,
            shadowOffsetY: 2,
            textStroke: false,
            textStrokeColor: "#000000",
            textStrokeWidth: 0,
          } as SlideElement,
          {
            id: nanoid(),
            type: "text",
            role: "subtitle",
            content: verseRef,
            x: 50,
            y: 85,
            width: 300,
            height: 40,
            fontSize: 18,
            fontFamily: "Inter",
            fontWeight: "600",
            color: "#FFFFFF",
            textAlign: "center",
            lineHeight: 1.3,
            letterSpacing: 1,
            marginLeft: 40,
            marginRight: 40,
            rotation: 0,
            shadow: true,
            shadowColor: "#000000",
            shadowBlur: 6,
            shadowOffsetX: 1,
            shadowOffsetY: 1,
            textStroke: false,
            textStrokeColor: "#000000",
            textStrokeWidth: 0,
          } as SlideElement,
        ],
      };

      await db.insert(slides).values({
        projectId,
        order: i + 1,
        data: slideData,
        verseReference: `${verseRef} (NVI)`,
      });
    }
  }

  return slidesToCreate.length;
}

export type AppRouter = typeof appRouter;
