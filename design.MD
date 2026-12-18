# Reelo — design da aplicação nativa Android TV

**Estado:** especificação visual inicial · **Plataforma:** Android TV / Google TV · **Idioma:** português de Portugal

## 1. Visão

Reelo transforma o catálogo e a reprodução do ARC numa experiência nativa para televisão. A pessoa deve conseguir escolher algo para ver com poucas pressões no comando, perceber sempre onde está o foco e começar a reprodução sem atravessar menus desnecessários. O ecrã é cinematográfico: arte grande, preto profundo, informação curta e ações evidentes.

As três imagens fornecidas pelo utilizador são referências para a composição: navegação discreta no topo, destaque visual do título selecionado, filas horizontais e apresentação de metadados junto da arte. A identidade, o símbolo, os componentes e os textos serão próprios da Reelo. Não serão reproduzidos o «N», os selos ou a nomenclatura da Netflix.

### Princípios

1. **Comando primeiro.** Todas as ações essenciais funcionam com cima, baixo, esquerda, direita, selecionar e voltar.
2. **Um foco inequívoco.** O item ativo tem contorno, escala e contraste suficientes para ser reconhecido à distância.
3. **Arte antes de texto.** A seleção muda a imagem e revela apenas o contexto necessário; descrições longas ficam no detalhe.
4. **Rapidez percebida.** O foco responde imediatamente, as imagens entram sem deslocar o layout e o primeiro ecrã mostra conteúdo útil cedo.
5. **Continuidade.** Progresso, lista e última seleção são preservados ao sair e regressar.

## 2. Identidade visual

### Marca

- Nome no produto: **Reelo**. Em menus compactos usa-se um monograma **R** desenhado para a marca, em vermelho, sem imitar o «N» da Netflix.
- O logótipo completo aparece no arranque e em estados sem conteúdo. Na navegação, o monograma é suficiente.
- O vermelho vem do token já usado pelo projeto ARC: `#E50914` (`--color-accent` em `src/design-system.css`). Usar vermelho como sinal de ação e marca, não como fundo de todos os elementos.
- Os cartazes, logótipos de títulos e fotografias pertencem ao respetivo conteúdo e não são recoloridos.

### Tokens propostos para a app nativa

| Uso | Valor | Regra |
| --- | --- | --- |
| Fundo | `#000000` | Base de todos os ecrãs |
| Superfície | `#181818` | Cartões, diálogos e controlos sobre preto |
| Superfície elevada | `#242424` | Item selecionado quando não há arte por trás |
| Destaque | `#E50914` | Marca, progresso e ação principal quando apropriado |
| Destaque premido | `#B80710` | Estado de pressão |
| Texto principal | `#FFFFFF` | Títulos e ações |
| Texto secundário | `#B3B3B3` | Metadados e ajuda |
| Texto discreto | `#8C8C8C` | Informação não essencial, desde que legível |
| Contorno de foco | `#FFFFFF` | Foco sobre arte e superfícies escuras |

Valores de layout e tipografia abaixo são **decisões iniciais para a Reelo**, a validar num televisor. Não são medidas atribuídas à Netflix ou prescrições exatas da Google.

### Tipografia e iconografia

- Fonte nativa: **Roboto / família de sistema Android**, sem dependência de fontes web.
- Título de destaque: 40–48 sp; título de secção: 28–32 sp; título de cartão ou ação: 20–24 sp; corpo: 18–20 sp; metadados: 16–18 sp.
- Texto de leitura limitado a cerca de 2–3 linhas no destaque e 4–5 no detalhe antes de «Ler mais». Evitar texto sobre áreas movimentadas da imagem; usar gradiente.
- Ícones preenchidos e consistentes, com rótulo nas ações cujo significado não seja óbvio. Nunca depender apenas da cor.

## 3. Grelha e escala de televisão

