# Ecrã de perfis

[Índice](../design.MD) · [Sistema visual](00-sistema.md)

## Objetivo e alcance

Escolher quem está a ver antes de mostrar recomendações, histórico e lista. **Perfis são uma experiência nova para a Reelo**, não uma função já existente no ARC. A primeira versão pode guardar perfis localmente no dispositivo; sincronização entre dispositivos fica dependente de uma conta/serviço futuro. O ecrã é opcional no arranque quando existe só um perfil e a preferência «Entrar diretamente» está ativa. Sempre pode ser aberto pelo avatar da barra superior.

## Composição

Imagem panorâmica discreta ocupa o fundo à direita, sob um gradiente preto da esquerda até 60% da largura. A imagem muda depois de o foco estabilizar num perfil: um título recente desse perfil, se houver; caso contrário, arte curada sem indicar histórico de outra pessoa. Do lado esquerdo, dentro da área segura: palavra **Reelo** no topo, «Quem está a ver?» a 32 sp, coluna de avatares quadrados 78 × 78 dp com raio 12 dp, nome do perfil focado a 28 sp ao lado, e opção **Adicionar perfil** após a lista. Máximo inicial de 5 perfis; se atingir limite, a opção explica-o e não aparece como ação impossível. Na base: **Gerir perfis** e dica «Selecionar para continuar».

O avatar focado tem contorno branco 3 dp, escala 1,08 e o nome em branco; os outros mantêm nome secundário. O fundo não pode dificultar leitura nem mudar enquanto o utilizador mantém uma tecla premida. Não usar imagens de títulos impróprios como fundo de um perfil infantil.

```text
┌─────────────────────────────────────────────────────────────┐
│ REELO   Quem está a ver?            ARTE CONTEXTUAL         │
│  [avatar] Perfil 1                  (gradiente para preto)  │
│  ╔avatar╗ Perfil focado                                     │
│  [avatar] Perfil 3                                          │
│  [+] Adicionar perfil                                       │
│  Gerir perfis                                               │
└─────────────────────────────────────────────────────────────┘
```

## Percursos

| Ação | Resultado |
| --- | --- |
| Início com vários perfis | Foco no último perfil usado, se ainda existir; senão, no primeiro |
| Cima/baixo | Percorre perfis, Adicionar e Gerir; não passa por trás da imagem |
| Selecionar perfil | Guarda perfil ativo; abre Início com o último foco desse perfil, ou o hero inicial |
| Selecionar Adicionar | Abre criação com teclado do sistema apenas ao selecionar Nome |
| Selecionar Gerir | Modo de edição: cada perfil mostra «Editar»; adicionar mantém-se |
| Back no arranque | Diálogo de saída; ao trocar de perfil, regressa ao perfil ativo anterior |

### Criar perfil

Painel central escuro 560 × 380 dp: **Criar perfil**, avatar inicial selecionável, **Nome** (máx. 20 caracteres visíveis, validação de espaços/vazio), escolha **Perfil infantil** apenas se a filtragem real estiver implementada, **Guardar** e **Cancelar**. O foco começa no avatar, segue Nome → perfil infantil → Guardar/Cancelar. Nome repetido é permitido, mas cada perfil recebe identidade própria. Guardar volta ao seletor com novo perfil focado. Se houver falha de armazenamento, manter os dados introduzidos e mostrar **Tentar novamente**.

### Editar e eliminar

Mesmo painel com nome/avatar; **Eliminar perfil** no fim, separado visualmente. Confirmação explicita que histórico, progresso e lista locais daquele perfil serão removidos. Perfil único não pode ser eliminado sem criar outro ou repor app; o botão explica o impedimento. Back cancela alterações ainda não guardadas, com confirmação se houver campos modificados. A mudança de avatar é uma grelha de avatares originais da Reelo, sem arte Netflix.

## Separação de dados

**Por perfil:** histórico, ponto de retoma, A minha lista, pesquisas recentes, idioma da interface se escolhido, preferências de áudio/legenda e último foco. **Por dispositivo:** addons, credenciais de fontes, qualidade máxima, URL de servidor, cache e versão. Ao mudar de perfil, limpar estado em memória do anterior antes de desenhar recomendações do novo. O nome/avatar do perfil ativo aparecem na barra; nunca revelar resultados de outro perfil durante o carregamento.

O perfil infantil só entra em produção quando todos os catálogos, pesquisa, detalhes, sugestões e player respeitarem o mesmo filtro e houver mecanismo de proteção da saída/edição. Até lá, o controlo fica marcado como **a definir**, não uma promessa visual de segurança.

## Animações e estados

Foco 160 ms; troca de fundo por crossfade 280 ms após 200 ms de estabilidade; entrada do painel 200 ms. Loading do perfil ativo apresenta logo e esqueleto do hero, nunca conteúdo do perfil anterior. Sem imagem recente: gradiente preto/vermelho muito escuro. Sem perfis: criação abre automaticamente. Erro de armazenamento: mensagem curta e ações **Tentar novamente** / **Cancelar**.

## Capturas de aceitação

Seletor com 1 e 4 perfis; avatar focado; fundo mudado; criação com teclado fechado/aberto; edição; confirmação de eliminação; perfil sem histórico; retorno de troca com foco restaurado.
