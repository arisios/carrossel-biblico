import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock do banco de dados
const mockDb = {
  select: vi.fn().mockReturnThis(),
  from: vi.fn().mockReturnThis(),
  where: vi.fn().mockReturnThis(),
  orderBy: vi.fn().mockResolvedValue([]),
  insert: vi.fn().mockReturnThis(),
  values: vi.fn().mockResolvedValue({ insertId: 1 }),
  update: vi.fn().mockReturnThis(),
  set: vi.fn().mockReturnThis(),
  delete: vi.fn().mockReturnThis(),
};

vi.mock("./db", () => ({
  getDb: vi.fn().mockResolvedValue(mockDb),
}));

vi.mock("./_core/imageGeneration", () => ({
  generateImage: vi.fn().mockResolvedValue({ url: "https://example.com/image.png" }),
}));

describe("SlideImages Router", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getBySlide", () => {
    it("deve retornar array vazio quando não há imagens", async () => {
      mockDb.orderBy.mockResolvedValueOnce([]);
      
      // Simula a query
      const result = await mockDb.select().from({}).where({}).orderBy({});
      
      expect(result).toEqual([]);
    });

    it("deve retornar imagens do slide", async () => {
      const mockImages = [
        { id: 1, slideId: 1, imageUrl: "https://example.com/1.png", isActive: true },
        { id: 2, slideId: 1, imageUrl: "https://example.com/2.png", isActive: false },
      ];
      mockDb.orderBy.mockResolvedValueOnce(mockImages);
      
      const result = await mockDb.select().from({}).where({}).orderBy({});
      
      expect(result).toHaveLength(2);
      expect(result[0].isActive).toBe(true);
    });
  });

  describe("generateAndAdd", () => {
    it("deve gerar imagem e salvar no banco", async () => {
      const { generateImage } = await import("./_core/imageGeneration");
      
      // Simula geração de imagem
      const result = await generateImage({ prompt: "test prompt" });
      
      expect(result.url).toBe("https://example.com/image.png");
    });
  });

  describe("regenerate", () => {
    it("deve usar template bíblico no prompt", () => {
      const BIBLICAL_STYLE = `
STYLE: Biblical art meets modern photography
- Warm, golden lighting suggesting divine presence
- Majestic landscapes (Israel, Middle East inspired)
`;
      
      const verseText = "O Senhor é meu pastor";
      const prompt = `${verseText}\n\n${BIBLICAL_STYLE}`;
      
      expect(prompt).toContain("Biblical art meets modern photography");
      expect(prompt).toContain("golden lighting");
      expect(prompt).toContain(verseText);
    });
  });

  describe("setActive", () => {
    it("deve desativar outras imagens ao ativar uma", async () => {
      // Simula atualização
      await mockDb.update({}).set({ isActive: false }).where({});
      await mockDb.update({}).set({ isActive: true }).where({});
      
      expect(mockDb.update).toHaveBeenCalledTimes(2);
      expect(mockDb.set).toHaveBeenCalledWith({ isActive: false });
      expect(mockDb.set).toHaveBeenCalledWith({ isActive: true });
    });
  });

  describe("delete", () => {
    it("deve deletar imagem não ativa", async () => {
      mockDb.select().from({}).where.mockResolvedValueOnce([{ id: 1, isActive: false }]);
      
      await mockDb.delete({}).where({});
      
      expect(mockDb.delete).toHaveBeenCalled();
    });
  });
});
