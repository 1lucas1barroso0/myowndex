"""Check compiled teams, model outputs and published ratings against one another."""
import json
import runpy
import sys
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
from dataclasses import replace

import base64
import gzip
import numpy as np

folder,group=Path(sys.argv[1]),sys.argv[2]
sys.argv=[str(Path(__file__).with_name('opcoes-meta.py')),str(folder),group,str(folder/f'{group}-input.json')]
m=runpy.run_path(sys.argv[0])
roster=m['ELENCO']
contexts=m['ROLES']
def read(path):
    return json.loads(Path(path).read_text())

data=Path('src/data')
options=read(data/f'meta-opcoes-{group}.json')
proof=json.loads(gzip.decompress(base64.b64decode(read(data/f'meta-leituras-{group}.json'))))
catalog=read(data/'sem-lendas.json')['moves']+read(data/'vale-tudo-catalogo.json')['moves']
def norm(move):
    return move.replace('-','').replace('visegrip','vicegrip')

def require(condition,*reason):
    if not condition: raise ValueError((group,*reason))

def check_window(context):
    count=0
    for equip in (0,1):
        rows=m['builds'](context,equip)
        field=m['opposition'](rows,context)
        for raw,profiles,opponent in zip(roster,rows,field,strict=True):
            prefix=raw['id']+':'
            require(opponent.ability!='Battle Bond' or m['native_bond'](raw),prefix,'custom opponent')
            for key,p in profiles.items():
                uid=prefix+key
                count+=1
                allowed=raw['kit'][-1] if key in ('base','bond') else raw['routes'][int(key)][-1]
                require(set(p.pool)==set(allowed) and 1<=len(p.moves)<=4,context,uid,'repertoire')
                require(not equip or not p.item,context,uid,'equipment')
                if key!='bond':
                    legal=(raw['abilities'] if p.kind not in ('Mega','Mega Z','Primal','Ultra','Terapagos Stellar')
                           else [raw['routes'][int(key)][3]])
                    require(p.ability in legal and p.ability!='Battle Bond',context,uid,p.ability)
                if context=='duelo' and not p.is_max:
                    require(not (set(p.moves) - {p.z_move}) & m['DUEL_ENTRY_ONLY'],uid,'entry-only move in a duel')
                expected=m['strategic_plan'](raw,context,replace(p,plan=()))
                require(expected==p.plan,context,uid,'different tactical plan')
                require(all(m['action_available'](p,move) for move in p.plan[3]),context,uid,'unavailable action')
                if not equip: continue
                for mode in ('without','with') if key=='base' else ('with',):
                    rating=options[mode][uid]
                    record=proof[mode+'|'+uid]
                    require(len(record[6])==4 and record[:6]==record[6][int(np.argmax(rating[1:5]))][:6],uid,'format coverage')
                    a,element,attacks,status,plan,required,selected,z_move=record[6][contexts.index(context)]
                    require([norm(catalog[i]) for i in selected]==[norm(move) for move in p.moves],context,uid,'complete build')
                    require((norm(catalog[z_move]) if z_move is not None else '')==norm(p.z_move),context,uid,'Z-Move source')
                    cited={norm(catalog[i]) for i in status+required+[n for n,_ in attacks]}
                    require(cited<={norm(move) for move in p.moves},context,uid,'text outside set')
                    require(a==p.ability and element==(p.tera or p.z_type or '') and plan==p.plan[2]
                            and [norm(catalog[i]) for i in required]==[norm(move) for move in p.plan[3]],
                            context,uid,'inconsistent evidence')
    return count

def check_score(uid,row,scores):
    best=scores[:,np.argmin(scores.mean(axis=0))]
    exact=float(best.mean())
    require(np.all(np.isfinite(best)) and abs(row[6]-exact)<1e-7,uid,'order')
    require(row[0]==round(float(np.clip(exact,1,100)),1) and
            np.allclose(row[1:5],best,rtol=0,atol=.005001),uid,'display')

def verify():
    require(len(proof)==sum(map(len,options.values())),'coverage')
    with ProcessPoolExecutor(max_workers=4) as pool:
        checked=sum(pool.map(check_window,contexts))
    print(group,checked,'validated sets',flush=True)
    aggregate=read(folder/f'{group}-256.json')
    labels=read(data/'sem-lendas-tiers-mode.json') if group=='restricted' else {
        p['id']:{mode:dict(zip(('score','tier'),p[mode])) for mode in options}
        for p in read(data/'meta-aberto.json')['profiles']}
    require(aggregate==labels,'aggregate publication')
    for mode in options:
        with np.load(folder/f'{group}-256-panels-{mode}.npz') as z:
            panels=z['panels']
        for i,p in enumerate(roster):
            k=p['id']
            v=70+48*panels[:,:,i]
            label=labels[k][mode]
            require(label['tier']==m['label'](label['score']) and
                    abs(label['score']-np.clip(v.mean(0).min(),1,100))<.050001,k,mode,'tier')
            if mode=='without': check_score(k,options[mode][k+':base'],v)
    raw=[read(folder/f'{group}-{c}-{e}-with.json') for c in contexts for e in (0,1)]
    keys=list(options['with'])
    require(all(set(record)==set(keys) for record in raw),'missing option')
    values=np.asarray([[record[k] for k in keys] for record in raw]).reshape(4,2,len(keys),3).mean(1)
    by_id={p['id']:[] for p in roster}
    for i,key in enumerate(keys):
        species,variant=key.split(':')
        if variant!='bond' or m['native_bond'](roster[m['INDEX'][species]]):
            by_id[species].append(i)
    center=np.mean([values[:,indices,:].mean(axis=1) for indices in by_id.values()],axis=0)
    for i,key in enumerate(keys):
        check_score(key,options['with'][key],70+48*(values[:,i]-center))
    print(group,len(options['without']),sum(map(len,by_id.values())),'ranked options',flush=True)

if __name__=='__main__': verify()
