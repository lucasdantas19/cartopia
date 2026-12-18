# Cartopia Mobile V2 — plano de implementação

## Objetivo e limites

Atualizar a interface existente do app Expo em entregas pequenas, mantendo rotas, serviços, contratos e regras de domínio. Esta auditoria não altera a implementação. Os HTMLs de `docs/design-v2/` e os assets em `docs/design-v2/brand/` são as referências locais; o Figma MCP não faz parte do fluxo.

## Diagnóstico

- O app mobile é React Native 0.88, Expo SDK 58, TypeScript e Expo Router, separado do frontend React/Vite.
- A navegação usa tabs em `mobile/app/(tabs)/_layout.tsx` e rotas de fluxo fora das tabs. As abas atuais são Início, Recebidas, Nova, Envios e Mapa; Conta e Jornadas existem como destinos ocultos das tabs.
- `mobile/src/theme.ts` já centraliza uma paleta pequena e fontes Nunito Sans, mas seus valores diferem da identidade V2 e não há modelo semântico de tema.
- Existem componentes reutilizáveis para cabeçalho, barra de tabs, ícones, seletor de locais, mapas, jornadas e jogo da forca. As telas são em sua maioria arquivos de rota que contêm a própria UI e estilos.
- A API mobile `/api/v1` e os fluxos centrais já existem no Laravel. A criação aceita visitante; sessão usa SecureStore nativo e armazenamento web; rascunhos e entregas recentes também têm persistência local.
- O app já implementa criação, acompanhamento, entregas enviadas e recebidas, filtros da caixa postal, desafio por senha/forca, mapa, locais/contatos salvos, preferências de recebimento, deep links, compartilhamento e registro de notificações push.
- Há testes unitários focados em regras puras mobile e testes de feature Laravel. Não foi feita execução de testes nesta auditoria.

## Referências locais

HTMLs encontrados (11):

1. `01-home.html`
2. `02-caixa-postal.html`
3. `03-correspondencia.html`
4. `04-envios-jornada.html`
5. `05-nova-carta-v2.1.html`
6. `05-nova-carta-v2.2.html`
7. `05-destino-v2.2.1.html`
8. `05-nova-carta-v2.3.html`
9. `06-mapa.html`
10. `07-perfil-configuracoes.html`
11. `08-fluxo-complementares.html`

Assets de marca encontrados em `brand/`: símbolo, ícone de app, logotipos horizontal/vertical/branco/monocromático e partes envelope, órbita e estrela, em SVG e PNG quando fornecidos, além de `LEIA-ME.txt`. Assets oficiais de entregadores já existem em `mobile/assets/couriers/` (ícones) e `frontend/public/couriers/` (SVGs e imagens de cartão).

Não foi encontrado HTML independente para cada estado de autenticação, recuperação de rascunho, cada modo de desbloqueio, confirmação de abertura/contagem e cada etapa interna da criação. Esses estados aparecem agrupados nos protótipos de fluxo. Não há referência fornecida para uma variante de tema neutro/escuro; somente o tema vibrante aprovado será especificado para a primeira entrega. O inventário registra esses limites sem inferir telas ausentes.

## Riscos técnicos e decisões

