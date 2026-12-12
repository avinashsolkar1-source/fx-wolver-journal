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

# Keep the existing production Worker identity and workers.dev URL unchanged.
# The archive uses a different name, so normalize it before deployment.
sed -i 's/^name = "fxwolver-journal"$/name = "fx-wolver-journal"/' wrangler.toml

# Apply the reviewed cloud-backed frontend over the local-only files in the archive.
for file in api.js auth.js; do
  if [ ! -f "repair/public/js/$file" ]; then
    echo "Missing repair/public/js/$file"
    exit 1
  fi
  cp "repair/public/js/$file" "public/js/$file"
done

# The page already loads /js/config.js; publish the root config at that exact path.
if [ ! -f "supabase-config.js" ]; then
  echo "Missing supabase-config.js in repository root."
  exit 1
fi
cp supabase-config.js public/js/config.js
cp repair/public/_headers public/_headers

# Load the Supabase browser SDK before config.js, api.js, and auth.js.
while IFS= read -r -d '' html; do
  if grep -q 'src="/js/config.js"' "$html" && ! grep -q 'supabase-js' "$html"; then
    sed -i 's#<script src="/js/config.js"></script>#<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script><script src="/js/config.js"></script>#' "$html"
  fi
done < <(find public -type f -name '*.html' -print0)

npx wrangler deploy
