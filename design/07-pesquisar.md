# Pesquisar

[Índice](../design.MD) · [Sistema visual](00-sistema.md)

## Objetivo

Encontrar um título pelo nome com comando de TV. A lupa da barra superior abre este ecrã. A pessoa vê conteúdo útil antes de escrever, e a pesquisa não interrompe a navegação enquanto espera por TMDB/addons.

## Layout

Barra superior com **Pesquisar** ativo. Título **Pesquisar** a 32 sp. Campo único 640 × 52 dp, superfície `#242424`, lupa à esquerda, placeholder «Filme, série ou anime», ícone de limpar apenas com texto presente. Não desenhar uma caixa de foco dentro de outra: o contorno branco envolve o campo inteiro. Abaixo, antes da pesquisa: **Pesquisas recentes** (máx. 6, removíveis), **Géneros** (mosaicos 2–3 colunas com imagem e nome) e **Populares**. Após introdução: linha «Resultados para “…”» e grelha de posters 5 colunas, com título/ano visíveis ao foco; filtro **Tudo · Filmes · Séries · Anime** se houver vários tipos.

O teclado é o IME nativo da Android TV. Só aparece ao selecionar o campo. O resultado não deve ficar escondido de forma irrecuperável pelo teclado; ao fechar o teclado, foco volta ao campo e baixo vai ao primeiro resultado. Pesquisa por voz é uma melhoria posterior dependente de integração real, sem microfone decorativo.

```text
PESQUISAR                         APÓS ESCREVER
Pesquisar                        Pesquisar
[⌕ Filme, série ou anime]         [⌕ Consulta digitada       ×]
Pesquisas recentes               Resultados para «Consulta»
[termo] [termo]                  [Tudo] [Filmes] [Séries]
Géneros                          [poster] [poster] [poster]
[Ação] [Drama] [Anime]           [poster] [poster] [poster]
```

## Comando e fluxo

Foco inicial no campo. Selecionar abre teclado; Back fecha teclado primeiro, preservando consulta. Com texto, direita no campo pode alcançar **Limpar**; baixo chega a filtros/resultados. Selecionar resultado abre [Informação](09-informacao.md); Back restaura consulta, scroll e poster focado. Selecionar pesquisa recente executa consulta sem teclado. Eliminar recente pede confirmação apenas se for «Limpar todas»; eliminação individual é imediata. A consulta usa debounce de aproximadamente 300 ms após texto, mas Enter confirma de imediato.

## Estados

Consulta vazia: géneros e populares. Menos de 2 caracteres: sugestões locais/recentes, sem chamada remota desnecessária. A procurar: esqueletos de posters com tamanho final e texto «A procurar…». Sem resultados: **Não encontrámos títulos para “…”** e sugestões de ortografia/género, sem inventar resultados. Erro remoto: manter recentes/possíveis resultados locais, indicar **Não foi possível pesquisar agora** e **Tentar novamente**. Offline: resultados locais se disponíveis, sinalizados. Duplicados por fonte são fundidos por ID; dados conflitantes não geram dois posters idênticos.

## Movimento e aceitação

Resultados entram com fade 160 ms sem mudar altura do cabeçalho. O foco não salta quando chegam mais resultados. Capturar estado inicial, campo focado, teclado, consulta com resultados, filtro focado, sem resultados, erro, offline e retorno de detalhe com consulta preservada.
