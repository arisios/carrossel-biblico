import { router, protectedProcedure, publicProcedure } from "./_core/trpc";
import { z } from "zod";
import { slideImages, slides, SlideData } from "../drizzle/schema";
import { getDb } from "./db";
import { generateImage } from "./_core/imageGeneration";
import { eq, and } from "drizzle-orm";

export const slideImagesRouter = router({
  // Listar imagens de um slide
  getBySlide: publicProcedure
    .input(z.object({ slideId: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      
      const images = await db
        .select()
        .from(slideImages)
        .where(eq(slideImages.slideId, input.slideId))
        .orderBy(slideImages.createdAt);
      
      return images;
    }),

  // Gerar e adicionar nova imagem ao banco
  generateAndAdd: protectedProcedure
    .input(z.object({
      slideId: z.number(),
      verseText: z.string(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      
      try {
        // Gerar imagem com IA
        const prompt = `Cena cinematográfica de alta qualidade, 8K, profissional, baseada no tema bíblico: "${input.verseText}". SEM TEXTO, SEM PALAVRAS, SEM LETRAS. Estilo cinematográfico épico, iluminação cinematográfica profissional, cores cinematográficas, atmosfera dramática e reverente, composição visual impactante, profundidade cinematográfica, qualidade de filme blockbuster.`;
        
        const { url: imageUrl } = await generateImage({ prompt });
        
        if (!imageUrl) {
          throw new Error("Falha ao gerar imagem");
        }
        
        // Salvar no banco
        const result = await db.insert(slideImages).values({
          slideId: input.slideId,
          imageUrl,
          fileKey: `generated/${Date.now()}.png`,
          isActive: false, // Nova imagem não é ativa por padrão
        }) as any;
        
        return { 
          success: true, 
          imageId: result.insertId,
          imageUrl 
        };
      } catch (error) {
        console.error("Erro ao gerar imagem:", error);
        throw new Error("Falha ao gerar imagem");
      }
    }),

  // Selecionar imagem como ativa
  setActive: protectedProcedure
    .input(z.object({
      slideId: z.number(),
      imageId: z.number(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      
      // Desativar todas as imagens do slide
      await db.update(slideImages)
        .set({ isActive: false })
        .where(eq(slideImages.slideId, input.slideId));
      
      // Ativar a imagem selecionada
      await db.update(slideImages)
        .set({ isActive: true })
        .where(and(
          eq(slideImages.id, input.imageId),
          eq(slideImages.slideId, input.slideId)
        ));
      
      // Buscar a imagem ativa
      const [activeImage] = await db
        .select()
        .from(slideImages)
        .where(eq(slideImages.id, input.imageId));
      
      // Atualizar background do slide
      const [slide] = await db
        .select()
        .from(slides)
        .where(eq(slides.id, input.slideId));
      
      if (slide && activeImage) {
        const data = slide.data as SlideData;
        const updatedData = {
          ...data,
          background: {
            ...data.background,
            value: activeImage.imageUrl,
            type: "image" as const,
          },
        };
        
        await db.update(slides)
          .set({ data: updatedData as any })
          .where(eq(slides.id, input.slideId));
      }
      
      return { success: true };
    }),

  // Deletar imagem
  delete: protectedProcedure
    .input(z.object({
      imageId: z.number(),
      slideId: z.number(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      
      // Verificar se é a imagem ativa
      const [image] = await db
        .select()
        .from(slideImages)
        .where(eq(slideImages.id, input.imageId));
      
      if (image?.isActive) {
        throw new Error("Não é possível deletar a imagem ativa");
      }
      
      // Deletar imagem
      await db.delete(slideImages)
        .where(eq(slideImages.id, input.imageId));
      
      return { success: true };
    }),

  // Regenerar imagem existente (gera nova imagem e substitui)
  regenerate: protectedProcedure
    .input(z.object({
      slideId: z.number(),
      imageId: z.number(),
      verseText: z.string(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      
      try {
        // Template bíblico baseado nas lições aprendidas
        const BIBLICAL_STYLE = `
STYLE: Biblical art meets modern photography
- Warm, golden lighting suggesting divine presence
- Majestic landscapes (Israel, Middle East inspired)
- Human figures in flowing robes when appropriate
- Nature elements: olive trees, vineyards, desert, sea

MOOD: Sacred, reverent, hopeful, peaceful

COLOR PALETTE:
- Golds and ambers (divine light)
- Deep blues (sky, water)
- Earth tones (sand, stone)
- Soft greens (life, growth)

FORBIDDEN:
- Modern clothing or technology
- Text, watermarks, logos
- Dark, depressing, scary imagery
`;
        
        const prompt = `${input.verseText}\n\n${BIBLICAL_STYLE}`;
        
        const { url: imageUrl } = await generateImage({ prompt });
        
        if (!imageUrl) {
          throw new Error("Falha ao gerar imagem");
        }
        
        // Atualizar imagem no banco
        await db.update(slideImages)
          .set({
            imageUrl,
            fileKey: `regenerated/${Date.now()}.png`,
          })
          .where(eq(slideImages.id, input.imageId));
        
        // Se era a imagem ativa, atualizar o slide também
        const [image] = await db
          .select()
          .from(slideImages)
          .where(eq(slideImages.id, input.imageId));
        
        if (image?.isActive) {
          const [slide] = await db
            .select()
            .from(slides)
            .where(eq(slides.id, input.slideId));
          
          if (slide) {
            const data = slide.data as SlideData;
            const updatedData = {
              ...data,
              background: {
                ...data.background,
                value: imageUrl,
                type: "image" as const,
              },
            };
            
            await db.update(slides)
              .set({ data: updatedData as any })
              .where(eq(slides.id, input.slideId));
          }
        }
        
        return { 
          success: true, 
          imageUrl 
        };
      } catch (error) {
        console.error("Erro ao regenerar imagem:", error);
        throw new Error("Falha ao regenerar imagem");
      }
    }),
});
