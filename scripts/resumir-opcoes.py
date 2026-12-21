"""Convert conditional results into compact ratings and per-format evidence."""
from pathlib import Path
import json,sys
import numpy as np
folder=Path(sys.argv[1])
def read(path):return json.loads(path.read_text())
def row(chosen,facts):
    exact=float(chosen.mean())
    if not np.isfinite(chosen).all(): raise ValueError('Non-finite score')
    # A tiny, unrounded ordering key prevents Pokédex order from deciding
    # a display tie. Tier boundaries still use the displayed one-decimal score.
    return [round(float(np.clip(exact,1,100)),1),*[round(float(x),2) for x in chosen],facts,round(exact,8)]
data={}
for group in ['restricted','open']:
    data[group]={}
    facts=read(folder/f'{group}-facts.json')
    profiles=read(folder/f'{group}-input.json')['profiles']
    native={p["id"]+":bond" for p in profiles if "Battle Bond" in p["abilities"]}
    for mode in ['without','with']:
        if mode=="without":
            panels=np.load(folder/f'{group}-256-panels-without.npz')['panels']
            out={}
            for i,p in enumerate(profiles):
                key=p['id']+':base'
                v=panels[:,:,i]
                chosen=70+48*v[:,v.mean(0).argmin()]
                out[key]=row(chosen,facts[key])
            data[group][mode]=out
            continue
        rows=[read(folder/f'{group}-{context}-{equip}-{mode}.json') for context in ('duelo','dupla','grupo','equipe') for equip in (0,1)]
        keys=list(rows[0])
        assert all(list(r)==keys for r in rows)
        values=np.asarray([list(r.values()) for r in rows]).reshape(4,2,len(keys),3).mean(1)
        # Each regular representative supplies one mean, regardless of build count.
        groups={}
        for i,k in enumerate(keys):
            if k.endswith(':bond') and k not in native: continue
            groups.setdefault(k.split(':')[0],[]).append(i)
        if set(groups)!={p['id'] for p in profiles}: raise ValueError('Missing representative')
        center=np.mean([values[:,indices,:].mean(1) for indices in groups.values()],axis=0)[:,None,:]
        values=70+48*(values-center)
        assert np.isfinite(values).all()
        out={}
        for i,key in enumerate(keys):
            v=values[:,i,:]
            chosen=v[:,v.mean(0).argmin()]
            out[key]=row(chosen,facts[key])
        assert all(p['id']+':base' in out for p in profiles)
        data[group][mode]=out
        print(group,mode,len(keys))
for key,results in data.items():
    Path(f'src/data/meta-opcoes-{key}.json').write_text(json.dumps(results,separators=(',',':'))+'\n')
