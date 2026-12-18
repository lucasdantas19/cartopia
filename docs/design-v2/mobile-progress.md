# Cartopia Mobile — Design System V2

## Inventário e acompanhamento

### Baseline

- Projeto: Expo SDK 58, React Native 0.88, Expo Router; rotas em `mobile/app`.
- Identidade V2: tokens em `mobile/src/theme.ts`, componentes em `mobile/src/components/ui.tsx`, ícones SVG em `mobile/assets/icons/svg`.
- Referências HTML: `docs/design-v2/01-home.html` a `08-fluxo-complementares.html`, com variantes do fluxo de criação.
- Estado inicial do Git: ramo `main` sincronizado com `origin/main`, com alterações locais pré-existentes distribuídas por backend, frontend, mobile e protótipos. Preservar integralmente; não reverter nem incluir commits automaticamente.
- Testes mobile baseline: `npm test` — 13 arquivos passaram, 0 falhas.
- Tipos baseline: `npx tsc --noEmit` — concluído sem diagnóstico.
- Build e visualização em dispositivo ainda não executados.

### Inventário de rotas

| Área | Arquivos | Estado / ação |
| --- | --- | --- |
| Início e navegação | `(tabs)/index.tsx`, `(tabs)/_layout.tsx`; `MobileTabBar`, `CartopiaHeader`, `HomeShortcutIcon`, `TabIcon` | Home e navegação aprovadas; revisão de integração |
| Caixa postal e recebidas | `(tabs)/mailbox.tsx`, `(tabs)/received.tsx`; filtros em `src/mailboxFilters.ts` | Aprovadas; revisão de integração |
| Correspondência e desbloqueio | `correspondence/[publicId].tsx`, `unlock/[publicId].tsx`, `track.tsx`, `d/[publicId].tsx` | Leitura e desafio aprovados; manter navegação e acesso por deep link |
| Envios / viagens | `(tabs)/sent.tsx`, `(tabs)/journeys.tsx`, `tracked.tsx` | Etapa 03; lista enviada e acompanhamentos |
| Criação | `(tabs)/create.tsx`, `create.tsx`; `recipients.tsx`, `locations.tsx` | Etapa 04 e telas auxiliares |
| Mapa / jornadas | `(tabs)/map.tsx`, `simultaneous.tsx`, `track.tsx`; `DeliveryJourneyMap`, `SimultaneousDeliveryMap`, `PlayfulJourney` (native/web) | Etapa 05; coordenadas, progresso, estimativas e dados sem localização |
| Conta / autenticação | `(tabs)/account.tsx`, `auth.tsx`; `SessionContext`, `notifications.ts` | Etapa 06; configurações, sessão e avisos existentes |
| Utilitários de navegação | `locations.tsx`, `recipients.tsx`, `tracked.tsx`; `RealLocationPicker`, `HangmanLock` | Complementares existentes; sem nova funcionalidade |

### Checklist

- [x] Levantar estrutura, referências, tokens e baseline de testes.
- [x] Etapa 03 — envios, detalhes, confirmação e estados. Lista usa status semânticos e progresso; acesso ao mapa e à jornada permanece disponível. Contadores e confirmação de entrega existentes preservados.
- [x] Etapa 04 — criação, validações, rascunho e teclado. Fluxo de 3 etapas existente preservado, incluindo validações, proteção, prévia, salvamento local do rascunho, teclado adaptativo e links pós-envio; apresentação alinhada aos tokens V2.
- [x] Etapa 05 — mapa, jornadas e estados incompletos. Mapa mantém coordenadas e atualização; lista identifica ausência de localização e abre acompanhamento da entrega.
- [x] Etapa 06 — conta, autenticação e telas complementares existentes. Conta, autenticação, destinatários, locais e acompanhamentos foram alinhados a fontes, cores, espaçamentos e superfícies V2. Não existe tela de recuperação de senha neste projeto.
- [x] Etapa 07 — auditoria final, testes e build concluídos. Avaliação visual tentada, mas screenshot/emulador indisponíveis no ambiente; limitação registrada.

