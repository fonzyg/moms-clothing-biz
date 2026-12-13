#!/usr/bin/env bash
set -euo pipefail
if [ "$(id -u)" -ne 0 ]; then
  echo "Run this preparation as root on the Droplet."
  exit 1
fi
cd "$(dirname "$0")/.."
public_key_file=${1:?Pass the dedicated deployment public-key file}
ssh-keygen -l -f "$public_key_file" >/dev/null
IFS= read -r public_key < "$public_key_file"
if [[ ! "$public_key" =~ ^ssh-ed25519\ [A-Za-z0-9+/=]+\ [^[:cntrl:]]+$ ]]; then
  echo "Provide one Ed25519 public key with a comment."
  exit 1
fi
command -v flock >/dev/null
install -m 700 deploy/ssh-deploy-command.sh /usr/local/sbin/luna-rose-deploy
install -d -m 700 /root/.ssh
touch /root/.ssh/authorized_keys
chmod 600 /root/.ssh/authorized_keys
if ! grep -Fq -- "$public_key" /root/.ssh/authorized_keys; then
  printf '\nrestrict,command="/usr/local/sbin/luna-rose-deploy" %s\n' "$public_key" >> /root/.ssh/authorized_keys
fi
echo "Restricted GitHub deployment access installed. Existing owner keys were preserved."
