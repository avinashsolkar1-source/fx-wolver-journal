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
for file in api.js auth.js admin.js plans.js target-chart.js feature-matrix.js csv-import.js csv-worker.js journal-enhancements.js discipline-daily.js discipline-elite.js calendar-control-center.js trading-life-studio.js profile-ui-cleanup.js screenshot-import.js edge-desk.js; do
  if [ ! -f "repair/public/js/$file" ]; then
    echo "Missing repair/public/js/$file"
    exit 1
  fi
  cp "repair/public/js/$file" "public/js/$file"
done

# Remove the optional monthly profit goal from the Profile dialog.
python3 - <<'PY'
import pathlib
path = pathlib.Path("public/index.html")
html = path.read_text()
old = '<div class="full"><label>Monthly profit goal ($, optional)</label><input type="number" step="any" id="pGoal" placeholder="e.g. 1000"></div>'
new = '<input type="hidden" id="pGoal" value="">'
if old not in html:
    raise SystemExit("Expected Monthly profit goal field was not found in Profile dialog")
html = html.replace(old, new, 1)
path.write_text(html)
print("Removed Monthly profit goal from Profile dialog.")
PY

# Align the app's existing feature gates with the public Basic / Pro / Premium plans.
python3 - <<'PY'
import pathlib
path = pathlib.Path("public/js/app.js")
source = path.read_text()
replacements = {
    "const PLAN_RANK={free:0,premium:1,pro:2,promax:3};": "const PLAN_RANK={free:0,basic:1,pro:2,premium:3};",
    "const AI_LIMITS={free:0,premium:20,pro:100,promax:300};": "const AI_LIMITS={free:0,basic:20,pro:100,premium:300};",
    "const TRADE_LIMITS={free:100,premium:Infinity,pro:Infinity,promax:Infinity};": "const TRADE_LIMITS={free:100,basic:Infinity,pro:Infinity,premium:Infinity};",
    "const PLAN_LABEL={free:'FREE',premium:'PREMIUM',pro:'PRO',promax:'PRO MAX'};": "const PLAN_LABEL={free:'FREE',basic:'BASIC',pro:'PRO',premium:'PREMIUM'};",
    "AI is not turned on yet — the admin needs to add the ANTHROPIC_API_KEY secret in Cloudflare (see README).": "AI is currently unavailable. The administrator must configure the ANTHROPIC_API_KEY secret in Cloudflare to enable AI Coach.",
}
for old, new in replacements.items():
    if old not in source:
        raise SystemExit("Expected plan-gating definition not found: " + old)
    source = source.replace(old, new, 1)
path.write_text(source)

# Keep the Weekly AI Report notice fully English wherever it appears in public assets.
import re
assets = list(pathlib.Path("public").rglob("*.html")) + list(pathlib.Path("public").rglob("*.js"))
for asset in assets:
    content = asset.read_text()
    content, count = re.subn(
        r"Weekly\s+report\s+tab\s+aayega\s+jab\s+AI\s+key\s+set\s+ho\s+jayegi\.?",
        "The Weekly Report tab will be available once the AI key is configured.",
        content,
        flags=re.IGNORECASE,
    )
    if count:
        asset.write_text(content)
        print(f"Translated Weekly Report notice in {asset}")
PY

# The page already loads /js/config.js; publish the root config at that exact path.
if [ ! -f "supabase-config.js" ]; then
  echo "Missing supabase-config.js in repository root."
  exit 1
fi
cp supabase-config.js public/js/config.js
cp repair/public/_headers public/_headers
# Stamp every served asset with the exact source revision for production smoke tests.
BUILD_ID="${GITHUB_SHA:-local-build}"
export BUILD_ID
python3 - <<'PY'
import os, pathlib
path = pathlib.Path('public/_headers')
text = path.read_text()
marker = '/*\n'
if marker not in text:
    raise SystemExit('Expected global headers block was not found')
build_id = os.environ.get('BUILD_ID', 'local-build')
text = text.replace(marker, marker + f'  X-FXW-Build-ID: {build_id}\n', 1)
path.write_text(text)
print(f'Stamped production build ID: {build_id}')
PY

# Set the build marker at the Worker response layer as well as the static asset headers.
python3 - <<'PY'
import os, pathlib
path = pathlib.Path("worker.js")
source = path.read_text()
needle = "    return env.ASSETS.fetch(request);"
replacement = """    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    headers.set("X-FXW-Build-ID", os.environ.get("BUILD_ID", "local-build"));
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });"""
if needle not in source:
    raise SystemExit("Expected Worker asset response line was not found")
