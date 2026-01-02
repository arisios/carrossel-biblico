# Gerador de Carroséis Bíblicos - TODO

## Fase 1: Banco de Dados
- [x] Atualizar schema com tabelas bibleBooks, bibleVerses, projects, slides, slideImages
- [x] Executar migrations (pnpm db:push)
- [x] Criar script de importação da Bíblia
- [x] Importar NVI e ACF no banco (62.211 versículos)

## Fase 2: Backend
- [x] Criar server/bibleDb.ts com funções getBooks e getVersesFromChapter
- [x] Criar router generate.post no server/routers.ts
- [x] Implementar geração de imagem com IA
- [x] Implementar upload S3
- [x] Implementar criação de slides com estrutura correta

## Fase 3: Frontend
- [x] Criar página Home com botão "Gerar Postagem Automática"
- [x] Criar página Editor para visualizar slides
- [x] Implementar função de download com delays corretos (300ms + 500ms)
- [x] Adicionar rotas no App.tsx

## Fase 4: Testes
- [x] Testar geração automática (funciona - gera projetos aleatórios)
- [x] Testar download de todos os slides como PNG (funciona)
- [x] Verificar qualidade das imagens geradas (API com limite atingido - usa fallback azul)
- [ ] Ajustar posicionamento do texto (aguardando coordenadas do usuário)

## Fase 5: Geração de Imagens
- [x] Implementar geração de imagens com API do Manus
- [x] Remover integração com Pollinations.ai
- [x] Restaurar API nativa do Manus

## Fase 6: Integração ElevenLabs (Locução)
- [x] Criar função de text-to-speech com ElevenLabs
- [x] Configurar API Key via webdev_request_secrets
- [x] Adicionar router TTS no backend
- [x] Adicionar interface de locução no Editor
- [x] Testar geração de áudio (funcionando!)


## Fase 7: Correção de Erros
- [x] Remover integração com ElevenLabs
- [x] Corrigir erro NotFoundError no Home.tsx
- [x] Testar geração de carrosséis (funcionando!)


## Fase 8: Controles de Edição de Texto
- [x] Adicionar painel de edição de texto no Editor
- [x] Implementar controles: posição, tamanho, cor, margens, altura da linha
- [x] Ajustar padrão: texto no topo, centralizado, 1px entre linhas
- [x] Implementar função de salvar alterações
- [x] Testar edição completa

## Fase 9: Correção de Erro NotFoundError
- [x] Remover Sonner (toast) que está causando erro
- [x] Remover todas as referências a sonner do Editor.tsx
- [x] Limpar cache completamente
- [x] Resetar servidor


## Fase 10: Sistema Completo de Gerenciamento de Imagens
- [ ] Atualizar schema para armazenar histórico de imagens por slide
- [ ] Melhorar prompt (sem texto, cinematográfico, alta qualidade)
- [ ] Ajustar posicionamento do texto (reduzir tamanho, mover para rodapé)
- [ ] Implementar interface de gerenciamento de imagens
- [ ] Adicionar botão para gerar nova imagem por slide
- [ ] Permitir selecionar qual imagem usar em cada slide
- [ ] Testar sistema completo

## Fase 11: Controles de Edição Avançados
- [x] Adicionar controles de posição X/Y para elementos de texto
- [x] Adicionar controles de sombra (cor, blur, offset X/Y)
- [x] Adicionar controles de stroke/contorno (cor, largura)
- [x] Inicializar valores automaticamente ao selecionar elemento
- [x] Salvar todos os parâmetros no banco de dados
- [x] Criar testes unitários para validação

## Fase 12: Correção de Erro NotFoundError
- [x] Identificar causa do erro (sonner library)
- [x] Remover sonner e substituir por alert simples
- [x] Testar página Home sem erros
- [x] Validar funcionamento completo

## Fase 13: Ajustes de Verso e Geração Múltipla
- [x] Reduzir tamanho da fonte do verso (de 24px para 16px)
- [x] Mover referência para rodapé (y=445)
- [x] Reduzir tamanho da fonte da referência (de 20px para 14px)
- [x] Adicionar opção de editar verso no Editor
- [x] Implementar geração de múltiplos carroséis (1-5)
- [x] Adicionar seletor de quantidade na Home (automática e manual)
- [x] Adicionar delay de 2 segundos entre gerações
- [x] Criar testes para validar funcionalidade

## Fase 14: Transformação em PWA
- [x] Criar manifest.json com metadados completos
- [x] Implementar Service Worker com estratégia offline-first
- [x] Gerar ícones PWA em múltiplos tamanhos (72-512px)
- [x] Adicionar meta tags para iOS e Android
- [x] Configurar theme color (#6d28d9)
- [x] Implementar cache strategy (Cache First + Network First)
- [x] Adicionar suporte a Background Sync
- [x] Configurar Push Notifications
- [x] Adicionar shortcuts para ações rápidas
- [x] Implementar install prompt
- [x] Criar testes para validação PWA
