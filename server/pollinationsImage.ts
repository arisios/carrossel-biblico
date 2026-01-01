/**
 * Geração de imagens usando Pollinations.ai (API gratuita)
 * 
 * Documentação: https://pollinations.ai/docs
 * 
 * Não requer API key, cadastro ou cartão de crédito.
 * A URL retorna a imagem diretamente.
 */

import { storagePut } from "./storage";

export type PollinationsImageOptions = {
  prompt: string;
  width?: number;
  height?: number;
  model?: "turbo" | "nanobanana" | "flux" | "flux-realism";
  seed?: number;
  enhance?: boolean;
};

export type PollinationsImageResponse = {
  url: string;
};

/**
 * Gera uma imagem usando a API gratuita do Pollinations.ai
 * 
 * @param options - Opções de geração
 * @returns URL da imagem salva no S3
 */
export async function generateImagePollinations(
  options: PollinationsImageOptions
): Promise<PollinationsImageResponse> {
  const {
    prompt,
    width = 1080,
    height = 1350,
    model = "turbo",
    seed,
    enhance = true,
  } = options;

  // Construir URL do Pollinations.ai
  const encodedPrompt = encodeURIComponent(prompt);
  const params = new URLSearchParams({
    model,
    width: width.toString(),
    height: height.toString(),
    enhance: enhance.toString(),
    nologo: "true",
  });

  if (seed !== undefined) {
    params.set("seed", seed.toString());
  }

  const pollinationsUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?${params.toString()}`;

  console.log(`[Pollinations] Gerando imagem: ${pollinationsUrl}`);

  // Fazer requisição para obter a imagem
  const response = await fetch(pollinationsUrl);

  if (!response.ok) {
    throw new Error(
      `Pollinations API error: ${response.status} ${response.statusText}`
    );
  }

  // Obter o conteúdo da imagem como buffer
  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Verificar se a imagem foi gerada corretamente
  if (buffer.length < 1000) {
    throw new Error("Imagem gerada é muito pequena, pode ter ocorrido um erro");
  }

  // Salvar no S3
  const fileName = `generated/${Date.now()}-${Math.random().toString(36).substring(7)}.png`;
  const { url } = await storagePut(fileName, buffer, "image/png");

  console.log(`[Pollinations] Imagem salva: ${url}`);

  return { url };
}
