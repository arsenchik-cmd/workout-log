#!/bin/bash
# Build an isolated staging copy of one commit (Phase 3B tooling, in the repository since Phase 4C).
# Usage: tools/build-staging.sh <commit> <out-dir>
#        HX_TEST_FB=/path/test-config.json tools/build-staging.sh <commit> <out-dir>
# Staging overlay only, the app code is the commit's own:
#   js/fb-config.js -> window.HX_FB=null (default: cloud sync and sign-in off, no Firebase reads or writes), or, with
#                      HX_TEST_FB, the web config of a separate Firebase TEST project (never the production project;
#                      see docs/PHASE4C_REAL_DEVICE_TESTING.md section 2)
#   version.json    -> commit, sw VERSION, build time, firebase "disabled" or "test:<projectId>"
#   hx-test-fill.html -> staging-only storage test tool (tools/staging/), for device tests D2/D3
#   index.html      -> a fixed "STAGING" label with version and commit (a link to the test tool); noindex; with HX_TEST_FB the CSP frame-src
#                      names the test project's auth domain instead of the production one
set -euo pipefail
C=$1; OUT=$2; REPO=$(cd "$(dirname "$0")/.." && pwd)
rm -rf "$OUT"; mkdir -p "$OUT"
trap 'rc=$?; [ $rc -ne 0 ] && rm -rf "$OUT" && echo "build refused or failed: $OUT removed" >&2; exit $rc' EXIT
git -C "$REPO" archive "$C" | tar -x -C "$OUT"
cp "$REPO/tools/staging/hx-test-fill.html" "$OUT/hx-test-fill.html"
rm -rf "$OUT/tests" "$OUT/docs" "$OUT/.github" "$OUT/tools"
FULL=$(git -C "$REPO" rev-parse "$C"); SHORT=${FULL:0:7}
VER=$(grep -o "VERSION='[^']*'" "$OUT/sw.js" | cut -d"'" -f2)
FB=disabled; AUTHD=""
if [ -n "${HX_TEST_FB:-}" ]; then
  read -r PID AUTHD < <(python3 -I - "$HX_TEST_FB" "$REPO/js/fb-config.js" <<'PY'
import sys,json,re
c=json.load(open(sys.argv[1]));prod=re.search(r'apiKey:"([^"]+)"',open(sys.argv[2]).read())
assert c.get('projectId') and c['projectId']!='hyperionx','refused: not a separate test project'
assert c.get('apiKey') and (not prod or c['apiKey']!=prod.group(1)),'refused: production API key'
assert re.fullmatch(r'[a-z0-9-]+\.(firebaseapp\.com|web\.app)',c.get('authDomain','')),'authDomain missing or unexpected'
print(c['projectId'],c['authDomain'])
PY
)
  FB="test:$PID"
  python3 -I - "$HX_TEST_FB" "$OUT/js/fb-config.js" <<'PY'
import sys,json
c=json.load(open(sys.argv[1]));keep={k:c[k] for k in ['apiKey','authDomain','projectId','storageBucket','messagingSenderId','appId'] if k in c}
open(sys.argv[2],'w').write('/* STAGING build for the Firebase TEST project (fictional accounts only). Never the production project. */\nwindow.HX_FB='+json.dumps(keep)+';\n')
PY
else
cat > "$OUT/js/fb-config.js" <<JS
/* STAGING build: cloud sync is switched off, so this copy never reads or writes Firebase data. */
window.HX_FB=null;
JS
fi
printf '{"env":"staging","commit":"%s","short":"%s","version":"%s","built":"%s","firebase":"%s"}\n' "$FULL" "$SHORT" "$VER" "$(date -u +%FT%TZ)" "$FB" > "$OUT/version.json"
python3 -I - "$OUT/index.html" "$VER" "$SHORT" "$AUTHD" <<'PY'
import sys,re;p,v,c,ad=sys.argv[1:];s=open(p).read()
s=s.replace('<head>','<head>\n<meta name="robots" content="noindex,nofollow">',1)
if ad:
    n=s.count('https://hyperionx.firebaseapp.com');assert n==1,n;s=s.replace('https://hyperionx.firebaseapp.com','https://'+ad)
label='STAGING · '+v+' · '+c+(' · TEST FIREBASE' if ad else '')
tag=(f'<a id="hx-staging" href="hx-test-fill.html" dir="ltr" style="text-decoration:none;position:fixed;top:calc(env(safe-area-inset-top,0px) + 2px);left:50%;transform:translateX(-50%);z-index:2147483647;'
     f'font:700 10px/1.4 system-ui,sans-serif;letter-spacing:.04em;padding:1px 8px;border-radius:6px;background:#FFB020;color:#0A0A0C">'
     f'{label}</a>\n')
assert s.count('<body>')==1;s=s.replace('<body>','<body>\n'+tag,1);open(p,'w').write(s)
PY
echo "$OUT: staging $VER $SHORT firebase=$FB"
