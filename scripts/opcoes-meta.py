"""Conditional builds against a shared field, one opponent per regular representative."""
import runpy,sys,hashlib
from pathlib import Path
engine=runpy.run_path(str(Path(__file__).with_name('revisar-tiers-sem-lendas.py')))
globals().update({k:v for k,v in engine.items() if not k.startswith('__')})
folder=Path(sys.argv[1]); group=sys.argv[2]
def options(i,context):
    raw=ELENCO[i]
    p=best_legal_profile(i,BASE[i],context,'without')
    out={'base':p,'bond':selecionar(i,replace(BASE[i],ability='Battle Bond'),context)}
    for n,r in enumerate(raw['routes']):
        kind=r[0]
        q=row_profile(kind,r[1:],raw['id'],raw['card_versions'][n])
        if kind in ('Mega','Mega Z','Primal','Ultra'):
            out[str(n)]=selecionar(i,replace(q,kind='Mega'),context)
            continue
        q=replace(q,ability=p.ability,context=context,states=p.states,item=p.item)
        if kind=='Terapagos Stellar':
            q=replace(q,ability=r[3],states=())
        if kind in ('Tera','Stellar','Terapagos Stellar','Z-Move'):
            z=kind=='Z-Move'
            if z and required_item(p.key):continue
            choices=sorted({card(q,m)[1] for m in q.pool if card(q,m)[1] in TIPO}) if z else TIPOS if kind=='Tera' else ['Stellar']
            if not choices:continue
            def utility(t):
                power=max((card(q,m)[2]*q.stats[1 if card(q,m)[0]=='Physical' else 3] for m in q.pool if card(q,m)[1]==t),default=0)
                return power/15000-(0 if z or t=='Stellar' else defesa((t,),q.ability,q.item).mean())
            t=max(choices,key=utility)
            q=replace(q,item='',z_type=t) if z else replace(q,tera=t)
        elif kind=='Gigantamax':
            q=replace(q,gmax=True,gmax_type=GMAX_TYPES.get(raw['id'],p.tipos[0]))
        out[str(n)]=prepare_profile(q,context)
    return out

def worker(args):
    context,equip=args
    os.environ['AUDIT_NO_ITEMS']=str(equip)
    for p in ELENCO:p['abilities']=[a for a in p['abilities'] if a!='Battle Bond']
    opts=[options(i,context) for i in range(N)]
    print(context,equip,'ready',flush=True)
    w=dict(zip(ROLES,[.012,.028,.04,.04]))[context]
    def against(own,field):
        first=press(own,field)
        result=margin(own,field,first,first if own is field else press(field,own),w)
        return unrestricted_matchups(result,context,'with',own,field)
    base=[o['base'] for o in opts]
    native=[o['bond'] if p['pokemonName']+'-battle-bond' in recruits else o['base'] for o,p in zip(opts,published)]
    for mode in ['without','with']:
        if mode=='without':
            field=native
        else:
            field=[]
            for raw,o in zip(ELENCO,opts):
                seed=int(hashlib.sha256(raw['id'].encode()).hexdigest()[:8],16)
                keys=list(o)
                field.append(o[keys[(seed+ROLES.index(context))%len(keys)]])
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
            return np.stack([(value*weight).sum(1) for weight in weights],1)
        for j in range(2 if mode=='without' else max(map(len,opts))):
            keys=[list(o)[j] if j<len(o) else 'base' for o in opts]
            own=[o[key] for o,key in zip(opts,keys)]
            if mode=='without' and j==1:
                own=native
            scores=project(own)
            for i,key in enumerate(keys):
                if j>=len(opts[i]) or (mode=='without' and j and native[i] is base[i]):continue
                results[ELENCO[i]['id']+':'+key]=scores[i].tolist()
            print(context,equip,mode,j,flush=True)
        (folder/f'{group}-{context}-{equip}-{mode}.json').write_text(json.dumps(results))
published=json.loads(Path('src/data/sem-lendas.json' if group=='restricted' else folder/'open/open-published.json').read_text())['profiles']
recruits=json.loads(Path('src/data/champions-md-learnsets.json').read_text())['roster']
if __name__=='__main__':
    import multiprocessing
    with multiprocessing.get_context('fork').Pool(4) as pool:pool.map(worker,[(c,e) for e in [0,1] for c in ROLES])
