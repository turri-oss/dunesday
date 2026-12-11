#!/usr/bin/env bash
# Resets the working tree and `main` branch to match `origin/main`, removing
# untracked files while keeping gitignored dependencies (`node_modules`, etc.).
set -euo pipefail
cd "$(dirname "$0")/.."

git fetch origin main
git checkout -f main
git reset --hard origin/main
git clean -ffd
rm -rf .turri
