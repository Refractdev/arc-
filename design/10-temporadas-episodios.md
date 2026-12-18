# Temporadas e episódios

[Índice](../design.MD) · [Informação](09-informacao.md) · [Leitor](12-leitor.md)

## Objetivo

Escolher temporada e episódio com poucos movimentos, sabendo o que já foi visto e o que será reproduzido. Este bloco pertence ao detalhe de série e pode ser aberto também a partir do leitor.

## Layout

Cabeçalho **Episódios** a 28 sp. Seletor de temporada em cápsula 180 × 48 dp, com texto **Temporada 1** e chevron; à direita, número de episódios. Ao selecionar, menu vertical 240 dp de largura com todas as temporadas, foco na atual e scroll para temporadas distantes. Abaixo, lista vertical de linhas 864 × 112 dp: miniatura 172 × 96 dp à esquerda, número e título a 22 sp, duração a 16 sp, sinopse até 2 linhas e progresso vermelho na base da miniatura. Episódio focado ganha superfície `#262626`, contorno branco e escala discreta 1,02.

Temporada 0 aparece como **Especiais**, depois temporadas numeradas. Episódios sem número identificável mantêm ordem da origem e rótulo «Episódio» com título. Episódio ainda por lançar ou sem fonte mostra estado visual claro e não promete play.

```text
EPISÓDIOS                                [Temporada 1 ▼]
[miniatura] 1. Título do episódio          45 min
            Duas linhas de sinopse.        progresso ━━━
[miniatura] 2. Título do episódio          42 min
            Duas linhas de sinopse.
```

## Comando

Foco inicial no episódio em curso se houver; senão, no seletor de temporada, depois no primeiro episódio disponível. Selecionar temporada abre menu; cima/baixo percorrem opções, selecionar confirma, Back cancela. Baixo do seletor entra na primeira linha. Selecionar episódio abre leitor ou painel de fontes se necessário. Back do leitor retorna ao mesmo episódio, com progresso atualizado; Back do bloco retorna ao início do detalhe, preservando a temporada. A troca de temporada posiciona foco no primeiro episódio disponível da nova temporada, sem saltar para a barra superior.

## Estados e animações

Temporada em carregamento: manter seletor e mostrar linhas skeleton. Vazia: «Ainda não há episódios nesta temporada» com caminho para outra temporada. Erro parcial: manter episódios já recebidos e **Tentar novamente**. Duplicados por metadados são agrupados por temporada+número+ID. Menu de temporada 180 ms; troca de lista 160 ms; a miniatura entra sem mover a linha. Capturar temporada aberta, episódio focado, progresso, especiais, vazio, erro e retorno do leitor.
