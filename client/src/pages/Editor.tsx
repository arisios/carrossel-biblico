import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { useParams, useLocation } from "wouter";
import { useState, useRef, useEffect, useCallback } from "react";
import { Loader2, Download, ChevronLeft, ChevronRight, Home, Image as ImageIcon, Trash2, Zap, RefreshCw } from "lucide-react";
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
  const lineHeight = fontSize * (element.lineHeight || 1) + (element.letterSpacing || 1);
  const lines = wrapText(ctx, element.content, maxWidth);

  // Posicionar texto no topo (nao centralizado)
  let textY = y;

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
  
  // Estados para edição de texto
  const [editingElementIndex, setEditingElementIndex] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [editFontSize, setEditFontSize] = useState(36);
  const [editColor, setEditColor] = useState("#FFFFFF");
  const [editMarginLeft, setEditMarginLeft] = useState(0);
  const [editMarginRight, setEditMarginRight] = useState(0);
  const [editLineHeight, setEditLineHeight] = useState(1);
  const [editLetterSpacing, setEditLetterSpacing] = useState(0);
  
  // Controles avançados
  const [editX, setEditX] = useState(0);
  const [editY, setEditY] = useState(0);
  const [editShadow, setEditShadow] = useState(false);
  const [editShadowColor, setEditShadowColor] = useState("#000000");
  const [editShadowBlur, setEditShadowBlur] = useState(12);
  const [editShadowOffsetX, setEditShadowOffsetX] = useState(2);
  const [editShadowOffsetY, setEditShadowOffsetY] = useState(2);
  const [editStroke, setEditStroke] = useState(false);
  const [editStrokeColor, setEditStrokeColor] = useState("#000000");
  const [editStrokeWidth, setEditStrokeWidth] = useState(0);
  
  // Estados para gerenciamento de imagens
  const [showImageBank, setShowImageBank] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);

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

  // Buscar imagens do slide atual
  const { data: slideImagesData, isLoading: imagesLoading } = trpc.slideImages.getBySlide.useQuery(
    { slideId: currentSlideData?.id || 0 },
    { enabled: currentSlideData?.id ? true : false }
  );

  // Mutation para atualizar slide
  const updateSlideMutation = trpc.projects.updateSlide.useMutation({
    onSuccess: () => {
      // Recarregar slides
      trpc.useUtils().projects.getSlides.invalidate();
    },
  });

  // Mutation para gerar e adicionar imagem
  const generateImageMutation = trpc.slideImages.generateAndAdd.useMutation({
    onSuccess: () => {
      trpc.useUtils().slideImages.getBySlide.invalidate();
    },
  });

  // Mutation para selecionar imagem ativa
  const setActiveImageMutation = trpc.slideImages.setActive.useMutation({
    onSuccess: () => {
      trpc.useUtils().slideImages.getBySlide.invalidate();
      trpc.useUtils().projects.getSlides.invalidate();
    },
  });

  // Mutation para deletar imagem
  const deleteImageMutation = trpc.slideImages.delete.useMutation({
    onSuccess: () => {
      trpc.useUtils().slideImages.getBySlide.invalidate();
    },
  });

  // Mutation para regenerar imagem
  const regenerateImageMutation = trpc.slideImages.regenerate.useMutation({
    onSuccess: () => {
      trpc.useUtils().slideImages.getBySlide.invalidate();
      trpc.useUtils().projects.getSlides.invalidate();
    },
  });

  // Handler para regenerar imagem
  const handleRegenerateImage = async (imageId: number) => {
    if (!currentSlideData) return;
    const data = currentSlideData.data as SlideData;
    const verseElement = data.elements?.find(el => el.role === "body" || el.type === "text");
    const verseText = verseElement?.content || "Versículo bíblico";
    
    regenerateImageMutation.mutate({
      slideId: currentSlideData.id,
      imageId,
      verseText,
    });
  };

  // Função para salvar alterações de texto
  const handleSaveTextEdit = () => {
    if (!currentSlideData || editingElementIndex === null) return;
    
    const data = currentSlideData.data as SlideData;
    const updatedElements = [...(data.elements || [])];
    
    if (updatedElements[editingElementIndex]) {
      updatedElements[editingElementIndex] = {
        ...updatedElements[editingElementIndex],
        content: editText,
        fontSize: editFontSize,
        color: editColor,
        marginLeft: editMarginLeft,
        marginRight: editMarginRight,
        lineHeight: editLineHeight,
        letterSpacing: editLetterSpacing,
        x: editX,
        y: editY,
        shadow: editShadow,
        shadowColor: editShadowColor,
        shadowBlur: editShadowBlur,
        shadowOffsetX: editShadowOffsetX,
        shadowOffsetY: editShadowOffsetY,
        textStroke: editStroke,
        textStrokeColor: editStrokeColor,
        textStrokeWidth: editStrokeWidth,
      };
    }
    
    const updatedData = { ...data, elements: updatedElements };
    
    updateSlideMutation.mutate({
      slideId: currentSlideData.id,
      data: updatedData,
    });
    
    setEditingElementIndex(null);
  };

  // Função para gerar imagem
  const handleGenerateImage = async () => {
    if (!currentSlideData) return;
    
    const data = currentSlideData.data as SlideData;
    const bodyElement = data.elements?.find(el => el.role === "body");
    const verseText = bodyElement?.content || "";
    
    if (!verseText) {
      alert("Nenhum texto de versículo encontrado");
      return;
    }
    
    setIsGeneratingImage(true);
    try {
      await generateImageMutation.mutateAsync({
        slideId: currentSlideData.id,
        verseText,
      });
    } catch (error) {
      console.error("Erro ao gerar imagem:", error);
      alert("Erro ao gerar imagem");
    } finally {
      setIsGeneratingImage(false);
    }
  };

  // Função para selecionar imagem ativa
  const handleSelectImage = async (imageId: number) => {
    if (!currentSlideData) return;
    
    try {
      await setActiveImageMutation.mutateAsync({
        slideId: currentSlideData.id,
        imageId,
      });
    } catch (error) {
      console.error("Erro ao selecionar imagem:", error);
      alert("Erro ao selecionar imagem");
    }
  };

  // Função para deletar imagem
  const handleDeleteImage = async (imageId: number) => {
    if (!currentSlideData) return;
    
    try {
      await deleteImageMutation.mutateAsync({
        imageId,
        slideId: currentSlideData.id,
      });
    } catch (error) {
      console.error("Erro ao deletar imagem:", error);
      alert("Erro ao deletar imagem");
    }
  };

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
      console.error("Nenhum slide para baixar");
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
        console.log(`Baixando slide ${i + 1} de ${slides.length}...`);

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

      console.log("Download concluído!");
    } catch (error) {
      console.error("Erro no download:", error);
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

            {/* Botão Banco de Imagens */}
            <Button
              onClick={() => setShowImageBank(!showImageBank)}
              className="w-full mt-4 bg-blue-600 hover:bg-blue-700"
            >
              <ImageIcon className="w-4 h-4 mr-2" />
              {showImageBank ? "Fechar" : "Banco de Imagens"}
            </Button>

            {/* Banco de Imagens */}
            {showImageBank && (
              <Card className="bg-white/5 border-white/10 p-4 mt-4">
                <h3 className="font-semibold mb-3">Imagens do Slide</h3>
                
                {/* Botão Gerar Nova Imagem */}
                <Button
                  onClick={handleGenerateImage}
                  disabled={isGeneratingImage || generateImageMutation.isPending}
                  className="w-full mb-3 bg-purple-600 hover:bg-purple-700"
                >
                  {isGeneratingImage || generateImageMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Gerando...
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 mr-2" />
                      Gerar Nova Imagem
                    </>
                  )}
                </Button>

                {/* Lista de Imagens */}
                {imagesLoading ? (
                  <div className="flex justify-center py-4">
                    <Loader2 className="w-6 h-6 animate-spin text-white/50" />
                  </div>
                ) : slideImagesData && slideImagesData.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2 max-h-80 overflow-y-auto">
                    {slideImagesData.map((img) => (
                      <div
                        key={img.id}
                        className={`relative rounded-lg border overflow-hidden transition-all ${
                          img.isActive
                            ? "border-green-500 ring-2 ring-green-500/50"
                            : "border-white/20 hover:border-white/40"
                        }`}
                      >
                        {/* Thumbnail da imagem */}
                        <button
                          onClick={() => handleSelectImage(img.id)}
                          className="w-full aspect-square"
                        >
                          <img
                            src={img.imageUrl}
                            alt="Imagem do slide"
                            className="w-full h-full object-cover"
                          />
                          {img.isActive && (
                            <div className="absolute top-1 left-1 bg-green-500 text-white text-xs px-1.5 py-0.5 rounded">
                              ✓ Ativa
                            </div>
                          )}
                        </button>
                        
                        {/* Botões de ação */}
                        <div className="absolute bottom-1 right-1 flex gap-1">
                          {/* Botão Regenerar */}
                          <Button
                            onClick={() => handleRegenerateImage(img.id)}
                            disabled={regenerateImageMutation.isPending}
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 bg-black/50 text-white hover:bg-purple-600"
                            title="Regenerar imagem"
                          >
                            {regenerateImageMutation.isPending ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3 h-3" />
                            )}
                          </Button>
                          
                          {/* Botão Deletar */}
                          {!img.isActive && (
                            <Button
                              onClick={() => handleDeleteImage(img.id)}
                              disabled={deleteImageMutation.isPending}
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 bg-black/50 text-white hover:bg-red-600"
                              title="Deletar imagem"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-white/50">Nenhuma imagem gerada ainda</p>
                )}
              </Card>
            )}
          </Card>

          {/* Painel de Edição de Texto */}
          <Card className="bg-white/5 border-white/10 p-4 w-full lg:w-80 max-h-96 overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">Editar Texto</h2>
            {currentSlideData?.data && (() => {
              const data = currentSlideData.data as SlideData;
              const elements = data.elements || [];
              return (
                <div className="space-y-4">
                  {elements.map((element, idx) => (
                    <div key={idx} className="p-3 bg-white/10 rounded-lg border border-white/20">
                      <button
                        onClick={() => {
                          setEditingElementIndex(idx);
                          setEditText(element.content || "");
                          setEditFontSize(element.fontSize || 36);
                          setEditColor(element.color || "#FFFFFF");
                          setEditMarginLeft(element.marginLeft || 0);
                          setEditMarginRight(element.marginRight || 0);
                          setEditLineHeight(element.lineHeight || 1);
                          setEditLetterSpacing(element.letterSpacing || 0);
                          setEditX(element.x || 0);
                          setEditY(element.y || 0);
                          setEditShadow(element.shadow || false);
                          setEditShadowColor(element.shadowColor || "#000000");
                          setEditShadowBlur(element.shadowBlur || 12);
                          setEditShadowOffsetX(element.shadowOffsetX || 2);
                          setEditShadowOffsetY(element.shadowOffsetY || 2);
                          setEditStroke(element.textStroke || false);
                          setEditStrokeColor(element.textStrokeColor || "#000000");
                          setEditStrokeWidth(element.textStrokeWidth || 0);
                        }}
                        className="text-sm font-medium text-white mb-2 hover:text-purple-400"
                      >
                        {element.role}: {element.content?.substring(0, 30)}...
                      </button>
                      {editingElementIndex === idx && (
                        <div className="space-y-2 mt-2 text-sm">
                          <div>
                            <label className="text-white/70 block mb-1">Texto</label>
                            <textarea
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              className="w-full bg-white/5 border border-white/20 rounded px-2 py-1 text-white text-xs"
                              rows={3}
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-white/70 block mb-1">Tamanho</label>
                              <input
                                type="number"
                                value={editFontSize}
                                onChange={(e) => setEditFontSize(parseInt(e.target.value))}
                                className="w-full bg-white/5 border border-white/20 rounded px-2 py-1 text-white text-xs"
                              />
                            </div>
                            <div>
                              <label className="text-white/70 block mb-1">Cor</label>
                              <input
                                type="color"
                                value={editColor}
                                onChange={(e) => setEditColor(e.target.value)}
                                className="w-full bg-white/5 border border-white/20 rounded px-2 py-1 h-8"
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-white/70 block mb-1">Margem E</label>
                              <input
                                type="number"
                                value={editMarginLeft}
                                onChange={(e) => setEditMarginLeft(parseInt(e.target.value))}
                                className="w-full bg-white/5 border border-white/20 rounded px-2 py-1 text-white text-xs"
                              />
                            </div>
                            <div>
                              <label className="text-white/70 block mb-1">Margem D</label>
                              <input
                                type="number"
                                value={editMarginRight}
                                onChange={(e) => setEditMarginRight(parseInt(e.target.value))}
                                className="w-full bg-white/5 border border-white/20 rounded px-2 py-1 text-white text-xs"
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-white/70 block mb-1">Altura Linha</label>
                              <input
                                type="number"
                                step="0.1"
                                value={editLineHeight}
                                onChange={(e) => setEditLineHeight(parseFloat(e.target.value))}
                                className="w-full bg-white/5 border border-white/20 rounded px-2 py-1 text-white text-xs"
                              />
                            </div>
                            <div>
                              <label className="text-white/70 block mb-1">Entre Linhas</label>
                              <input
                                type="number"
                                step="0.1"
                                value={editLetterSpacing}
                                onChange={(e) => setEditLetterSpacing(parseFloat(e.target.value))}
                                className="w-full bg-white/5 border border-white/20 rounded px-2 py-1 text-white text-xs"
                              />
                            </div>
                          </div>
                          
                          {/* Controles Avançados */}
                          <div className="border-t border-white/20 pt-2 mt-2">
                            <p className="text-xs text-white/50 mb-2">Avançado</p>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-white/70 block mb-1 text-xs">Pos X</label>
                                <input type="number" value={editX} onChange={(e) => setEditX(parseInt(e.target.value))} className="w-full bg-white/5 border border-white/20 rounded px-2 py-1 text-white text-xs" />
                              </div>
                              <div>
                                <label className="text-white/70 block mb-1 text-xs">Pos Y</label>
                                <input type="number" value={editY} onChange={(e) => setEditY(parseInt(e.target.value))} className="w-full bg-white/5 border border-white/20 rounded px-2 py-1 text-white text-xs" />
                              </div>
                            </div>
                            <label className="text-white/70 block mb-1 text-xs mt-2 flex items-center">
                              <input type="checkbox" checked={editShadow} onChange={(e) => setEditShadow(e.target.checked)} className="mr-2" />
                              Sombra
                            </label>
                          </div>
                          
                          <Button 
                            onClick={handleSaveTextEdit}
                            disabled={updateSlideMutation.isPending}
                            className="w-full bg-purple-600 hover:bg-purple-700 text-xs h-8 mt-2"
                          >
                            {updateSlideMutation.isPending ? "Salvando..." : "Salvar"}
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}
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
