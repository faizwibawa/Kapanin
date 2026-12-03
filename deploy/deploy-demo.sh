#!/usr/bin/env bash
# Deploy the application on the current Docker host.
set -euo pipefail

if (( $# < 1 || $# > 2 )) || [[ "${2:-}" != "" && "$2" != "--public" ]]; then
  echo "Usage: $0 <compose-env-file> [--public]" >&2
  exit 2
fi

repo_root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
env_file=$1
[[ "$env_file" = /* ]] || env_file="$PWD/$env_file"
if [[ ! -f "$env_file" ]]; then
  printf 'Environment file missing: %s\n' "$env_file" >&2
  exit 1
fi
cd "$repo_root"
compose=(docker compose --project-directory "$repo_root" --env-file "$env_file")
python_bin=${KAPANIN_PYTHON:-python3}

port=$("${compose[@]}" config --format json | "$python_bin" -c '
import json
import sys

services = json.load(sys.stdin)["services"]
ports = services["proxy"].get("ports", [])
if len(ports) != 1 or services["app"].get("ports"):
    sys.exit("Expected exactly one published proxy port and an internal app port.")
port = ports[0]
if port.get("target") != 80 or port.get("protocol", "tcp") != "tcp":
    sys.exit("Proxy must publish TCP port 80 in the container.")
expected_host = "0.0.0.0" if sys.argv[1] == "--public" else "127.0.0.1"
if port.get("host_ip") != expected_host:
    sys.exit(f"Expected KAPANIN_HTTP_BIND={expected_host} for this mode.")
published = str(port.get("published", ""))
if not published.isdecimal() or not 1 <= int(published) <= 65535:
    sys.exit("Set a single valid KAPANIN_HTTP_PORT.")
print(published)
' "${2:-}")

if ! "${compose[@]}" up --detach --build --wait --wait-timeout 120; then
  "${compose[@]}" ps
  "${compose[@]}" logs --tail=60 app proxy
  exit 1
fi
"${compose[@]}" ps
"$python_bin" scripts/smoke-demo.py "http://127.0.0.1:$port"
