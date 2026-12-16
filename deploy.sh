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
for file in api.js auth.js admin.js plans.js target-chart.js feature-matrix.js csv-import.js csv-worker.js screenshot-import.js risk-tools.js journal-enhancements.js; do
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

# Restore the full-width primary auth buttons without changing the original page design.
python3 - <<'PY'
import pathlib, re
path = pathlib.Path("public/index.html")
html = path.read_text()
css = """
/* FXWOLVER auth layout repair: keep primary actions full-width on desktop and mobile. */
#loginForm[hidden],
#signupForm[hidden] {
  display: none !important;
}
#loginForm,
#signupForm {
  display: flex !important;
  flex-direction: column !important;
  align-items: stretch !important;
  justify-content: flex-start !important;
  width: 100% !important;
  min-width: 0 !important;
  box-sizing: border-box !important;
}
#loginForm > *,
#signupForm > * {
  width: 100% !important;
  min-width: 0 !important;
  box-sizing: border-box !important;
}
#loginForm #loginBtn,
#signupForm button[type="submit"] {
  display: block !important;
  width: 100% !important;
  min-width: 0 !important;
  max-width: none !important;
  box-sizing: border-box !important;
  float: none !important;
  justify-self: stretch !important;
  grid-column: 1 / -1 !important;
  margin-inline: 0 !important;
  position: relative !important;
  left: auto !important;
  right: auto !important;
  transform: none !important;
}
"""
if "FXWOLVER auth layout repair" not in html:
    # Some original archive builds omit a closing head tag; put the style in body.
    if "</body>" not in html.lower():
        raise SystemExit("Could not insert auth button layout repair into index.html: closing body tag missing")
    html = re.sub(r"</body>", lambda _: "<style>\\n" + css + "\\n</style>\\n</body>", html, count=1, flags=re.I)
path.write_text(html)
print("Restored full-width Login and Create Account buttons.")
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

# Integrate calculated risk fields and preserve note type metadata in the existing app model.
python3 - <<'PY'
import pathlib
path = pathlib.Path("public/js/app.js")
source = path.read_text()
replacements = [
    ("document.getElementById('fEntry').value=t.entry??''; document.getElementById('fExit').value=t.exit??'';",
     "document.getElementById('fEntry').value=t.entry??''; document.getElementById('fStopLoss').value=t.stopLoss??''; document.getElementById('fTakeProfit').value=t.takeProfit??''; document.getElementById('fExit').value=t.exit??''; document.getElementById('fEntry').dispatchEvent(new Event('input',{bubbles:true}));"),
    ("entry: document.getElementById('fEntry').value ? +document.getElementById('fEntry').value : null,",
     "entry: document.getElementById('fEntry').value ? +document.getElementById('fEntry').value : null,\n    stopLoss: document.getElementById('fStopLoss')?.value ? +document.getElementById('fStopLoss').value : null,\n    takeProfit: document.getElementById('fTakeProfit')?.value ? +document.getElementById('fTakeProfit').value : null,"),
    ("document.getElementById('nMood').value=n.mood;",
     "document.getElementById('nMood').value=n.mood; if(document.getElementById('nType')) document.getElementById('nType').value=n.type||'Trade Review';"),
    ("const data = { date:document.getElementById('nDate').value, mood:document.getElementById('nMood').value,",
     "const data = { date:document.getElementById('nDate').value, mood:document.getElementById('nMood').value, type:document.getElementById('nType')?.value||'Trade Review',"),
    ("${esc(n.date)} · ${esc(n.mood)}${n.tag?' · '+esc(n.tag):''}",
     "${esc(n.date)} · ${esc(n.mood)}${n.type?' · '+esc(n.type):''}${n.tag?' · '+esc(n.tag):''}"),
    ("const HABIT_LIST=['Followed my trading plan','No revenge trading','Journaled today','Managed risk properly'];",
     "const HABIT_LIST=['Followed my trading plan','No revenge trading','Journaled today','Managed risk properly','Waited for high-quality setups','Respected my daily loss limit','Took a break after emotional trades','Reviewed trades without blaming myself','Practised patience and avoided FOMO','Focused on process, not just profit'];"),    ("const header = ['Date','Mood','Tag','Pinned','Title','Reflection','HasScreenshot'];",
     "const header = ['Date','Mood','Type','Tag','Pinned','Title','Reflection','HasScreenshot'];"),
    ("lines.push([n.date,n.mood,n.tag||'',n.pinned?'Yes':'No',JSON.stringify(n.title||''),JSON.stringify(n.body||''),n.image?'Yes':'No'].map(v=>v??'').join(','));",
     "lines.push([n.date,n.mood,n.type||'',n.tag||'',n.pinned?'Yes':'No',JSON.stringify(n.title||''),JSON.stringify(n.body||''),n.image?'Yes':'No'].map(v=>v??'').join(','));"),
]
for old, new in replacements:
    if old not in source:
        raise SystemExit("Required app integration point not found: " + old[:110])
    source = source.replace(old, new, 1)
