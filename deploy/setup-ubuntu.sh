#!/usr/bin/env bash
# Install the Docker runtime on a new Ubuntu VM.
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Run with sudo on the Ubuntu VM." >&2
  exit 1
fi

. /etc/os-release
if [[ ${ID:-} != ubuntu || -z ${VERSION_CODENAME:-} ]]; then
  echo "This setup script requires Ubuntu." >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y ca-certificates curl python3
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
printf 'deb [arch=%s signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu %s stable\n' \
  "$(dpkg --print-architecture)" "$VERSION_CODENAME" > /etc/apt/sources.list.d/docker.list
apt-get update -q
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker
docker compose version
