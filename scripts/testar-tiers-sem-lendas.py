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

# A historical description cannot stand in for a missing current item effect.
registry = {'20': ['sitrus-berry'], '24': []}
rules = {'gen3': {'effect': 'old'}, 'base': {'effect': 'now'}}
catalog = {'entries': {'sitrus-berry': {'mechanics': rules}}, 'texts': {'old': ['30 HP','30 HP'], 'now': ['25%','25%']}}
assert m['eligible_items'](registry,catalog) == {'20': {'sitrusberry'}, '24': set()}
del catalog['texts']['now']
try:
    m['eligible_items'](registry,catalog)
except ValueError as error:
    assert 'sitrus-berry' in str(error)
else:
    raise AssertionError('Historical item effect accepted as current')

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

# Cross the whole move catalogue with the supported preparation effects.
# Do not pin the order of any species, family or configuration.
def fixture(*moves,**changes):
    available={int(k.split(':')[0]) for k in m['CARTAS']}
    for move in moves:
        available={v for v in available if f'{v}:{move}' in m['CARTAS']}
    version=max(available)
    q=replace(profiles[0],pool=tuple(moves),cards_version=version,
              ability='Prankster',stats=(90,100,100,100,100,80),tipos=('Normal',))
    return replace(q,**changes)

for name,source_stat,defense_stat in (
    ('foulplay','target',0),('bodypress','def',0),('psyshock','spa',0),
    ('shellsidearm','ratio',-1),('terablast','spa',1)
):
    p=fixture(name)
    assert tuple(m['contest_keys'](p,name))==(source_stat,defense_stat)
assert m['contest_keys'](fixture('terablast',tera='Fire'),'terablast')[0]=='higher'
assert m['setup_gain'](fixture('nastyplot','foulplay'),'nastyplot','foulplay')==0
assert m['setup_gain'](fixture('irondefense','bodypress'),'irondefense','bodypress')==2
assert m['setup_gain'](fixture('swordsdance','bodypress'),'swordsdance','bodypress')==0
assert m['setup_gain'](fixture('calmmind','psyshock'),'calmmind','psyshock')==1
assert m['setup_gain'](fixture('nastyplot','falsesurrender'),'nastyplot','falsesurrender')==0
assert m['setup_gain'](fixture('irondefense','storedpower'),'irondefense','storedpower')==2
assert m['setup_gain'](fixture('irondefense','powertrip'),'irondefense','powertrip')==2
assert m['setup_gain'](fixture('nastyplot','psychic',ability='Contrary'),'nastyplot','psychic')==0
assert m['setup_gain'](fixture('nastyplot','psychic',kind='Z-Move',z_move='psychic',
                               z_type='Psychic'),'nastyplot','psychic')==0

examples=0
for move in sorted(m['CONTEST']):
    p=fixture(move)
    if m['card'](p,move)[0]=='Status': continue
    for boost,stages in m['STAGES'].items():
        gain=m['setup_gain'](p,boost,move)
        source,defense=m['contest_keys'](p,move)
        if move in m['FIXED'] or source=='target': assert gain==0,(boost,move)
        if move not in m['SNOWBALL'] and source in ('atk','spa','def'):
            index={'atk':0,'spa':1,'def':3}[source]
            if stages[index]<=0: assert gain<=0,(boost,move)
        examples+=1
print(f'{examples} boost/attack pairs checked.')

# The same set should be selected in any catalogue order, with a real
# positive effect for the credited setup and no spare counter from the pool.
q=fixture('nastyplot','foulplay','darkpulse','taunt','reflect')
resolve=m['prepare_profile']
chosen=resolve(q,'duelo')
assert chosen.plan[2:] == ('setup',('nastyplot','darkpulse')),chosen.plan
assert m['improves_attack'](chosen,*chosen.plan[3])
assert resolve(replace(q,pool=q.pool[::-1]),'duelo').moves==chosen.moves
assert resolve(fixture('nastyplot','foulplay'),'duelo').plan[2]!='setup'
assert resolve(fixture('irondefense','bodypress'),'duelo').plan[2]=='setup'
assert resolve(fixture('nastyplot','psychic',kind='Dynamax'),'duelo').plan[2]!='setup'
assert plan(raws[0],'duelo',replace(q,selected=('darkpulse',)))[1]==0.
for invalid in [
    replace(chosen,selected=q.pool),
    replace(chosen,selected=('darkpulse',)),
    replace(chosen,selected=('notinthepool',)),
    replace(chosen,item='assaultvest'),
    replace(chosen,plan=(.1,0.,'setup',('nastyplot','foulplay'))),
]:
    try: m['validate_profile'](invalid)
    except ValueError: pass
    else: raise AssertionError(('invalid set accepted',invalid))

# Opening-only moves cannot follow a setup, even if both use the same stat.
assert {'fakeout','firstimpression','snore','dreameater'}<=m['BLOCKED_AFTER_SETUP']
for setup,move in [('swordsdance','firstimpression'),('nastyplot','dreameater')]:
    q=fixture(setup,move)
    assert not m['setup_gain'](q,setup,move)
q=fixture('firstimpression')
direct=lambda q,mv: m['golpes'](q,(mv,),m['NORMAL'])[0][1]
assert np.allclose(direct(q,'firstimpression'),direct(replace(q,preparation=(2,0,0,0,0,0)),'firstimpression'))
q=fixture('dreameater')
assert not direct(q,'dreameater').any()
assert direct(fixture('dreameater','hypnosis'),'dreameater').any()
for move in ('burnup','doubleshock','fling','belch','steelroller'):
    if move in m['CONTEST']: assert not m['action_available'](fixture(move),move)
print("Setup sequencing, action requirements and invalid-set rejection passed.")


# Hazards that trigger on entry cannot buy a slot or utility in a true 1×1.
for move in ('spikes','stealthrock','toxicspikes','stickyweb','roar','whirlwind'):
    p=fixture('xscissor',move)
    assert move not in resolve(p,'duelo').moves
    assert move in resolve(p,'equipe').moves
