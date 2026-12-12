#!/usr/bin/env python3
"""Extract literal move metadata, never execute upstream battle callbacks.
Usage: python scripts/gerar-referencia-atual.py /path/to/pokemon-showdown
"""
import json, re, sys, subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[1]
up=Path(sys.argv[1])
def entries(file):
    return {m[1].strip('"'): m[2] for m in re.finditer(r'^\t("?\w+"?): \{\n(.*?)^\t\},?$',file.read_text(),re.M|re.S)}
def literal(body,field):
    m=re.search(r'^\t\t'+field+r': (\d+|true|false|"[^"]+"),',body,re.M)
    return json.loads(m[1]) if m else None
def flags(body):
    m=re.search(r'^\t\tflags: \{(.*?)\}',body,re.S|re.M)
    return sorted(re.findall(r'(\w+): 1',m[1])) if m else None
base=entries(up/'data/moves.ts')
mod=entries(up/'data/mods/champions/moves.ts')
cat=json.loads((root/'public/catalog/v1/move.json').read_text())['entries']
patch=json.loads((root/'src/data/champions-patch-1-3-0.json').read_text())['moves']
known=json.loads((root/'src/data/champions-move-overrides.json').read_text())['moves']
byid={re.sub('[^a-z0-9]','',name):name for name in cat}
moves={}
for key,body in base.items():
    name=byid.get(key)
    if not name: continue
    override=mod.get(key,'')
    data={'flags':flags(override) if flags(override) is not None else flags(body) or []}
    pp=literal(override,'pp') or known.get(name,{}).get('pp') or literal(body,'pp')
    # Champions stores fixed, boosted PP values. The simulator instead stores
    # base PP and applies the cap/boost in its Pokémon constructor.
    if pp and pp>=5 and not re.search(r'^\t\t(?:isZ|isMax):',body,re.M) and literal(body,'num') and literal(body,'num')>0:
        data['pp']=min(20, (pp//5+1)*4)
    if 'pp' in patch.get(name,{}): data['pp']=patch[name]['pp']
    for field in ('basePower','accuracy','priority','type','category','target'):
        value=literal(override,field)
        if value is not None: data[field]=value
    moves[name]=data
commit=subprocess.check_output(['git','-C',str(up),'rev-parse','HEAD'],text=True).strip()
out={'source':{'commit':commit,'moves':f'https://github.com/smogon/pokemon-showdown/blob/{commit}/data/mods/champions/moves.ts','pp':'https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9mon_Champions','officialPatch':'https://www.nintendo.com/en-gb/Support/Purchases-Subscriptions/Games/How-to-Update-Pokemon-Champions-3079895.html'},'moves':moves}
(root/'src/data/current-battle-reference.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
print(len(moves),'moves;',sum('pp' in x for x in moves.values()),'PP; flags',sum(bool(x['flags']) for x in moves.values()))
