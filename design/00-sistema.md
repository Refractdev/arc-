# Sistema visual e navegação — Reelo TV

Este documento é a regra comum de todos os ecrãs. O [documento principal](../design.MD) contém o mapa completo. Medidas em **dp** para uma tela lógica de **960 × 540**; são alvos de design para validar em 1080p e 4K, não números copiados da Netflix.

## Identidade e inspiração

As referências fornecidas mostram uma barra superior calma, hero panorâmico, filas horizontais, foco com contorno claro e uma prévia que acompanha o título selecionado. Reelo usa essa gramática de TV: composição escura, arte abundante e passos curtos no comando. Marca própria: palavra **Reelo** e monograma **R** original. Não usar «N», nomes de separadores, selos ou grafismos da Netflix.

**Paleta:** fundo `#000000`; superfícies `#181818` e `#262626`; texto `#FFFFFF`, secundário `#B3B3B3`; vermelho de ação `#E50914`, vermelho premido `#B80710`; contorno de foco branco. O vermelho é o token existente do ARC, não uma cor inventada para TV. Gradiente de hero: preto 82% à esquerda, 15% a meio, 0% à direita, mais fade de preto na base; ajustar ao ponto focal da arte. Uma única fonte: Roboto/sistema Android.

## Área e medidas

| Zona/elemento | Especificação inicial |
| --- | --- |
| Área segura | 48 dp laterais, 27 dp superior/inferior; fundos podem ser full bleed |
| Barra superior | y 27–79, altura 52 dp, alinhada à área segura; não muda de altura ao rolar |
| Espaço entre barra e conteúdo | 16 dp |
| Hero do Início | x 48, largura 864, altura 296–320 dp, raio 12 dp |
| Hero de detalhe | arte full bleed no terço superior e lateral direita; fade até preto |
| Filas | cartão 128 × 192 dp em retrato; 224 × 126 dp horizontal; intervalo 14–16 dp |
| Título de secção | 24–28 sp, semibold; margem inferior 14 dp |
| Texto de corpo | 18–20 sp, entrelinha 1,25–1,4 |
| CTA | altura 48 dp, padding horizontal 20 dp, raio 24 dp; ícone 20–24 dp |
| Alvo de foco | mínimo 48 × 48 dp; halo de foco com espaço livre de 8 dp |

Alturas são proporcionais à grelha lógica e devem adaptar-se ao tamanho efetivo da janela. Em televisores com overscan, nenhum texto, controlo, foco ou legenda sai da área segura. Com zoom do sistema, os textos podem crescer sem ficar cortados; se necessário, reduzir cartões por fila.

## Barra superior («tab bar» de TV)

**Ordem visual:** avatar do perfil ativo com seta pequena à esquerda; separador flexível; lupa **Pesquisar**; cápsulas **Início**, **Séries**, **Filmes**, **Catálogos**, **Universos**, **A minha lista**; à direita o monograma R e acesso a **Definições**. Em larguras insuficientes, agrupar Catálogos e Universos em **Explorar**, que abre uma página com esses dois destinos. Nunca reduzir o texto até ficar ilegível.

O estado **ativo** marca a secção atual; o estado **focado** indica onde o comando atuará. Ativo sem foco: texto branco com sublinhado vermelho fino. Focado: cápsula branca com texto preto (mesmo se a secção for inativa), como a referência de Netflix TV. O avatar focado ganha aro branco. Não há tab bar inferior na TV. A barra permanece no topo do ecrã de navegação, mas sai do detalhe, do seletor de perfis e do leitor para libertar espaço.

**Comando na barra:** esquerda/direita percorrem destinos; baixo regressa ao último foco do conteúdo da secção; cima não move. Ao selecionar outro destino, a secção abre com o último foco guardado nessa secção, ou o primeiro foco se for a primeira visita. Back a partir de secção raiz não fecha a aplicação de imediato: regressa a Início; Back em Início solicita saída apenas após segunda pressão/diálogo curto, conforme comportamento Android TV escolhido na implementação.

## Modelo de foco e scroll

Foco único. Cartão focado: escala 1,08, contorno branco 2 dp e elevação; não escurecer arte. CTA focado: superfície branca/preta de alto contraste e escala 1,03. A escala não altera medidas do layout. Preferir deslocamento da fila ao movimento do foco quando o cartão entra na margem segura. Guardar `screen + sectionId + itemId + railOffset` e restaurar ao regressar de detalhe/leitor/teclado. Se o item desapareceu, focar o vizinho anterior ou o primeiro da fila. Nunca focar item invisível ou desativado.

