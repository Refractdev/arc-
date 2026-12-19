# Reelo para Android TV

Protótipo nativo em Kotlin e Compose. Requer JDK 17 e Android SDK 35. Para compilar, executa `./gradlew assembleDebug` nesta pasta; o APK de desenvolvimento fica em `app/build/outputs/apk/debug/`.

Os catálogos usam Cinemeta. Em Definições → Fontes e addons pode ser configurado um URL HTTPS de manifesto Stremio; apenas fontes com URL HTTPS direta são suportadas por esta versão. Perfis e lista são locais ao dispositivo.

O Início carrega os catálogos populares e de lançamentos da Cinemeta, filtrando a secção Novidades pelos dois anos anteriores e o ano atual. A fila «Escolhidos para ti» ordena candidatos pelos géneros do histórico local do perfil, excluindo títulos já vistos; não é uma recomendação baseada em TMDB nem um serviço remoto de personalização. Filmes e episódios têm posição e histórico por perfil.

Universos inclui as 19 coleções e 187 entradas editoriais do ARC; uma obra pode pertencer a mais de uma coleção. A página de informação apresenta elenco, realização, duração, país e prémios quando disponíveis na origem.

O leitor permite velocidades entre 0,5× e 2× através de `ExoPlayer.setPlaybackSpeed`. O seletor e os controlos têm renders próprios nos testes. Para medir arranque real, observar `ReeloPlayback: prepareToFirstFrameMs` no Logcat: este valor mede a preparação da fonte até ao primeiro frame e só é emitido durante reprodução real. Renders de layout não medem desempenho de vídeo.

`./gradlew recordPaparazziDebug` gera renders das telas com o layout Android. As imagens de referência estão em `app/src/test/snapshots/images/`. `./gradlew verifyPaparazziDebug` compara o resultado com essas referências. Estes testes cobrem composição e resolução de recursos, não reprodução de vídeo nem comportamento de um comando físico.

`branding/` contém quatro propostas de símbolo em SVG/PNG e a folha de conceitos. A direção 04 está aplicada na app. O lettering e o banner são recursos vetoriais separados. Os títulos de demonstração têm arte local para permitir carregamento inicial e testes visuais sem rede; o restante catálogo carrega imagens da origem.

Esta implementação ainda precisa de testes em Android TV e de polimento antes de ser considerada uma versão final. A seleção de episódios, a navegação por comando, os formatos de vídeo, as legendas, a resolução de fontes e a preservação de progresso devem ser validados num dispositivo real. Não existem ainda integração TMDB, suporte a torrent, sincronização de perfis ou gestão completa de addons.
