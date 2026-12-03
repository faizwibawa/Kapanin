#!/usr/bin/env bash
# Validate the approved group configuration or apply it during the demo window.
set -euo pipefail

if [[ $# -lt 2 || $# -gt 3 || ( "$1" != validate && "$1" != apply ) ]]; then
  echo "Usage: $0 {validate|apply} <operator-public-ip>/32 [ssh-public-key-file]" >&2
  exit 2
fi

mode=$1
cidr=$2
key_file=${3:-"$HOME/.ssh/id_ed25519.pub"}
template=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)/azure-vm.bicep
subscription=DTETI-LabIT
group=Resource_Group_7-9
vm_name=reguler-kelompok-8

python3 - "$mode" "$cidr" <<'PY'
from datetime import datetime, timedelta, timezone
from ipaddress import IPv4Network
import sys

mode, cidr = sys.argv[1:]
wib = timezone(timedelta(hours=7))
# The group received permission to start on H−2.
start = datetime(2026, 12, 2, tzinfo=wib)
end = datetime(2026, 12, 5, tzinfo=wib)
if mode == "apply" and not start <= datetime.now(wib) < end:
    sys.exit("VM creation is outside the approved demo dates (WIB).")
try:
    network = IPv4Network(cidr)
except ValueError as error:
    sys.exit(str(error))
if not cidr.endswith("/32") or (mode == "apply" and not network.network_address.is_global):
    sys.exit("Specify the operator's public IPv4 address as an explicit /32.")
PY
ssh-keygen -lf "$key_file" >/dev/null

arguments=(--subscription "$subscription" --resource-group "$group" --template-file "$template"
           --mode Incremental --parameters "sshSourceCidr=$cidr" "sshPublicKey=$(<"$key_file")")

if [[ "$mode" == validate ]]; then
  az deployment group validate "${arguments[@]}" --validation-level Provider \
    --query '{provisioningState:properties.provisioningState,error:error.code}' -o json
  exit
fi

existing=$(az resource list --subscription "$subscription" --resource-group "$group" \
  --query "[?name=='$vm_name' || starts_with(name, '$vm_name-')].name" -o tsv)
if [[ -n "$existing" ]]; then
  printf 'Deployment stopped. Review existing group-8 resources first:\n%s\n' "$existing" >&2
  exit 1
fi
az deployment group create "${arguments[@]}" --name "${vm_name}-demo" --query properties.outputs -o json