### Decisões e pendências

- O trabalho local já existente é considerado fonte válida e será revisado em contexto, sem reset ou checkout de arquivos.
- Nenhuma funcionalidade será inventada para telas citadas no pedido que não existam.
- Autenticação e criação mantêm contratos e estados existentes; as interfaces complementares permanecem nos fluxos atuais.

### Implementação e validação

- Envios: cartões refinados com `Card` e `StatusBadge` do sistema compartilhado; progresso e ações existentes preservados; resumo do estado usa tons semânticos.
- Mapa: hierarquia e cartões ajustados ao V2; jornadas sem coordenadas recebem estado próprio; ações explícitas de seleção no mapa e acompanhamento individual.
- Criação: escala tipográfica, formulários, cartões, erros e feedback atualizados usando tokens existentes; comportamento de rascunho e validação preservado.
- Conta, autenticação, destinatários, locais e entregas acompanhadas: tipografia Nunito Sans, campos, cores e arredondamentos alinhados ao V2.
- Testes finais: `npm test` — 13/13 arquivos passaram, incluindo o teste de tons semânticos; `npx tsc --noEmit` — sem erros; `npx expo export --platform web` — concluído.
- `git diff --check`: concluído sem avisos.
- Ambiente visual: `adb devices` não pôde iniciar o daemon (`Operation not permitted`); CUA não encontrou browsers e o servidor Expo web não disponibilizou uma prévia. A tentativa web foi encerrada; não foram gerados screenshots.
- Limitações do ambiente: Node instalado é 22.12, abaixo do `engines` do projeto (>=22.13); build ainda concluiu com aviso. Não foi possível testar API interativa, teclado real, diferentes dimensões ou estados alimentados por servidor.

### Revisão de Envios — retomada

- A listagem da aba Envios foi separada de Jornadas, mantendo esta última intacta. Os cartões agora priorizam destinatário, status, previsão/progresso, confirmação de entrega pendente ou visualizada e abertura da correspondência. O cartão abre o acompanhamento do remetente, onde os detalhes, histórico e mapa virtual existentes permanecem disponíveis.
- Busca por destinatário, status e período de 30 dias passaram a filtrar no endpoint autenticado com paginação. A lista de conta também devolve `opened_at`, sem expor mensagem ou coordenadas. A confirmação continua marcada como visualizada somente pelo fluxo existente ao abrir o acompanhamento de uma entrega concluída.
- Estados implementados: sessão ausente/expirada, carregamento, erro com nova tentativa, lista vazia e busca sem resultados. O CTA de envio vazio abre a criação já existente.
- Auditoria das demais telas: os registros V2 marcam Home, Caixa Postal, correspondência/leitura, criação, mapa, conta e telas auxiliares como concluídos; não há pendência funcional registrada que justifique refazer essas telas. A revisão visual no navegador/dispositivo permanece como pendência geral do ambiente.
- Validação nesta retomada: `npx tsc --noEmit -p tsconfig.json`; `npm test` (13/13); `./vendor/bin/pest tests/Feature/AuthTest.php --compact` (22 testes, 184 assertions); `npx expo export --platform web`; `git diff --check`. A exportação concluiu com aviso de Node 22.12 (projeto requer >=22.13). A conexão ao PostgreSQL precisou ser liberada fora do sandbox para executar o Pest.
- Limitação visual: a exportação confirma o bundle, mas o host de navegador CUA não estava disponível e não havia emulador utilizável; portanto não houve screenshot nem validação visual renderizada. Conferir em dispositivo as dimensões estreitas, safe areas, chip horizontal, teclado da busca e folha de período.

### Refinamento da criação de cartas — rota progressiva