path.write_text(source)
print("Integrated saved stop/target prices, note types and ten daily discipline habits.")
PY

# Guard calendar aggregation against prototype-key collisions in imported/legacy dates.
# A date like "constructor" or "__proto__" must never resolve to Object.prototype.
python3 - <<'PY'
import pathlib
path = pathlib.Path("public/js/app.js")
source = path.read_text()
old = """  const byDate = {};
  for(const t of trades){ (byDate[t.date]=byDate[t.date]||{trades:[],notes:[]}).trades.push(t); }
  for(const n of notes){ (byDate[n.date]=byDate[n.date]||{trades:[],notes:[]}).notes.push(n); }"""
new = """  const byDate = Object.create(null);
  for(const t of (Array.isArray(trades) ? trades : [])){
    const key = String(t?.date ?? '');
    const day = byDate[key] || (byDate[key] = {trades:[],notes:[]});
    if (!Array.isArray(day.trades)) day.trades = [];
    day.trades.push(t);
  }
  for(const n of (Array.isArray(notes) ? notes : [])){
    const key = String(n?.date ?? '');
    const day = byDate[key] || (byDate[key] = {trades:[],notes:[]});
    if (!Array.isArray(day.notes)) day.notes = [];
    day.notes.push(n);
  }"""
if old not in source:
    raise SystemExit("Calendar aggregation source did not match; refusing an unsafe patch.")
source = source.replace(old, new, 1)
path.write_text(source)
print("Hardened calendar aggregation against malformed and prototype-like date keys.")
PY

# Prevent malformed legacy trade dates and prototype-like labels from crashing
# the analytics startup with "Cannot read properties of undefined (reading 'push')".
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
node --check public/js/app.js
node - <<'JS'
const byDay=Array.from({length:7},()=>[]);
for(const t of [{date:"2026-12-16"},{date:"not-a-date"},{date:""},{date:null}]){
  if(t && t.date){const day=new Date(String(t.date)+"T00:00").getDay();if(Number.isInteger(day)&&day>=0&&day<7)byDay[day].push(t);}
}
if(byDay.reduce((n,x)=>n+x.length,0)!==1)throw new Error("Invalid-date analytics regression test failed");
for(const key of ["__proto__","constructor","toString"]){const grouped=Object.create(null);(grouped[key]=grouped[key]||[]).push({key});if(grouped[key].length!==1)throw new Error("Prototype-key grouping test failed");}
console.log("Analytics startup regression tests passed.");
JS

node --check public/js/app.js
node - <<'JS'
const byDate = Object.create(null);
for (const date of ["2026-12-16", "constructor", "__proto__", "toString", ""]) {
  const day = byDate[date] || (byDate[date] = {trades:[], notes:[]});
  if (!Array.isArray(day.trades)) day.trades = [];
  day.trades.push({date});
}
if (Object.keys(byDate).length !== 5 || Object.values(byDate).some(x => !Array.isArray(x.trades))) {
  throw new Error("Calendar aggregation regression test failed");
}
console.log("Calendar aggregation regression tests passed for normal and prototype-like dates.");
JS

# The page already loads /js/config.js; publish the root config at that exact path.
if [ ! -f "supabase-config.js" ]; then
  echo "Missing supabase-config.js in repository root."
  exit 1
fi
cp supabase-config.js public/js/config.js
cp repair/public/_headers public/_headers

