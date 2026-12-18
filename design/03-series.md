# Séries

[Índice](../design.MD) · [Sistema visual](00-sistema.md)

## Objetivo

Encontrar uma série e chegar ao episódio certo. O separador **Séries** da barra superior filtra conteúdo de tipo `series` do ARC; anime que está classificado como série pode aparecer numa fila própria **Anime**, sem alterar a identidade do título. O ecrã usa a estrutura de Início, com hero e filas, mas dá prioridade a continuidade e temporadas.

## Layout

Barra superior fixa. Hero panorâmico x 48, y 95, largura 864, altura até 286 dp; logótipo ou título, ano, até dois géneros, número de temporadas quando conhecido, sinopse de 2 linhas e **Continuar/Reproduzir** + **Informações**. Abaixo: filtro compacto **Todas · Drama · Comédia · Ação · Documentário · Anime** (só géneros com resultados) e filas **Continuar séries**, **Novos episódios**, **Populares**, **Por género** e **Dos teus catálogos**. O filtro é uma linha de cápsulas focáveis com rolagem horizontal; não encobre as filas.

«Novos episódios» só aparece se dados de lançamento forem confiáveis; sem esses dados, não inventar novidade. «Continuar séries» usa miniatura horizontal do episódio, código «T1:E3», título e progresso. Cartões de descoberta usam poster 2:3. A fila mostra origem apenas quando ajuda a entender o catálogo; não sobrepor múltiplos badges à arte.

```text
SÉRIES
[hero panorâmico: título · temporadas · sinopse · ações]
[Todas] [Drama] [Comédia] [Ação] [Anime] →
Continuar séries      [episódio + progresso] [episódio] →
Populares             [poster] [poster] [poster] →
Dos teus catálogos    [poster] [poster] [poster] →
```

## Comando e ações

Foco inicial no CTA do hero ou na última série escolhida se se regressou do detalhe. Cima do filtro vai ao hero; baixo à primeira fila. Selecionar poster abre [Informação](09-informacao.md), com seletor de temporada e episódios. Selecionar cartão de continuação retoma o episódio guardado; pressionar Back no leitor regressa ao mesmo cartão. Mudar filtro conserva foco na cápsula, atualiza resultados sem fazer scroll ao topo, e anuncia contagem. Se o género deixa o ecrã vazio, foco passa para **Todos** ou para **Limpar filtro**.

## Variações e estados

Sem séries instaladas: **Ainda não há séries neste catálogo** com ações **Ver catálogos** e **Definições de fontes**. Sem episódios: detalhe pode abrir com sinopse, mas «Reproduzir» fica substituído por **Ver fontes** e motivo claro. Quando uma série tem várias temporadas, o hero não adivinha sempre T1:E1: usa retoma, ou primeiro episódio disponível. Se duas fontes oferecem metadados divergentes, apresentar temporadas confirmadas e não duplicar episódios.

## Movimento e aceitação

Filtro muda conteúdo com fade de 180 ms; foco permanece estável. Imagens cruzam com 260 ms e placeholder de tamanho fixo. Capturar hero, filtro focado, fila de episódios recentes, série sem temporadas, sem resultados, erro parcial, abertura/retorno de episódio.
