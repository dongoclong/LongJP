#!/usr/bin/env bash
# One-time setup of the Ubuntu VM (ADR 011, docs/deploy.md). Run as the VM admin user, from the
# cloned repo:   bash deploy/setup-ubuntu.sh <domain>
# e.g.           bash deploy/setup-ubuntu.sh longjp.japaneast.cloudapp.azure.com
# Safe to run again. Installs: Node 24 + pnpm (corepack), build tools for better-sqlite3, 2 GB swap,
# Caddy (HTTPS from Let's Encrypt), the systemd services, a daily user.db backup, the firewall.
set -euo pipefail

DOMAIN="${1:?usage: bash deploy/setup-ubuntu.sh <domain>}"
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
APP_USER="$(id -un)"
say() { printf '\n==> %s\n' "$*"; }

say "Packages (git, build tools, sqlite3)"
sudo apt-get update -y
sudo apt-get install -y git curl build-essential python3 sqlite3 ca-certificates gnupg \
  debian-keyring debian-archive-keyring apt-transport-https ufw

if ! swapon --show | grep -q /swapfile; then
  say "2 GB swap (a 1 GB VM runs out of memory while building the web app)"
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

if ! node --version 2>/dev/null | grep -q '^v24\.'; then
  say "Node 24 (NodeSource)"
  curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
say "pnpm via corepack (version from package.json)"
sudo corepack enable

if ! command -v caddy >/dev/null; then
  say "Caddy"
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' |
    sudo gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' |
    sudo tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  sudo apt-get update -y
  sudo apt-get install -y caddy
fi

say "App: install, build, migrate"
cd "$APP_DIR"
corepack install
if [ ! -f .env ]; then
  echo "Missing $APP_DIR/.env – create it first (docs/deploy.md step 5)." >&2
  exit 1
fi
pnpm install --frozen-lockfile
pnpm build
pnpm db:migrate
if [ ! -f data/content.db ]; then
  echo "Note: data/content.db is missing – copy it from the Mac (docs/deploy.md step 6)." >&2
fi

say "systemd services (app + daily backup)"
render() { sed -e "s|@APP_DIR@|$APP_DIR|g" -e "s|@APP_USER@|$APP_USER|g" -e "s|@DOMAIN@|$DOMAIN|g" "$1"; }
render deploy/nihongo.service | sudo tee /etc/systemd/system/nihongo.service >/dev/null
render deploy/nihongo-backup.service | sudo tee /etc/systemd/system/nihongo-backup.service >/dev/null
sudo cp deploy/nihongo-backup.timer /etc/systemd/system/nihongo-backup.timer
sudo systemctl daemon-reload
sudo systemctl enable --now nihongo.service nihongo-backup.timer

say "Caddy: HTTPS for $DOMAIN → 127.0.0.1:3000"
render deploy/Caddyfile | sudo tee /etc/caddy/Caddyfile >/dev/null
sudo systemctl reload caddy || sudo systemctl restart caddy

say "Firewall: SSH, HTTP (certificate), HTTPS only"
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable

say "Done. Open https://$DOMAIN   (logs: journalctl -u nihongo -f)"
