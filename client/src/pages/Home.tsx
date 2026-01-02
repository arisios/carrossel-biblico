import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trpc } from "@/lib/trpc";
import { getLoginUrl } from "@/const";
import { useLocation } from "wouter";
import { useState } from "react";
import { Loader2, Sparkles, BookOpen, History, Copy, Trash2, Edit, Image } from "lucide-react";

export default function Home() {
  const { user, loading: authLoading, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const [platform, setPlatform] = useState<"instagram" | "tiktok">("instagram");
  const [selectedBook, setSelectedBook] = useState<string>("");
  const [selectedChapter, setSelectedChapter] = useState<string>("");
  const [showManual, setShowManual] = useState(false);
  const [autoGenCount, setAutoGenCount] = useState<number>(1);
  const [manualGenCount, setManualGenCount] = useState<number>(1);
  const [showHistory, setShowHistory] = useState(false);

  // Buscar livros da Bíblia
  const { data: books } = trpc.bible.getBooks.useQuery({ version: "nvi" });

  // Buscar histórico de projetos
  const { data: projectHistory, refetch: refetchHistory } = trpc.projects.listWithThumbnails.useQuery(
    undefined,
    { enabled: isAuthenticated }
  );

  // Mutação para geração automática
  const autoGenerate = trpc.generate.auto.useMutation({
    onSuccess: (data) => {
      setLocation(`/editor/${data.projectId}`);
    },
    onError: (error) => {
      alert("Erro ao gerar postagem: " + error.message);
    },
  });

  // Mutação para geração manual
  const manualGenerate = trpc.generate.manual.useMutation({
    onSuccess: (data) => {
      setLocation(`/editor/${data.projectId}`);
    },
    onError: (error) => {
      alert("Erro ao gerar postagem: " + error.message);
    },
  });

  // Mutação para duplicar projeto
  const duplicateProject = trpc.projects.duplicate.useMutation({
    onSuccess: (data) => {
      setLocation(`/editor/${data.newProjectId}`);
    },
    onError: (error) => {
      alert("Erro ao duplicar projeto: " + error.message);
    },
  });

  // Mutação para deletar projeto
  const deleteProject = trpc.projects.delete.useMutation({
    onSuccess: () => {
      refetchHistory();
    },
    onError: (error) => {
      alert("Erro ao deletar projeto: " + error.message);
    },
  });

  const handleAutoGenerate = () => {
    for (let i = 0; i < autoGenCount; i++) {
      setTimeout(() => {
        autoGenerate.mutate({ platform });
      }, i * 2000);
    }
  };

  const handleManualGenerate = () => {
    if (!selectedBook || !selectedChapter) {
      return;
    }
    for (let i = 0; i < manualGenCount; i++) {
      setTimeout(() => {
        manualGenerate.mutate({
          bookAbbrev: selectedBook,
          chapter: parseInt(selectedChapter),
          platform,
        });
      }, i * 2000);
    }
  };

  const handleDuplicate = (projectId: number) => {
    if (confirm("Deseja criar uma cópia deste projeto?")) {
      duplicateProject.mutate({ projectId });
    }
  };

  const handleDelete = (projectId: number) => {
    if (confirm("Tem certeza que deseja deletar este projeto? Esta ação não pode ser desfeita.")) {
      deleteProject.mutate({ projectId });
    }
  };

  const isGenerating = autoGenerate.isPending || manualGenerate.isPending;

  // Obter número de capítulos do livro selecionado
  const selectedBookData = books?.find(b => b.abbrev === selectedBook);
  const chapters = selectedBookData ? getChapterCount(selectedBook) : 0;

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <Loader2 className="w-8 h-8 animate-spin text-white" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white">
      {/* Header */}
      <header className="p-4 md:p-6 border-b border-white/10">
        <div className="container mx-auto flex items-center justify-between">
          <h1 className="text-xl md:text-2xl font-bold flex items-center gap-2">
            <BookOpen className="w-6 h-6" />
            Gerador de Carroséis Bíblicos
          </h1>
          {isAuthenticated ? (
            <span className="text-sm text-white/70">Olá, {user?.name || "Usuário"}</span>
          ) : (
            <Button asChild variant="outline" className="border-white/20 text-white hover:bg-white/10">
              <a href={getLoginUrl()}>Entrar</a>
            </Button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto p-4 md:p-6">
        {!isAuthenticated ? (
          <Card className="max-w-md mx-auto mt-20 bg-white/5 border-white/10">
            <CardHeader className="text-center">
              <CardTitle className="text-white">Bem-vindo!</CardTitle>
              <CardDescription className="text-white/70">
                Faça login para começar a criar carroséis bíblicos incríveis.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <Button asChild className="bg-purple-600 hover:bg-purple-700">
                <a href={getLoginUrl()}>Fazer Login</a>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="max-w-4xl mx-auto space-y-6 mt-8">
            {/* Histórico de Projetos */}
            <Card className="bg-white/5 border-white/10">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-white flex items-center gap-2">
                    <History className="w-5 h-5 text-green-400" />
                    Meus Carroséis
                  </CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowHistory(!showHistory)}
                    className="text-white/70 hover:text-white hover:bg-white/10"
                  >
                    {showHistory ? "Ocultar" : "Mostrar"} ({projectHistory?.length || 0})
                  </Button>
                </div>
                <CardDescription className="text-white/70">
                  Acesse seus projetos anteriores para editar ou reutilizar.
                </CardDescription>
              </CardHeader>
              {showHistory && (
                <CardContent>
                  {projectHistory && projectHistory.length > 0 ? (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                      {projectHistory.map((project) => (
                        <div
                          key={project.id}
                          className="relative group rounded-lg overflow-hidden bg-white/5 border border-white/10 hover:border-purple-500/50 transition-all"
                        >
                          {/* Thumbnail */}
                          <div className="aspect-[4/5] relative">
                            {project.thumbnail ? (
                              <img
                                src={project.thumbnail}
                                alt={project.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-purple-900/50 to-slate-900/50">
                                <Image className="w-8 h-8 text-white/30" />
                              </div>
                            )}
                            {/* Overlay com ações */}
                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-white hover:bg-white/20"
                                onClick={() => setLocation(`/editor/${project.id}`)}
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-white hover:bg-white/20"
                                onClick={() => handleDuplicate(project.id)}
                                disabled={duplicateProject.isPending}
                              >
                                <Copy className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-red-400 hover:bg-red-500/20"
                                onClick={() => handleDelete(project.id)}
                                disabled={deleteProject.isPending}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                          {/* Info */}
                          <div className="p-2">
                            <p className="text-sm font-medium text-white truncate">{project.name}</p>
                            <p className="text-xs text-white/50">{project.slideCount} slides</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-center text-white/50 py-8">
                      Nenhum carrossel criado ainda. Gere seu primeiro!
                    </p>
                  )}
                </CardContent>
              )}
            </Card>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Coluna Esquerda: Plataforma + Geração Automática */}
              <div className="space-y-6">
                {/* Seleção de Plataforma */}
                <Card className="bg-white/5 border-white/10">
                  <CardHeader>
                    <CardTitle className="text-white text-lg">Plataforma</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Select value={platform} onValueChange={(v) => setPlatform(v as "instagram" | "tiktok")}>
                      <SelectTrigger className="bg-white/10 border-white/20 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="instagram">Instagram (4:5)</SelectItem>
                        <SelectItem value="tiktok">TikTok (9:16)</SelectItem>
                      </SelectContent>
                    </Select>
                  </CardContent>
                </Card>

                {/* Geração Automática */}
                <Card className="bg-white/5 border-white/10">
                  <CardHeader>
                    <CardTitle className="text-white flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-yellow-400" />
                      Geração Automática
                    </CardTitle>
                    <CardDescription className="text-white/70">
                      O sistema escolhe um trecho popular da Bíblia e gera o carrossel automaticamente.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <label className="text-sm text-white/70 mb-2 block">Quantos carrosséis gerar?</label>
                      <Select value={String(autoGenCount)} onValueChange={(v) => setAutoGenCount(parseInt(v))}>
                        <SelectTrigger className="bg-white/10 border-white/20 text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[1, 2, 3, 4, 5].map((num) => (
                            <SelectItem key={num} value={String(num)}>
                              {num} {num === 1 ? "carrossel" : "carrosséis"}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button
                      onClick={handleAutoGenerate}
                      disabled={isGenerating}
                      className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-semibold py-6 text-lg"
                    >
                      {isGenerating ? (
                        <>
                          <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                          Gerando...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-5 h-5 mr-2" />
                          Gerar Automático
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              </div>

              {/* Coluna Direita: Geração Manual */}
              <Card className="bg-white/5 border-white/10">
                <CardHeader>
                  <CardTitle className="text-white flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-blue-400" />
                    Escolher Versículos
                  </CardTitle>
                  <CardDescription className="text-white/70">
                    Selecione o livro e capítulo que deseja transformar em carrossel.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!showManual ? (
                    <Button
                      variant="outline"
                      onClick={() => setShowManual(true)}
                      className="w-full border-white/20 text-white hover:bg-white/10"
                    >
                      Escolher Manualmente
                    </Button>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm text-white/70 mb-2 block">Livro</label>
                          <Select value={selectedBook} onValueChange={setSelectedBook}>
                            <SelectTrigger className="bg-white/10 border-white/20 text-white">
                              <SelectValue placeholder="Selecione..." />
                            </SelectTrigger>
                            <SelectContent className="max-h-60">
                              {books?.map((book) => (
                                <SelectItem key={book.id} value={book.abbrev}>
                                  {book.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className="text-sm text-white/70 mb-2 block">Capítulo</label>
                          <Select 
                            value={selectedChapter} 
                            onValueChange={setSelectedChapter}
                            disabled={!selectedBook}
                          >
                            <SelectTrigger className="bg-white/10 border-white/20 text-white">
                              <SelectValue placeholder="Selecione..." />
                            </SelectTrigger>
                            <SelectContent className="max-h-60">
                              {Array.from({ length: chapters }, (_, i) => (
                                <SelectItem key={i + 1} value={String(i + 1)}>
                                  Capítulo {i + 1}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div>
                        <label className="text-sm text-white/70 mb-2 block">Quantos carrosséis gerar?</label>
                        <Select value={String(manualGenCount)} onValueChange={(v) => setManualGenCount(parseInt(v))}>
                          <SelectTrigger className="bg-white/10 border-white/20 text-white">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[1, 2, 3, 4, 5].map((num) => (
                              <SelectItem key={num} value={String(num)}>
                                {num} {num === 1 ? "carrossel" : "carrosséis"}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <Button
                        onClick={handleManualGenerate}
                        disabled={isGenerating || !selectedBook || !selectedChapter}
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-6"
                      >
                        {isGenerating ? (
                          <>
                            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                            Gerando...
                          </>
                        ) : (
                          <>
                            <BookOpen className="w-5 h-5 mr-2" />
                            Gerar Carrossel
                          </>
                        )}
                      </Button>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// Função auxiliar para obter número de capítulos de cada livro
function getChapterCount(abbrev: string): number {
  const chapters: Record<string, number> = {
    gn: 50, ex: 40, lv: 27, nm: 36, dt: 34, js: 24, jz: 21, rt: 4,
    "1sm": 31, "2sm": 24, "1rs": 22, "2rs": 25, "1cr": 29, "2cr": 36,
    ed: 10, ne: 13, et: 10, jó: 42, sl: 150, pv: 31, ec: 12, ct: 8,
    is: 66, jr: 52, lm: 5, ez: 48, dn: 12, os: 14, jl: 3, am: 9,
    ob: 1, jn: 4, mq: 7, na: 3, hc: 3, sf: 3, ag: 2, zc: 14, ml: 4,
    mt: 28, mc: 16, lc: 24, jo: 21, at: 28, rm: 16, "1co": 16, "2co": 13,
    gl: 6, ef: 6, fp: 4, cl: 4, "1ts": 5, "2ts": 3, "1tm": 6, "2tm": 4,
    tt: 3, fm: 1, hb: 13, tg: 5, "1pe": 5, "2pe": 3, "1jo": 5, "2jo": 1,
    "3jo": 1, jd: 1, ap: 22,
  };
  return chapters[abbrev] || 1;
}
