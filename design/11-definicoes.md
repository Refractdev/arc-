# Definições

[Índice](../design.MD) · [Sistema visual](00-sistema.md) · [Perfis](01-perfis.md) · [Fontes](13-fontes.md)

## Objetivo

Dar controlo sobre reprodução, legendas, addons e dados, com leitura confortável num televisor. A navegação mostra primeiro as opções comuns e põe configuração avançada em páginas próprias. O ecrã abre pelo ícone de engrenagem da barra superior ou pelo menu do perfil.

## Composição

Título **Definições** a 32 sp, avatar/nome do perfil ativo no topo. Corpo em duas colunas: categorias à esquerda (220 dp) e opções da categoria à direita (600 dp), ambas dentro da área segura. Categoria focada tem cápsula branca, selecionada sem foco tem marcador vermelho; opção focada tem superfície elevada e contorno branco. O painel direito tem filas de 56–72 dp com nome, valor atual e, quando preciso, explicação de 1 linha. A coluna de categorias permanece visível enquanto as opções rolam.

### Categorias e valores

| Categoria | Opções |
| --- | --- |
| Perfil | Trocar perfil, Gerir perfis, entrar diretamente neste perfil |
| Reprodução | Qualidade: Automática/4K/1080p/720p; Reproduzir episódio seguinte: ligado/desligado; ajuste de imagem: Ajustar/Preencher; velocidade predefinida: 1× |
| Idioma e legendas | Idioma da interface, áudio preferido, legenda preferida, tamanho, cor e estilo de legenda; prévia de legenda junto dos controlos |
| Fontes e addons | Gerir addons, idioma de fontes, serviço debrid, endereço do servidor, teste de ligação; ver [Fontes](13-fontes.md) |
| Dados | Limpar cache, limpar pesquisas recentes, dados por perfil, exportar/importar se o formato TV for realmente suportado |
| Sobre | Versão Reelo, origem dos metadados, licenças, diagnósticos sem dados sensíveis |

**Separação:** preferências de idioma/legenda e histórico são do perfil; addons, credenciais e servidor são do dispositivo. Uma alteração de qualidade não muda a fonte atual sem consentimento; aplica-se à próxima resolução ou a uma ação explícita no leitor. Mudanças de legenda podem refletir-se na prévia antes de guardar.

```text
┌─────────────────────────────────────────────────────────────┐
│ Definições                         Perfil: Nome             │
│ [Perfil]          Trocar perfil                        ›    │
│  Reprodução      Entrar diretamente                  [sim] │
│  Idioma e        Gerir perfis                          ›    │
│  legendas                                                  │
│  Fontes e addons   (valor atual sempre visível)            │
│  Dados                                                      │
│  Sobre                                                      │
└─────────────────────────────────────────────────────────────┘
```

## Páginas internas

**Gerir addons:** lista de addons instalados com nome, versão, estado ativado/desativado e catálogos declarados. Selecionar abre detalhe do addon com descrição, permissões de dados, **Ativar/Desativar** e **Remover**. Instalar abre campo de URL do manifesto, valida formato e mostra nome/versão antes da confirmação. URL com credenciais é mascarado ao voltar. Erro de rede não apaga a URL introduzida.

**Serviço de fontes:** seleção de provider/idioma, campo de chave quando aplicável e endereço de servidor. Teclado nativo; entrada de chave mascarada, opção mostrar temporariamente, nunca apresentar chave num screenshot/diagnóstico. **Testar ligação** informa sucesso, falha, timeout e próximo passo. **Guardar** só fica disponível após validação local dos campos, não exige que o servidor esteja online naquele instante.

**Limpar dados:** diálogo explica exatamente o que será apagado. Limpar cache mantém perfis/listas/histórico. Apagar dados de um perfil usa o fluxo de perfis. Opções destrutivas têm confirmação, foco inicial em **Cancelar**.

**Sobre:** versão, licenças e informações de suporte sem botões web que não funcionem na TV. Ligações externas, quando necessárias, mostram QR code e URL curta legível para abrir no telemóvel, com retorno por Back.

## Comando

Foco inicial na categoria do último acesso ou em **Perfil**. Direita entra no primeiro controlo da categoria; esquerda regressa à categoria sem perder a linha. Cima/baixo percorrem opções; selecionar abre lista/diálogo ou alterna switch. Back fecha lista, depois regressa ao ecrã anterior com foco no ícone que abriu Definições. Switch anuncia estado ligado/desligado. Menus de seleção apresentam valor atual marcado e foco nele; Back cancela alteração.

## Estados e animações

Guardar mostra confirmação discreta «Guardado» sem roubar foco. Erro de persistência repõe estado anterior e apresenta **Tentar novamente**. Addon a instalar mostra progresso no cartão e evita duplo envio. Listas vazias mostram ação de instalação. A troca de categoria é crossfade de 140 ms; diálogos 200 ms. Capturar categorias, opção focada, menu aberto, prévia de legenda, addon instalado/desativado, erro de URL, teste de ligação, confirmação destrutiva e Sobre.
