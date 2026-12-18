# Fluxos completos, estados e validação

[Índice](../design.MD) · [Sistema visual](00-sistema.md)

## Máquina de navegação

`Perfis → Início / Séries / Filmes / Catálogos / Universos / Pesquisar / A minha lista / Definições → Informação → (Temporadas/Episódios ou Fontes) → Leitor`. Painéis e diálogos são camadas sobre o ecrã anterior, não destinos que apagam a pilha. **Back** fecha primeiro a camada, depois o ecrã, restaurando foco/scroll. A barra de navegação superior só aparece nas secções raiz. **Sala de Cinema não existe nesta versão** e não deixa botão, rota ou espaço reservado.

## Percursos obrigatórios

| Percurso | Passos e estado esperado |
| --- | --- |
| Primeira utilização | Criar/selecionar perfil → Início com destaque e catálogos → abrir Informação → tentar reproduzir; erros de fonte explicam como configurar |
| Retomar | Selecionar perfil → Continuar a ver → Leitor no tempo/episódio correto → Back → mesmo cartão com progresso atualizado |
| Procurar | Pesquisa → teclado → resultados → Informação → Back → consulta e poster focado preservados |
| Série | Séries → Informação → temporada → episódio → Leitor → painel Episódios → outro episódio → Back → episódio correto no detalhe |
| Descoberta editorial | Universos → universo → título → Informação → Back → mesmo título/universo e posição |
| Catálogo de addon | Catálogos → origem → filtro → título → Informação → Fontes → Leitor → Back em camadas até catálogo e filtro originais |
| Perfil | Trocar perfil → novo Início/histórico/lista → voltar ao perfil anterior → dados e foco anteriores restaurados |
| Falha de reprodução | Leitor falha → Outra fonte → escolha → reprodução ou mensagem com Voltar ao título; nenhum loop sem saída |

## Contratos de conteúdo

Identidade de um título por `type + id` (preferir ID de TMDB/IMDb normalizado quando possível), com poster, backdrop, logo opcional, descrição, géneros, nota, duração e temporadas. Campos opcionais não geram separadores vazios. Historico e lista são por perfil. Fontes vêm de addons/servidor e podem falhar independentemente dos metadados. A UI diferencia: **título conhecido**, **fontes encontradas**, **fonte compatível**, **vídeo iniciado**. São quatro estados diferentes. A presença do poster não equivale a disponibilidade de playback.

## Estados comuns obrigatórios

| Estado | Tratamento |
| --- | --- |
| Carregamento inicial | Skeleton com medidas finais e foco numa ação que já funciona, como Back |
| Atualização parcial | Conteúdo já disponível continua visível e focável; indicador localizado |
| Vazio genuíno | Frase específica, uma ação para descobrir/configurar e foco nessa ação |
| Offline | Sinal claro, dados locais quando existirem, Tentar novamente |
| Erro de uma origem | Não apagar filas de outras origens; identificar addon/catálogo afetado |
| Sem imagem | Gradiente/superfície + título acessível, sem deslocamento |
| Sem logo | Título textual no mesmo espaço; nunca duplicar logo e texto |
| Sem fontes | Informação continua aberta; ação para atualizar/configurar fontes |
| Ação demorada | Progressivo no elemento acionado; impedir repetição, manter Back ativo |

## Performance a medir

Os números abaixo são **metas de produto** a medir em hardware alvo, não garantias das bibliotecas: feedback de foco no frame seguinte; navegação de fila sem perda de frames perceptível; ecrã inicial com estrutura em ≤1 s e conteúdo útil assim que houver cache; retorno de detalhe sem recarregar toda a secção; imagens próximas do foco pré-carregadas, imagens distantes adiadas. Definir dispositivos de referência de baixo e médio desempenho antes de considerar isto concluído. Medir arranque frio, scroll rápido de catálogos longos, troca de perfil, resolução de fontes e abertura/fecho de painéis no leitor.

## Matriz de capturas e testes

Cada documento de ecrã termina com uma lista de capturas. Além disso, guardar um conjunto por resolução (**1920 × 1080**, **3840 × 2160**) e por estado: normal, foco, vazio, erro, loading e diálogo aplicável. Fotografar pelo menos um televisor real com overscan/ajuste de ecrã ativo. Captura de emulador não prova legibilidade a 3 m nem comportamento de comando físico. Uma revisão visual compara composição, foco, tipografia, clipping e transições com as referências enviadas. Uma segunda revisão cobre estados de dados reais e falhas de rede/fonte.

## Decisões fechadas antes de implementação

- Reelo é app **nativa Android TV**; UI web e SwiftUI não são portados.
- Navegação principal é **superior**, inspirada nas referências de Netflix TV; não existe tab bar inferior.
- Marca própria, vermelho ARC `#E50914`, fundo preto, idioma padrão pt-PT.
- Perfis locais são alvo da primeira implementação; sincronização remota exige decisão/serviço posterior.
- Sala de Cinema fica totalmente fora deste produto.
- Trailer com áudio não inicia automaticamente.
- Addons e fontes são configuração do dispositivo; histórico e lista pertencem ao perfil.
- O leitor é nativo; mudança de fonte não interrompe a fonte atual antes de a nova estar pronta, se tecnicamente possível.

## Decisões técnicas pendentes que não mudam o design

Forma de persistir perfis e migração dos dados ARC, implementação Android das fontes torrent/serviço externo, suporte real de formatos/DRM, alcance de perfil infantil e estratégia de sincronização. Cada uma requer prova técnica antes de expor uma opção funcional; o design já prevê estados indisponíveis e explicações.
