"""Replay the highest rated format without ordinary items. Keep the selected moves and their marginal coverage."""
from pathlib import Path
import runpy,sys,json,os
from multiprocessing import get_context
m=runpy.run_path(str(Path(__file__).with_name('opcoes-meta.py')))
globals().update({k:v for k,v in m.items() if not k.startswith('__')})
os.environ['AUDIT_NO_ITEMS']='1'
ratings=json.loads(Path(f'src/data/meta-opcoes-{group}.json').read_text())
def replay(context):
    opts=builds(context,1)
    result={}
    for mode,rows in ratings.items():
        field=[o['base'] for o in opts] if mode=='without' else opposition(opts,context)
        target=alvo(field)
        for i,(raw,o) in enumerate(zip(ELENCO,opts)):
            for key,p in o.items():
                uid=raw['id']+':'+key
                if uid not in rows or np.argmax(rows[uid][1:5])!=ROLES.index(context):continue
                parts=golpes(p,p.moves,target)
                best=np.zeros(N);best[i]=1e6
                picked=[]
                for name,row in pick_attacks(parts,len(parts),WEIGHTS[i]):
                    picked.append([name,int((row>best+1e-9).sum())])
                    best=np.maximum(best,row)
                plan=p.plan
                utility=[m for m in p.moves if card(p,m)[0]=='Status' and not p.is_max]
                cited={a for a,_ in picked}|set(utility)|set(plan[3])
                if not cited<=set(p.moves) or len(cited)>4:
                    raise ValueError((uid,context,p.moves,cited))
                result[mode+'|'+uid]=[p.ability,p.tera or p.z_type or '',picked[:2],utility,plan[2],plan[3]]
    return result
with get_context('fork').Pool(4) as pool:
    allrows={k:v for r in pool.map(replay,ROLES) for k,v in r.items()}
assert len(allrows)==sum(map(len,ratings.values()))
(folder/f'{group}-readings.json').write_text(json.dumps(allrows))
