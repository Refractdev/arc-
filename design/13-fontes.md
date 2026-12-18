# Fontes de reprodução

[Índice](../design.MD) · [Informação](09-informacao.md) · [Leitor](12-leitor.md) · [Definições](11-definicoes.md)

## Objetivo

Escolher uma fonte reproduzível com informação suficiente, sem confundir a pessoa com detalhes técnicos desnecessários. A arquitetura de addons do ARC fornece candidatos com título, addon, qualidade, tipo, idioma, tamanho/seeders quando existirem. O motor nativo da TV verifica compatibilidade antes de prometer reprodução.

## Painel de escolha

Abre a partir de **Escolher fonte** no detalhe ou do botão **Fontes** do leitor. Painel lateral direito x 500–912 dp, largura 412 dp, altura máxima 486 dp dentro da área segura. Fundo `#181818` 96% opaco, raio 12 dp, contorno subtil. Conteúdo: cabeçalho **Fontes**, subtítulo «Escolhe outra fonte. A reprodução continua na Reelo.» quando aberto no leitor, filtro **Todas · Automático · 4K · 1080p · 720p** só para qualidades presentes, lista rolável e ação **Atualizar fontes** no fim. Um indicador de posição «3 de 12» ajuda em listas longas.

Linha de fonte com altura mínima 70 dp: número opcional, nome do título ou servidor truncado com reticências, qualidade e idioma em destaque, addon e tipo em secundário, tamanho/seeders apenas se úteis. Fonte atual tem marca ✓ e rótulo «Atual»; foco usa contorno branco completo. Nunca cortar metade dos números ou empurrar o painel para além da direita, como no problema observado no browser móvel. Texto técnico longo tem segunda linha ou tooltip ao foco, não overflow horizontal.

```text
VÍDEO EM FUNDO                           ┌───────────────────────┐
                                         │ Fontes                │
                                         │ Todas  4K  1080p      │
                                         │ ╔Fonte atual · 1080p╗ │
                                         │ ║ Addon · PT  ✓     ║ │
                                         │ ╚═══════════════════╝ │
                                         │ Fonte 2 · 720p        │
                                         │ Addon · EN            │
                                         │ Atualizar fontes      │
                                         └───────────────────────┘
```

## Comando e seleção

Foco inicial na fonte atual se for aberto do leitor; no detalhe, na primeira fonte compatível segundo ranking. Cima/baixo percorrem a lista, que rola para manter a linha completa visível. Esquerda vai ao filtro se aberto; direita sem alvo mantém foco. Selecionar uma fonte diferente mostra estado **A preparar…** na linha; só troca o vídeo quando a nova fonte estiver pronta. Back fecha painel e restaura foco no botão que o abriu, sem mudar vídeo. Escolha mal sucedida mantém fonte anterior e oferece **Tentar outra**; não fecha painel silenciosamente.

O ranking inicial pode preferir idioma/qualidade definidos e fontes nativas compatíveis, mas a pessoa consegue escolher manualmente. Fontes repetidas com URL/ID iguais são agrupadas; manter alternativas genuínas. Se uma fonte requer serviço externo não configurado, marcar **Precisa de configuração** e ligar a Definições, sem tentar reproduzir indefinidamente.

## Estados

Loading com 4 linhas skeleton dentro do painel, Back sempre ativo. Vazio: **Não há fontes disponíveis para este título** e ações **Atualizar** / **Voltar**. Erro de addon: nome da origem, motivo simples e **Tentar novamente**; candidatos de outros addons continuam disponíveis. Fonte incompatível: **Este formato não é reproduzível nesta TV**; pode ser apresentada desativada para explicar ausência, mas fica fora do percurso principal. Lista extensa: carregamento progressivo e foco estável. No leitor, se a fonte atual desaparecer de uma atualização, o vídeo não é interrompido até falhar ou a pessoa escolher outra.

## Animação e aceitação

Entrada do painel 200 ms; lista atualiza sem alterar ordem de linhas já focadas; troca de fonte informa sucesso após primeiro frame útil. Capturar lista curta/longa, fonte atual, filtro, loading, vazia, erro parcial, incompatível e troca falhada com vídeo anterior intacto. Testar 1080p e 4K com overscan simulado e comando real.
