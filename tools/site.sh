#!/bin/sh
# Builds the website from two copies of the game: tools/site.sh <main folder> <next folder, or -> <new folder for the site>
# main is the live game, at the top. next is the version being tried out, under next/, marked so that nobody mixes them up.
set -eu
main=$1 next=$2 out=$3
[ ! -e "$out" ] || { echo "$out is already there"; exit 1; }
copy() { mkdir -p "$2"; (cd "$1" && tar cf - --exclude=./.git --exclude=./.github --exclude=./test --exclude=./tools .) | (cd "$2" && tar xf -); }
copy "$main" "$out"
[ "$next" = - ] || [ ! -f "$next/index.html" ] && exit 0
copy "$next" "$out/next"
python3 - "$out/next" <<'P'
import json, sys, pathlib
d = pathlib.Path(sys.argv[1])
mark = '''<b id="try">Test version</b><style>#try{position:fixed;right:max(8px,env(safe-area-inset-right));top:max(8px,env(safe-area-inset-top));z-index:50;padding:3px 8px;border-radius:4px;background:#ffd23f;color:#071a3a;font:600 13px/20px system-ui,sans-serif;pointer-events:none}body:not([data-state=menu]) #try{display:none}</style>'''
# the front page and every mountain's, each with a home screen icon of its own
for p in [d / 'index.html', *sorted(d.glob('*/index.html'))]:
    s = p.read_text(); m = p.with_name('manifest.webmanifest'); app = 'app-title" content="'
    assert s.count('</body>') == 1 and s.count('<title>') == 1 and s.count(app) == 1, p
    p.write_text(s.replace('</body>', mark + '</body>').replace('<title>', '<meta name="robots" content="noindex"><title>Test: ').replace(app, app + 'Test '))
    j = json.loads(m.read_text()); j.update(name='Test: ' + j['name'], short_name='Test ' + j['short_name'])
    if 'id' in j: j['id'] = './next/'
    m.write_text(json.dumps(j, indent=2, ensure_ascii=False))
P
