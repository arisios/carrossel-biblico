import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { getDb } from './db';
import { slideImages, slides, projects, users } from '../drizzle/schema';
import { eq } from 'drizzle-orm';

describe('Slide Images Management', () => {
  let db: any;
  let userId: number;
  let projectId: number;
  let slideId: number;

  beforeAll(async () => {
    db = await getDb();
    if (!db) {
      console.warn('Database not available for tests');
      return;
    }

    try {
      // Usar usuário existente ou criar um novo
      const existingUsers = await db.select().from(users).limit(1);
      if (existingUsers.length > 0) {
        userId = existingUsers[0].id;
      } else {
        const userResult = await db.insert(users).values({
          openId: 'test-user-' + Date.now(),
          name: 'Test User',
        }) as any;
        userId = userResult.insertId;
      }

      // Criar projeto de teste
      const projectResult = await db.insert(projects).values({
        userId,
        name: 'Test Project ' + Date.now(),
        platform: 'instagram',
      }) as any;
      projectId = projectResult.insertId;

      // Criar slide de teste
      const slideResult = await db.insert(slides).values({
        projectId,
        order: 1,
        data: {
          background: { type: 'color', value: '#1e3a8a' },
          elements: [],
        },
        verseReference: 'Test 1:1',
      }) as any;
      slideId = slideResult.insertId;
    } catch (error) {
      console.error('Setup error:', error);
    }
  });

  it('should insert slide image', async () => {
    if (!db || !slideId) return;

    try {
      const result = await db.insert(slideImages).values({
        slideId,
        imageUrl: 'https://example.com/image.jpg',
        fileKey: 'test/image.jpg',
        isActive: true,
      }) as any;

      expect(result.insertId).toBeGreaterThan(0);
    } catch (error) {
      console.error('Insert error:', error);
      throw error;
    }
  });

  it('should retrieve slide images by slideId', async () => {
    if (!db || !slideId) return;

    try {
      const images = await db
        .select()
        .from(slideImages)
        .where(eq(slideImages.slideId, slideId));

      expect(images.length).toBeGreaterThan(0);
      expect(images[0].slideId).toBe(slideId);
    } catch (error) {
      console.error('Select error:', error);
      throw error;
    }
  });

  it('should update image active status', async () => {
    if (!db || !slideId) return;

    try {
      const images = await db
        .select()
        .from(slideImages)
        .where(eq(slideImages.slideId, slideId))
        .limit(1);

      if (images.length > 0) {
        const image = images[0];
        await db.update(slideImages)
          .set({ isActive: false })
          .where(eq(slideImages.id, image.id));

        const updated = await db
          .select()
          .from(slideImages)
          .where(eq(slideImages.id, image.id));

        expect(updated[0].isActive).toBe(false);
      }
    } catch (error) {
      console.error('Update error:', error);
      throw error;
    }
  });

  afterAll(async () => {
    if (!db) return;

    try {
      // Limpar dados de teste
      if (slideId) {
        await db.delete(slideImages).where(eq(slideImages.slideId, slideId));
        await db.delete(slides).where(eq(slides.id, slideId));
      }
      if (projectId) {
        await db.delete(projects).where(eq(projects.id, projectId));
      }
    } catch (error) {
      console.error('Cleanup error:', error);
    }
  });
});
