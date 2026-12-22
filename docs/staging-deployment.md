# Homologação do Cartopia

A branch `develop` dispara testes e build no GitHub Actions. A produção (`main`) não é usada por este workflow. O job sempre roda com PostgreSQL efêmero, não com o banco da VPS. O frontend é compilado para a URL HTTPS de homologação, com Reverb desligado inicialmente; o acompanhamento usa polling a cada 30 segundos. O backend utiliza mailer array no staging, não enviando e-mails reais.

## Servidor
- Conta sem sudo: `cartopia_stage`, home `/srv/cartopia-staging`.
- PostgreSQL local, autenticação peer, banco `cartopia_staging`.
- `shared/.env` (0600), gerado no servidor. Nunca no Git.
- Nginx e pool PHP-FPM dedicados. O gateway de autenticação não deve interceptar o header Authorization Bearer das chamadas AJAX.
- Instalar `scripts/staging-receive.sh` como root, não gravável pelo usuário de homologação, em `/usr/local/bin/cartopia-staging-receive`.
- Autorizar exclusivamente a chave SSH de CI com a linha `restrict,command="/usr/local/bin/cartopia-staging-receive" ssh-ed25519 ...` em `~cartopia_stage/.ssh/authorized_keys`. Não reutilizar a chave SSH de produção.
- As releases novas são instaladas em `releases/<sha>`, com migrations exclusivamente no banco de homologação e ponteiro `current` alterado atomicamente após os checks. Versões anteriores não são apagadas automaticamente.

## GitHub
Criar o ambiente `staging` com política de implantação limitada à branch `develop`. Adicionar secrets de ambiente `STAGING_SSH_PRIVATE_KEY` (chave exclusiva) e `STAGING_KNOWN_HOSTS` (chave pública do host SSH, previamente conferida). A chave privada jamais deve ser adicionada ao repositório. Definir a variável de ambiente `STAGING_DEPLOY_ENABLED=true` somente depois de instalar o receiver e configurar o Nginx. Sem essa variável, o pipeline testa, compila e salva o artefato, sem fazer SSH.

Para reexecutar o pipeline, use Run workflow na branch develop. A publicação em produção permanece manual e separada.

## Limitações iniciais
Reverb e serviços externos de mapas não estão configurados nesta primeira homologação. Não use dados pessoais reais no staging. Migrations não são revertidas automaticamente se a versão falhar; o banco é de testes, e releases anteriores ficam disponíveis para diagnóstico.