source = source.replace(needle, replacement, 1)
# The Worker source is JavaScript, so replace the temporary Python expression with a literal build ID.
replacement = replacement.replace('os.environ.get("BUILD_ID", "local-build")', '"' + os.environ.get("BUILD_ID", "local-build") + '"')
source = source.replace('headers.set("X-FXW-Build-ID", os.environ.get("BUILD_ID", "local-build"));', 'headers.set("X-FXW-Build-ID", "' + os.environ.get("BUILD_ID", "local-build") + '");')
path.write_text(source)
print("Stamped Worker responses with the exact build ID.")
PY

# Load the Supabase browser SDK before config.js, api.js, and auth.js.
while IFS= read -r -d '' html; do
  if grep -q 'src="/js/config.js"' "$html" && ! grep -q 'supabase-js' "$html"; then
    sed -i 's#<script src="/js/config.js"></script>#<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script><script src="/js/config.js"></script>#' "$html"
  fi
  # Load the admin controller after the existing app/auth scripts have been defined.
  if grep -q 'src="/js/app.js"' "$html" && ! grep -q 'src="/js/admin.js"' "$html"; then
    python3 - "$html" <<'PY'
import pathlib, re, sys
path = pathlib.Path(sys.argv[1])
text = path.read_text()
updated, count = re.subn(r'</body\s*>', '<script src="/js/admin.js"></script>\n</body>', text, count=1, flags=re.I)
if count != 1:
    raise SystemExit(f"Could not inject admin.js into {path}: closing body tag not found")
path.write_text(updated)
PY
  fi

  if grep -q 'src="/js/admin.js"' "$html" && ! grep -q 'src="/js/plans.js"' "$html"; then
    python3 - "$html" <<'PY'
import pathlib, re, sys
path = pathlib.Path(sys.argv[1])
text = path.read_text()
updated, count = re.subn(r'<script src="/js/admin.js"></script>', '<script src="/js/admin.js"></script>\n<script src="/js/plans.js"></script>', text, count=1, flags=re.I)
if count != 1:
    raise SystemExit(f"Could not inject plans.js into {path}: admin.js tag not found")
path.write_text(updated)
PY
  fi

  if grep -q 'src="/js/plans.js"' "$html" && ! grep -q 'src="/js/target-chart.js"' "$html"; then
    python3 - "$html" <<'PY'
import pathlib, re, sys
path = pathlib.Path(sys.argv[1])
text = path.read_text()
updated, count = re.subn(r'<script src="/js/plans.js"></script>', '<script src="/js/plans.js"></script>\n<script src="/js/target-chart.js"></script>', text, count=1, flags=re.I)
if count != 1:
    raise SystemExit(f"Could not inject target-chart.js into {path}: plans.js tag not found")
path.write_text(updated)
PY
  fi

  if grep -q 'src="/js/target-chart.js"' "$html" && ! grep -q 'src="/js/feature-matrix.js"' "$html"; then
    python3 - "$html" <<'PY'
import pathlib, re, sys
path = pathlib.Path(sys.argv[1])
text = path.read_text()
updated, count = re.subn(r'<script src="/js/target-chart.js"></script>', '<script src="/js/target-chart.js"></script>' + chr(10) + '<script src="/js/feature-matrix.js"></script>', text, count=1, flags=re.I)
if count != 1:
    raise SystemExit(f"Could not inject feature-matrix.js into {path}: target-chart.js tag not found")
path.write_text(updated)
PY
  fi
done < <(find public -type f -name '*.html' -print0)

# Load the CSV importer on each public page, after the API script when present.
while IFS= read -r -d '' html; do
  if ! grep -q 'src="/js/csv-import.js' "$html"; then
    python3 - "$html" <<'PY'
import pathlib, re, sys
path = pathlib.Path(sys.argv[1])
text = path.read_text()
tag = '<script src="/js/csv-import.js?v=broker-csv-session-batchfix-20261216"></script>'
updated, count = re.subn(
    r'(<script src="/js/api\.js(?:\?[^"]*)?"></script>)',
    r'\1\n' + tag,
    text, count=1, flags=re.I
)
if count == 0:
    updated, count = re.subn(r'</body\s*>', tag + '\n</body>', text, count=1, flags=re.I)
if count != 1:
    raise SystemExit(f"Could not safely inject csv-import.js into {path}")
path.write_text(updated)
PY
  fi
done < <(find public -type f -name '*.html' -print0)

# Enable the six structured Notes templates in the existing Notes section.
while IFS= read -r -d '' html; do
  python3 - "$html" <<'PY'
