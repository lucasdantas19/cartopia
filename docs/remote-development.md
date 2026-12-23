# Desenvolvimento remoto do Cartopia

Os scripts são destinados a Linux, em um checkout Git local. A branch recomendada é `develop`. Nenhum script troca branches, faz commits, push, merge ou deployment.

## Pré-requisitos

- Node.js 22.13.0 ou superior e npm. A versão recomendada está em `.nvmrc` (24.21.0).
- PHP 8.3 ou superior, Composer 2 e extensões exigidas pelo lockfile. Confira com `composer check-platform-reqs --lock` em `backend`.
- PostgreSQL com `pg_config`, `initdb`, `pg_ctl` e `createdb`. Execute como usuário comum.
- Git, Bash, Python 3 e acesso aos registries públicos para instalar dependências.

Em um checkout novo, selecione `develop` antes de instalar.

```bash
git switch develop
nvm install
nvm use
scripts/remote-dev-setup.sh
scripts/remote-dev-verify.sh
```

O setup usa os lockfiles de cada aplicação. Ele recusa configurações locais existentes para evitar carregar credenciais. Use a verificação isolada em checkouts que já tenham arquivos `.env`. O setup cria um `.env` vazio no backend, sem credenciais.

## Verificação isolada

```bash
scripts/remote-dev-verify.sh
# Para preservar logs e a cópia temporária após a execução
KEEP_CARTOPIA_VERIFY=1 scripts/remote-dev-verify.sh
```

A verificação copia apenas arquivos versionados e não ignorados das aplicações, excluindo arquivos de ambiente e chaves. Instala as dependências em um diretório temporário com HOME e configurações de pacote isolados. Cria um cluster PostgreSQL privado, sem porta TCP, com o banco `cartopia_test` exclusivo para testes. O cluster é encerrado ao sair. Por padrão, a cópia e os logs são removidos. Com `KEEP_CARTOPIA_VERIFY=1`, o caminho é informado ao final.

São executados os testes Laravel, os testes e a compilação Vite do frontend, a compilação dos assets Vite do backend e os testes, a checagem TypeScript e a exportação Expo para web, Android e iOS. A exportação valida os bundles JavaScript. Gerar binários nativos exige os SDKs de cada plataforma e não faz parte desta verificação.

## Executar localmente no servidor remoto

Após o setup em um checkout limpo, abra três terminais.

```bash
scripts/remote-dev-run.sh backend
scripts/remote-dev-run.sh frontend
scripts/remote-dev-run.sh mobile
```

O backend cria um cluster privado de desenvolvimento separado do cluster de testes. Os dados de desenvolvimento e a chave gerada localmente ficam em `~/.local/state/cartopia-remote-dev` por padrão. É possível alterar o caminho com `CARTOPIA_DEV_STATE`, usando um caminho absoluto curto. O servidor aplica as migrations somente ao banco local `cartopia_dev` e encerra o PostgreSQL que iniciou quando termina. O e-mail usa transporte em memória e o broadcast fica desativado.

As portas padrão são 8000 para a API, 5173 para Vite e 8081 para Expo. Para usar outra porta da API, defina `CARTOPIA_API_PORT` nos três comandos.

Os servidores escutam em loopback. Para acessar de outra máquina, use encaminhamento SSH das portas necessárias, por exemplo

```bash
ssh -L 8000:127.0.0.1:8000 -L 5173:127.0.0.1:5173 -L 8081:127.0.0.1:8081 usuario@servidor
```

Em um emulador ou dispositivo físico, o endereço de loopback pode apontar para o próprio dispositivo. Configure o encaminhamento adequado ao dispositivo antes de usar a API. A busca de locais que depende de token externo permanece indisponível nesta configuração sem credenciais.

## Resultado da validação em 18/12/2026

A branch `develop` foi validada com Node.js 24.21.0, PHP 8.4.27 e PostgreSQL 14. A instalação limpa passou para Composer e os três projetos npm.

- Backend com PostgreSQL isolado — 102 testes passaram, 562 asserções.
- Frontend — 64 testes passaram e o build Vite concluiu.
- Mobile — 47 testes passaram, TypeScript e exportações Expo web, Android e iOS concluíram.
- Assets Vite do backend compilados. O servidor Laravel iniciou com o banco local de desenvolvimento.

O Node padrão do ambiente era 22.12.0, abaixo do mínimo. A validação usou a versão de `.nvmrc`. A porta 8000 estava ocupada durante o teste do servidor; a inicialização foi confirmada na porta 18173.

O npm alertou sobre dependências descontinuadas no mobile. Na auditoria dessa instalação, o npm reportou 23 vulnerabilidades no mobile, incluindo uma crítica. O Composer reportou 87 avisos em 15 pacotes, incluindo 13 de severidade alta. A auditoria npm considerou dependências de produção; a do Composer incluiu dependências de desenvolvimento. As versões não foram atualizadas automaticamente. Recomenda-se revisar os relatórios antes de publicar.

A compilação nativa em binários instaláveis não foi executada. Docker estava sem permissão para acessar o daemon e não é necessário para os scripts.

## Testar o painel administrativo local

Para habilitar o painel apenas durante uma sessão de desenvolvimento, inicie o backend com `CARTOPIA_DEV_ADMIN=1 scripts/remote-dev-run.sh backend`. Inicie o frontend normalmente e abra `/admin`. No ambiente em nuvem com `/workspace/activate`, carregue esse arquivo com `source /workspace/activate` em cada terminal e use `CARTOPIA_DEV_ADMIN=1 cartopia_run scripts/remote-dev-run.sh backend` e `cartopia_run scripts/remote-dev-run.sh frontend`.

O terminal do backend informa o caminho de um arquivo privado temporário. Use o conteúdo desse arquivo no login do painel, sem compartilhá-lo em mensagens ou no Git. O script gera um token aleatório a cada inicialização e ignora credenciais administrativas externas. O modo padrão mantém o acesso administrativo desativado.

- **Entregas** conta as viagens iniciadas até agora. Selecione um remetente após pesquisar por nome ou e-mail. As duas datas incluem o dia inteiro em UTC. Os filtros de criação da lista abaixo são independentes.
- **Entregadores** permite escolher uma ilustração existente e cadastrar nome, descrição e lema. O código é permanente. Remover desativa o entregador para novos envios e preserva as cartas anteriores. É possível reativá-lo.
- **Mapa** mostra até cinco viagens com coordenadas distintas, priorizando as próximas chegadas. A posição é uma estimativa em linha reta. A lista é atualizada a cada 30 segundos e permanece disponível se o fundo do mapa externo falhar.
