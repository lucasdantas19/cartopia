# Cartopia Web V2 — acompanhamento

## Escopo e andamento

- [x] Entrega 01 — fundação visual V2 (aprovada pelo usuário).
- [x] Entrega 02 — Home pública e autenticada.
- [x] Entrega 03 — criação de cartas.
- [x] Entrega 04 — Caixa Postal e correspondência.
- [x] Entrega 05 — Envios e Jornadas.
- [x] Entrega 06 — perfil, configurações e autenticação.
- [x] Entrega 07 — auditoria de código e regressão.

## Referências e arquitetura

O frontend é React 19 + TypeScript + Vite, sem roteador externo. `frontend/src/App.tsx` resolve as rotas e carrega páginas sob demanda. A API REST é encapsulada em `frontend/src/services/api.ts`; a sessão usa token e o realtime usa Laravel Echo/Pusher.

A principal referência visual Web é `docs/design-web-v2/cartopia-web-v2.1.html`. Os protótipos Mobile em `docs/design-v2/` complementam a composição e os estados de Caixa Postal, Correspondência, Envios, Criação e Conta. A identidade aplicada usa o logo oficial e os tokens semânticos V2.

## Entregas realizadas

### Entrega 01 — fundação visual

- Tokens semânticos, Nunito Sans, fundo lavanda, foco visível e respeito a movimento reduzido em `frontend/src/index.css`.
- Logo horizontal oficial no shell Web.

### Entrega 02 — Home pública e autenticada

- Visitantes veem uma Home pública própria em `/`; sessões ativas continuam indo à visão geral da conta.
- Hero apresenta o produto, CTA de criação, explicação em três etapas e um campo para abrir link de entrega.
- O campo aceita link completo ou caminho relativo, verifica a presença de identificador e token localmente e preserva o papel remetente/destinatário. Links inválidos recebem mensagem acessível.
- Criar e acompanhar continuam sem exigir conta. O fluxo de conta permanece opcional.

### Entrega 03 — criação de cartas

- Mantidos os modos clássico e guiado, etapas de destinatário, mensagem, entregador, rota, duração, aventura, proteção, revisão e compartilhamento.
- Rascunhos permanecem locais à sessão; contatos e locais salvos só aparecem para quem está autenticado.
- Payloads e validações existentes foram preservados.

### Entrega 04 — Caixa Postal e correspondência

- Área autenticada mantém recebidas, busca, filtros, paginação e estados de carregamento, erro e vazio.
- Envelope, abertura explícita, mensagem e desbloqueio por desafio continuam ligados ao backend; a Home não simula conteúdo recebido.

### Entrega 05 — Envios e Jornadas

- Envios, acompanhamentos guardados, mapa ativo e acompanhamento público preservam a integração atual.
- Progresso permanece temporal; mapa comunica uma jornada virtual, não localização GPS.

### Entrega 06 — perfil, configurações e autenticação

- Login/cadastro são opcionais para criação e acompanhamento. Rotas privadas continuam exigindo sessão.
- Perfil mostra dados suportados e a agenda gerencia destinatários e locais cobertos pela API.
- Recuperação de senha e edição de nome/e-mail não foram apresentadas como ações funcionais, pois os endpoints correspondentes não estão disponíveis.

### Entrega 07 — auditoria final

- Criados testes para aceitar links completos e relativos, preservar papel e rejeitar links sem token ou com rota inválida.
- Revisados fluxos públicos, áreas privadas, navegação, estados acessíveis, breakpoints, foco e preferência por movimento reduzido.
- Na revisão de tokens, os estados interativos que ainda usavam transparências do vermelho queimado legado foram alinhados ao violeta primário V2 por meio do token RGB `--brand-primary-rgb`.
- `npm test`: aprovado (20 arquivos de teste).
- `npm run build`: aprovado.
- `npm run lint`: sem erros; três avisos React preexistentes em `TrackingPage.tsx`, `ActiveDeliveriesMap.tsx` e `AccountPage.tsx`.
- `git diff --check`: aprovado.

## Limitações de validação

- O host de navegador CUA reportou indisponibilidade. Não foi possível abrir a aplicação, inspecionar a composição efetivamente renderizada nem capturar screenshots desktop/mobile. Breakpoints e estilos foram revisados em código; validação visual em navegador/dispositivo continua pendente do ambiente.
- Não foi feita chamada à API com dados reais nem criado conteúdo persistente. A validação funcional foi feita por testes unitários e compilação.

## Decisões técnicas

- A ilustração da Home é CSS e não adiciona dependências nem conteúdo externo.
- O parser de link usa origem fallback apenas quando executado fora do browser, mantendo testável a validação de formato sem mudar o comportamento Web.
- Foram preservadas as alterações preexistentes no backend e no aplicativo Mobile. Esta execução alterou o frontend Web e este documento; nenhum deploy ou commit foi realizado.
