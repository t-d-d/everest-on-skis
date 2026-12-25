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
d = pathlib.Path(sys.argv[1]); p = d / 'index.html'; s = p.read_text()
mark = '''<b id="try">Test version</b><style>#try{position:fixed;right:max(8px,env(safe-area-inset-right));top:max(8px,env(safe-area-inset-top));z-index:50;padding:3px 8px;border-radius:4px;background:#071a3a;color:#fff;font-size:13px;line-height:20px;pointer-events:none}body:not([data-state=menu]) #try{display:none}</style>'''
assert s.count('</body>') == 1 and s.count('<title>') == 1
p.write_text(s.replace('</body>', mark + '</body>').replace('<title>', '<meta name="robots" content="noindex"><title>Test: ').replace('app-title" content="Everest"', 'app-title" content="Everest test"'))
p = d / 'manifest.webmanifest'; m = json.loads(p.read_text()); m.update(name='Everest test version', short_name='Everest test', id='./next/'); p.write_text(json.dumps(m, indent=2)) # its own home screen icon
P
