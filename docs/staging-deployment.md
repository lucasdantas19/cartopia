# Homologação do Cartopia (pull HTTPS)

A branch `develop` dispara testes e build no GitHub Actions. A produção (`main`) não é usada por este workflow. O job roda com PostgreSQL efêmero, não com o banco da VPS. O frontend é compilado para a URL HTTPS de homologação, com Reverb desligado inicialmente; o acompanhamento usa polling a cada 30 segundos. O mailer array não envia e-mails reais.

## Fluxo
1. Push em develop → CI valida Laravel e frontend, compila o pacote e armazena um artefato temporário no GitHub.
2. Um timer systemd na VPS consulta o HEAD da develop a cada dois minutos. Apenas a execução bem-sucedida daquele SHA exato é elegível.
3. A VPS baixa o ZIP pelo GitHub Actions usando HTTPS de saída e um token fine-grained restrito ao repositório Cartopia com permissão Actions: Read-only.
4. A VPS confere SHA-256 e conteúdo do ZIP; o receiver valida a configuração efetiva do Laravel, instala a release, aplica migrations exclusivamente ao banco staging e atualiza atomicamente o ponteiro current.
5. Nenhuma conexão SSH inbound proveniente do GitHub Actions é necessária. O fluxo antigo por SSH foi retirado do workflow devido ao timeout de rede.

## Servidor
- Conta sem sudo: `cartopia_stage`, home `/srv/cartopia-staging`.
- PostgreSQL local, autenticação peer, banco `cartopia_staging`.
- `shared/.env` e `shared/github-actions-read-token` (0600), armazenados exclusivamente no servidor. Nunca no Git.
- Nginx e pool PHP-FPM dedicados. O gateway de autenticação não deve interceptar o header Authorization Bearer das chamadas AJAX.
- Instalar `scripts/staging-receive.sh` e `scripts/staging-pull.py` como root, não graváveis pelo usuário de homologação, em `/usr/local/bin/cartopia-staging-receive` e `/usr/local/bin/cartopia-staging-pull`.
- Instalar serviço e timer `deploy/systemd/cartopia-staging-pull.*` em `/etc/systemd/system/`; confirmar `systemctl start cartopia-staging-pull.service` antes de habilitar o timer.
- Releases em `releases/<sha>`. Versões anteriores não são apagadas automaticamente.
- Token somente de leitura deve ser renovado antes da expiração. Não configure credenciais de produção nem o antigo segredo SSH no workflow.

## GitHub
Ambiente `staging` com política de implantação limitada à branch `develop`. O pipeline atual não usa secrets e não faz SSH. Remova o antigo STAGING_DEPLOY_ENABLED e os secrets SSH quando o pull estiver validado. A publicação em produção permanece manual e separada.

## Limitações iniciais
Reverb e serviços externos de mapas não estão configurados nesta primeira homologação. Não use dados pessoais reais no staging. Migrations não são revertidas automaticamente se a versão falhar; o banco é de testes. Se o receiver falhar, preserve logs e release para diagnóstico; o timer não tenta novamente o mesmo SHA até revisão. A chave SSH de CI anterior pode ser revogada quando a nova entrega for validada.

## Busca de endereços
- Configure as variáveis opcionais `VITE_MAPBOX_ACCESS_TOKEN` e `VITE_PRIVACY_CONTACT_EMAIL` no ambiente GitHub `staging` antes de gerar o frontend. O token Mapbox deve ser público (`pk.`) e restrito ao domínio de homologação; nunca use um token secreto `sk.`. O e-mail é um canal público de contato, não um segredo. As duas variáveis são incorporadas ao frontend no build, então uma alteração só chega ao staging após uma nova execução bem-sucedida do workflow. Sem o token Mapbox, o mapa e a localização do dispositivo continuam disponíveis, mas a busca fica indisponível. Sem o e-mail de privacidade, a política informa que o canal oficial ainda precisa ser configurado.
