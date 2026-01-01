/**
 * Integração com ElevenLabs para Text-to-Speech
 * 
 * Documentação: https://elevenlabs.io/docs/api-reference/text-to-speech
 * 
 * Requer API Key da ElevenLabs (plano gratuito disponível com 10k créditos/mês)
 */

import { storagePut } from "./storage";

// Vozes disponíveis em português
export const VOICES = {
  // Vozes multilíngues que suportam português
  rachel: "21m00Tcm4TlvDq8ikWAM", // Rachel - feminina, clara
  adam: "pNInz6obpgDQGcFmaJgB", // Adam - masculina, profunda
  josh: "TxGEqnHWrfWFTfGW9XjX", // Josh - masculina, jovem
  arnold: "VR6AewLTigWG4xSOukaG", // Arnold - masculina, grave
  bella: "EXAVITQu4vr4xnSDxMaL", // Bella - feminina, suave
  elli: "MF3mGyEYCl7XYWbV9V6O", // Elli - feminina, jovem
  sam: "yoZ06aMxZJJ28mfd3POQ", // Sam - masculina, narrativa
};

export type ElevenLabsOptions = {
  text: string;
  voiceId?: string;
  modelId?: string;
  apiKey: string;
};

export type ElevenLabsResponse = {
  url: string;
  duration?: number;
};

/**
 * Gera áudio a partir de texto usando ElevenLabs
 * 
 * @param options - Opções de geração
 * @returns URL do áudio salvo no S3
 */
export async function generateSpeech(
  options: ElevenLabsOptions
): Promise<ElevenLabsResponse> {
  const {
    text,
    voiceId = VOICES.rachel, // Voz padrão: Rachel (feminina, clara)
    modelId = "eleven_multilingual_v2", // Modelo multilíngue (suporta português)
    apiKey,
  } = options;

  if (!apiKey) {
    throw new Error("API Key da ElevenLabs não configurada");
  }

  const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`;

  console.log(`[ElevenLabs] Gerando áudio para: "${text.substring(0, 50)}..."`);

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Accept": "audio/mpeg",
      "Content-Type": "application/json",
      "xi-api-key": apiKey,
    },
    body: JSON.stringify({
      text,
      model_id: modelId,
      voice_settings: {
        stability: 0.5,
        similarity_boost: 0.75,
        style: 0.0,
        use_speaker_boost: true,
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `ElevenLabs API error: ${response.status} ${response.statusText} - ${errorText}`
    );
  }

  // Obter o áudio como buffer
  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Verificar se o áudio foi gerado corretamente
  if (buffer.length < 1000) {
    throw new Error("Áudio gerado é muito pequeno, pode ter ocorrido um erro");
  }

  // Salvar no S3
  const fileName = `audio/${Date.now()}-${Math.random().toString(36).substring(7)}.mp3`;
  const { url: audioUrl } = await storagePut(fileName, buffer, "audio/mpeg");

  console.log(`[ElevenLabs] Áudio salvo: ${audioUrl}`);

  return { url: audioUrl };
}

/**
 * Lista as vozes disponíveis na conta
 */
export async function listVoices(apiKey: string) {
  const response = await fetch("https://api.elevenlabs.io/v1/voices", {
    headers: {
      "xi-api-key": apiKey,
    },
  });

  if (!response.ok) {
    throw new Error(`ElevenLabs API error: ${response.status}`);
  }

  const data = await response.json();
  return data.voices;
}

/**
 * Verifica o uso de créditos da conta
 */
export async function getUsage(apiKey: string) {
  const response = await fetch("https://api.elevenlabs.io/v1/user/subscription", {
    headers: {
      "xi-api-key": apiKey,
    },
  });

  if (!response.ok) {
    throw new Error(`ElevenLabs API error: ${response.status}`);
  }

  const data = await response.json();
  return {
    characterCount: data.character_count,
    characterLimit: data.character_limit,
    remainingCharacters: data.character_limit - data.character_count,
  };
}
