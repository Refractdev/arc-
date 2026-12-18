# Reelo — especificação principal de design para Android TV

**Estado:** design de produto antes de implementação · **Branch:** `android-tv` · **Idioma:** português de Portugal · **Plataforma:** Android TV / Google TV

## 1. Visão do produto

Reelo é a experiência nativa de TV construída sobre os conceitos funcionais do ARC: títulos, metadados TMDB, catálogos e addons, fontes, legendas, histórico e lista. A navegação, os componentes, a reprodução e a identidade visual da TV serão nativos. A pessoa escolhe um perfil, encontra um título em poucas pressões e vê-o sem perder o contexto quando regressa.

As imagens enviadas pelo utilizador são o norte visual: navegação em cápsulas no topo, hero cinematográfico, filas horizontais, foco destacado e prévia ampla do item selecionado; a referência de perfis usa uma coluna de avatares e arte de fundo contextual. Reelo terá monograma **R** e marca próprios. Não usa elementos de marca, selos ou textos exclusivos da Netflix.

### O que entra

Perfis, Início, Séries, Filmes, Pesquisa, Catálogos, Universos, A minha lista, Informação de filme/série, temporadas/episódios, Definições, gestão de fontes e leitor nativo. Incluem-se loading, vazio, offline, erro e retorno de foco em todos os percursos.

### O que não entra

**Sala de Cinema não existe na Reelo TV.** Não haverá separador, botão, rota ou placeholder para esse recurso. Não entram componentes da UI web/iOS, instalação PWA nem controlo por toque como caminho principal. Perfil infantil só aparece como opção funcional quando houver filtragem de conteúdo e proteção de saída comprovadas.

## 2. Mapa de documentos

Cada ecrã/fluxo tem um contrato próprio de composição, conteúdo, comando, estados, movimento e capturas de aceitação. O [sistema visual e navegação](design/00-sistema.md) prevalece nas regras comuns. Este documento junta as decisões e os percursos completos.

| Documento | Conteúdo |
| --- | --- |
| [00 · Sistema visual](design/00-sistema.md) | Marca, cores, medidas, barra superior, foco, componentes, animações e acessibilidade |
| [01 · Perfis](design/01-perfis.md) | Seleção, criação, edição, eliminação, troca e separação de dados |
| [02 · Início](design/02-inicio.md) | Hero, ações e filas de conteúdo |
| [03 · Séries](design/03-series.md) | Descoberta de séries e caminho até episódio |
| [04 · Filmes](design/04-filmes.md) | Descoberta de filmes e reprodução |
| [05 · Catálogos](design/05-catalogos.md) | Filas por addon, página de catálogo, filtros e paginação |
| [06 · Universos](design/06-universos.md) | Grelha editorial, página de universo e títulos |
| [07 · Pesquisar](design/07-pesquisar.md) | Campo, teclado de TV, sugestões e resultados |
| [08 · A minha lista](design/08-a-minha-lista.md) | Guardados do perfil e destaque do item focado |
| [09 · Informação](design/09-informacao.md) | Filme/série, metadados, sinopse, ações e recomendações |
| [10 · Temporadas e episódios](design/10-temporadas-episodios.md) | Seletor de temporada, episódios e progresso |
| [11 · Definições](design/11-definicoes.md) | Perfil, reprodução, legendas, addons, dados e Sobre |
| [12 · Leitor](design/12-leitor.md) | Controlos, procura, áudio, legendas, buffering e erro |
| [13 · Fontes](design/13-fontes.md) | Seleção, ranking, compatibilidade e troca de fonte |
| [14 · Fluxos e validação](design/14-fluxos-e-validacao.md) | Percursos ponta a ponta, estados, desempenho e matriz de prova |

## 3. Regras fechadas da experiência

### Navegação superior