- **Desvio de identidade atual:** valores e usos de cor estão espalhados em estilos de tela; há cores literais em telas apesar de `theme.ts`. Migrar em etapas evita regressões visuais e facilita busca por exceções.
- **Navegação sobrecarregada:** a barra atual reserva cinco abas e usa nomes distintos dos mockups. A ordem e o acesso à Conta precisam ser refinados sem perder deep links ou rotas existentes.
- **Mockup versus capacidade real:** aparências de perfil editável, redefinição de senha, convites automáticos, preferências amplas e notificações futuras não devem ser tratadas como funções só por aparecerem no HTML. Ver lacunas abaixo.
- **Privacidade geográfica:** seletores existentes lidam com coordenadas. A UI V2 deve reaproveitar as opções autorizadas da API e nunca colocar endereços ou coordenadas protegidos em cartões de destino.
- **“Mapa” é jornada virtual:** o posicionamento interpolado representa progresso calculado no tempo, não GPS, ruas percorridas ou localização em tempo real.
- **Fontes:** Nunito Sans já está instalado e carregado. A identidade cita Nunito; preferir a família já existente, salvo validação visual que justifique uma troca de pacote.
- **Acessibilidade e layout:** componentes devem preservar safe areas, rolagem, foco/teclado, alvos acessíveis, escala de texto e layouts compactos; protótipos HTML não validam comportamento nativo.
- **Assets de entregadores:** centralizar o uso dos três assets oficiais existentes e confirmar licença/resolução antes de criar variantes ou redesenhar.

### Funcionalidades e contratos que devem permanecer

Criação sem login; destinatário livre sem conta/associação; e-mail opcional, sem convite automático; tokens/links distintos de remetente e destinatário; três entregadores; locais reais e lúdicos; entrega direta e aventura com paradas; duração personalizada; revelação progressiva; senha e forca; mensagem protegida até chegada e desbloqueio; abrir envelope sem marcar como aberta; contadores, confirmação de entrega visualizada e contagem de abertura conforme serviços existentes; endereços/coordenadas protegidos; recentes e rascunhos locais; deep links e compartilhamento; navegação web quando não houver app. Não alterar contratos `/api/v1` durante a atualização visual.

### Lacunas entre design e backend/app atual

- Recuperação de acesso está ilustrada, mas a API atual expõe cadastro/login/logout/me e não declara endpoint de recuperação ou redefinição de senha.
- Edição de nome/e-mail de perfil não possui rota de conta identificada na API v1.
- Associação de destinatário por e-mail tem configurações e opções autorizadas, mas não significa convite automático nem pesquisa pública de contas.
- Preferências de recebimento com destinos por contato têm endpoints de preferências/opções; a experiência e limites devem ser confirmados nos tipos e controlador antes de expor qualquer regra nova.
- Push possui cadastro/remoção de dispositivo e solicitação no app; não se deve presumir entrega de eventos até conferir configuração de provedores/ambiente.
- “Visitante” é suportado para criar e acompanhar usando links e armazenamento local; não há uma conta persistida de visitante.
- Login para recuperar rascunhos em nuvem ou sincronizar rascunhos entre dispositivos não é suportado: armazenamento atual é local ao dispositivo/aba.
- Estados de experiência (animações, mapa lúdico e etapas de abertura) devem ser derivados dos contratos e componentes existentes; mockups não justificam novos dados ou regras de backend.

## Entregas incrementais

Cada entrega deve ser revisada antes de ampliar o escopo. Regras de negócio alteradas exigem testes automatizados correspondentes.

## Progresso — Entrega 01

**Implementada:** tokens `themes.vibrant`, escalas de espaçamento, raios, tipografia, ícones e elevações; componentes reutilizáveis `Button`, `Card`, `CountBadge` e `FormField`; logo horizontal oficial aplicado ao cabeçalho; Home e barra de navegação atualizadas para o layout V2; contadores usam `/account/notification-counts` e fallback com a mesma regra de chegada/abertura/visualização. A barra mantém as rotas existentes e Nova continua pública.

**Preservado:** sessão/visitante, recentes locais, acesso a conta/autenticação, lista de jornadas, mapa, atualização por foco/pull-to-refresh, navegação Expo e contratos API. A Home mostra no máximo três jornadas ativas priorizadas pela previsão.