# Static Assets normally short-circuit the Worker. Run the Worker first so its
# HTML cache-bypass and Supabase CSP headers are applied to the actual page.
python3 - <<'PY'
import pathlib
path = pathlib.Path("wrangler.toml")
lines = path.read_text().splitlines()
try:
    section = lines.index("[assets]")
except ValueError:
    raise SystemExit("Wrangler assets section is missing")
end = next((i for i in range(section + 1, len(lines)) if lines[i].startswith("[")), len(lines))
found = next((i for i in range(section + 1, end) if lines[i].strip().startswith("run_worker_first")), None)
if found is None:
    lines.insert(section + 1, "run_worker_first = true")
else:
    lines[found] = "run_worker_first = true"
path.write_text("\n".join(lines) + "\n")
print("Enabled Worker-first routing for static assets.")
PY

# Put the build identity and critical HTML response policy at the Worker
# boundary. This bypasses stale edge HTML and guarantees the browser CSP
# permits the configured Supabase Auth/API origin.
python3 - <<'PY'
import os, pathlib
path = pathlib.Path("worker.js")
source = path.read_text()
old = "    return env.ASSETS.fetch(request);"
build = os.environ.get("GITHUB_SHA") or "local-build"
new = f'''    const isHtml = url.pathname === "/" || url.pathname === "/index.html" || url.pathname.toLowerCase().endsWith(".html");
    const assetUrl = new URL(request.url);
    if (isHtml) assetUrl.searchParams.set("__fxw_build", "{build}");
    const assetResponse = await env.ASSETS.fetch(isHtml ? new Request(assetUrl.toString(), request) : request);
    if (!isHtml) return assetResponse;
    const headers = new Headers(assetResponse.headers);
    headers.set("Cache-Control", "no-store, max-age=0, must-revalidate");
    headers.set("CDN-Cache-Control", "no-store");
    headers.set("Cloudflare-CDN-Cache-Control", "no-store");
    headers.set("X-FXW-Build-ID", "{build}");
    headers.set("Content-Security-Policy", "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self' https://fcrecppoehnllmprnoxu.supabase.co wss://fcrecppoehnllmprnoxu.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
    return new Response(assetResponse.body, {{ status: assetResponse.status, statusText: assetResponse.statusText, headers }});'''
if source.count(old) != 1:
    raise SystemExit("Expected Worker static asset response point exactly once")
path.write_text(source.replace(old, new, 1))
print("Installed Worker-level HTML cache bypass, build identity, and Supabase CSP.")
PY
node --input-type=module --check < worker.js


# Publish Supabase's browser bundle locally so a third-party CDN outage cannot
# block HTML parsing or leave the startup splash above the login form.
SDK_FILE="node_modules/@supabase/supabase-js/dist/umd/supabase.js"
if [ ! -f "$SDK_FILE" ]; then
  echo "Missing local Supabase browser SDK at $SDK_FILE"
  exit 1
fi
cp "$SDK_FILE" public/js/supabase.js

# Remove the render-blocking Google Fonts stylesheet from the critical startup path.
# The UI has system-font fallbacks; a third-party font outage must not block login.
python3 - <<'PY'
import pathlib, re
for path in pathlib.Path("public").rglob("*.html"):
    source = path.read_text()
    source = re.sub(r'<link[^>]+href="https://fonts\.googleapis\.com/css[^"]*"[^>]*>\s*', '', source, flags=re.I)
    source = re.sub(r'<link[^>]+rel="preconnect"[^>]+href="https://fonts\.googleapis\.com"[^>]*>\s*', '', source, flags=re.I)
    path.write_text(source)
print("Removed external Google Fonts requests from the page startup path.")
PY

# Load the locally hosted Supabase SDK before config.js, api.js, and auth.js.
while IFS= read -r -d '' html; do
  if grep -q 'src="/js/config.js"' "$html" && ! grep -q 'src="/js/supabase.js"' "$html"; then
    sed -i 's#<script src="/js/config.js"></script>#<script src="/js/supabase.js"></script><script src="/js/config.js"></script>#' "$html"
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

  if grep -q 'src="/js/risk-tools.js"' "$html" && ! grep -q 'src="/js/journal-enhancements.js"' "$html"; then
    python3 - "$html" <<'PY'
