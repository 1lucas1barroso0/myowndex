"""Extend the pinned Sem Lendas inputs with the excluded evolutionary families.
Usage: python scripts/gerar-meta-aberto.py audit_inputs.json CSV_DIRECTORY OUTPUT_DIRECTORY
"""
import csv,json,re,sys
from collections import defaultdict
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
a=json.load(open(sys.argv[1])); src=Path(sys.argv[2]); out=Path(sys.argv[3]);out.mkdir(exist_ok=True,parents=True)
def rows(n):return csv.DictReader(open(src/(n+'.csv')))
def read(p):return json.load(open(ROOT/p))
def norm(s):return re.sub('[^a-z0-9]','',s.lower()).replace('visegrip','vicegrip')
physical={int(r['id']):r for r in rows('pokemon')}
species={int(r['id']):r for r in rows('pokemon_species')}
names={int(r['pokemon_species_id']):r['name'] for r in rows('pokemon_species_names') if r['local_language_id']=='9'}
types='Normal Fighting Flying Poison Ground Rock Bug Ghost Steel Fire Water Grass Electric Psychic Ice Dragon Dark Fairy'.split()
abilities={int(r['ability_id']):r['name'] for r in rows('ability_names') if r['local_language_id']=='9'}
stats,ts,ab=defaultdict(dict),defaultdict(dict),defaultdict(dict)
for r in rows('pokemon_stats'):stats[int(r['pokemon_id'])][int(r['stat_id'])]=int(r['base_stat'])
for r in rows('pokemon_types'):ts[int(r['pokemon_id'])][int(r['slot'])]=types[int(r['type_id'])-1]
for r in rows('pokemon_abilities'):ab[int(r['pokemon_id'])][int(r['slot'])]=abilities.get(int(r['ability_id']),'')
def vals(obj,i):return [v for _,v in sorted(obj[i].items()) if v]
move_cat=read('public/catalog/v1/move.json')['entries']
moves={int(r['id']):norm(r['identifier']) for r in rows('moves') if r['identifier'] in move_cat and move_cat[r['identifier']].get('battleData',{}).get('base')}
cat={norm(k):v['battleData'] for k,v in move_cat.items() if v.get('battleData',{}).get('base')}
md=read('src/data/champions-md-learnsets.json');patch=read('src/data/champions-patch-1-3-0.json')
pools=defaultdict(set)
exc=set(a['eligibility']['excluded_dex']); resources={i for i,r in physical.items() if int(r['species_id']) in exc}
for r in rows('pokemon_moves'):
    i=int(r['pokemon_id']); m=moves.get(int(r['move_id']));v=int(r['version_group_id'])
    if i in resources and m: pools[i,v].add(m)
for i in resources:
    slug=physical[i]['identifier']; key=md['aliases'].get(slug,slug)
    if key in md['learnsets']:pools[i,32]={norm(m) for m in md['learnsets'][key] if norm(m) in cat}
    for m,owners in patch['learnsets'].items():
        if slug in owners and norm(m) in cat: pools[i,32].add(norm(m))
