import { describe, expect, it } from "vitest";

describe("ElevenLabs API Key Validation", () => {
  it("should validate ElevenLabs API key by fetching user subscription", async () => {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    
    expect(apiKey).toBeDefined();
    expect(apiKey).not.toBe("");
    
    // Testar a API key fazendo uma requisição leve para verificar a assinatura
    const response = await fetch("https://api.elevenlabs.io/v1/user/subscription", {
      headers: {
        "xi-api-key": apiKey!,
      },
    });

    expect(response.ok).toBe(true);
    
    const data = await response.json();
    
    // Verificar se retornou dados válidos
    expect(data).toHaveProperty("character_count");
    expect(data).toHaveProperty("character_limit");
    
    console.log(`[ElevenLabs] API Key válida! Créditos restantes: ${data.character_limit - data.character_count} de ${data.character_limit}`);
  });
});