import pathlib, re, sys
path = pathlib.Path(sys.argv[1])
text = path.read_text()
updated, count = re.subn(r'<script src="/js/risk-tools.js(?:\?[^"]*)?"></script>', '<script src="/js/risk-tools.js?v=risk-lab-final-20261216"></script>\n<script src="/js/journal-enhancements.js?v=journal-notes-final-20261216"></script>', text, count=1, flags=re.I)
if count != 1:
    raise SystemExit(f"Could not inject journal-enhancements.js into {path}")
path.write_text(updated)
PY
  fi

  if grep -q 'src="/js/csv-import.js"' "$html" && ! grep -q 'src="/js/risk-tools.js"' "$html"; then
    python3 - "$html" <<'PY'
import pathlib, re, sys
path = pathlib.Path(sys.argv[1])
text = path.read_text()
updated, count = re.subn(r'<script src="/js/csv-import.js(?:\?[^"]*)?"></script>', '<script src="/js/csv-import.js?v=broker-csv-autoform-20261216"></script>\n<script src="/js/risk-tools.js?v=risk-lab-20261216"></script>', text, count=1, flags=re.I)
if count != 1:
    raise SystemExit(f"Could not inject risk-tools.js into {path}: csv-import.js tag not found")
path.write_text(updated)
PY
  fi

  if grep -q 'src="/js/feature-matrix.js"' "$html" && ! grep -q 'src="/js/csv-import.js"' "$html"; then
    python3 - "$html" <<'PY'
import pathlib, re, sys
path = pathlib.Path(sys.argv[1])
text = path.read_text()
updated, count = re.subn(r'<script src="/js/feature-matrix.js"></script>', '<script src="/js/feature-matrix.js"></script>' + chr(10) + '<script src="/js/csv-import.js?v=broker-csv-stream-20261216"></script>', text, count=1, flags=re.I)
if count != 1:
    raise SystemExit(f"Could not inject csv-import.js into {path}: feature-matrix.js tag not found")
path.write_text(updated)
PY
  fi

done < <(find public -type f -name '*.html' -print0)

# Inject dependent scripts after their prerequisite scripts exist (the archive does not ship these tags).
while IFS= read -r -d '' html; do
  if grep -q 'src="/js/csv-import.js' "$html" && ! grep -q 'src="/js/risk-tools.js' "$html"; then
    python3 - "$html" <<'PY'
import pathlib, re, sys
path = pathlib.Path(sys.argv[1])
text = path.read_text()
updated, count = re.subn(r'<script src="/js/csv-import.js(?:\?[^"]*)?"></script>', '<script src="/js/csv-import.js?v=broker-csv-final-20261216"></script>\n<script src="/js/risk-tools.js?v=risk-lab-final-20261216"></script>', text, count=1, flags=re.I)
if count != 1:
    raise SystemExit(f"Could not inject risk-tools.js into {path}")
path.write_text(updated)
PY
  fi
  if grep -q 'src="/js/risk-tools.js' "$html" && ! grep -q 'src="/js/journal-enhancements.js' "$html"; then
    python3 - "$html" <<'PY'
import pathlib, re, sys
path = pathlib.Path(sys.argv[1])
text = path.read_text()
updated, count = re.subn(r'<script src="/js/risk-tools.js(?:\?[^"]*)?"></script>', '<script src="/js/risk-tools.js?v=risk-lab-final-20261216"></script>\n<script src="/js/journal-enhancements.js?v=journal-notes-final-20261216"></script>', text, count=1, flags=re.I)
if count != 1:
    raise SystemExit(f"Could not inject journal-enhancements.js into {path}")
path.write_text(updated)
PY
  fi
done < <(find public -type f -name '*.html' -print0)

