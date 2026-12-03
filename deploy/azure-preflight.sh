#!/usr/bin/env bash
# Read Azure inventory with the operator's existing login.
set -euo pipefail

if (( $# > 2 )); then
  echo "Usage: $0 [confirmed-resource-group [candidate-region]]" >&2
  exit 2
fi

subscription=DTETI-LabIT
tenant=dtetiugm.onmicrosoft.com
group=${1:-}
region=${2:-centralindia}

if ! command -v az >/dev/null; then
  echo 'Azure CLI is required.' >&2
  exit 1
fi
if ! az account show --subscription "$subscription" --only-show-errors >/dev/null 2>&1; then
  printf 'Connect the campus account first: az login --tenant %s --use-device-code\n' "$tenant" >&2
  exit 1
fi

az account show --subscription "$subscription" --query '{Subscription:name,Tenant:tenantId,State:state}' -o table
az group list --subscription "$subscription" --query '[].{Name:name,Location:location}' -o table
if [[ -z "$group" ]]; then
  echo 'Confirm the final-project resource group with DTETI before selecting it.'
  exit 0
fi

az group show --subscription "$subscription" --name "$group" --query '{Name:name,Location:location}' -o table
az vm list --subscription "$subscription" --resource-group "$group" \
  --query '[].{Name:name,Size:hardwareProfile.vmSize,Location:location}' -o table
az vm list-skus --subscription "$subscription" --location "$region" --resource-type virtualMachines \
  --size Standard_B2ls_v2 --all \
  --query "[?name=='Standard_B2ls_v2'].{Name:name,Locations:locations,Restrictions:restrictions}" -o json
az vm list-usage --subscription "$subscription" --location "$region" \
  --query "[?name.value=='standardBsv2Family' || name.value=='cores'].{Quota:name.localizedValue,Used:currentValue,Limit:limit}" -o table
