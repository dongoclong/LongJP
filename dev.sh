#!/usr/bin/env bash
# One-command setup and run for a fresh machine (macOS, Linux, Windows Git Bash).
#   ./dev.sh          setup, then dev servers (web :5173 + API :3000)
#   ./dev.sh start    setup, then production build on :3000 (web + API in one process)
#   ./dev.sh setup    setup only
# Setup = Node (version in .nvmrc) + pnpm (version in package.json) + dependencies
#         + data/content.db (first time, ~1 min) + user.db migrations. Safe to run again.
set -euo pipefail

cd "$(dirname "$0")"
ROOT="$(pwd)"
NODE_MAJOR="$(tr -d '[:space:]v' < .nvmrc)"
MODE="${1:-dev}"
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0

say() { printf '\033[1;34m==>\033[0m %s\n' "$*"; }
die() { printf '\033[1;31mError:\033[0m %s\n' "$*" >&2; exit 1; }

case "$MODE" in
  dev | start | setup) ;;
  *) die "unknown command '$MODE' (use: dev, start, setup)" ;;
esac

node_ok() {
  command -v node > /dev/null 2>&1 &&
    [ "$(node -p 'process.versions.node.split(".")[0]')" -ge "$NODE_MAJOR" ]
}

use_fnm() {
  eval "$(fnm env --shell bash)"
  fnm install "$NODE_MAJOR"
  fnm use "$NODE_MAJOR"
}

# --- Node -------------------------------------------------------------------
if ! node_ok; then
  say "Node $NODE_MAJOR not active – looking for a version manager"
  case "$(uname -s)" in
    MINGW* | MSYS* | CYGWIN*)
      # nvm-windows: use an installed v$NODE_MAJOR for this script only (no global switch)
      dir=""
      if [ -n "${NVM_HOME:-}" ]; then
        dir="$(ls -d "$(cygpath -u "$NVM_HOME")"/v"$NODE_MAJOR".* 2> /dev/null | sort -V | tail -1 || true)"
      fi
      if [ -n "$dir" ]; then
        export PATH="$dir:$PATH"
      else
        die "install Node $NODE_MAJOR first: 'winget install OpenJS.NodeJS.LTS' or 'nvm install $NODE_MAJOR' (nvm-windows), then run again"
      fi
      ;;
    *)
      if command -v fnm > /dev/null 2>&1; then
        use_fnm
      elif [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
        # shellcheck disable=SC1091
        . "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
        nvm install "$NODE_MAJOR"
        nvm use "$NODE_MAJOR"
      else
        say "Installing fnm (Node version manager)"
        if command -v brew > /dev/null 2>&1; then
          brew install fnm
        else
          curl -fsSL https://fnm.vercel.app/install | bash -s -- --skip-shell
          for d in "$HOME/.local/share/fnm" "$HOME/Library/Application Support/fnm" "$HOME/.fnm"; do
            [ -x "$d/fnm" ] && export PATH="$d:$PATH"
          done
        fi
        use_fnm
        say "Tip: add 'eval \"\$(fnm env --use-on-cd)\"' to ~/.zshrc so Node $NODE_MAJOR is picked up in this folder"
      fi
      ;;
  esac
fi
node_ok || die "Node $NODE_MAJOR is still not active (found: $(node -v 2> /dev/null || echo none))"
say "Node $(node -v)"

# --- pnpm (pinned by "packageManager" in package.json, through corepack) ------
PNPM_VERSION="$(node -p 'require("./package.json").packageManager.split("@")[1]')"
if ! command -v pnpm > /dev/null 2>&1 || [ "$(pnpm -v 2> /dev/null)" != "$PNPM_VERSION" ]; then
  command -v corepack > /dev/null 2>&1 || npm install -g corepack
  # local shim first: needs no admin rights and does not touch the global Node install
  BIN="$ROOT/.cache/bin"
  mkdir -p "$BIN"
  corepack enable --install-directory "$BIN" pnpm
  export PATH="$BIN:$PATH"
fi
say "pnpm $(pnpm -v)"

# --- Dependencies -------------------------------------------------------------
say "Installing dependencies"
pnpm install --frozen-lockfile || die "pnpm install failed. On macOS, if better-sqlite3 failed to build: 'xcode-select --install', then run again"

# --- Data ---------------------------------------------------------------------
if [ ! -f data/content.db ]; then
  say "data/content.db missing – downloading sources and building it (~1 min)"
  pnpm content:download
  pnpm content:build
fi
say "Migrating data/user.db"
pnpm db:migrate

# --- Run ----------------------------------------------------------------------
case "$MODE" in
  setup) say "Setup done. Run './dev.sh' (dev) or './dev.sh start' (build)." ;;
  dev)
    say "Dev servers: open http://localhost:5173 (Ctrl+C to stop)"
    pnpm dev
    ;;
  start)
    say "Building"
    pnpm build
    say "Open http://localhost:3000 (Ctrl+C to stop)"
    pnpm start
    ;;
esac
