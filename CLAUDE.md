# CLAUDE.md

Este arquivo fornece orientação para o Claude Code (claude.ai/code) ao trabalhar com código neste repositório.

## Visão Geral do Projeto

Music Re-Tuner v2.0 — extensão Chrome (Manifest V3) que re-afina áudio de 440 Hz para 432 Hz ou frequências Solfeggio em tempo real. Zero dependências. ~750 linhas de JS vanilla.

**Técnica central**: Manipula `playbackRate` em elementos `<video>`/`<audio>` com `preservesPitch = false`, delegando o pitch-shifting ao engine nativo do navegador.

## Estrutura de Arquivos

```
manifest.json          → Manifest MV3, permissões, content scripts
content/content.js     → Content script: UI inline + lógica de re-tuning + persistência
popup/popup.html|css|js → UI do popup da extensão
```

Não há build tools, bundlers, frameworks ou testes. Editar um arquivo é a mudança — carregue a extensão via `chrome://extensions` → "Carregar sem compactação" para testar.

## Arquitetura Principal

### content/content.js

Content script único que cuida de tudo:

- **`hzToRatio(hz)`** — Converte frequência alvo em ratio de playback. Usa `a4_tuning_map` para mapear frequências Solfeggio para valores de A4, depois calcula `targetA4 / 440`.
- **`applyPitch()` / `initAudio()` / `updateMediaRate()`** — Pitch-shifting central. Encontra elementos de mídia, desativa `preservesPitch`, define `playbackRate = basePlaybackRate * currentRatio`.
- **`handleRateChange()`** — Escuta mudanças de velocidade feitas pelo usuário ou YouTube e recalcula o rate para preservar o pitch-shift desejado sobre a velocidade escolhida.
- **Botão inline no YouTube** — Injeta botão com dropdown ao lado do botão de inscrição para troca rápida de frequência sem abrir o popup.
- **`connectedElements` (WeakSet)** — Rastreia elementos de mídia inicializados, evitando memory leaks na navegação SPA.

### popup/

A UI do popup lê/escreve configurações via `chrome.storage.local` e envia mensagens `updateFrequency` para o content script da aba ativa.

### Configurações (Settings)

Persistidas via `chrome.storage.local` com chaves `frequency` (string) e `enabled` (boolean). Tanto o popup quanto o content script leem e escrevem esses valores.

## Protocolo de Comunicação

Mensagens Popup → Content script:
- `{ action: "updateFrequency", frequency: string, enabled: bool }` — Aplica nova frequência
- `{ action: "getStatus" }` — Consulta o estado atual
- Content script responde com status ou `{ status: "updated" }`

## Detecção de Navegação SPA

O YouTube é um single-page app. O re-tuning e o botão inline devem sobreviver à navegação:
- **Evento `yt-navigate-finish`** — Sinal nativo de navegação do YouTube
- **MutationObserver** — Fallback DOM watcher (throttled para 1s)
- **`setInterval`** — Fallback periódico a cada 3s para casos perdidos

## Restrições

- Os valores de `a4_tuning_map` são pré-calculados — não altere sem entender a teoria musical por trás do mapeamento
- Abordagens com AudioWorklet não funcionam no YouTube por restrições de CSP em blobs — manter `playbackRate` + `preservesPitch`
- Plataformas alvo: YouTube, YouTube Music, Apple Music (definidos em `host_permissions` no manifest.json)
