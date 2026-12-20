#!/usr/bin/env bash
# Update the VM to the latest main (docs/deploy.md "Cập nhật"): bash deploy/update.sh
set -euo pipefail
cd "$(dirname "$0")/.."
git pull --ff-only
pnpm install --frozen-lockfile
pnpm build
pnpm db:migrate
sudo systemctl restart nihongo
echo "Updated to $(git log --oneline -1). Logs: journalctl -u nihongo -f"