- Projetar primeiro numa grelha lógica de **960 × 540 dp**, recomendada pelas diretrizes Android TV, e adaptar a 1080p e 4K sem esticar tamanhos de texto indiscriminadamente.
- Manter conteúdo interativo dentro de uma área segura inicial de **48 dp nas laterais e 27 dp em cima/baixo**. Imagens e gradientes podem ocupar todo o ecrã.
- A navegação superior tem altura estável. Margens e espaçamentos seguem passos de 8 dp; distância principal entre secções: 32–40 dp.
- Fila horizontal mostra o item focado completo, parte do próximo item e espaço para o contorno/escala de foco. Não cortar foco nas bordas do ecrã.
- Cartões de catálogo: retratos com proporção aproximada 2:3; «Continuar a ver» usa imagem horizontal 16:9 e barra de progresso. A fila especial de «A minha lista» pode dar mais largura ao título focado, como na primeira e terceira referências.
- O hero usa imagem panorâmica com ponto focal escolhido pelos dados de arte quando disponível. Gradiente lateral e inferior garante legibilidade; evitar rostos por baixo dos textos.

```text
┌──────────────────────────────────────────────────────────────────┐
│ R     Pesquisar   Início   Séries   Filmes   A minha lista   ⚙  │
│                                                                  │
│  [arte panorâmica do título em destaque                    ]     │
│  LOGÓTIPO / TÍTULO                                                │
│  2026 · Série · Drama · ★ 8,2                                     │
│  Sinopse curta, até três linhas.                                  │
│  [▶ Reproduzir]   [Mais informações]   [+ A minha lista]          │
│                                                                  │
│  Continuar a ver                                                  │
│  [cartão + progresso] [cartão] [cartão] [próximo →]               │
│                                                                  │
│  Populares                                                        │
│  [cartão] [cartão] [cartão] [próximo →]                            │
└──────────────────────────────────────────────────────────────────┘
```

Este esquema define hierarquia, não posição fixa em píxeis. Em ecrãs menores, reduzir o número de cartões visíveis, mantendo os alvos e a área segura.

## 4. Navegação pelo comando

### Mapa

`Início` · `Séries` · `Filmes` · `Pesquisar` · `A minha lista` · `Definições` · `Detalhe` · `Leitor`.

- No arranque, o primeiro foco fica em **Reproduzir** do destaque se houver continuação disponível; caso contrário, no primeiro título acionável. O foco nunca começa invisível.
- **Esquerda/direita:** percorrem cartões na mesma fila. No fim, a próxima pressão pode revelar o próximo cartão; não salta inesperadamente para outra secção.
- **Cima/baixo:** deslocam-se para a fila ou ação geometricamente mais próxima. Ao regressar, restaurar o último cartão focado dessa fila.
- **Selecionar:** abre o detalhe de um cartão; no botão «Reproduzir», inicia ou retoma. A seleção do hero sem botão abre o detalhe.
- **Voltar:** fecha primeiro o diálogo ou painel; depois regressa ao ecrã anterior e ao item que o abriu. No leitor, revela controlos antes de sair, se estiverem ocultos.
- A pesquisa e os menus não podem criar becos sem saída. Sempre há um caminho previsível para voltar à navegação principal.
- O foco não deve mudar sozinho durante carregamento, troca de arte, atualização do catálogo ou animação.

### Aparência do foco

| Elemento | Estado focado |
| --- | --- |
| Cartão de catálogo | Escala 1,08–1,10; contorno branco de 2 dp; sombra leve; arte preservada |
| Botão principal | Superfície branca, texto preto, leve aumento de escala |
| Botão secundário | Superfície cinzenta elevada, contorno branco |
| Navegação superior | Cápsula clara ou superfície elevada com texto de alto contraste |
| Campo de texto | Contorno branco, cursor visível, teclado apenas após selecionar |

Animação de foco entre 150 e 220 ms, sem atraso na resposta ao comando. Respeitar a preferência de reduzir animações. Seleção e foco são estados diferentes: tocar em «A minha lista» não pode ser confundido com apenas focar o botão.

## 5. Ecrãs

### Início

- Hero panorâmico do título em destaque, com logótipo **ou** título de texto, metadados, sinopse curta e três ações: **Reproduzir/Continuar**, **Mais informações**, **A minha lista**.
- Ações imediatamente visíveis; não obrigar a deslocar até ao fim de um carrossel para começar a ver.
- Filas em ordem inicial: **Continuar a ver**, **Populares no catálogo**, **Séries**, **Filmes**. Filas vazias desaparecem sem deixar espaços.
- Mudar o hero por curadoria ou seleção explícita. Evitar rotação automática enquanto alguém navega, para não roubar atenção nem foco.
- Na fila «Continuar a ver», mostrar progresso, tempo restante quando conhecido e a opção de retomar. Não marcar um título como «concluído» por erro de arredondamento.