# Add a CSP-compatible startup escape hatch as a same-origin external script.
# Inline scripts are blocked by repair/public/_headers (script-src has no unsafe-inline).
python3 - <<'PY'
import pathlib, re
js = r"""(function(){
  'use strict';
  var revealed = false;
  function reveal(){
    if(revealed || !document.body) return;
    var auth = document.getElementById('authScreen');
    if (!auth) return;
    revealed = true;
    var setup = document.getElementById('setupScreen');
    var app = document.getElementById('appRoot');
    if (setup) { setup.hidden = true; setup.style.setProperty('display','none','important'); }
    if (app) { app.hidden = true; app.style.setProperty('display','none','important'); }
    // Do not wait for any text, vendor bundle, Supabase request, or FXIntro callback.
    for (var node = auth; node && node !== document.body; node = node.parentElement) {
      node.hidden = false;
      node.removeAttribute('hidden');
      node.style.setProperty('visibility','visible','important');
      if (node !== auth) node.style.setProperty('display','block','important');
    }
    auth.hidden = false;
    auth.removeAttribute('hidden');
    auth.style.setProperty('display','block','important');
    auth.style.setProperty('visibility','visible','important');
    auth.style.setProperty('opacity','1','important');
    auth.style.setProperty('position','fixed','important');
    auth.style.setProperty('inset','0','important');
    auth.style.setProperty('overflow','auto','important');
    auth.style.setProperty('z-index','2147483647','important');
    // Hide the blocking splash synchronously. FXIntro.hideSplash() waits on an
    // animation promise and can fail before resolving if a canvas/context errors.
    var splash = document.getElementById('splash');
    if (splash) {
      splash.classList.add('hide');
      splash.hidden = true;
      splash.style.setProperty('display','none','important');
      splash.style.setProperty('visibility','hidden','important');
      splash.style.setProperty('opacity','0','important');
      splash.style.setProperty('pointer-events','none','important');
    }
    var msg = document.getElementById('authMsg');
    if (msg && (!window.supabase || typeof window.supabase.createClient !== 'function' || !window.FXW_CONFIG || !window.FXW_CONFIG.SUPABASE_URL || !window.FXW_CONFIG.SUPABASE_ANON_KEY)) {
      msg.hidden = false;
      msg.textContent = 'Secure sign-in service did not load. Check your connection and reload this page.';
    }
    if (window.console) console.warn('[FXWOLVER] Forced sign-in screen visible after startup delay.');
    window.clearInterval(timer);
  }
  var timer = window.setInterval(function(){ if (Date.now() - started >= 5000) reveal(); }, 500);
  var started = Date.now();
  window.addEventListener('load', function(){ if (Date.now() - started >= 5000) reveal(); });
})();"""
path = pathlib.Path("public/js/startup-rescue.js")
path.write_text(js)
for html in pathlib.Path("public").rglob("*.html"):
    source = html.read_text()
    # Remove any earlier inline rescue block if the source archive contains it.
    source = re.sub(r'<script id="fxw-startup-rescue">[\s\S]*?</script>\s*', '', source, flags=re.I)
    tag = '<script async src="/js/startup-rescue.js?v=csp-safe-startup-20261216"></script>'
    source = re.sub(r'<script\b[^>]*src="/js/startup-rescue\.js[^"]*"[^>]*></script>\s*', '', source, flags=re.I)
    updated, count = re.subn(r'(<head\b[^>]*>)', r'\1' + tag + '\n', source, count=1, flags=re.I)
    if count != 1:
        raise SystemExit(f"Could not add async CSP-safe startup rescue to {html}: head tag missing")
    source = updated
    html.write_text(source)
    print(f"Installed CSP-safe startup rescue in {html}")
PY
node --check public/js/startup-rescue.js
# Startup smoke checks: the login UI and the rescue must exist in the final assets.
python3 - <<'PY'
from pathlib import Path
html = Path("public/index.html").read_text()
rescue = Path("public/js/startup-rescue.js").read_text()
for token in ('id="splash"', 'id="authScreen"', 'id="loginForm"', 'id="loginBtn"'):
    if token not in html:
        raise SystemExit("Startup smoke check failed: missing " + token)
for token in ("getElementById('authScreen')", "getElementById('splash')", "display','none','important'", "2147483647"):
    if token not in rescue:
        raise SystemExit("Startup rescue smoke check failed: missing " + token)
if 'src="/js/startup-rescue.js' not in html:
    raise SystemExit("Startup rescue script is not referenced by index.html")
if 'fonts.googleapis.com' in html:
    raise SystemExit("External Google Fonts must not block the startup path")
if 'src="/js/supabase.js"></script><script src="/js/config.js"' not in html:
    raise SystemExit("Locally hosted Supabase SDK must load before config.js")
if "!window.supabaseClient" in rescue:
    raise SystemExit("Startup rescue must not check a non-existent window.supabaseClient global")
