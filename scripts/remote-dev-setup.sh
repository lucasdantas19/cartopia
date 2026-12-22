#!/usr/bin/env bash
set -Eeuo pipefail
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
source "$root/scripts/remote-dev-common.sh"
check_runtimes
report_branch "$root"

# Protect existing local configuration and credentials.
require_clean_environment "$root"

[[ -e "$root/backend/.env" ]] || : > "$root/backend/.env"
prepare_sandbox
trap 'remove_sandbox' EXIT
echo "Instalando dependências dos lockfiles, sem credenciais locais."
(cd "$root/backend" && clean_run composer install --prefer-dist --no-interaction)
for app in backend frontend mobile; do
  (cd "$root/$app" && clean_run npm ci --no-audit --no-fund)
done
echo "Dependências instaladas. Execute scripts/remote-dev-verify.sh para validar."