import pathlib, re, sys
path = pathlib.Path(sys.argv[1])
text = path.read_text()
for filename in ("journal-enhancements.js",):
    if f'src="/js/{filename}' in text:
        continue
    tag = f'<script src="/js/{filename}"></script>'
    updated, count = re.subn(r'</body\s*>', tag + '\n</body>', text, count=1, flags=re.I)
    if count != 1:
        raise SystemExit(f"Could not safely inject {filename} into {path}")
    text = updated
path.write_text(text)
PY
done < <(find public -type f -name '*.html' -print0)

# Load Discipline and Calendar enhancements inside the existing sections only.
while IFS= read -r -d '' html; do
  python3 - "$html" <<'PY'
import pathlib, re, sys
path = pathlib.Path(sys.argv[1])
text = path.read_text()
scripts = ("discipline-daily.js", "discipline-elite.js", "calendar-control-center.js")
for filename in scripts:
    if f'src="/js/{filename}' in text:
        continue
    tag = f'<script src="/js/{filename}"></script>'
    updated, count = re.subn(r'</body\s*>', tag + '\n</body>', text, count=1, flags=re.I)
    if count != 1:
        raise SystemExit(f"Could not safely inject {filename} into {path}: closing body tag not found")
    text = updated
path.write_text(text)
PY
done < <(find public -type f -name '*.html' -print0)

# Load the cloud-backed Trading & Life Studio on the existing authenticated app page.
while IFS= read -r -d '' html; do
  if ! grep -q 'src="/js/trading-life-studio.js' "$html"; then
    python3 - "$html" <<'PY'
import pathlib, re, sys
path = pathlib.Path(sys.argv[1])
text = path.read_text()
tag = '<script src="/js/trading-life-studio.js"></script>'
updated, count = re.subn(r'</body\s*>', tag + '\n</body>', text, count=1, flags=re.I)
if count != 1:
    raise SystemExit(f"Could not safely inject trading-life-studio.js into {path}")
path.write_text(updated)
PY
  fi
done < <(find public -type f -name '*.html' -print0)
# Remove only the CSV trade-file uploader from the Profile panel.
while IFS= read -r -d '' html; do
  if ! grep -q 'src="/js/profile-ui-cleanup.js' "$html"; then
    python3 - "$html" <<'PY'
import pathlib, re, sys
path = pathlib.Path(sys.argv[1])
text = path.read_text()
tag = '<script src="/js/profile-ui-cleanup.js"></script>'
updated, count = re.subn(r'</body\s*>', tag + '\n</body>', text, count=1, flags=re.I)
if count != 1:
    raise SystemExit(f"Could not safely inject profile-ui-cleanup.js into {path}")
path.write_text(updated)
PY
  fi
done < <(find public -type f -name '*.html' -print0)

# Bust browser caches for the updated app and profile target UI scripts.
python3 - <<'PY'
import pathlib, re
for html in pathlib.Path("public").rglob("*.html"):
    text = html.read_text()
    changed = False
    for filename, version in (
        ("app.js", "weekly-report-en-20261213"),
        ("target-chart.js", "profile-target-position-fix-20261213"),
        ("csv-import.js", "broker-csv-session-batchfix-20261216"),
    ):
        pattern = rf'src="/js/{re.escape(filename)}(?:\?[^"]*)?"'
        text, count = re.subn(
            pattern,
            f'src="/js/{filename}?v={version}"',
            text,
            flags=re.I,
        )
        changed = changed or bool(count)
    if changed:
        html.write_text(text)
        print(f"Updated cache-busting script URLs in {html}")
PY


# Tie every local JavaScript asset to this exact production revision.
BUILD_ID="${GITHUB_SHA:-local-build}" python3 - <<'PY'
import os, pathlib, re
build_id = os.environ.get('BUILD_ID', 'local-build')
for html in pathlib.Path('public').rglob('*.html'):
    text = html.read_text()
    pattern = r'(<script\b[^>]*\bsrc=")(/js/[^"?]+\.js)(?:\?[^"]*)?(")'
    updated, count = re.subn(pattern, lambda m: m.group(1) + m.group(2) + '?v=' + build_id + m.group(3), text, flags=re.I)
    if count:
        html.write_text(updated)
        print(f'Stamped {count} local script URLs in {html} with {build_id}')
PY

