# Lições Aprendidas dos Documentos

## 1. Geração de Imagens com IA (CRÍTICO)
- Geração **sequencial** (uma imagem por vez)
- Feedback visual em **página dedicada** (não modal)
- Estados React: `generationProgress` (0-100%) e `generationStatus` (texto)
- **Não usa** websockets/polling - usa mutations sequenciais com `await`

### Fluxo:
1. Step 1 (10%): Gerar textos com IA (~2-5s)
2. Step 2 (30%): Criar registro no banco (instantâneo)
3. Step 3 (40-80%): Gerar imagens SEQUENCIALMENTE
   - Para cada imagem: `setGenerationStatus("Gerando imagem ${i+1} de ${total}...")`
   - Progresso proporcional: `40 + Math.round((i + 1) / slideCount * 40)`
   - Se falhar: push("") como fallback, continua
4. Step 4 (85%): Salvar slides no banco
5. Step 5 (100%): Concluído!

## 2. Prompts de Imagem Emocionantes

### Template Bíblico:
```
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
- Violent or graphic imagery
- Specific religious symbols (crosses, etc) unless requested
- Faces of Jesus/God (use light/silhouette instead)
- Text, watermarks, logos
```

## 3. Problemas Críticos Resolvidos

### CORS com Imagens
- **Solução:** Proxy no backend + pré-carregamento com cache Map

### Download Sem Imagem
- **Solução:** Verificar cache, se não tiver carregar antes de renderizar
- Delays obrigatórios: 300ms após render, 500ms entre slides

### Banco de Imagens
- SEMPRE mostrar histórico de imagens geradas para o usuário escolher
- Query para buscar imagens do slide: `trpc.slideImage.getBySlide.useQuery`

### Prompt Editável
- Prompts de IA DEVEM SEMPRE ser editáveis pelo usuário
- Input Textarea para editar prompt antes de gerar

## 4. Distribuição de Versículos
- Máximo 2 versículos por slide
- Máximo 10 slides por carrossel
- Se > 20 versículos: criar múltiplos carrosséis