### Séries e Filmes

- Mantêm navegação e linguagem visual do Início.
- Título do tipo de catálogo, destaque relevante e filas por tema/género. Não multiplicar filtros que exijam muitas pressões para chegar ao conteúdo.
- Metadados e arte do item focado aparecem num espaço estável, sem saltos verticais.

### Pesquisar

- Entrada focável no topo: **Pesquisar filmes e séries**. Selecionar abre teclado do sistema Android TV.
- Antes de escrever: recentes, sugestões ou géneros. Depois: resultados em grelha, contagem quando útil e estados «A procurar», «Sem resultados» e «Não foi possível pesquisar».
- A grelha preserva posição ao abrir e fechar um detalhe. Pesquisas longas não bloqueiam o comando.

### Detalhe do título

- Arte panorâmica com gradiente, logótipo **ou** nome, ano, classificação, género, duração/temporadas e sinopse em pt-PT quando fornecida pela origem.
- Ações por ordem: **Reproduzir/Continuar**, **Adicionar/Remover da lista**, **Escolher fonte** se necessário. Uma ação indisponível explica o motivo em vez de falhar silenciosamente.
- Série: temporada selecionável e lista de episódios, com título, número, duração, sinopse breve e progresso. Filme: informações e «Mais como este».
- O item de catálogo que abriu o detalhe volta a receber foco quando se regressa.

### A minha lista

- Primeira fila pode usar cartão focado largo e prévia de metadados por baixo, inspirada na composição das referências. As restantes entradas mantêm tamanho consistente.
- Remoção da lista pede confirmação apenas se houver risco real de perda de organização; o estado visual muda imediatamente após a ação.
- Vazio: mensagem curta, botão para explorar catálogo e foco nesse botão.

### Definições

- Secções: idioma, legendas, reprodução, fontes/addons, informação da aplicação. Estrutura em lista vertical com valor atual visível.
- Configurações avançadas de fontes ficam num nível próprio, para não competir com o catálogo na navegação principal.
- Indicar claramente operações em curso, erros e opções indisponíveis. Introdução de URLs ou códigos usa teclado do sistema.

### Leitor

- Vídeo ocupa o ecrã. Controlos surgem sobre gradiente discreto e desaparecem após inatividade sem alterar o tamanho do vídeo.
- Ao premir selecionar: pausa/retoma; esquerda/direita: procurar com prévia/tempo; cima/baixo: aceder a áudio, legendas, fonte e lista de episódios conforme o conteúdo. Estas teclas devem ser validadas com o comportamento real do Media3 e do comando.
- Painel de fontes ocupa área legível dentro da zona segura, com largura limitada e lista navegável; nunca sai para fora do ecrã. Fonte ativa, resolução, idioma e estado de disponibilidade ficam claros.
- Erro de reprodução: mensagem em português, **Tentar outra fonte**, **Tentar novamente** e **Sair do leitor**, com foco inicial na ação que tem maior probabilidade de recuperar. Não mostrar um botão desativado como única solução.
- Legendas e controlos respeitam overscan e não tapam informação essencial. Evitar animações e painéis pesados durante a reprodução.

### Estados transversais

Cada ecrã precisa de estados de carregamento, vazio, erro, sem rede e conteúdo parcialmente carregado. Usar esqueletos com dimensões finais para impedir saltos de layout. Se a imagem falhar, mostrar superfície com título legível; a navegação continua utilizável.

## 6. Componentes partilhados

| Componente | Uso e comportamento |
| --- | --- |
| `TopNavigation` | Marca, pesquisa, destinos e definições; altura e posição estáveis |
| `HeroFeature` | Arte, gradiente, metadados e ações do destaque |
| `ContentRail` | Título de secção, cartões e memória de foco |
| `PosterCard` / `LandscapeCard` | Arte com fallback, progresso opcional e foco uniforme |
| `PrimaryAction` / `SecondaryAction` / `IconAction` | Tamanhos e estados únicos em toda a app |
| `MetadataLine` | Ano, tipo, género, classificação e duração com separadores consistentes |
| `SourcePicker` | Seleção de fonte dentro do detalhe/leitor, sem cortar texto ou sair da área segura |
| `TvDialog` | Confirmação/erro com ação inicial clara e Back previsível |

