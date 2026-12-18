# Filmes

[Índice](../design.MD) · [Sistema visual](00-sistema.md)

## Objetivo

Encontrar e começar um filme com um percurso curto. O separador **Filmes** seleciona `movie` e, por decisão editorial, longas de `anime` quando houver correspondência de tipo. O hero conserva a linguagem panorâmica da referência fornecida.

## Layout e conteúdo

Barra superior; hero de 864 × 286 dp com arte, título/logo, ano, duração, até dois géneros, classificação e sinopse curta. Ações: **Reproduzir/Continuar**, **Mais informações**, **A minha lista**. Sob ele, filtros por género disponíveis e filas **Continuar filmes**, **Em destaque**, **Populares**, **Filmes por género**, **Dos teus catálogos**. Cartões de continuação em 16:9 com progresso; descoberta em 2:3. Se não houver duração, removê-la da linha sem deixar separador solto. Ano desconhecido nunca vira «0».

O foco no poster pode atualizar um painel contextual fixo na parte superior da secção: imagem de fundo, classificação, duração e descrição curta. A fila não muda de altura; se esse painel ameaçar a primeira dobra, omiti-lo e deixar a informação para o detalhe.

```text
FILMES
[hero panorâmico: título · duração · sinopse · ações]
[Todos] [Ação] [Comédia] [Drama] [Documentário] →
Continuar filmes       [16:9 + progresso] [16:9] →
Em destaque            [poster] [poster] [poster] →
Dos teus catálogos     [poster] [poster] [poster] →
```

## Comando

Foco inicial no CTA hero, ou restaurado do último filme. Cima/baixo passam por hero → filtros → filas. Selecionar poster abre detalhe; selecionar «Reproduzir» resolve fonte e abre leitor. Back restaura cartão e deslocamento. Filtro não se aplica ao histórico de continuação: essa fila permanece para não esconder algo em curso; a área de descoberta é filtrada. Confirmar filtro com selecionar e indicar seleção visual distinta do foco.

## Estados e aceitação

Sem filmes, mostrar estado vazio com caminho para **Catálogos**. Se o catálogo carrega parcialmente, exibir filas disponíveis e indicador discreto nas restantes. Falha de arte não bloqueia ação. Capturar filme com/sem logo, longa duração, filtro selecionado/focado, filme sem fonte, lista vazia e retorno do leitor.
