"""Conditional builds against a shared field, one opponent per regular representative."""
import runpy,sys,hashlib
from pathlib import Path
engine=runpy.run_path(str(Path(__file__).with_name('revisar-tiers-sem-lendas.py')))
globals().update({k:v for k,v in engine.items() if not k.startswith('__')})
folder=Path(sys.argv[1]); group=sys.argv[2]
def builds(context,equip):
    os.environ['AUDIT_NO_ITEMS']=str(equip)
    window='no' if int(equip) else 'eq'
    return recover_sets(folder/f'{group}-{window}-{context}-sets.json',context)

def opposition(opts,context):
    field=[]
    for raw,o in zip(ELENCO,opts,strict=True):
        seed=int(hashlib.sha256(raw['id'].encode()).hexdigest()[:8],16)
        keys=ranked_keys(raw,o)
        field.append(o[keys[(seed+ROLES.index(context))%len(keys)]])
    return field

def worker(args):
    context,equip=args
    opts=builds(context,equip)
    print(context,equip,'ready',flush=True)
    w=dict(zip(ROLES,[.012,.028,.04,.04]))[context]
    def against(own,field):
        first=press(own,field)
        result=margin(own,field,first,first if own is field else press(field,own),w)
        return unrestricted_matchups(result,context,'with',own,field)
    for mode in ['with']:
        field=opposition(opts,context)
        direct,team,eligible=against(field,field)
        avg=(direct*WEIGHTS).sum(1)
        ordered=np.sort(team)
        def support(v,t,e):
            pct=(np.searchsorted(ordered,t)+np.searchsorted(ordered,t,side='right'))/(2*N)
            return np.minimum(t,np.maximum(0,np.quantile(avg,pct)-v))*e
        opposite=support(avg,team,eligible)
        results={}
        path=folder/f'{group}-256-{mode}.npz'
        with np.load(path) as f: prelim=(np.mean([f[k] for k in f.files],0)*WEIGHTS).sum(1)
        weights=[]
        for intensity in [0,4,8]:
            weights.append(WEIGHTS*np.exp(intensity*prelim))
            weights[-1]/=weights[-1].sum(1,keepdims=True)
        def project(own):
            d,t,e=against(own,field)
            value=np.clip(d+support((d*WEIGHTS).sum(1),t,e)[:,None]-opposite[None,:],-1,1)
            if not np.isfinite(value).all(): raise ValueError((group,context,equip,'nonfinite margin'))
            return np.stack([(value*weight).sum(1) for weight in weights],1)
        for j in range(max(map(len,opts))):
            keys=[list(o)[j] if j<len(o) else 'base' for o in opts]
            own=[o[key] for o,key in zip(opts,keys)]
            scores=project(own)
            for i,key in enumerate(keys):
                if j>=len(opts[i]):continue
                results[ELENCO[i]['id']+':'+key]=scores[i].tolist()
            print(context,equip,mode,j,flush=True)
        (folder/f'{group}-{context}-{equip}-{mode}.json').write_text(json.dumps(results))
if __name__=='__main__':
    import multiprocessing
    with multiprocessing.get_context('fork').Pool(4) as pool:pool.map(worker,[(c,e) for e in [0,1] for c in ROLES])