Alvos focáveis propostos: pelo menos **48 × 48 dp**, com espaço livre para a escala de foco. Os componentes devem expor estado normal, focado, premido, desativado, carregando e erro quando aplicável. Não criar estilos de botão isolados por ecrã.

## 7. Movimento, acessibilidade e desempenho

- Gradientes e mudanças de arte podem fazer transição suave, mas a interface não espera a transição para aceitar comandos.
- Pré-carregar a imagem do próximo cartão provável e cancelar trabalho obsoleto ao navegar rapidamente. Listas longas são renderizadas de forma preguiçosa; o foco e a posição são estáveis.
- Não iniciar trailers com som automaticamente. Uma eventual prévia em vídeo deve ser opção posterior e obedecer a preferências de dados/acessibilidade.
- Contraste alto para texto sobre imagem; descrição acessível dos botões e conteúdo selecionado; ordem de leitura coerente; linguagem pt-PT em toda a interface.
- Testar navegação com TalkBack, comando físico e teclas de emulador. Não exigir toque, rato ou gesto.
- Guardar imagens com tamanho adequado ao destino. A UI deve permanecer fluida durante carregamento de TMDB, addons e resolução de fontes.

## 8. Fronteira com a arquitetura existente

Reelo reutilizará os **conceitos e contratos de dados** do ARC: identidade de títulos, metadados TMDB, catálogos/addons, fontes, legendas, histórico e lista. A interface e o leitor serão nativos. Dependências específicas de SwiftUI, browser ou iOS não são transportadas como componentes visuais.

Esta especificação não altera fontes nem player existentes. A funcionalidade **Sala de Cinema** fica fora da primeira versão para TV, conforme o plano anterior; a navegação reserva espaço para a incluir quando houver um fluxo de comando definido e testado.

## 9. Critérios de aceitação do design

- [ ] Capturas de **Início, Séries, Filmes, Pesquisar, Detalhe, A minha lista, Definições e Leitor** em 1080p; verificar também em 4K.
- [ ] Captura de cada ecrã com foco visível, incluindo cartão, botão, navegação e campo de texto.
- [ ] Caminho completo só com comando: abrir app → escolher título → reproduzir → mudar fonte/legendas → regressar ao mesmo cartão.
- [ ] Nenhum texto, contorno de foco, painel ou legenda cortado na área segura de um televisor real.
- [ ] Regressar de detalhe e leitor restaura foco e posição sem saltos.
- [ ] Estados de carregamento, vazio, sem rede e erro de fonte têm mensagem e saída utilizável.
- [ ] Arte e logótipo não se sobrepõem, não tapam rostos e são legíveis à distância.
- [ ] O primeiro foco é evidente e as ações principais são acessíveis com poucas pressões.
- [ ] Experiência fluida em navegação rápida e durante carregamento de imagens/fontes; medir em hardware alvo antes de fechar os números.

## 10. Referências e fundamento

**Referências visuais:** as três capturas de interface Netflix TV fornecidas pelo utilizador nesta conversa. Foram usadas para estudar hierarquia, filas e apresentação do item focado; não como assets de produto.

**Diretrizes Android consultadas diretamente:**

- [Design for TV](https://developer.android.com/design/ui/tv/guides/foundations/design-for-tv): experiência a distância e interação simples.
- [Navigation on TV](https://developer.android.com/design/ui/tv/guides/foundations/navigation-on-tv): navegação pelo comando e comportamento de retorno.
- [Focus system](https://developer.android.com/design/ui/tv/guides/styles/focus-system): destaque perceptível do elemento focado.
- [Layouts](https://developer.android.com/design/ui/tv/guides/styles/layouts): grelha 960 × 540 e zona segura para overscan.
- [Typography](https://developer.android.com/design/ui/tv/guides/styles/typography): legibilidade à distância.
- [Immersive list](https://developer.android.com/design/ui/tv/guides/components/immersive-list), [Featured carousel](https://developer.android.com/design/ui/tv/guides/components/featured-carousel) e [Cards](https://developer.android.com/design/ui/tv/guides/components/cards): composição de conteúdo e estados de foco.

Os valores específicos da Reelo neste documento são uma proposta de design. As medidas finais serão ajustadas após capturas e testes com comando em emulador e televisor.