A «tab bar» é uma **barra superior de TV**, não uma barra inferior de telemóvel. Avatar do perfil à esquerda; lupa e cápsulas **Início**, **Séries**, **Filmes**, **Catálogos**, **Universos**, **A minha lista** ao centro; monograma Reelo e Definições à direita. Se uma largura não comportar todos os destinos, **Explorar** agrupa Catálogos e Universos. Cápsula branca = foco, marcador vermelho = secção selecionada sem foco. Foco e seleção nunca são confundidos. A barra desaparece no seletor de perfis, no detalhe e no leitor. Ver [especificação exata](design/00-sistema.md#barra-superior-tab-bar-de-tv).

### Comando e retorno

Todas as funções essenciais usam D-pad, selecionar e Back. Cada ecrã tem foco inicial explícito. Back fecha primeiro teclado/painel/diálogo, depois ecrã, e devolve foco e scroll ao elemento de origem. A troca de imagem, carregamento ou scroll não rouba foco. O foco é visível por contorno branco, contraste e escala contida. Os alvos ficam dentro da área segura. Ver [regras de foco](design/00-sistema.md#modelo-de-foco-e-scroll).

### Visual e escala

Fundo preto, arte grande, texto legível a 3 m e vermelho `#E50914` do ARC para marca/progresso. CTA de reprodução branco; botões secundários cinza. Proposta inicial em grelha **960 × 540 dp**, área segura **48 dp laterais/27 dp vertical**, adaptada a 1080p e 4K. Cartões em retrato 2:3, continuação 16:9, imagens sem corte de rostos e títulos sem duplicar logo + texto. Os números finais só são aceites após capturas e testes no televisor. Ver [tokens e dimensões](design/00-sistema.md#área-e-medidas).

### Animação

Foco responde no mesmo frame e anima entre 140–180 ms. Arte contextual cruza em 220–300 ms depois de o foco estabilizar. Painéis entram em cerca de 200 ms. Nenhuma animação bloqueia o comando ou desloca o layout. Sem trailer com som automático; respeitar reduzir movimento. Ver [movimento](design/00-sistema.md#movimento-e-som).

### Perfis

Ao escolher perfil, mudam histórico, progresso, lista, pesquisas e preferências pessoais. Addons, credenciais e servidor são do dispositivo. Perfis são funcionalidade **a construir**, pois ainda não há implementação no ARC. A primeira experiência será local; sincronização entre dispositivos fica dependente de serviço futuro. Ver [Perfis](design/01-perfis.md).

## 4. Mapa de ecrãs e informação

```text
Perfis
  └─ Barra superior: Início | Séries | Filmes | Catálogos | Universos | Pesquisar | A minha lista | Definições
        ├─ cartão/hero → Informação → Temporadas/Episódios → Fontes → Leitor
        ├─ Pesquisa → resultado → Informação
        ├─ Catálogos → catálogo completo → Informação
        ├─ Universos → universo → Informação
        └─ Definições → Perfis / Reprodução / Idioma e legendas / Fontes e addons / Dados / Sobre
```

| Ecrã | Primeira decisão visível | Foco inicial | Próximo passo principal |
| --- | --- | --- | --- |
| Perfis | «Quem está a ver?» + avatares | último perfil usado | Início desse perfil |
| Início | hero + Reproduzir/Informações + Continuar a ver | CTA do hero | leitor ou detalhe |
| Séries | hero + filtros + séries em filas | CTA hero | detalhe/episódio |
| Filmes | hero + filtros + filmes em filas | CTA hero | detalhe/leitor |
| Catálogos | origem, tipo e filas | filtro ou primeiro poster | catálogo completo/detalhe |
| Universos | mosaicos panorâmicos | primeiro/último universo | página de universo |
| Pesquisar | campo + recentes/géneros | campo | resultados/detalhe |
| A minha lista | título focado largo + metadados | último/primeiro título | detalhe |
| Informação | arte, metadados, sinopse e ações | Reproduzir ou Fonte | leitor/episódios |
| Definições | categorias à esquerda, opções à direita | última categoria/Perfil | opção configurada |
| Leitor | vídeo e controlos sob pedido | Pausar ao revelar | reproduzir/procurar/mudar fonte |

## 5. Ações, rótulos e estados comuns

Rótulos padrão: **Reproduzir**, **Continuar**, **Mais informações**, **Adicionar à minha lista**, **Remover da minha lista**, **Pesquisar**, **Escolher fonte**, **Temporada**, **Episódio**, **Tentar novamente**, **Tentar outra fonte**, **Voltar ao título**. Uma ação sem destino não aparece como botão ativo. Erros identificam a tarefa falhada com linguagem humana e oferecem saída. Preferir metadados pt-PT quando a origem os fornecer; fallback identificado, sem sinopse inventada.

Cada destino precisa de variantes `loading`, `content`, `partial`, `empty`, `offline` e `error`. Os dados podem chegar em fases; poster, título e foco não saltam. A existência de metadados não significa fonte reproduzível. O leitor confirma compatibilidade antes de dizer que vai reproduzir. A escolha de outra fonte preserva a reprodução anterior quando for tecnicamente possível. Ver [fluxos e estados](design/14-fluxos-e-validacao.md).

## 6. Limite da reutilização do ARC

O repositório já tem `MediaItem`, `Episode`, `StreamSource`, `AddonManifest`, `CatalogSection`, `WatchHistoryItem`, `LibraryEntry`, `UniverseCollection` e `AppSettings` em `src/types.ts`, bem como universos curados em `src/data/universes.ts`. O código iOS contém serviços TMDB, clientes de addons e resolução de fontes. Estes são **referência de contratos e comportamento**. A app TV terá componentes, navegação, persistência de perfis e leitor nativos. Especificidades de SwiftUI, browser, Safari e PWA não entram na UI TV.

As coleções de universo existentes incluem Marvel, DC, Transformers, Star Wars, Fast & Furious, Wizarding World, Spider-Verse, X-Men, Jurassic, Mission: Impossible, Pixar, Studio Ghibli, Middle-earth, James Bond, The Matrix, MonsterVerse, John Wick, Planet of the Apes e Dune. A lista pode evoluir com dados reais; o design suporta nomes longos e arte ausente.

## 7. O que valida o design antes de implementar

1. Rever os documentos por ecrã e resolver decisões de produto que alterem navegação ou dados.
2. Criar maquetes/capturas dos estados normais, de foco, loading, vazio, erro e painéis em 1080p e 4K.
3. Simular D-pad de ponta a ponta: perfil → título → detalhe → fonte → leitor → Back até à mesma posição.
4. Validar num televisor com comando físico: distância, overscan, ritmo do foco, teclado e legendas.
5. Verificar catálogos vazios/parciais, título sem arte, série sem episódio, fonte incompatível, rede caída e troca de perfil.

Os [critérios completos de prova](design/14-fluxos-e-validacao.md#matriz-de-capturas-e-testes) e as capturas pedidas em cada documento guiam a implementação. Este conjunto de Markdown é especificação, não prova visual de uma app já construída.

## 8. Referências

**Visuais:** capturas de Netflix TV e do seletor de perfis partilhadas pelo utilizador nesta conversa. Usadas para hierarquia, navegação, foco e composição de TV; a Reelo mantém identidade própria.

**Android TV:** [Design for TV](https://developer.android.com/design/ui/tv/guides/foundations/design-for-tv), [Navigation on TV](https://developer.android.com/design/ui/tv/guides/foundations/navigation-on-tv), [Focus system](https://developer.android.com/design/ui/tv/guides/styles/focus-system), [Layouts](https://developer.android.com/design/ui/tv/guides/styles/layouts), [Typography](https://developer.android.com/design/ui/tv/guides/styles/typography), [Featured carousel](https://developer.android.com/design/ui/tv/guides/components/featured-carousel), [Immersive list](https://developer.android.com/design/ui/tv/guides/components/immersive-list) e [Cards](https://developer.android.com/design/ui/tv/guides/components/cards).
