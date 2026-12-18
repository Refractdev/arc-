# Universos

[Índice](../design.MD) · [Sistema visual](00-sistema.md)

## Objetivo

Reunir sagas e coleções editoriais já presentes no ARC (`UniverseCollection`), como Marvel, DC, Star Wars, Pixar, Ghibli e Dune. **Universo** é uma curadoria de títulos, não um addon e não garante que todas as obras tenham fonte reproduzível. Os nomes dos universos são nomes das respetivas obras; a UI Reelo mantém marca própria.

## Ecrã de entrada

Cabeçalho **Universos** e subtítulo «Histórias que continuam para lá de um só título». Grelha de mosaicos panorâmicos 272 × 152 dp, três colunas dentro da área segura, intervalo 16 dp. Cada mosaico tem backdrop, gradiente preto, nome a 26 sp e contagem de títulos legível. O mosaico focado escala 1,06, contorno branco 2 dp e revela uma frase curta. Evitar tintas fortes do universo atrás do texto; o `accentTint` existente pode colorir a arte em baixa intensidade, sem mudar o vermelho de ações Reelo.

```text
UNIVERSOS                          DENTRO DE UM UNIVERSO
Universos                          [arte panorâmica + nome]
[Marvel] [DC] [Star Wars]           [Tudo] [Filmes] [Séries]
[Pixar]  [Ghibli] [Dune]            Títulos deste universo
[... ]  [...   ] [... ]             [poster] [poster] [poster]
```

## Página de universo

Arte hero 864 × 230 dp, nome/logo se disponível, subtítulo em pt-PT, quantidade de filmes/séries e filtro **Tudo · Filmes · Séries**. Linha de navegação horizontal de outros universos abaixo do hero, seguida de filas por ordem narrativa/editorial quando conhecida, ou uma grelha de títulos com ordem estável. Para coleções sem ordem oficial, não inventar cronologia: usar **Destaques** e **Todos os títulos**. Mostrar claramente «Fonte disponível» só quando validado; não prometer reprodução com base na presença no universo.

## Comando

Entrada com foco no primeiro mosaico ou último universo visitado. Selecionar abre a página e foca **Tudo**. Baixo chega à primeira fila; cima regressa ao filtro/hero. Esquerda/direita percorrem os universos no seletor, mas selecioná-los troca a página mantendo foco no seletor; não muda automaticamente apenas ao focar. Poster abre [Informação](09-informacao.md). Back retorna ao mosaico de origem com a grelha na mesma posição.

## Estados, animações e aceitação

Mosaico sem backdrop usa gradiente escuro e nome. Universo vazio mostra **Ainda não há títulos** e **Voltar aos universos**. Erro de um poster não elimina a coleção. Troca de universo faz crossfade do hero em 260 ms, cancela carregamento anterior e preserva foco. Capturar grelha de universos, mosaico focado, página Marvel/Star Wars, filtros, item indisponível, vazio e retorno do detalhe.
