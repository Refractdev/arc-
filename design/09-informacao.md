# Informação do título

[Índice](../design.MD) · [Sistema visual](00-sistema.md) · [Temporadas](10-temporadas-episodios.md) · [Fontes](13-fontes.md)

## Objetivo

Decidir ver, guardar ou explorar episódios sem perder o contexto de origem. Este é um ecrã completo nativo, não um modal web aumentado. Back devolve exatamente ao cartão/hero que o abriu.

## Composição

Arte panorâmica ocupa a metade superior e direita da janela, com gradiente forte à esquerda e fade até preto em baixo. Botão **Voltar** no canto superior esquerdo (área segura), sem X; controlo de fechar não é necessário. Bloco textual x 48–500 dp, y 120–430 dp, nesta ordem:

1. Logo do título até 360 × 92 dp **ou** título de texto 40–48 sp. Nunca ambos.
2. Metadados numa linha ou duas: `2026 · Série · Drama · ★ 8,2` / `2026 · Filme · 2 h 03 min · ★ 8,2`. Ocultar campos ausentes sem separadores órfãos. Classificação etária, se fiável, ao fim.
3. Sinopse pt-PT até 4 linhas. **Ler mais** abre texto completo num painel rolável de 600 × 380 dp e foco no texto/painel.
4. Ações em linha: **Reproduzir/Continuar** (branco), **A minha lista** (cinzento, ícone +/✓), **Escolher fonte** se já há fontes ou se a seleção manual é necessária. Uma ação de trailer só aparece se houver trailer disponível e consentimento de reprodução.
5. Créditos curtos, se existirem: elenco principal, realizador. Texto secundário, sem competir com ações.

Ao rolar para baixo, o hero reduz a uma faixa de 150 dp com título persistente; não deixa um bloco vazio gigante. Depois, para séries: [Temporadas e episódios](10-temporadas-episodios.md). Para filmes: **Mais como este**. Em ambos, **Mais como este** termina o conteúdo. O primeiro foco é **Reproduzir/Continuar** quando ação utilizável; se não, **Escolher fonte** ou **Voltar**.

```text
┌─────────────────────────────────────────────────────────────┐
│ ‹ Voltar       TÍTULO/LOGO       ARTE À DIREITA             │
│                ano · tipo · género · ★ nota                 │
│                Sinopse até quatro linhas                    │
│                [▶ Reproduzir] [+ A minha lista] [Fontes]    │
│ Elenco / realizador                                         │
│ Episódios (série)  [Temporada 1 ▼]                          │
│ [miniatura] 1. Título · duração · descrição                 │
│ Mais como este                                              │
└─────────────────────────────────────────────────────────────┘
```

## Interação

Esquerda/direita percorrem ações. Baixo chega a temporada/episódios ou recomendação; cima devolve às ações e depois a Voltar. Selecionar **Reproduzir** abre resolução de fonte e leitor; com episódio em curso, usar esse episódio. Se o título só tiver metadados, mostrar **Procurar fontes** e eventual explicação, sem promessa de reprodução. Selecionar **A minha lista** muda + para ✓ e texto para «Na minha lista», mantendo foco. Back de «Ler mais» fecha painel, Back do ecrã restaura foco de origem. Recomendação abre novo detalhe com pilha de retorno; limitar a profundidade visual para não perder o ponto de partida.

## Conteúdo e estados

Arte sem backdrop: poster à direita sobre fundo escuro. Logo ausente: título em texto. Sinopse inexistente: omitir área ou «Sinopse ainda indisponível», sem texto fictício. Metadados chegam em fases: reservar dimensões e preencher sem deslocar CTA. Pontuação IMDb/TMDB deve indicar origem no rótulo acessível se conhecida. Tradução de género usa tabela pt-PT. Se o título for removido do catálogo, histórico/lista ainda permitem abrir detalhe local com indicação «Este título já não está no catálogo».

Loading usa placeholder de hero + botões na mesma posição. Erro de metadados conserva título/poster recebidos e oferece **Tentar novamente**. Falha de fontes não destrói detalhe: mostrar estado na secção de fontes. Offline pode mostrar dados locais e indicar limitações.

## Animações e aceitação

Entrada: fade 220 ms com arte crossfade 280 ms; scroll do hero suave sem parallax que atrapalhe foco. Painel «Ler mais» 200 ms. Capturar filme/série, logo/título fallback, sinopse aberta, CTA focado, temporada, fonte vazia/erro, recomendação e retorno com foco restaurado.
