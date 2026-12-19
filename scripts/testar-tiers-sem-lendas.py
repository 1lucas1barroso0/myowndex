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
# Exact standard 2d6 contest: defender wins ties; damage is independent of stats.
assert abs(float(m['contest_probability'](100,100)) - 576/1296)<1e-12
assert float(m['contest_probability'](200,80))==1.
assert float(m['contest_probability'](80,200))>0.
assert float(m['contest_probability'](0,240))==0.
assert float(m['contest_probability'](0,220))==0.
assert float(m['contest_probability'](0,210))>0.
assert m['rpg_attr'](105)==10 and m['rpg_attr'](106)==11
f=m['expected_direct']
assert np.isclose(f(100,1,1,1,20,.5,True),.25)
assert np.isclose(f(100,1,0,1,20,1,True),0)
assert np.isclose(f(200,1,1,1,20,1,True),.975)
assert np.isclose(f(200,1,1,1,20,1,False),1)
print(f"{checked} legal route checks and targeted mechanical regression cases passed.")