# Exact move metadata; reuse the same move's utility classification where available.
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
forms=read('src/data/forms.json'); default={f['speciesId']:f for f in forms['defaults']}
cosmetic={'arceus-unknown','kommo-o-totem','magearna-original','zarude-dada','keldeo-resolute','zygarde-10-power-construct','zygarde-50-power-construct'}
# Required plates, memories and drives are distinct type/move configurations.
entries=[f for f in forms['entries'] if f['speciesId'] in exc and f['name'] not in cosmetic]
entries += [default.get(d,{'speciesId':d,'pokemonId':d,'name':species[d]['identifier'],'pokemonName':physical[d]['identifier'],'spriteKey':str(d),'types':[x.lower() for x in vals(ts,d)]}) for d in sorted(exc)]
published=read('src/data/sem-lendas.json'); existing=published['profiles'];dictionary=published['moves']; move_index={norm(m):i for i,m in enumerate(dictionary)}
inverse={norm(m):m for m in move_cat}
new=[]
for f in entries:
    d,i,slug=f['speciesId'],f['pokemonId'],f['name']; rec=physical[i]
    ident=norm(slug); base=species[d]['identifier']
    if f is default.get(d):ident=norm(base)
    t=vals(ts,i);st=vals(stats,i);aa=vals(ab,i) or vals(ab,d)
    if slug.startswith(('arceus-','silvally-')) and slug.rsplit('-',1)[1].title() in types:t=[slug.rsplit('-',1)[1].title()]
    if d==718 and 'Power Construct' not in aa:aa.append('Power Construct')
    if not aa:raise ValueError((slug,'no ability'))
    if i==d and not any(pools[i,v] for v in range(1,33)):raise ValueError((slug,'no moves'))
    v=next((v for v in [32,31,30,25,27,26,24,23,20,22,21,19,18,17,16,15,14,11,10,9,8,7,6,5,4,3,2,1] if pools[i,v]),None)
    if v is None:
        v=next(v for v in [32,31,30,25,24,23,20,19,18,16,14,10,9,8,7,6,5,4,3,2,1] if pools[d,v])
        pool=sorted(pools[d,v])
    else:pool=sorted(pools[i,v])
    for m in pool:card(v,m)
    weight=int(rec['weight'] or 0)/10
    kit=[t,st,aa[0],weight,v,pool]; routes=[];cv=[]
    for kind,version in [('Tera',25),('Stellar',25),('Dynamax',20),('Z-Move',18)]:
        selected=sorted(pools[i,version] or pool)
        for m in selected:card(version,m)
        routes.append([kind,t,st,aa[0],weight,version,selected]);cv.append(version)
    for j,y in physical.items():
        if int(y['species_id'])!=d or not re.search(r'-mega(?:-[xyz])?$',y['identifier']):continue
        mt,ms,ma=vals(ts,j),vals(stats,j),vals(ab,j)
        if not mt or not ms or not ma:continue
        routes.append(['Mega Z' if y['identifier'].endswith('-mega-z') else 'Mega',mt,ms,ma[0],int(y['weight'] or 0)/10,v,pool]);cv.append(v)
    # These are implemented battle transformations, not extra roster members.
    special=[]
    if d==382:special.append(("Primal","kyogre-primal"))
    if d==383:special.append(("Primal","groudon-primal"))
    if slug in ("necrozma-dusk","necrozma-dawn"):special.append(("Ultra","necrozma-ultra"))
    if d==1024:special.append(("Terapagos Stellar","terapagos-stellar"))
    for kind,form_name in special:
        j=next((j for j,y in physical.items() if y["identifier"]==form_name),None)
        if j:
            routes.append([kind,vals(ts,j),vals(stats,j),vals(ab,j)[0],int(physical[j]["weight"] or 0)/10,v,pool]);cv.append(v)
    if d in (809,892):routes.append(['Gigantamax',t,st,aa[0],weight,v,pool]);cv.append(v)
    evolves=any(r['evolves_from_species_id']==str(d) for r in species.values())
    state=[]
    if d==718:
        j=next((j for j,r in physical.items() if r['identifier']=='zygarde-complete'),None)
        if j:state=[vals(ts,j),vals(stats,j),.5,'Power Construct']
    if d==1024:
        j=next(j for j,r in physical.items() if r["identifier"]=="terapagos-terastal")
        state=[vals(ts,j),vals(stats,j),1.0,"Tera Shift"]
    if d==648 and "relicsong" in pool:
        j=next(j for j,r in physical.items() if r["identifier"]=="meloetta-pirouette")
        state=[vals(ts,j),vals(stats,j),.5,"Serene Grace"]
    name=names[d]
    if slug not in (base,default.get(d,{}).get('name')):name+=' ('+slug.removeprefix(base+'-').replace('-',' ').title()+')'
    row=dict(id=ident,dex=d,name=name,score=0,tier='E',base=0,abilities=aa,kit=kit,routes=routes,support=0,eviolite=evolves,evolves=evolves,states=state,card_versions=cv)
    new.append(row)
    for m in pool:
        if m not in move_index:move_index[m]=len(dictionary);dictionary.append(inverse[m])
    existing.append(dict(id=ident,dex=d,name=name,form=slug,pokemonId=i,pokemonName=f['pokemonName'],sprite=f['spriteKey'],types=[x.lower() for x in t],stats=st,moves=sorted(move_index[m] for m in pool)))
a['profiles']+=new
a['eligibility']['excluded_dex']=[];a['eligibility']['excluded_categories']=[];a['eligibility']['excluded_families']=[];a['eligibility']['extra_forms']=len(a['profiles'])-1025
assert len({p['id'] for p in a['profiles']})==len(a['profiles'])
(out/'open-audit.json').write_text(json.dumps(a,ensure_ascii=False,separators=(',',':')))
(out/'open-published.json').write_text(json.dumps(published,ensure_ascii=False,separators=(',',':')))
print(len(a['profiles']),len(new),len(a['cards']))
