import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { useParams, useLocation } from "wouter";
import { useState, useRef, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Loader2, Download, ChevronLeft, ChevronRight, Home, Image as ImageIcon, Volume2, Play, Pause } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { SlideData, SlideElement } from "../../../drizzle/schema";

// Constantes do sistema de coordenadas (baseado no documento)
const BASE_WIDTH = 380;
const BASE_HEIGHT_INSTAGRAM = 475; // 380 * 1.25 (4:5)
const BASE_HEIGHT_TIKTOK = 675; // 380 * 1.78 (9:16)

// Cache de imagens para evitar recarregamento
const imageCache = new Map<string, HTMLImageElement>();

// Função para carregar imagem com cache
async function loadImage(url: string): Promise<HTMLImageElement> {
  if (imageCache.has(url)) {
    return imageCache.get(url)!;
  }

  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imageCache.set(url, img);
      resolve(img);
    };
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

// Função para quebrar texto em linhas
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const metrics = ctx.measureText(testLine);

    if (metrics.width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
}

// Função de renderização de texto (baseada no documento)
function renderTextElement(
  ctx: CanvasRenderingContext2D,
  element: SlideElement,
  scale: number
) {
  if (!element.content) return;

  const x = element.x * scale;
  const y = element.y * scale;
  const width = element.width * scale;
  const height = element.height * scale;
  const marginLeft = (element.marginLeft || 0) * scale;
  const marginRight = (element.marginRight || 0) * scale;
  const fontSize = (element.fontSize || 36) * scale;

  // Configurar fonte
  const fontWeight = element.fontWeight || "bold";
  const fontFamily = element.fontFamily || "Inter";
  ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}, sans-serif`;
  ctx.fillStyle = element.color || "#FFFFFF";
  ctx.textAlign = (element.textAlign as CanvasTextAlign) || "center";
  ctx.textBaseline = "top";

  // Aplicar sombra
  if (element.shadow) {
    ctx.shadowColor = element.shadowColor || "#000000";
    ctx.shadowBlur = (element.shadowBlur || 12) * scale;
    ctx.shadowOffsetX = (element.shadowOffsetX || 2) * scale;
    ctx.shadowOffsetY = (element.shadowOffsetY || 2) * scale;
  }

  // Quebrar texto em linhas
  const maxWidth = width - marginLeft - marginRight;
  const lineHeight = fontSize * (element.lineHeight || 1.5);
  const lines = wrapText(ctx, element.content, maxWidth);

  // Calcular posição inicial Y baseado no role
  const totalTextHeight = lines.length * lineHeight;
  let textY: number;
  
  if (element.role === "body") {
    // Body: centralizar verticalmente na área definida
    textY = y + (height - totalTextHeight) / 2;
  } else if (element.role === "subtitle") {
    // Subtitle: posicionar no Y definido (parte inferior)
    textY = y;
  } else {
    // Default: usar posição Y diretamente
    textY = y;
  }

  // Calcular posição X baseado no alinhamento
  let textX = x + marginLeft;
  if (element.textAlign === "center") {
    textX = x + width / 2;
  } else if (element.textAlign === "right") {
    textX = x + width - marginRight;
  }

  // Desenhar cada linha
  for (const line of lines) {
    ctx.fillText(line, textX, textY);
    textY += lineHeight;
  }

  // Resetar sombra
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}

export default function Editor() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [imagesLoaded, setImagesLoaded] = useState(false);
  
  // Estados de locução
  const [selectedVoice, setSelectedVoice] = useState("21m00Tcm4TlvDq8ikWAM"); // Rachel
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const projectId = parseInt(id || "0");

  // Buscar projeto
  const { data: project, isLoading: projectLoading } = trpc.projects.get.useQuery(
    { id: projectId },
    { enabled: projectId > 0 }
  );

  // Buscar slides
  const { data: slides, isLoading: slidesLoading } = trpc.projects.getSlides.useQuery(
    { projectId },
    { enabled: projectId > 0 }
  );

  const isLoading = projectLoading || slidesLoading;
  const currentSlideData = slides?.[currentSlide];
  const platform = project?.platform || "instagram";

  // Queries de TTS
  const { data: presetVoices } = trpc.tts.getPresetVoices.useQuery();
  const generateAudioMutation = trpc.tts.generate.useMutation({
    onSuccess: (data) => {
      setAudioUrl(data.audioUrl);
      toast.success("Locução gerada com sucesso!");
    },
    onError: (error) => {
      toast.error(`Erro ao gerar locução: ${error.message}`);
    },
  });

  // Função para gerar locução do slide atual
  const handleGenerateAudio = async () => {
    if (!currentSlideData) return;
    
    const data = currentSlideData.data as SlideData;
    const bodyElement = data.elements?.find(el => el.role === "body");
    const subtitleElement = data.elements?.find(el => el.role === "subtitle");
    
    if (!bodyElement?.content) {
      toast.error("Nenhum texto encontrado no slide");
      return;
    }
    
    const text = `${bodyElement.content}. ${subtitleElement?.content || ""}`;
    
    setIsGeneratingAudio(true);
    try {
      await generateAudioMutation.mutateAsync({
        text,
        voiceId: selectedVoice,
      });
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  // Função para tocar/pausar áudio
  const togglePlayAudio = () => {
    if (!audioUrl) return;
    
    if (!audioRef.current) {
      audioRef.current = new Audio(audioUrl);
      audioRef.current.onended = () => setIsPlaying(false);
    }
    
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  // Limpar áudio ao mudar de slide
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setAudioUrl(null);
    setIsPlaying(false);
  }, [currentSlide]);

  // Pré-carregar todas as imagens de fundo
  useEffect(() => {
    if (!slides || slides.length === 0) return;

    const loadAllImages = async () => {
      const promises = slides.map(async (slide) => {
        const data = slide.data as SlideData;
        if (data.background?.type === "image" && data.background.value) {
          try {
            await loadImage(data.background.value);
          } catch (error) {
            console.error("Failed to load image:", error);
          }
        }
      });

      await Promise.all(promises);
      setImagesLoaded(true);
    };

    loadAllImages();
  }, [slides]);

  // Função de renderização do slide (baseada no documento)
  const renderSlideToCanvas = useCallback(async (
    canvas: HTMLCanvasElement,
    slideData: SlideData,
    forDownload: boolean = false
  ) => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;
    
    // CRÍTICO: Scale baseado na largura base de 380px (conforme documento)
    const scale = forDownload ? canvasWidth / BASE_WIDTH : 1;

    // 1. Limpar canvas
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    // 2. Desenhar background
    if (slideData.background?.type === "image" && slideData.background.value) {
      try {
        const bgImage = await loadImage(slideData.background.value);
        
        // Aplicar filtros de brilho/contraste
        const brightness = slideData.background.brightness ?? 100;
        const contrast = slideData.background.contrast ?? 100;
        ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
        ctx.drawImage(bgImage, 0, 0, canvasWidth, canvasHeight);
        ctx.filter = "none";
      } catch (error) {
        // Fallback: fundo azul escuro
        ctx.fillStyle = "#1e3a8a";
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      }
    } else if (slideData.background?.type === "color") {
      ctx.fillStyle = slideData.background.value || "#1e3a8a";
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    } else {
      // Fallback padrão
      ctx.fillStyle = "#1e3a8a";
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    }

    // 3. Desenhar overlay (sombreamento)
    if (slideData.overlay?.enabled) {
      ctx.fillStyle = slideData.overlay.color || "#000000";
      ctx.globalAlpha = (slideData.overlay.opacity || 45) / 100;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.globalAlpha = 1;
    }

    // 4. Desenhar elementos (textos, formas, imagens)
    for (const element of slideData.elements || []) {
      ctx.save();

      // Aplicar rotação se necessário
      if (element.rotation) {
        const cx = (element.x + element.width / 2) * scale;
        const cy = (element.y + element.height / 2) * scale;
        ctx.translate(cx, cy);
        ctx.rotate((element.rotation * Math.PI) / 180);
        ctx.translate(-cx, -cy);
      }

      // Renderizar baseado no tipo
      if (element.type === "text") {
        renderTextElement(ctx, element, scale);
      }

      ctx.restore();
    }
  }, []);

  // Renderizar preview quando slide muda ou imagens carregam
  useEffect(() => {
    if (!canvasRef.current || !currentSlideData || !imagesLoaded) return;
    
    const canvas = canvasRef.current;
    const baseHeight = platform === "instagram" ? BASE_HEIGHT_INSTAGRAM : BASE_HEIGHT_TIKTOK;
    
    // Canvas de preview usa dimensões base
    canvas.width = BASE_WIDTH;
    canvas.height = baseHeight;
    
    const data = currentSlideData.data as SlideData;
    renderSlideToCanvas(canvas, data, false);
  }, [currentSlideData, renderSlideToCanvas, imagesLoaded, platform]);

  // Função de download (baseada no documento)
  const handleDownload = async () => {
    if (!slides || slides.length === 0) {
      toast.error("Nenhum slide para baixar");
      return;
    }

    setIsDownloading(true);
    setDownloadProgress(0);

    // Canvas em alta resolução
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = platform === "tiktok" ? 1920 : 1350;

    try {
      for (let i = 0; i < slides.length; i++) {
        const slide = slides[i];
        toast.info(`Baixando slide ${i + 1} de ${slides.length}...`);

        // Renderizar slide em alta resolução
        const slideData = slide.data as SlideData;
        await renderSlideToCanvas(canvas, slideData, true);

        // CRÍTICO: Aguardar estabilização (300ms conforme documento)
        await new Promise(resolve => setTimeout(resolve, 300));

        // Converter para Blob
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((b) => {
            if (b && b.size > 0) {
              resolve(b);
            } else {
              reject(new Error("Failed to create blob"));
            }
          }, "image/png", 1.0);
        });

        // Disparar download
        if (blob && blob.size > 0) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `slide-${i + 1}.png`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }

        // Atualizar progresso
        setDownloadProgress(((i + 1) / slides.length) * 100);

        // CRÍTICO: Delay entre slides (500ms conforme documento)
        if (i < slides.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      }

      toast.success("Download concluído!");
    } catch (error) {
      console.error("Erro no download:", error);
      toast.error("Erro ao baixar slides");
    } finally {
      setIsDownloading(false);
      setDownloadProgress(0);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <Loader2 className="w-8 h-8 animate-spin text-white" />
      </div>
    );
  }

  if (!project || !slides || slides.length === 0) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white">
        <p className="mb-4">Projeto não encontrado ou sem slides.</p>
        <Button onClick={() => setLocation("/")} variant="outline" className="border-white/20 text-white">
          <Home className="w-4 h-4 mr-2" />
          Voltar ao Início
        </Button>
      </div>
    );
  }

  const aspectRatio = platform === "instagram" ? "4/5" : "9/16";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white">
      {/* Header */}
      <header className="p-4 border-b border-white/10">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              onClick={() => setLocation("/")}
              variant="ghost"
              size="sm"
              className="text-white/70 hover:text-white hover:bg-white/10"
            >
              <Home className="w-4 h-4 mr-2" />
              Início
            </Button>
            <h1 className="text-lg font-semibold">{project.name}</h1>
          </div>
          <Button
            onClick={handleDownload}
            disabled={isDownloading || !imagesLoaded}
            className="bg-green-600 hover:bg-green-700"
          >
            {isDownloading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {Math.round(downloadProgress)}%
              </>
            ) : (
              <>
                <Download className="w-4 h-4 mr-2" />
                Baixar Todos
              </>
            )}
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto p-4 lg:p-8">
        <div className="flex flex-col lg:flex-row gap-8 items-start justify-center">
          {/* Preview do Slide */}
          <Card className="bg-white/5 border-white/10 p-4 flex-shrink-0">
            <div
              className="relative bg-black rounded-lg overflow-hidden mx-auto"
              style={{ 
                aspectRatio, 
                width: "min(100%, 380px)",
              }}
            >
              <canvas
                ref={canvasRef}
                className="w-full h-full object-contain"
              />
              {!imagesLoaded && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                  <Loader2 className="w-8 h-8 animate-spin text-white" />
                </div>
              )}
            </div>

            {/* Navegação */}
            <div className="flex items-center justify-between mt-4">
              <Button
                onClick={() => setCurrentSlide(Math.max(0, currentSlide - 1))}
                disabled={currentSlide === 0}
                variant="ghost"
                size="icon"
                className="text-white/70 hover:text-white hover:bg-white/10"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm text-white/70">
                Slide {currentSlide + 1} de {slides.length}
              </span>
              <Button
                onClick={() => setCurrentSlide(Math.min(slides.length - 1, currentSlide + 1))}
                disabled={currentSlide === slides.length - 1}
                variant="ghost"
                size="icon"
                className="text-white/70 hover:text-white hover:bg-white/10"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>

            {/* Locução */}
            <div className="mt-4 pt-4 border-t border-white/10">
              <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
                <Volume2 className="w-4 h-4" />
                Locução
              </h3>
              
              <div className="space-y-3">
                {/* Seletor de Voz */}
                <Select value={selectedVoice} onValueChange={setSelectedVoice}>
                  <SelectTrigger className="w-full bg-white/5 border-white/20 text-white">
                    <SelectValue placeholder="Selecione uma voz" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-white/20">
                    {presetVoices?.map((voice) => (
                      <SelectItem 
                        key={voice.id} 
                        value={voice.id}
                        className="text-white hover:bg-white/10"
                      >
                        {voice.name} ({voice.gender}) - {voice.description}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* Botões de Ação */}
                <div className="flex gap-2">
                  <Button
                    onClick={handleGenerateAudio}
                    disabled={isGeneratingAudio}
                    className="flex-1 bg-purple-600 hover:bg-purple-700"
                  >
                    {isGeneratingAudio ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Gerando...
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-4 h-4 mr-2" />
                        Gerar Locução
                      </>
                    )}
                  </Button>
                  
                  {audioUrl && (
                    <Button
                      onClick={togglePlayAudio}
                      variant="outline"
                      className="border-white/20 text-white hover:bg-white/10"
                    >
                      {isPlaying ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4" />
                      )}
                    </Button>
                  )}
                </div>

                {/* Link de Download do Áudio */}
                {audioUrl && (
                  <a
                    href={audioUrl}
                    download={`locucao-slide-${currentSlide + 1}.mp3`}
                    className="block text-center text-sm text-purple-400 hover:text-purple-300 underline"
                  >
                    Baixar áudio MP3
                  </a>
                )}
              </div>
            </div>
          </Card>

          {/* Lista de Slides */}
          <div className="w-full lg:w-auto">
            <h2 className="text-lg font-semibold mb-4">Slides</h2>
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-2 gap-2">
              {slides.map((slide, index) => (
                <button
                  key={slide.id}
                  onClick={() => setCurrentSlide(index)}
                  className={`p-2 rounded-lg border transition-all ${
                    currentSlide === index
                      ? "border-purple-500 bg-purple-500/20"
                      : "border-white/10 bg-white/5 hover:bg-white/10"
                  }`}
                >
                  <div className="flex items-center justify-center h-16 text-white/70">
                    <ImageIcon className="w-6 h-6" />
                  </div>
                  <p className="text-xs text-center text-white/70 mt-1">
                    Slide {index + 1}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
