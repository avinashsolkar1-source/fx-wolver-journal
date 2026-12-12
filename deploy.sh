#!/usr/bin/env bash
set -euo pipefail

ZIP_FILE="FXWOLVER-Worker-GitHub-Ready.zip"

if [ ! -f "$ZIP_FILE" ]; then
  echo "Missing $ZIP_FILE in repository root."
  exit 1
fi

python3 -m zipfile -e "$ZIP_FILE" .
if [ ! -f "wrangler.toml" ] || [ ! -f "worker.js" ] || [ ! -d "public" ]; then
  echo "Worker files were not extracted correctly."
  exit 1
fi

# Keep the Supabase settings as a separate, visible GitHub file, then publish
# it as /config.js where the Journal frontend expects window.FXW_CONFIG.
if [ ! -f "supabase-config.js" ]; then
  echo "Missing supabase-config.js in repository root."
  exit 1
fi
cp supabase-config.js public/config.js

# Load the config before the page's application scripts on every HTML page.
while IFS= read -r -d '' html; do
  if ! grep -q 'src="/config.js"' "$html" && ! grep -q "src='/config.js'" "$html"; then
    sed -i 's#<head[^>]*>#&<script src="/config.js"></script>#i' "$html"
  fi
done < <(find public -type f -name '*.html' -print0)

npx wrangler deploy
