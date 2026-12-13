#!/usr/bin/env bash
set -euo pipefail
umask 077

cd "$(dirname "$0")/.."
if [ "$(id -u)" -ne 0 ]; then
  echo "Run this initial setup as root on your Droplet."
  exit 1
fi
docker info >/dev/null
docker compose version >/dev/null

if [ ! -f .env.production ]; then
  read -r -p "Website domain [lunaandroseboutique.store]: " domain
  domain=${domain:-lunaandroseboutique.store}
  if [[ ! "$domain" =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]*\.[a-zA-Z]{2,}$ ]]; then
    echo "Enter a domain without https://, www, spaces, or a path."
    exit 1
  fi

  # Contact integration is deferred. No personal number is added by setup.
  whatsapp_url=""

  docker pull caddy:2-alpine
  read -r -s -p "Choose the admin password (login name: owner): " admin_password
  printf '\n'
  read -r -s -p "Repeat the admin password: " admin_confirmation
  printf '\n'
  if [ -z "$admin_password" ] || [ "$admin_password" != "$admin_confirmation" ]; then
    echo "Passwords must be nonempty and match."
    exit 1
  fi
  admin_hash=$(printf '%s' "$admin_password" | docker run --rm -i caddy:2-alpine caddy hash-password)
  unset admin_password admin_confirmation
  printf "DOMAIN=%s\nVITE_WHATSAPP_URL='%s'\nADMIN_PASSWORD_HASH='%s'\n" \
    "$domain" "$whatsapp_url" "$admin_hash" >.env.production
  chmod 600 .env.production
  unset admin_hash
fi

docker compose --env-file .env.production -f compose.production.yml config --quiet
docker compose --env-file .env.production -f compose.production.yml run --rm --no-deps caddy \
  caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker compose --env-file .env.production -f compose.production.yml up --build --detach

if ! command -v crontab >/dev/null; then
  apt-get update
  apt-get install -y cron
fi
systemctl enable --now cron
repo_path=$(pwd)
printf 'SHELL=/bin/bash\nPATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin\n17 3 * * * root cd "%s" && bash scripts/backup-store.sh >> /var/log/luna-rose-backup.log 2>&1\n' \
  "$repo_path" >/etc/cron.d/luna-rose-backup
chmod 644 /etc/cron.d/luna-rose-backup
bash scripts/backup-store.sh

docker compose --env-file .env.production -f compose.production.yml ps
echo "Containers are started and a daily local backup is configured."
echo "HTTPS requires the domain's DNS records to point at this Droplet and ports 80/443 to be reachable."
echo "The admin login name is owner, using the password you chose."
