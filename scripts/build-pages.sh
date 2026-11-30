#!/usr/bin/env bash
# Builds the web app for GitHub Pages, which publishes the repo root of `main`:
#   /index.html  -> redirects to /web/
#   /web/        -> the app
#   /404.html    -> the app again, so deep links like /web/league/BSA load
#   /.nojekyll   -> serve files as-is (Jekyll would hide the _expo folder)
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf web
EXPO_BASE_URL=/true-stats/web npx expo export --platform web --output-dir web --clear
cp web/index.html 404.html
touch .nojekyll
echo "Built: web/ (open https://silverbgold.github.io/true-stats/ after pushing to main)"
