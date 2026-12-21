"""Replay the highest rated format without ordinary items. Keep the selected moves and their marginal coverage."""
from pathlib import Path
import runpy,sys,json,os,hashlib
from multiprocessing import get_context
m=runpy.run_path(str(Path(__file__).with_name('opcoes-meta.py')))
globals().update({k:v for k,v in m.items() if not k.startswith('__')})
os.environ['AUDIT_NO_ITEMS']='1'
for p in ELENCO:p['abilities']=[a for a in p['abilities'] if a!='Battle Bond']
ratings=json.loads(Path(f'src/data/meta-opcoes-{group}.json').read_text())
def replay(context):
    opts=[options(i,context) for i in range(N)]
    result={}
    for mode,rows in ratings.items():
        field=[]
        for raw,o in zip(ELENCO,opts):
            seed=int(hashlib.sha256(raw['id'].encode()).hexdigest()[:8],16)
            field.append(o['base' if mode=='without' else ranked_keys(raw,o)[(seed+ROLES.index(context))%len(ranked_keys(raw,o))]])
        target=alvo(field)
        for i,(raw,o) in enumerate(zip(ELENCO,opts)):
            for key,p in o.items():
                uid=raw['id']+':'+key
                if uid not in rows or np.argmax(rows[uid][1:5])!=ROLES.index(context):continue
                parts=golpes(p,p.pool,target)
                best=np.zeros(N);best[i]=1e6
                picked=[]
                for _ in range(min(4-p.utility_slots,len(parts))):
                    gains=[np.maximum(row-best,0)@WEIGHTS[i] for _,row in parts]
                    j=int(np.argmax(gains))
                    if gains[j]<=1e-10:break
                    name,row=parts[j]
                    picked.append([name,int((row>best+1e-9).sum())])
                    best=np.maximum(best,row)
                if parts:assert np.allclose(np.delete(best,i),np.delete(limited_pressure(parts,4-p.utility_slots,WEIGHTS[i]),i))
                plan=strategic_plan(raw,context,p)
                result[mode+'|'+uid]=[p.ability,p.tera or p.z_type or '',picked[:2],[x[1][1] for x in utility_roles(p,context)],plan[2],plan[3]]
    return result
with get_context('fork').Pool(4) as pool:
    allrows={k:v for r in pool.map(replay,ROLES) for k,v in r.items()}
assert len(allrows)==sum(map(len,ratings.values()))
(folder/f'{group}-readings.json').write_text(json.dumps(allrows))
