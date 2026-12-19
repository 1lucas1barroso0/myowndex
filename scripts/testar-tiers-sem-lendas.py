"""Regression checks for the tactical audit; requires its frozen input JSON."""
import sys
import runpy
from pathlib import Path
from dataclasses import replace
import numpy as np

root=Path(__file__).resolve().parent
if len(sys.argv)!=2:
    raise SystemExit("Usage: python scripts/testar-tiers-sem-lendas.py /path/audit_inputs.json")
source=sys.argv[1]
sys.argv=[str(root/'revisar-tiers-sem-lendas.py'),str(root.parent/'src/data/sem-lendas.json'),'/tmp/unused-tier-output.json',source]
m=runpy.run_path(str(root/'revisar-tiers-sem-lendas.py'),run_name='sem_lendas_audit_test')
raws=m['ELENCO']; profiles=m['BASE']; plan=m['strategic_plan']
by_id={p['id']:i for i,p in enumerate(raws)}

checked=0
for i,(raw,p) in enumerate(zip(raws,profiles)):
    for context in m['ROLES']:
        for ability in raw['abilities']:
            for item in ('','choiceband','assaultvest'):
                opt=replace(p,ability=ability,context=context,item=item)
                v,c,kind,moves=plan(raw,context,opt)
                assert 0<=v<=.8 and 0<=c<=1
                assert len(set(moves))==len(moves)<=4 and set(moves)<=set(p.pool),(raw['id'],moves)
                if item in ('choiceband','assaultvest'):
                    assert all(m['card'](opt,move)[0]!='Status' for move in moves),(raw['id'],item,moves)
                if item=='choiceband': assert len(moves)<=1
                checked+=1

# These are mechanics regression cases, not desired tiers or ranks.
i=by_id['smeargle']; p=replace(profiles[i],ability='Moody',item='focussash',context='dupla',pool=('spore','batonpass','shellsmash','protect'))
v,c,kind,moves=plan(raws[i],'dupla',p)
assert kind=='pass' and 'batonpass' in moves and len(moves)<=4
assert plan(raws[i],'dupla',replace(p,item='assaultvest'))[0]<v
i=by_id['gothitelle']; p=replace(profiles[i],ability='Shadow Tag',context='equipe')
assert plan(raws[i],'equipe',p)[0]>plan(raws[i],'duelo',p)[0]
i=by_id['gengar']; p=replace(profiles[i],pool=('rest','shadowball'),context='equipe',item='')
assert plan(raws[i],'equipe',p)[2]!='sustain'
for key,move in [('basculegion','lastrespects'),('annihilape','ragefist')]:
    i=by_id[key]; p=profiles[i]
    a=dict(m['golpes'](replace(p,context='duelo'),(move,),m['NORMAL']))[move]
    b=dict(m['golpes'](replace(p,context='equipe'),(move,),m['NORMAL']))[move]
    assert np.mean(b)>np.mean(a),(key,move)
assert m['evidence_value'](by_id['gengar'],'with','natDexTier')>m['evidence_value'](by_id['gengar'],'without','natDexTier')
assert not m['clause_gap'](by_id['rotomheat'],'without','tier') # Double Team alone is no pass to elite.
assert m['clause_gap'](by_id['smeargle'],'without','tier')
print(f"{checked} legal route checks and targeted mechanical regression cases passed.")