if "typeof window.supabase.createClient !== 'function'" not in rescue:
    raise SystemExit("Startup rescue must verify the actual Supabase SDK API")
if "cdn.jsdelivr.net/npm/@supabase/supabase-js" in html:
    raise SystemExit("Blocking external Supabase CDN reference must not remain")
print("Startup smoke checks passed: splash can be hidden and sign-in form is present.")
PY

# Bust browser caches for the updated app and profile target UI scripts.
python3 - <<'PY'
import pathlib, re
for html in pathlib.Path("public").rglob("*.html"):
    text = html.read_text()
    changed = False
    for filename, version in (
        ("supabase.js", "local-supabase-sdk-20261216"),
        ("app.js", "weekly-report-en-20261213"),
        ("auth.js", "session-safe-startup-rescue-20261216"),
        ("api.js", "journal-batch-200-20261216"),
        ("target-chart.js", "profile-target-position-fix-20261213"),
        ("csv-import.js", "broker-csv-final-20261216"),
        ("csv-worker.js", "csv-worker-20261216"),
        ("screenshot-import.js", "screenshot-ocr-stream-20261216"),
        ("risk-tools.js", "risk-lab-final-20261216"),
        ("journal-enhancements.js", "journal-notes-final-20261216"),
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

# Give every local script a commit-specific URL. This is critical for the startup
# rescue: reusing a fixed query string lets mobile browsers keep an obsolete
# rescue script even after the Worker has been redeployed.
python3 - <<'PY'
import os, pathlib, re, time
build = os.environ.get("GITHUB_SHA") or str(int(time.time()))
for html in pathlib.Path("public").rglob("*.html"):
    source = html.read_text()
    source, count = re.subn(
        r'(src="/js/[^"?]+[.]js)(?:[?][^"]*)?"',
        lambda match: match.group(1) + "?v=" + build + '"',
        source,
        flags=re.I,
    )
    if count:
        html.write_text(source)
        print(f"Applied build cache key {build} to {count} local scripts in {html}")
PY

# Fail safely if the public JavaScript is invalid or the admin controller was not included.
grep -q 'run_worker_first = true' wrangler.toml || { echo "Worker-first asset routing is disabled"; exit 1; }
grep -q 'X-FXW-Build-ID' worker.js || { echo "Worker build identity header is missing"; exit 1; }
grep -q 'Cloudflare-CDN-Cache-Control' worker.js || { echo "Worker HTML cache policy is missing"; exit 1; }
grep -q 'connect-src.*fcrecppoehnllmprnoxu.supabase.co' worker.js || { echo "Worker CSP does not allow Supabase"; exit 1; }

node --check public/js/api.js
node --check public/js/auth.js
node --check public/js/admin.js
node --check public/js/plans.js
node --check public/js/target-chart.js
node --check public/js/feature-matrix.js
node --check public/js/csv-import.js
node --check public/js/csv-worker.js
node --check public/js/screenshot-import.js
node --check public/js/app.js
node --check public/js/risk-tools.js
node --check public/js/journal-enhancements.js
node repair/tests/csv-import.test.cjs
# Validate that all new features are actually wired into the deployed page.
grep -q 'src="/js/csv-import.js' public/index.html || { echo "CSV importer script is missing from the page"; exit 1; }
grep -q 'src="/js/risk-tools.js' public/index.html || { echo "Risk tools script is missing from the page"; exit 1; }
grep -q 'src="/js/journal-enhancements.js' public/index.html || { echo "Journal enhancements script is missing from the page"; exit 1; }
grep -q "stopLoss: document.getElementById('fStopLoss')" public/js/app.js || { echo "Stop Loss is not persisted"; exit 1; }
grep -q "takeProfit: document.getElementById('fTakeProfit')" public/js/app.js || { echo "Take Profit is not persisted"; exit 1; }
grep -q "Waited for high-quality setups" public/js/app.js || { echo "Ten-item discipline checklist is missing"; exit 1; }
grep -q "type:document.getElementById('nType')" public/js/app.js || { echo "Journal note type is not persisted"; exit 1; }

grep -Eq 'src="/js/admin[.]js([?"]|$)' public/index.html || {
  echo "Admin controller script was not added to public/index.html"
  exit 1
}

npx wrangler deploy