**Validação executada:** TypeScript (`npx tsc --noEmit -p tsconfig.json`) aprovado; 12 testes mobile passaram (incluindo 2 novos testes de contagem/badges); `git diff --check` aprovado; `npx expo export --platform web` compilou todas as rotas e assets com Node 24.21 (`.nvmrc`). Contrastes calculados: texto principal no fundo 15,84:1; texto secundário 5,47:1; botão primário com texto branco 6,75:1; badge de erro com branco 5,68:1; variantes ciano/sucesso acima de 4,5:1. O navegador de preview não estava disponível (Cua browser host indisponível), então não foram produzidas capturas de tela nem verificada visualmente a composição renderizada em dispositivo/larguras. A inspeção visual fica pendente para quando o navegador/dispositivo estiver disponível. Não iniciar Caixa Postal nesta entrega.

**Nota de marca:** o Expo não está configurado com transformer de SVG; para não adicionar dependência nem alterar Metro, o cabeçalho usa o PNG transparente oficial correspondente ao `logo-horizontal.svg`. Ícones da navegação continuam em `react-native-svg` e seguem a forma mostrada nas referências locais.

### Entrega 02 — Caixa Postal, Envelope e Leitura

**Implementada:** Caixa Postal atualizada com cartões abertos/não abertos, filtros existentes preservados, estados de carregamento/erro/vazio/sem resultado e retorno com recarga; envelope e leitura atualizados com tokens V2, tipografia de leitura, estrela oficial derivada de `parte-estrela.svg`, animação existente e acesso à jornada. Correspondência protegida identificada na tela de envelope após carregar os metadados autorizados; senha/forca seguem para o fluxo existente de desbloqueio.

**Revisão visual do envelope:** o SVG embutido em `03-correspondencia.html` foi transposto para `react-native-svg` mantendo `viewBox="0 0 340 255"`, geometria, inclinação inicial de −9°, contornos, aba, dobras, selo dourado, círculo lavanda, sombra e decorações. Os grupos `envelope`, `dobras`, `aba` e `selo` são preservados; na abertura há endireitamento, desprendimento do selo, giro da aba e saída do papel. O título da carta foi movido para dentro da superfície creme, alinhado à composição de leitura do HTML. A mensagem e os metadados continuam vindo exclusivamente da API.

**Segurança da abertura:** só a ação explícita chama o endpoint de mensagem para cartas ainda não abertas; a tela usa `opened_at` para abrir diretamente uma mensagem já aberta. A volta visual e o botão físico Android apenas navegam de volta. A mensagem só entra no estado de leitura após resposta bem-sucedida do backend. Falhas mantêm a tela sem conteúdo e liberam tentativa novamente. O backend não foi modificado.

**Limites do contrato:** a lista de recebidas já filtra apenas cartas chegadas e não inclui `unlock_type`; por isso, a caixa postal não apresenta um estado de trânsito nem etiqueta senha/forca em cada cartão. O estado de proteção aparece no envelope depois de consultar o detalhe autorizado. Não foi adicionado filtro de trânsito, pois o endpoint atual não fornece essa lista.

**Validação executada:** TypeScript aprovado; os 13 arquivos de teste mobile passaram (com testes de filtros e confirmação/visibilidade da mensagem); 13 testes Pest relacionados a abertura, idempotência, chegada e desafios passaram (67 assertions); exportação web Expo compilada; `git diff --check` aprovado. Após esta revisão, a exportação web atualizada está disponível em `http://localhost:8083` e respondeu HTTP 200. A captura/inspeção visual não pôde ser realizada porque o host de navegador do ambiente segue indisponível. A aprovação visual manual continua pendente. Encerrar aqui sem avançar para Envios ou Criação.

### 0. Fundação visual V2 — primeira entrega (concluída)

- [x] Definir tokens semânticos para cores, tipografia, espaçamento, raios, bordas e elevação em `mobile/src/theme.ts`, com estrutura preparada para temas `vibrant`, `neutral` e `dark`, implementando somente `vibrant`.
- Usar paleta aprovada com variantes de contraste para texto/controles; não usar cor primária clara como texto pequeno em fundo branco.
- [x] Migrar componentes compartilhados e estados-base (botões, campos, superfícies, texto e feedback) sem redesenhar fluxos nem alterar regras.
- [x] Adotar o logo oficial (PNG transparente correspondente ao SVG aprovado) e preservar os ícones vetoriais com `react-native-svg`.
- Critérios: tokens semânticos usados pela base compartilhada; sem mudança de payload/rota/regra; acessibilidade de contraste documentada; revisão em telas compactas e com safe areas; verificações de regressão dos fluxos existentes.

