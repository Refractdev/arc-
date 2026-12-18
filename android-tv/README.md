# Reelo para Android TV

Protótipo nativo em Kotlin e Compose. Requer JDK 17 e Android SDK 35. Para compilar, executa `./gradlew assembleDebug` nesta pasta; o APK de desenvolvimento fica em `app/build/outputs/apk/debug/`.

Os catálogos usam Cinemeta. Em Definições → Fontes e addons pode ser configurado um URL HTTPS de manifesto Stremio; apenas fontes com URL HTTPS direta são suportadas por esta versão. Perfis e lista são locais ao dispositivo.

Esta implementação ainda precisa de testes em Android TV e de polimento antes de ser considerada uma versão final. A seleção de episódios, a navegação por comando, os formatos de vídeo, as legendas, a resolução de fontes e a preservação de progresso devem ser validados num dispositivo real. Não existem ainda integração TMDB, suporte a torrent, sincronização de perfis ou gestão completa de addons.
