"""Build reproducible tournament inputs from the audited source and the live Dex snapshots."""
from pathlib import Path
from collections import defaultdict
import json, re, hashlib,sys
out=Path(sys.argv[-1]);(out/'open').mkdir(parents=True,exist_ok=True)
def read(p):return json.loads(Path(p).read_text())
def save(p,v): (out/p).write_text(json.dumps(v,ensure_ascii=False,separators=(',',':')))
d=read('src/data/sem-lendas.json');b=read('src/data/vale-tudo-catalogo.json')
def local_inputs():
    # These parameters contain the audited move estimates and intrinsic states.
    # Species attributes, learnsets and eligible actions come from the app.
    seed=read(Path(__file__).with_name('parametros-meta.json'))
    forms=read('src/data/sem-lendas-battle-forms.json')
    def name(slug):return seed['abilityNames'].get(slug,slug.replace('-',' ').title())
    def moves(indices):
        return sorted(d['moves'][i].replace('-','').replace('vicegrip','visegrip') for i in indices)
    entries=[]
    kinds={'mega':'Mega','mega-z':'Mega Z','gmax':'Gigantamax','dyna':'Dynamax','tera':'Tera','stellar':'Stellar','z':'Z-Move'}
    for q in d['profiles']:
        key=q['id']; version=q['version']
        abilities=list(map(name,q['abilities']))
        ability=seed['defaultAbilities'].get(key,abilities[0])
        if ability not in abilities: raise ValueError((key,ability,'neutral roster'))
        base=[[t.title() for t in q['types']],q['stats'],ability,seed['mass'].get(key,q['weight']/10)]
        routes=[];versions=[]
        for i,(kind,v,ids) in enumerate(q['routes']):
            body=base;cv=version
            if kind in ('mega','mega-z'):
                slug,a=seed['forms'][key+':'+str(i)]
                form=forms[slug]
                if form['abilities'] and a not in map(name,form['abilities']):
                    raise ValueError((slug,a,'form ability'))
                body=[[t.title() for t in form['types']],form['stats'],a,form['weight']/10]
                cv=seed['moveVersions'].get(slug,version)
            routes.append([kinds[kind],*body,v,moves(ids)])
            versions.append(cv)
        entries.append(dict(id=key,dex=q['dex'],name=q['name'],abilities=abilities,
                            kit=[*base,version,moves(q['moves'])],evolves=q['evolves'],
                            states=seed['states'].get(key,[]),routes=routes,card_versions=versions))
    chart={t.title():[[v.title() for v in lane] for lane in row] for t,row in d['chart'].items()}
    return dict(profiles=entries,cards=seed['cards'],mechanics=seed['mechanics'],chart=chart,
                eligibility=d['excluded'],versions=d['versions'])

if len(sys.argv)==3:
    if hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest()!=d['auditSha256']:
        raise ValueError('Invalid audit source')
    a=read(sys.argv[1])
else:
    a=local_inputs()
md=read('src/data/champions-md-learnsets.json');patch=read('src/data/champions-patch-1-3-0.json')
def norm(s):return re.sub('[^a-z0-9]','',s.lower()).replace('visegrip','vicegrip')
for p,q in zip(a['profiles'],d['profiles'],strict=True):
 assert p['id']==q['id'] and p['kit'][1]==q['stats']
 assert set(map(norm,p['abilities']))==set(map(norm,q['abilities'])),p['id']
 if q['pokemonName']+'-battle-bond' in md['roster']:p['abilities'].append('Battle Bond')
save('restricted-input.json',a)
d['moves']+=b['moves'];d['profiles']+=b['profiles']
save('open/open-published.json',d)
cat={norm(k):v['battleData'] for k,v in read('public/catalog/v1/move.json')['entries'].items() if v.get('battleData',{}).get('base')}
reference=defaultdict(dict)
for k,c in a['cards'].items():
    v,m=k.split(':');reference[m][int(v)]=c
def card(v,m):
    key=f'{v}:{m}'
    if key in a['cards']:return
    meta=cat[m];base=dict(meta['base']); gen=a['versions'][str(v)]['generation']
    for g in range(8,gen-1,-1):base.update(meta.get(f'gen{g}',{}))
    if v==32:base.update(meta.get('champions',{}));base.update(patch['moves'].get(next((k for k in patch['moves'] if norm(k)==m),''),{}))
    c=reference[m].get(v) or (reference[m][max(reference[m])] if reference[m] else None)
    typ,kind=base.get('type','Normal'),base.get('category','Status')
    power=base.get('basePower') or 0; accuracy=base.get('accuracy',100)
    if accuracy is True or accuracy is None:accuracy=100
    if not power and kind!='Status' and c:power=c[2]
    q,role=(c[3],c[4]) if c else (0,'pressão' if kind!='Status' else 'utilidade')
    a['cards'][key]=[kind,typ,power*(accuracy/100)**.5,q,role,base.get('priority',0)]
    a['mechanics'].setdefault(m,[])
def pool(v,idx):
 ms=sorted(norm(d['moves'][i]) for i in idx)
 for m in ms:card(v,m)
 return ms
def title(x):return x.replace('-',' ').title()
def types(p):return list(map(title,p['types']))
def kit(p,v,idx):return [types(p),p['stats'],title(p['abilities'][0]),p['weight']/10,v,pool(v,idx)]
for q in b['profiles']:
 routes=[]; cv=[]; slug=q['form'];dex=q['dex']; state=[]
 candidates=[key for key in b['battleForms'] if key.startswith(slug+'-mega') and not key.endswith('-z')]
 for i,(k,v,idx) in enumerate(q['routes']):
  form=q
  kind={'mega':'Mega','mega-z':'Mega Z','ultra':'Ultra','primal':'Primal','gmax':'Gigantamax','dyna':'Dynamax','tera':'Tera','stellar':'Stellar','z':'Z-Move'}[k]
  if k in ('mega','mega-z','ultra','primal'):
   key=candidates.pop(0) if k=='mega' else 'necrozma-ultra' if k=='ultra' else slug+'-'+k
   form=b['battleForms'][key]
  if k=='stellar' and i>1:
   form=dict(q,stats=[160,105,110,130,110,85],weight=770,abilities=['teraform-zero']);kind='Terapagos Stellar'
  routes.append([kind,*kit(form,v,idx)]);cv.append(v)
 if dex==718:state=[['Dragon','Ground'],[216,100,121,91,95,85],.5,'Power Construct']
 if dex==1024:state=[['Normal'],[95,95,110,105,110,85],1.,'Tera Shift']
 if dex==648 and q['intrinsic']:state=[['Normal','Fighting'],[100,128,90,77,77,128],.5,'Serene Grace']
 a['profiles'].append(dict(id=q['id'],dex=dex,name=q['name'],score=0,tier='E',base=0,abilities=list(map(title,q['abilities'])),kit=kit(q,q['version'],q['moves']),routes=routes,support=0,eviolite=q['evolves'],evolves=q['evolves'],states=state,card_versions=cv))
a['eligibility'].update(excluded_dex=[],excluded_categories=[],excluded_families=[],extra_forms=len(a['profiles'])-1025)
save('open-input.json',a)