### 1. Home e navegação principal (implementada; revisão visual em navegador pendente)

- [x] Aplicar a identidade V2 à Home, cabeçalho e barra de tabs; ajustar nomes/ordem segundo os HTMLs mantendo rotas/atalhos e badges de contagem.
- [x] Preservar conteúdo contextual de visitantes (criação e recentes locais) e autenticados (envios, recebidas e jornadas ativas).
- Critérios: todas as ações atuais alcançáveis, badge coerente, sessão ausente/expirada e estados loading/erro/vazio legíveis, deep links inalterados. Validação visual por screenshot depende da disponibilidade do navegador.

### 2. Caixa Postal e abertura

- Atualizar lista, filtros, vazios e envelope; manter filtros de abertura/data/busca/paginação conforme API.
- Separar visualização do envelope de abertura efetiva; chamar leitura/marcar confirmação apenas no momento de ação já definido.
- Critérios: filtro e busca preservados, contadores consistentes, mensagem não revelada antes de chegada/desbloqueio.

### 3. Envios, jornada e mapa

- Atualizar lista de envios, detalhe/acompanhamento, mapa e estados de chegada/abertura; manter representações em progresso e a linguagem que indica jornada virtual.
- Critérios: progresso e previsão continuam derivados da API/tempo; links de remetente/destinatário distintos; nenhum dado geográfico protegido exposto.

### 4. Criação — destinatário, mensagem e entregador

- Atualizar etapas existentes de destinatário, composição, seleção entre os três entregadores, duração e revisão inicial; manter recuperação/armazenamento de rascunho.
- Critérios: visitante cria, destinatário sem associação funciona, e-mail opcional, validação e payload permanecem compatíveis, rascunho salva/recupera.

### 5. Criação — origem, destino e aventura

- Atualizar locais reais/lúdicos, origem/destino, entrega direta, duração e paradas, reutilizando o seletor e as regras disponíveis.
- Critérios: nenhum endereço/coordenada protegidos; cada destino predefinido exibe somente identificação autorizada disponível; mapa não promete GPS.

### 6. Desbloqueio, revisão e compartilhamento

- Atualizar escolha de desbloqueio, senha, forca, confirmação e partilha; reutilizar desafio da API e links existentes.
- Critérios: mensagem só abre após chegada e condição exigida; bloqueio/tentativas/reset permanecem controlados pelo backend; nenhum link troca papéis.

### 7. Perfil, configurações e dados salvos

- Atualizar Conta, locais e destinatários salvos, preferências e notificação somente nos limites dos endpoints suportados.
- Critérios: operações disponíveis continuam funcionando; itens sem endpoint ficam fora da interface funcional ou claramente indisponíveis sem promessa enganosa.

### 8. Polimento e validação de cobertura

- Revisar acessibilidade, teclado, safe areas, escalas, tamanhos de tela, estados de rede/sessão, assets e screenshots de referência; fechar diferenças e documentar lacunas de roadmap.
- Critérios: fluxos principais exercitáveis em iOS/Android e web suportada, testes mobile/backend pertinentes aprovados e nenhuma regressão de contrato.

## Política de validação

Durante a implementação, usar os testes existentes e adicionar casos apenas para regras realmente alteradas. Fazer verificações visuais em tamanhos estreitos, teclado aberto e áreas seguras. Nenhuma alteração backend é prevista nesta atualização visual; se a auditoria de uma etapa revelar uma necessidade de contrato, registrar a lacuna e propor mudança separada antes de introduzir comportamento novo.