**Regra direcional:** esquerda/direita seguem a fila ou grupo; cima/baixo procuram o alvo mais próximo no eixo horizontal, mantendo coluna aproximada. Se não há alvo nessa direção, o foco permanece. As filas fazem scroll apenas o necessário para revelar o próximo cartão completo. A última posição não salta para a primeira sem ação explícita. Selecionar abre ou executa; Back fecha o nível mais recente. Pressão longa do comando não dispara múltiplas navegações enquanto uma transição ainda não pode receber foco.

## Movimento e som

| Evento | Duração/easing | Condição |
| --- | --- | --- |
| Foco de cartão/botão | 140–180 ms, ease-out | resposta visual começa no mesmo frame da entrada |
| Troca de imagem contextual | 220–300 ms, crossfade | só após 180 ms de foco estável; cancelar troca obsoleta |
| Entrada de ecrã | 180–240 ms, fade + 12 dp | sem bloquear D-pad |
| Diálogo/painel | 200 ms, fade + 16 dp | foco vai para uma ação segura |
| Loading | animação discreta | esqueletos com dimensões finais, sem pulsação agressiva |

Sem trailer com som automático. Um som de foco, se existir, deve ser discreto, respeitar volume/preferências e nunca tocar a cada repetição de tecla. Respeitar preferência do sistema para reduzir movimento; nesse caso, usar corte ou fade curto, sem escala animada.

## Componentes partilhados

`TvTopBar`, `ProfileAvatar`, `HeroFeature`, `ContentRail`, `PortraitCard`, `LandscapeCard`, `ProgressCard`, `MetadataLine`, `PrimaryAction`, `SecondaryAction`, `IconAction`, `TvDialog`, `EmptyState`, `ErrorState`, `LoadingSkeleton`, `EpisodeRow`, `SourceRow` e `FocusFrame`. Todos recebem o mesmo tratamento de foco e uma descrição acessível. Ícone sozinho exige rótulo falado e dica textual ao foco. Cada componente define normal, focado, premido, selecionado, desativado e carregando quando fizer sentido. Não estilizar variantes isoladas por ecrã.

**Hierarquia de ações:** principal branca com texto preto para «Reproduzir/Continuar»; secundária cinzenta para «Mais informações»; adicionar/remover da lista como botão com ícone e texto no detalhe; vermelho para progresso, marca e confirmação contextual. Um botão desativado mostra motivo ao foco por um tooltip, mas não fica no percurso normal se outra ação resolver a tarefa.

## Conteúdo e localização

Idioma padrão pt-PT. Tipo: «Filme», «Série», «Anime»; géneros traduzidos por tabela; «Temporada 1», «Episódio 2», «Continuar a ver», «A minha lista», «Fontes», «Legendas». Preferir sinopse e título em pt-PT se a origem existir; fallback com idioma identificado, sem inventar tradução automática. Classificação da fonte com uma casa decimal. Não exibir metadados ausentes como pontos vazios. Poster e backdrop têm fallback de cor escura, título e tipo.

Metadados e fontes vêm da arquitetura ARC/TMDB/addons; a app TV é nativa. A interface não promete disponibilidade até receber fontes reproduzíveis. Conteúdo adulto e eventual perfil infantil exigem filtragem real na camada de dados, não apenas um selo visual.

## Estados e acessibilidade

Cada ecrã prevê `initial`, `loading`, `content`, `empty`, `partial`, `offline`, `error`, `retrying`. Erro tem causa breve, ação de recuperação e Back. Imagens tardias não deslocam componentes. TalkBack anuncia título, tipo, progresso e ação do elemento focado; evita repetir sinopse inteira em cada movimento. Contraste mínimo alvo 4,5:1 em texto normal e 3:1 para texto grande/ícones essenciais. Verificar a 3 m de distância. Legendas e diálogos respeitam a área segura. Teclado do sistema só abre após selecionar campo.

## Checklist transversal antes de código

- [ ] Existem capturas para ecrã normal, foco, loading, vazio, erro e diálogo.
- [ ] Cada ação tem comportamento de selecionar e Back definido.
- [ ] O ponto inicial de foco e o retorno ao ecrã anterior estão especificados.
- [ ] A navegação não depende de toque ou rato.
- [ ] Não há texto ou contorno cortado em 1080p, 4K e overscan simulado.
- [ ] Conteúdo sem poster/logo/sinopse/rating continua legível.

## Fontes de referência

[Android TV: Design for TV](https://developer.android.com/design/ui/tv/guides/foundations/design-for-tv) · [Navigation on TV](https://developer.android.com/design/ui/tv/guides/foundations/navigation-on-tv) · [Focus system](https://developer.android.com/design/ui/tv/guides/styles/focus-system) · [Layouts](https://developer.android.com/design/ui/tv/guides/styles/layouts) · [Typography](https://developer.android.com/design/ui/tv/guides/styles/typography) · [Immersive list](https://developer.android.com/design/ui/tv/guides/components/immersive-list). As imagens do utilizador servem de referência visual para barra superior, hero, perfis e filas.
