# Cartopia Mobile V2 — sistema visual

## Princípios

- Universo de cartas, jornadas e conexões; moderno, acolhedor e lúdico sem infantilizar.
- Superfícies claras e hierarquia simples; cores fortes para ações, estados e ilustrações.
- Logo aprovado: envelope com órbita e estrela, sem coração. Preferir `brand/simbolo.svg`/logos oficiais a reconstruções em componentes.
- Nunito é a direção tipográfica. O app já carrega Nunito Sans via `@expo-google-fonts/nunito-sans`; começar com essa dependência existente.
- O layout deve respeitar safe areas, rolagem, teclado, alvos de toque, leitores de tela, escala de texto e largura estreita.

## Tokens de cor

Mapeamento semântico inicial proposto. Variantes de contraste podem ser ajustadas após auditar os pares de cor e os estados reais; hex de marca não deve ser usado automaticamente para texto pequeno.

| Token | Valor | Uso |
|---|---|---|
| `brand.primary` | `#7028E4` | Ação principal, navegação selecionada |
| `brand.violet` | `#A855F7` | Acento e ilustração |
| `brand.coral` | `#FF526D` | Destaque/estado afetivo com ícone ou texto adicional |
| `brand.yellow` | `#FFBD24` | Acento e sinalização, nunca único indicador |
| `brand.cyan` | `#20BDE0` | Acento informativo |
| `brand.green` | `#24C98A` | Sucesso/acento |
| `surface.canvas` | `#FAF7FF` | Fundo geral |
| `surface.default` | `#FFFFFF` | Cartões e superfícies |
| `surface.tinted` | `#F3EBFF` | Realce lavanda, seleção suave |
| `surface.unread` | `#FCF9FF` | Fundo discreto de correspondência não aberta |
| `surface.letterPaper` | `#FFFCF4` | Papel de leitura para conforto |
| `text.primary` | `#251638` | Texto principal |
| `text.secondary` | derivado acessível de `text.primary` | Texto auxiliar |
| `text.onPrimary` | branco com variante primária de contraste quando necessário | Texto em botão primário |
| `border.default` | derivado de lavanda/neutro | Contornos e divisores |
| `border.unread` | `#D6BDFB` | Contorno da carta ainda não aberta |
| `border.letterPaper` | `#EDE3CE` | Contorno do papel de leitura |
| `action.primary` | `#7028E4` com variante escura acessível | Ação principal |
| `state.success` | verde com variantes acessíveis | Sucesso |
| `state.warning` | amarelo com texto/ícone de contraste | Aviso |
| `state.error` | coral com variante escura acessível | Erro |
| `state.info` | `#076B82` | Informação em texto/ícone sobre fundo claro; acento ciano de marca permanece separado |
| `overlay.scrim` | preto/violeta translúcido | Modais e folhas |

Separar cores de marca de tokens de função. Criar estrutura de temas por mapa de tokens (`vibrant`, `neutral`, `dark`), mas nesta etapa fornecer somente o objeto `vibrant`; não criar seletor de tema nem persistência. Testar contraste para texto normal, texto grande, ícones essenciais, bordas de controle e estados. Não usar amarelo/coral/ciano saturados em texto pequeno sobre branco.

## Tipografia

Usar a família já carregada (`NunitoSans_400Regular`, `NunitoSans_600SemiBold`, `NunitoSans_700Bold`) e os tokens `typography.display`, `typography.title`, `typography.body`, `typography.label`, `typography.caption` em `mobile/src/theme.ts`. A fonte está coberta pela SIL Open Font License 1.1, com o texto de licença fornecido por `@expo-google-fonts/nunito-sans` (`LICENSE_FONT`). Definir tamanhos e entrelinhas em um único lugar; permitir aumento de fonte sem truncar mensagem ou ações importantes.

## Espaçamento, forma e elevação

Formalizar uma escala compacta baseada nos espaçamentos já usados no app e nos HTMLs (por exemplo, múltiplos de 4/8), mais tokens para raios de campo/cartão/modal, altura mínima de toque e elevação/sombra. Os valores finais devem ser consolidados a partir da comparação visual dos arquivos, evitando uma reformulação geométrica global antes de validar Home e navegação.

## Componentes a sistematizar

- Marca/cabeçalho e ícones oficiais.
- Botão primário, secundário, textual e estados desabilitado/carregando.
- Campo, busca, contador, chips/filtros e seletor de opção.
- Cartão/superfície, separador, badge/contador e estado vazio.
- Alertas de erro/sucesso, skeleton/carregamento e modal/folha inferior.
- Barra de tabs e componentes de jornada/envelope que já existam.

Antes de extrair componentes novos, conferir `CartopiaHeader`, `MobileTabBar`, `TabIcon`, `HomeShortcutIcon`, `PlayfulJourney`, `HangmanLock`, mapas e seletores existentes. A fundação usa `Button`, `Card`, `CountBadge`, `StatusBadge` e `FormField` em `mobile/src/components/ui.tsx`; Home, Caixa Postal e leitura usam os componentes de superfície e ação. Componentes devem aceitar rótulos acessíveis, estados e conteúdo flexível sem encapsular regras de negócio.

## Ativos de marca e entregadores

Ativos aprovados disponíveis em `docs/design-v2/brand/`: `simbolo`, `icone-app`, `logo-horizontal`, `logo-vertical`, `logo-branca`, `logo-monocromatica`, `parte-envelope`, `parte-orbita`, `parte-estrela` e `LEIA-ME.txt`. A Home usa `logo-horizontal.png`, cópia fiel fornecida no kit oficial, em `mobile/assets/brand/`; o app ainda não configura transformer Metro para exibir o SVG diretamente. Os ícones de navegação usam `react-native-svg`; não foi adicionada dependência de transformação. O app mantém ícones dos entregadores em `mobile/assets/couriers/` (postal-cat, little-dragon e paper-swallow); versões de marca/cartão também estão em `frontend/public/couriers/`. Mapear esses ativos para a seleção sem duplicar desenhos ou substituir os três entregadores.

## Estado atual e migração

`mobile/src/theme.ts` já centraliza `colors` e Nunito Sans, mas usa paleta antiga (`#7967B5`, `#FAF9FD`, entre outras) em vez das cores aprovadas V2. Telas ainda usam valores literais e estilos locais. A primeira entrega deve introduzir tokens semânticos e migrar componentes compartilhados/Home em escopo controlado; seguir com telas por grupos, mantendo aliases temporários só quando necessários para uma migração sem quebra.

Não vincular cores por nome visual (`purple`) em cada tela; consumir papéis (`action.primary`, `text.primary`, `surface.canvas`, `state.error`). Valores de cores de marca podem ficar em tokens de marca e variantes de contraste centralizadas.