- A etapa Rota agora mostra a progressão partida → destino → configuração e, quando locais reais estão em uso, exibe um resumo compacto com acesso direto para editar cada ponta.
- Confirmar a origem no mapa avança para o destino preservando a mesma instância React do seletor. Selecionar uma origem salva também avança para o destino. A partida aparece no mapa como marcador secundário distinto.
- O mapa nativo agora usa marcador fixo central; mover o mapa escolhe as coordenadas sob o marcador. Busca, campo para nomear o local, validação de pontos diferentes e alternativas de locais lúdicos já existentes permanecem disponíveis.
- “Sua assinatura” permanece na seção da mensagem, fora de “Quem vai receber”. Contratos da API, rascunho, duração, paradas/aventuras, entregador, visibilidade, senha e jogo da forca não foram alterados.
- Limitações: o seletor Web existente continua baseado em busca de lugares, sem mapa interativo. A localização atual não é solicitada automaticamente; este fluxo ainda não inclui uma integração nativa de geolocalização nem solicita permissões.
- Validação desta entrega: `npm test` — 13/13 arquivos passaram; `npx tsc --noEmit` — sem diagnósticos; `npx expo export --platform web` — concluído; `git diff --check` — sem avisos. Expo exibiu aviso de Node 22.12, abaixo do mínimo declarado (>=22.13).
- Checklist de dispositivo pendente: confirmar pontos reais nativos, tipos de locais permitidos pela API, teclado/safe areas em telas pequenas, comportamento de rascunhos anteriores e edição de partida após destino. O ambiente não forneceu validação visual interativa nesta entrega.

### Complemento final — seleção progressiva de rota e localização

- Integração atual: `expo-location` compatível com SDK 58. O app só solicita a permissão de localização em primeiro plano quando a pessoa toca em **Usar minha localização**. Permissão negada, posição indisponível e falhas de coordenadas exibem mensagens próprias sem remover a busca, os locais salvos ou a seleção manual.
- No seletor nativo, o mapa ocupa a área central, o marcador permanece centralizado enquanto o mapa se move e o painel inferior reúne busca, localização atual, locais salvos, nome do ponto e confirmação. A partida selecionada aparece como marcador de referência ao escolher o destino.
- Confirmar uma partida lúdica com um valor distinto leva o foco ao campo de destino; partida vazia ou igual ao destino mantém a pessoa no campo e mostra erro. Confirmar ou editar a partida real avança para o destino sem limpar um destino já escolhido. A validação existente continua rejeitando endpoints idênticos.
- No Expo Web, além da busca por Mapbox, há seleção por locais salvos, localização do navegador e entrada manual de nome/latitude/longitude. É uma alternativa funcional sem mapa interativo novo. A geolocalização do navegador requer HTTPS ou localhost e a permissão do navegador.
- Node recomendado: **24.21.0**, conforme `.nvmrc` na raiz. O mínimo declarado em `mobile/package.json` permanece `>=22.13.0`; não foram atualizadas dependências sem relação com este fluxo.
- Acesso para validação manual: abra **Criar** → **Locais reais** → **Escolher origem no mapa**. O botão **Usar minha localização** permite testar concessão; para testar negativa, revogue a permissão do app/navegador nas configurações e tente novamente. Para posição indisponível, desative serviços de localização ou use um simulador sem posição definida. Busca, arraste do mapa, locais salvos e nome manual continuam disponíveis em todos esses estados. Confirme a partida e valide a tela de destino; toque em **PARTIDA · Editar** após definir ambos os pontos para conferir que o destino permanece. Em Web, use os campos **Ou informe um ponto manualmente** para validar sem token Mapbox.
- Acesso à transição imaginária: em **Criar** → **Locais lúdicos**, digite uma origem e toque em **Confirmar partida e escolher destino** (ou use Avançar no teclado); o foco passa ao destino. Repita com origem vazia ou igual ao destino para conferir o erro e a permanência no campo.
- Validação desta entrega: `npm test` — 15/15 arquivos passaram, incluindo transições de endpoint e mensagens de permissão/indisponibilidade/falha; `npx tsc --noEmit -p tsconfig.json` — sem diagnósticos; `npx expo export --platform web` — concluído. O ambiente executa Node 22.12.0, abaixo do mínimo declarado; comandos concluíram com aviso de compatibilidade. A validação visual em aparelho/navegador continua dependendo de execução manual.
