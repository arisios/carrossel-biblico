# Rastreamento de Erros - NotFoundError removeChild

## Erro Reportado
- **Tipo**: NotFoundError: Falha ao executar 'removeChild' em 'Node'
- **Mensagem**: O nó a ser removido não é filho deste nó
- **Quando ocorre**: Após download de 2-3 projetos

## Possíveis Causas a Investigar

### 1. Arquivos Frontend (Client)
- [ ] App.tsx - Estrutura de rotas e providers
- [ ] main.tsx - Providers e inicialização
- [ ] Home.tsx - Página principal
- [ ] Editor.tsx - Editor de slides
- [ ] ErrorBoundary.tsx - Tratamento de erros

### 2. Arquivos Backend (Server)
- [ ] routers.ts - Rotas principais
- [ ] routers-slideimages.ts - Rotas de imagens

### 3. Service Worker
- [ ] sw.js - Cache e offline

### 4. Componentes UI
- [ ] Componentes Radix/Shadcn que manipulam DOM

## Erros Encontrados

### ERRO 1: Manipulação direta do DOM no download
**Arquivo:** Editor.tsx (linhas 482-487)
**Código problemático:**
```javascript
const a = document.createElement("a");
a.href = url;
a.download = `slide-${i + 1}.png`;
document.body.appendChild(a);
a.click();
document.body.removeChild(a);
```
**Problema:** Manipulação direta do DOM pode conflitar com React

### ERRO 2: Service Worker com cache
**Arquivo:** sw.js
**Problema:** Mesmo com Network First, pode haver cache de versões antigas

### ERRO 3: Componentes Radix Select com Portal
**Arquivo:** select.tsx
**Problema:** SelectPrimitive.Portal cria elementos fora da árvore React

### ERRO 4: useEffect sem cleanup
**Arquivo:** Editor.tsx (linhas 331, 427)
**Problema:** useEffect não tem função de cleanup para cancelar operações assíncronas

### ERRO 5: Map.tsx adiciona script ao head
**Arquivo:** Map.tsx (linhas 97-108)
**Problema:** document.head.appendChild(script) pode causar problemas

### ERRO 6: React 19 com Radix UI
**Versão:** React 19.2.1 com @radix-ui/react-select 2.2.6
**Problema:** Possível incompatibilidade entre React 19 e Radix UI

### ERRO 7: ErrorBoundary não reseta estado
**Arquivo:** ErrorBoundary.tsx
**Problema:** Não tem componentDidCatch ou método para resetar erro

### ERRO 8: Uso de toast/sonner removido mas pode haver resíduos
**Referência PDF:** DOCUMENTO_DEFINITIVO_RECOMECAR_ZERO.md usa toast do sonner
**Problema:** Sonner foi removido mas pode haver conflito com código antigo

---

## Referências dos PDFs

### Do DOCUMENTO_DEFINITIVO_RECOMECAR_ZERO.md:
- Linha 659-661: Usa document.body.appendChild/removeChild (MESMO PADRÃO)
- Linha 565: Usa toast do sonner
- Linha 113: "Se der erro 2x, REFAZER do zero"

### Do Lições_Críticas_do_Projeto_Anterior:
- Linha 303-305: Usa document.body.appendChild/removeChild (MESMO PADRÃO)
- Linha 43: useEffect sem cleanup explícito
- Linha 70: Menciona problema de cache de imagens

---

## ANÁLISE: Causa Mais Provável

O erro `NotFoundError: removeChild` acontece quando:
1. React tenta remover um nó DOM que já foi removido
2. Ou quando o nó não é filho do elemento pai

**Causas mais prováveis em ordem:**

1. **Service Worker cache** - Versão antiga do código em cache conflita com nova
2. **Radix UI Portal** - Select/Dialog criam portais que podem conflitar
3. **Download DOM manipulation** - appendChild/removeChild no download
4. **React 19 + Radix** - Possível incompatibilidade

---

## SOLUÇÕES PROPOSTAS

### Solução 1: Desabilitar Service Worker completamente
Remover PWA temporariamente para isolar o problema

### Solução 2: Usar URL.createObjectURL sem appendChild
Substituir:
```javascript
const a = document.createElement("a");
document.body.appendChild(a);
a.click();
document.body.removeChild(a);
```
Por:
```javascript
const a = document.createElement("a");
a.style.display = "none";
a.href = url;
a.download = filename;
a.click();
```

### Solução 3: Adicionar cleanup nos useEffect
Adicionar funções de cleanup para cancelar operações assíncronas

### Solução 4: Verificar e limpar cache do navegador
Adicionar script para forçar limpeza de cache antigo

