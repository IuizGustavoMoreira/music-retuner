# Music Re-Tuner 🎵

Extensão Chrome que re-afina músicas em tempo real de 440 Hz para 432 Hz e frequências Solfeggio — mantendo a velocidade original.

Zero dependências. Vanilla JS puro. ~750 linhas de código.

## Como Funciona

A extensão ajusta a afinação da música manipulando o `playbackRate` do elemento `<video>`/`<audio>` nativo do navegador, com `preservesPitch = false`. Isso permite alterar a frequência sem adicionar latência ou artefatos de processamento DSP.

Cada frequência Solfeggio é mapeada para um valor de A4 (Lá) através de um `a4_tuning_map` — uma tabela que calcula qual afinação do Lá faz com que a escala harmônica atinja a frequência alvo naturalmente. O ratio final é simplesmente `targetA4 / 440`.

## Frequências Disponíveis

| Frequência | Intenção |
|-----------|----------|
| 440 Hz | Padrão (afinação convencional) |
| 432 Hz | Natureza / Cura |
| 174 Hz | Alívio da Dor |
| 285 Hz | Regeneração |
| 396 Hz | Libertação do Medo |
| 417 Hz | Transmutação |
| 528 Hz | Reparação / Milagres |
| 639 Hz | Conexão Relacional |
| 741 Hz | Despertar da Intuição |
| 852 Hz | Ordem Espiritual |
| 963 Hz | Despertar |

## Plataformas Suportadas

- YouTube
- YouTube Music
- Apple Music

## Instalação

Como a extensão não está publicada na Chrome Web Store, instale manualmente:

1. Clone ou baixe este repositório
2. Abra `chrome://extensions` no Chrome
3. Ative o **Modo do desenvolvedor** (canto superior direito)
4. Clique em **Carregar sem compactação** (Load unpacked)
5. Selecione a pasta do projeto
6. O ícone aparece na barra de ferramentas — pronto!

## Como Usar

1. Abra um vídeo no YouTube ou música no YouTube Music / Apple Music
2. Clique no ícone da extensão ou no botão inline (YouTube)
3. Escolha a frequência desejada
4. O áudio é ajustado instantaneamente

No YouTube, um botão aparece ao lado do botão de inscrição para troca rápida de frequência sem abrir o popup.

## Arquitetura

```
manifest.json          → Manifest V3, permissões mínimas
content/content.js     → Content script: UI inline + lógica de re-tuning
popup/popup.html|js|css → Popup da extensão
```

- **Manifest V3** — padrão moderno de extensões Chrome
- **Vanilla JS** — sem frameworks, sem bundlers, sem dependências
- **`playbackRate` + `preservesPitch = false`** — abordagem elegante que delega o pitch-shifting ao engine nativo do navegador
- **`a4_tuning_map`** — tabela pré-calculada que mapeia frequências Solfeggio para valores de A4
- **MutationObserver + `yt-navigate-finish`** — detecta navegação SPA no YouTube
- **WeakSet** — tracking de elementos de mídia sem memory leaks

### Por que não AudioWorklet / Tone.js?

A v1 tentou usar Tone.js (biblioteca de ~200KB) e depois AudioWorklet com DSP customizado. Ambas abordagens falharam:

- **Tone.js**: Dependência pesada demais para uma operação simples
- **AudioWorklet**: YouTube bloqueia blob workers via CSP, tornando a abordagem inviável

A solução v2.0 é radicalmente mais simples: manipular o `playbackRate` nativo. O navegador faz o pitch-shifting com qualidade de áudio superior a qualquer implementação JS.

## Construído com Vibe Coding

Este projeto foi construído inteiramente com vibe coding — o processo de descrever o que você quer em linguagem natural e iterar com um LLM até chegar no resultado. Da primeira ideia ao código funcionando, cada decisão técnica (incluindo a pivotada do Tone.js para vanilla JS) foi uma conversa.

## Licença

[MIT](LICENSE)
