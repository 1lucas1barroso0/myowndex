"""Generate only the extra records. Base profiles and move indices remain shared."""
import csv,json,re,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
audit=Path(sys.argv[1])
def load(p):return json.loads(p.read_text())
base=load(root/'src/data/sem-lendas.json')
pub=load(audit/'open/open-published.json')
raw=load(audit/'open/open-audit.json')
forms=load(root/'src/data/forms.json')
forms={p['name']:p for p in forms['entries']+forms['defaults']}
cat=load(root/'public/catalog/v1/move.json')['entries']
def key(s):return re.sub('[^a-z0-9]','',s.lower()).replace('visegrip','vicegrip')
move={key(m):m for m in cat}
ability={key(m):m for m in load(root/'public/catalog/v1/ability.json')['entries']}
dictionary=pub['moves'];index={key(m):i for i,m in enumerate(dictionary)}
def indices(ms):
 for m in ms:
  if m not in index:index[m]=len(dictionary);dictionary.append(move[m])
 return [index[m] for m in ms]
resources={int(r['id']):r for r in csv.DictReader(open(audit/'source/pokemon.csv'))}
species={int(r['id']):r['identifier'] for r in csv.DictReader(open(audit/'source/pokemon_species.csv'))}
kinds={'Mega':'mega','Mega Z':'mega-z','Gigantamax':'gmax','Tera':'tera','Stellar':'stellar','Dynamax':'dyna','Z-Move':'z','Primal':'primal','Ultra':'ultra','Terapagos Stellar':'stellar'}
profiles=[];special={}
for p,r in zip(pub['profiles'][len(base['profiles']):],raw['profiles'][len(base['profiles']):],strict=True):
 assert p['id']==r['id']
 d=p['dex'];res=resources[p['pokemonId']];slug=p['form'];f=forms.get(slug,{})
 p.update(species=species[d],formId=f.get('formId'),height=int(res['height'] or 0),weight=int(res['weight'] or 0),abilities=[ability.get(key(a),a.lower().replace(' ','-')) for a in r['abilities']],version=r['kit'][4],evolves=r['evolves'],intrinsic=bool(r['states']),routes=[])
 for kind,ts,stats,a,w,v,ms in r['routes']:
  k=kinds[kind]
  if k=='dyna' and d in (888,889,890):continue
  ids=indices(ms)
  p['routes'].append([k,v,ids])
  if k not in ('mega','mega-z','gmax','primal','ultra'):continue
  candidates=[(j,x['identifier']) for j,x in resources.items() if int(x['species_id'])==d and (('-mega' in x['identifier'] and k in ('mega','mega-z')) or (x['identifier'].endswith('-'+k) and k in ('gmax','primal','ultra')))]
  for j,name in candidates:
   if k=='gmax' and d==892 and ('rapid' in name)!=('rapid' in slug):continue
   if name in special and k!='ultra':continue
   if k=='mega-z' and not name.endswith('-z'):continue
   if k=='mega' and name.endswith('-z'):continue
   special[name]=dict(form=name,pokemonId=j,weight=int(resources[j]['weight'] or 0),stats=stats,types=[t.lower() for t in ts],abilities=[ability.get(key(a),a.lower().replace(' ','-'))],generation=9 if j>=10278 else 8 if k=='gmax' else 6)
   break
 profiles.append(p)
assert len(profiles)==219
extra=dictionary[len(base['moves']):]
types={m:[cat[m]['battleData']['base']['type'].lower(),cat[m]['battleData']['base']['category'].lower()] for m in extra}
(root/'src/data/vale-tudo-catalogo.json').write_text(json.dumps(dict(profiles=profiles,moves=extra,moveTypes=types,battleForms=special),ensure_ascii=False,separators=(',',':'))+'\n')
print(len(profiles),len(extra),list(special))