# Guard analytics against malformed dates and prototype-like CSV labels.
python3 - <<'PY'
import pathlib
path = pathlib.Path("public/js/app.js")
source = path.read_text()
replacements = {
    "const bySym={};": "const bySym=Object.create(null);",
    "const bySetup={};": "const bySetup=Object.create(null);",
    "const bySession={};": "const bySession=Object.create(null);",
    "const byDir={};": "const byDir=Object.create(null);",
    "for(const t of all){ if(t.date) byDay[new Date(t.date+'T00:00').getDay()].push(t); }":
        "for(const t of all){ if(t && t.date){ const day=new Date(String(t.date)+'T00:00').getDay(); if(Number.isInteger(day) && day>=0 && day<7) byDay[day].push(t); } }",
}
for old, new in replacements.items():
    if old not in source:
        raise SystemExit("Expected analytics safety patch point not found: " + old)
    source = source.replace(old, new)
path.write_text(source)
print("Hardened analytics against invalid dates and prototype-like imported labels.")
PY

# Extend the existing Discipline habit checklist in place; daily motivation is rendered by discipline-daily.js.
python3 - <<'PY'
import pathlib
app = pathlib.Path("public/js/app.js")
source = app.read_text()
old = "const HABIT_LIST=['Followed my trading plan','No revenge trading','Journaled today','Managed risk properly'];"
new = "const HABIT_LIST=['Followed my trading plan','No revenge trading','Journaled today','Managed risk properly','Waited for a confirmed setup'];"
if old not in source and new not in source:
    raise SystemExit("Existing Discipline checklist was not found")
if old in source:
    source = source.replace(old, new, 1)
    app.write_text(source)
print("Updated the original Discipline checklist to five habits.")
PY

# Fail safely if the public JavaScript is invalid or the admin controller was not included.

node - <<'JS'
const byDay=Array.from({length:7},()=>[]);
for(const t of [{date:"2026-12-16"},{date:"not-a-date"},{date:""},{date:null}]){
  if(t && t.date){const day=new Date(String(t.date)+"T00:00").getDay();if(Number.isInteger(day)&&day>=0&&day<7)byDay[day].push(t);}
}
if(byDay.reduce((n,x)=>n+x.length,0)!==1)throw new Error("Invalid-date analytics regression test failed");
for(const key of ["__proto__","constructor","toString"]){const grouped=Object.create(null);(grouped[key]=grouped[key]||[]).push({key});if(grouped[key].length!==1)throw new Error("Prototype-key grouping test failed");}
console.log("Analytics startup regression tests passed.");
JS

node --check public/js/api.js
node --check public/js/auth.js
node --check public/js/admin.js
node --check public/js/plans.js
node --check public/js/target-chart.js
node --check public/js/feature-matrix.js
node --check public/js/csv-import.js
node --check public/js/csv-worker.js
node --check public/js/journal-enhancements.js
node --check public/js/discipline-daily.js
node --check public/js/discipline-elite.js
node --check public/js/calendar-control-center.js
node --check public/js/trading-life-studio.js
node --check public/js/profile-ui-cleanup.js
# Enforce an English-only static interface. User-authored journal content remains unrestricted.
python3 - <<'PY'
import pathlib, re
pattern = re.compile('[\\u0900-\\u097F]')
found = []
for path in list(pathlib.Path('public').rglob('*.html')) + list(pathlib.Path('public').rglob('*.js')):
    for number, line in enumerate(path.read_text(errors='replace').splitlines(), 1):
        if pattern.search(line): found.append(f'{path}:{number}: {line.strip()[:180]}')
if found:
    print('Non-English Devanagari text found in static interface assets:')
    print('\\n'.join(found[:80]))
    raise SystemExit('Translate these static interface strings before deployment.')
print('English-only static interface check passed.')
PY
grep -q 'src="/js/journal-enhancements.js' public/index.html || { echo "Notes templates script is missing"; exit 1; }
grep -q 'src="/js/discipline-daily.js' public/index.html || { echo "Daily Discipline script is missing"; exit 1; }
grep -q 'src="/js/discipline-elite.js' public/index.html || { echo "Discipline Arena script is missing"; exit 1; }
grep -q 'src="/js/calendar-control-center.js' public/index.html || { echo "Calendar Control Center script is missing"; exit 1; }
grep -q 'src="/js/trading-life-studio.js' public/index.html || { echo "Trading & Life Studio script is missing"; exit 1; }
grep -q 'src="/js/profile-ui-cleanup.js' public/index.html || { echo "Profile UI cleanup script is missing"; exit 1; }
node repair/tests/csv-import.test.cjs
grep -q 'src="/js/csv-import.js' public/index.html || { echo "CSV importer script is missing from the page"; exit 1; }
test -f public/js/csv-worker.js || { echo "CSV parsing worker is missing"; exit 1; }
grep -q 'src="/js/admin.js' public/index.html || {
  echo "Admin controller script was not added to public/index.html"
  exit 1
}

npx wrangler deploy
