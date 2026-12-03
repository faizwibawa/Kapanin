#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p .local
if [[ ! -f .local/erp.env ]]; then
  (umask 077; python3 - <<'PY'
from pathlib import Path
import secrets
with Path('.local/erp.env').open('x') as f:
    f.write('ERP_DB_PASSWORD='+secrets.token_hex(24)+'\nKAPANIN_HTTP_PORT=8098\nKAPANIN_IMAGE_TAG=erp-local\n')
PY
  )
fi
compose=(docker compose -p kapanin-erp --env-file .local/erp.env -f compose.yaml -f compose.erp.yaml)
"${compose[@]}" up -d --wait inventory
"${compose[@]}" exec -T inventory psql -v ON_ERROR_STOP=1 -U demo -d demo -f /schema/0011_pos.sql
"${compose[@]}" up --build --wait -d
