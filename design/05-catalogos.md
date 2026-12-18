# Catálogos

[Índice](../design.MD) · [Sistema visual](00-sistema.md)

## Objetivo

Explorar a oferta agregada dos addons instalados, sem confundir catálogo, fonte de reprodução e universo editorial. Um **catálogo** é uma secção declarada por um addon (`CatalogSection`: nome, tipo, addon, itens). **Fontes** são opções para reproduzir um título e ficam no detalhe/leitor. O ecrã Catálogos abre pela barra superior ou por «Explorar» quando a largura não comportar todos os separadores.

## Visão geral

Cabeçalho **Catálogos** a 32 sp, texto «Explora os títulos disponíveis nas tuas fontes», e duas cápsulas de filtro **Tipo: Tudo/Filmes/Séries/Anime** e **Origem: Todas/[addon]**. Abaixo, filas por catálogo com título, nome do addon em texto secundário e botão **Ver tudo** à direita; cada fila apresenta 5–6 posters na primeira janela, scroll horizontal e indicação de mais conteúdo. A ordem inicial: catálogos favoritos/mais usados, depois os restantes pela ordem configurada. A mesma obra de addons diferentes é deduplicada por ID no mosaico, mas o detalhe conserva as origens disponíveis.

Selecionar o título da secção ou **Ver tudo** abre a **Página de catálogo**: breadcrumb «Catálogos / Nome», título e origem, filtros de género se declarados pelo manifesto, ordenação **Destaques / Recentes / A-Z** apenas se a origem suportar os dados, grelha de 5 colunas 2:3 (número adaptável) com foco e scroll vertical. Mudança de filtro reinicia o foco no primeiro resultado; Back regressa ao cabeçalho de secção que abriu a página.

```text
VISÃO GERAL                         CATÁLOGO COMPLETO
Catálogos                           Catálogos / Nome da origem
[Tipo ▼] [Origem ▼]                Nome do catálogo  [Género ▼]
Populares · Addon A   [Ver tudo]    [poster] [poster] [poster]
[poster] [poster] [poster] →       [poster] [poster] [poster]
Séries · Addon B      [Ver tudo]    [poster] [poster] [poster]
```

## Foco e ações

Foco inicial no primeiro filtro se houver múltiplos catálogos, senão no primeiro poster. Na visão geral, cima/baixo seguem cabeçalho → filas; direita no fim revela mais cartões, sem salto circular. Na página de catálogo, esquerda/direita navegam a linha, cima/baixo conservam coluna; ao chegar ao fim, carrega página seguinte sem bloquear foco no último cartão. Selecionar poster abre [Informação](09-informacao.md). Selecionar filtro abre painel de opções à direita, com foco na opção atual; Back fecha painel sem alterar filtro.

## Conteúdo e falhas

Manifesto ausente ou addon desativado: não mostrar fila fantasma. Addon com erro: cartão de erro no lugar da fila, nome da origem e **Tentar novamente**, sem interromper outras origens. Sem addons: explicação curta e **Gerir addons** que abre [Definições](11-definicoes.md). Resultados vazios por filtro: **Nenhum título neste filtro** e **Limpar filtros**. Paginação deve preservar posters e foco já mostrados; se a origem não suporta paginação, não desenhar «Carregar mais».

## Movimento e aceitação

Transição para catálogo completo em 200 ms, focando o primeiro resultado; filtros 160 ms sem deslocamento de cabeçalho. Capturar visão com várias origens, página completa, filtros abertos, paginação, addon desativado, falha parcial, sem addons e retorno a partir de detalhe.
