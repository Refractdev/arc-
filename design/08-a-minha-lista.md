# A minha lista

[Índice](../design.MD) · [Sistema visual](00-sistema.md)

## Objetivo

Reencontrar títulos guardados pelo perfil ativo. A composição segue a referência de Netflix TV com um cartão de destaque mais largo e metadados abaixo, sem copiar selos ou branding. A lista é separada por perfil.

## Layout

Barra superior; título **A minha lista** a 32 sp e contagem secundária. Primeira fila horizontal apresenta o item focado numa carta panorâmica 360 × 202 dp, com os próximos em posters de 128 × 192 dp; a carta larga pode mostrar o backdrop e logo/título. Sob a fila, uma área fixa de 104 dp traz ano, tipo, até dois géneros, classificação e sinopse até 2 linhas do item focado. Outras filas: **Guardados recentemente**, **Filmes**, **Séries** se houver itens suficientes. Para listas pequenas, uma única fila/grelha basta. Não duplicar títulos visualmente em várias filas na mesma vista.

Filtro de topo **Tudo · Filmes · Séries · Anime** e ordenação **Adicionados recentemente · Título A–Z**. A ordenação inicial é pela data de adição. Evitar um cartão muito grande que impeça ver os seguintes; manter indicação de continuidade à direita.

```text
A MINHA LISTA
[Tudo] [Filmes] [Séries] [Anime]      [Recentes ▼]
╔══════════════════════╗ [poster] [poster] [poster] →
║ ITEM FOCADO / ARTE    ║
╚══════════════════════╝
ano · tipo · géneros · ★
Sinopse breve do título focado, sem mover a fila.
```

## Comando

Foco inicial no último título focado desta lista, ou no primeiro. Esquerda/direita percorrem fila; baixo vai ao resumo ou próxima fila apenas se o resumo contiver ação focável; caso contrário salta-o. Selecionar cartão abre [Informação](09-informacao.md). No detalhe, **Remover da minha lista** atualiza imediatamente a lista; Back retorna ao vizinho mais próximo. Opção de remoção rápida pode existir em menu de contexto por pressão longa de selecionar, mas nunca ser o único caminho. Cima vai ao filtro/barra. Back regressa à secção de origem mantendo perfil.

## Estados e animações

Vazio: ilustração abstrata Reelo, «A tua lista está vazia» e botão **Explorar catálogo** focado. Ao remover último título, transição de 180 ms para vazio sem foco perdido. Se o título não existe mais no catálogo, preservar poster/nome locais e mostrar estado «Indisponível» no detalhe, com opção de remover. Troca de cartão atualiza a descrição por crossfade de 200 ms após foco estável; a área não muda de tamanho. Capturar lista cheia, curta, vazia, filtro, item removido, indisponível e retorno do detalhe.
