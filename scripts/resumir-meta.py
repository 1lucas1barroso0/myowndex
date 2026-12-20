"""Package validated mode rankings and their per-format evidence in roster order."""
from pathlib import Path
import json,sys
import numpy as np
from collections import Counter
root=Path(__file__).resolve().parents[1]
audit=Path(sys.argv[1])
def read(p): return json.loads(p.read_text())
def save(p,d):p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
modes=['without','with']; tiers='SABCDE'
base=read(root/'src/data/sem-lendas.json')['profiles']
opened=read(audit/'open/open-published.json')['profiles']
evidence={};counts={}
for name,group in [('restricted',base),('open',opened)]:
    ranking=read(audit/f'{name}-256.json')
    assert list(ranking)==[p['id'] for p in group]
    evidence[name]={};counts[name]={}
    for mode in modes:
        a=np.load(audit/f'{name}-256-panels-{mode}.npz')
        panels=a['panels']; ranks=a['ranks']
        assert panels.shape==(4,3,len(group))
        assert np.allclose(panels.mean(axis=0).min(axis=0),a['score'])
        counts[name][mode]=dict(Counter(r[mode]['tier'] for r in ranking.values()))
        for i,p in enumerate(group):
            r=ranking[p['id']][mode]
            assert r['score']==round(float(np.clip(70+48*a['score'][i],1,100)),1)
            k=np.argmin(panels[:,:,i].mean(axis=0))
            scores=70+48*panels[:,k,i]
            evidence[name].setdefault(p['id'],{})[mode]=[int(k),*[round(float(n),2) for n in scores],int(ranks[:,i].min()),int(ranks[:,i].max())]
    if name=='restricted':save(root/'src/data/sem-lendas-tiers-mode.json',ranking)
    else:
        profiles=[{**{k:p[k] for k in ('id','name','dex','pokemonId','sprite','types')},**{m:list(ranking[p['id']][m].values()) for m in modes}} for p in group]
        save(root/'src/data/meta-aberto.json',{'version':'2.5.6','profiles':profiles})
save(root/'src/data/meta-desempenho.json',evidence)
print(counts)
