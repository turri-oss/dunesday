#!/usr/bin/env bash
# Builds the game and publishes it to GitHub Pages by force-pushing dist/ to
# the gh-pages branch of `origin`. GitHub serves it a minute or so later.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -n "$(git status --porcelain)" ]; then
  echo "Note: deploying uncommitted changes too." >&2
fi
commit="$(git rev-parse --short HEAD)"
origin="$(git remote get-url origin)"

npm run build
touch dist/.nojekyll # serve files as they are, without GitHub's Jekyll step

cd dist
rm -rf .git
git init -q -b gh-pages
git add -A
git commit -q -m "Deploy $commit"
git push -q -f "$origin" gh-pages
rm -rf .git
echo "Pushed to gh-pages. Live shortly at https://turri-oss.github.io/dunesday/"
