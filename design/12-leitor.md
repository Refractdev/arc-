# Leitor nativo de TV

[Índice](../design.MD) · [Sistema visual](00-sistema.md) · [Fontes](13-fontes.md) · [Episódios](10-temporadas-episodios.md)

## Objetivo

Reproduzir de forma estável e permitir pausar, procurar, mudar áudio/legenda/fonte e sair sem perder o progresso. O vídeo é Media3/ExoPlayer nativo; a UI de controlo é Reelo. Este documento é um contrato de experiência, não uma alteração ao player atual do ARC.

## Estados e superfícies

`a resolver fonte → a preparar → a reproduzir → pausado → a procurar → a carregar → terminado → erro`. Cada estado tem mensagem e saída. Na resolução, mostrar fundo preto, poster/título pequeno e **A procurar uma fonte…**; após alguns segundos, opção **Escolher fonte** se houver candidatos. Não abrir vídeo preto silencioso indefinidamente. O vídeo usa ajuste **Ajustar** por defeito; **Preencher** é escolha do utilizador e pode cortar a imagem, com aviso na primeira utilização.

### Controlos visíveis

Gradiente inferior preto translúcido com: título e `T1:E2 · Nome` se série; linha de progresso com posição atual/duração; botões **Recuar 10 s**, **Pausar/Reproduzir**, **Avançar 10 s**, **Episódios** (série), **Áudio e legendas**, **Fontes**, **Ajuste de imagem** e **Sair**. O tempo restante aparece junto da duração quando conhecido. A parte superior mostra Back e estado da fonte de forma discreta; nunca sobrepor a barra de sistema ao vídeo. O overlay ocupa no máximo o terço inferior, dentro da área segura, e desaparece após cerca de 5 s sem entrada enquanto reproduz.

```text
┌──────────────────────── VÍDEO ──────────────────────────────┐
│ ‹                                                           │
│                                                             │
│                                                             │
│ Título · T1:E2                                               │
│ 00:35 ━━━━━━━━━━━●━━━━━━━━━━━━━━━━━━━━━━━━━━  42:10        │
│ [−10] [▶/Ⅱ] [+10] [Episódios] [Áudio/legendas] [Fontes]     │
└─────────────────────────────────────────────────────────────┘
```

### Comando

| Estado | Selecionar | Esquerda/direita | Cima/baixo | Back |
| --- | --- | --- | --- | --- |
| Vídeo sem controlos | Mostra controlos, foco em Pausar | Mostra controlos e entra em procura | Mostra controlos | Mostra controlos; segunda pressão sai |
| Controlos visíveis | Executa botão focado | Percorre botões; na barra, procura | Alterna linha de progresso e ações | Oculta controlos; se pausado, segunda pressão sai |
| Procura | Confirma posição | Passos de 10 s; pressão longa acelera até 30/60 s | Volta às ações sem perder prévia | Cancela procura e restaura posição anterior |
| Painel aberto | Executa opção | Conforme painel | Percorre opções | Fecha painel e restaura botão que o abriu |
| Pausado sem controlos | Mostra controlos | Mostra controlos | Mostra controlos | Mostra controlos; segunda pressão sai |

Uma única pressão de Back não deve fechar o leitor quando alguém tentava apenas fechar fontes/legendas. Em telas cujo comando fornece teclas dedicadas Play/Pause, estas atuam imediatamente mesmo com overlay oculto. O progresso é salvo periodicamente e ao pausar/sair, por perfil, título, temporada e episódio. Se terminar ≥95% num filme, oferecer **Rever**; série oferece **Episódio seguinte** quando disponível e autorizado pela preferência.

## Painéis internos

**Áudio e legendas:** painel lateral de 360–420 dp dentro da área segura, cabeçalho, secção de áudio com idioma/faixa, secção de legendas com **Desligadas** + faixas, e atalho **Estilo da legenda**. Seleção aplica e regressa ao vídeo, mantendo overlay por alguns segundos. Faixa indisponível não aparece. Idioma por extenso e origem quando relevante.

**Episódios:** painel de 420 dp com temporada e episódios, miniatura, progresso e episódio atual marcado. Selecionar outro episódio pede confirmação se houver reprodução em curso e a troca não for imediata/reversível; foco fica em **Continuar a ver** por segurança. Back regressa ao vídeo no mesmo tempo.

**Fontes:** segue [13-fontes.md](13-fontes.md). A lista não pode ultrapassar largura/altura útil nem ficar cortada como o painel web mostrado anteriormente. A reprodução continua por trás do painel até a nova fonte estar pronta; troca falhada regressa à fonte anterior sempre que possível.

## Loading, buffering e erros

Buffer curto: spinner pequeno e tempo congelado visível, sem esconder vídeo. Após 8 s, texto «A carregar vídeo…» e **Escolher outra fonte**. Falha: título **Não foi possível reproduzir**, razão concreta quando conhecida (formato, rede, fonte expirada, servidor), e ações **Tentar outra fonte** (foco inicial se houver), **Tentar novamente**, **Voltar ao título**. Não deixar «Tentar novamente» desativado como primeira ação. Se todas as fontes falharam, mostrar «Não encontrámos uma fonte reproduzível» com **Atualizar fontes** e **Voltar ao título**. Exibir código técnico apenas em detalhes de diagnóstico.

Sem rede durante reprodução: conservar vídeo em buffer, tentar recuperação limitada e informar; não reiniciar do zero automaticamente. Se a app voltar do fundo, retomar no ponto guardado e restaurar o estado de pausa. Fonte lenta não bloqueia Back. Legenda com erro falha isoladamente, sem parar vídeo.

## Movimento e aceitação

Overlay 180 ms, painel 200 ms. Barra de procura responde instantaneamente; prévias são opcionais e não atrasam avanço. Capturar vídeo sem controlos e com controlos, pausado, procura, áudio, legendas, episódios, fonte, buffering, erro recuperável, sem fontes, fim de filme e fim de episódio. Validar com comando físico: cada tecla, foco, Back em dois níveis e nenhum painel cortado em televisor real.
