# Início

[Índice](../design.MD) · [Sistema visual](00-sistema.md)

## Objetivo

Escolher algo para ver em poucos passos. É a composição mais próxima da primeira referência de Netflix TV: barra superior leve, hero panorâmico com texto à esquerda e uma fila «Continuar a ver» visível na dobra inferior. Os títulos e a arte são do catálogo Reelo.

## Hierarquia e medidas

1. [Barra superior](00-sistema.md#barra-superior-tab-bar-de-tv), y 27–79 dp.
2. Hero x 48–912 dp, y 95–390 dp, raio 12 dp. Arte em toda a área, foco do rosto preferencialmente nos 55% direitos. Logótipo do título **ou** texto (máx. duas linhas, 44 sp), metadados (16 sp), sinopse até 3 linhas (18 sp) e ações numa coluna à esquerda. A imagem pode preencher o espaço livre à direita.
3. Ações por ordem: **Reproduzir** ou **Continuar**, **Mais informações**, **A minha lista**. CTA principal branco 48 dp de altura. Se não há fonte conhecida, mostrar **Ver informações** como primeiro CTA; a tentativa de reprodução pode resolver fontes antes de confirmar disponibilidade.
4. Título **Continuar a ver** abaixo do hero, seguido de cartões horizontais com progresso. No primeiro ecrã, mostrar ao menos parte da primeira fila; se não há histórico, subir **Populares no catálogo**.
5. Filas seguintes: **Populares no catálogo**, **Escolhidos para ti** (quando houver sinal suficiente), **Séries**, **Filmes**, **Universos** e catálogos instalados. Não repetir o mesmo título em duas filas consecutivas se houver alternativas.

O hero não muda automaticamente durante a navegação. Uma eventual fila de destaques permite escolher outro título com D-pad; há indicador «1 de 5» apenas se houver mais de um destaque. Pontos e carrossel nunca são necessários para descobrir o CTA principal.

```text
┌─────────────────────────────────────────────────────────────┐
│ avatar     ⌕   INÍCIO  Séries  Filmes  Catálogos  ...  R ⚙  │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ LOGO/TÍTULO              ARTE PANORÂMICA                │ │
│ │ ano · tipo · género      (rosto livre de texto)         │ │
│ │ Sinopse de 2–3 linhas                                   │ │
│ │ [▶ Reproduzir] [Mais informações] [+ A minha lista]     │ │
│ └─────────────────────────────────────────────────────────┘ │
│ Continuar a ver                                              │
│ [16:9 + progresso] [16:9] [16:9] →                          │
└─────────────────────────────────────────────────────────────┘
```

## Foco e comando

Na primeira visita, foco em **Reproduzir** se houver título retomável; caso contrário, em **Mais informações** do hero. Cima vai à opção da barra mais próxima; baixo entra na primeira fila. Esquerda/direita navegam entre ações do hero ou cartões da fila. Selecionar um cartão abre [Informação](09-informacao.md); selecionar «Continuar» inicia o [Leitor](12-leitor.md) na posição guardada. Back, estando em Início, segue a regra de saída do sistema. Ao regressar de detalhe/leitor, foco no cartão ou ação de origem, com scroll estável.

Ao focar um cartão, a prévia contextual do seu título pode ocupar uma faixa fixa acima da fila **apenas depois de estabilidade de 180 ms**. Na primeira versão, a fila permanece estável e a prévia é preferencialmente textual/arte de fundo; nunca empurrar as filas para baixo a cada movimento. A ação de adicionar à lista só aparece no detalhe ou no hero, para não multiplicar controlos no cartão.

## Conteúdo e variações

O hero mostra: ano, «Filme»/«Série»/«Anime», até dois géneros e classificação se existir. Sinopse pt-PT quando fornecida; fallback de idioma identificado. Logo ausente → título em texto; jamais mostrar os dois. Imagem ausente → superfície preta com poster desfocado e gradiente; se faltar poster, texto simples. «Continuar» mostra episódio correto e tempo restante quando conhecido. Progresso em vermelho e rótulo falado, não apenas uma barra.

No perfil sem histórico, começar com destaque curado e filas do catálogo. Se catálogos não carregarem, manter a barra e ecrã de erro com **Tentar novamente** e **Abrir definições de fontes**. Se um único addon falhar, manter as outras filas e explicar a falha apenas na secção afetada. Offline mostra histórico/lista locais e a indicação «Sem ligação».

## Movimento

Hero faz fade de arte em 280 ms; texto troca depois de a nova arte estar pronta ou com fallback, sem sobreposição de títulos. Cartões focados fazem escala em 160 ms. Scroll da fila segue o foco em 180–240 ms. Não iniciar vídeo/som automaticamente. Ao sair e voltar, evitar repetir animação de entrada completa se o estado está preservado.

## Capturas de aceitação

Primeiro arranque, perfil com histórico, hero com/sem logo, arte ausente, foco nos três CTAs, primeira fila focada, catálogo parcial, offline e retorno de detalhe com posição recuperada.
