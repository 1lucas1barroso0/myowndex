"""Recover selected abilities and move types without repeating matchup matrices."""
import runpy,sys,json,os
from pathlib import Path
from multiprocessing import get_context
m=runpy.run_path(str(Path(__file__).with_name('opcoes-meta.py')))
for p in m['ELENCO']:p['abilities']=[a for a in p['abilities'] if a!='Battle Bond']
def recover(args):
 c,e=args
 os.environ['AUDIT_NO_ITEMS']=str(e)
 result={}
 for i,p in enumerate(m['ELENCO']):
  for key,q in m['options'](i,c).items():
   typ=q.tera or q.z_type or q.gmax_type
   cards=[(move,m['card'](q,move)) for move in q.pool]
   def merit(pair):
    name,(cat,t,bp,util,_,_)=pair
    if cat=='Status':return util
    return bp*q.stats[1 if cat=='Physical' else 3]/100*(1.5 if t in q.tipos else 1)
   same=[card for card in cards if card[1][1]==typ and card[1][0]!='Status']
   mv=max(same or cards,key=merit,default=('',None))[0]
   result[p['id']+':'+key]=[q.ability,typ,mv]
 return result
with get_context('fork').Pool(3) as pool:
 rows=pool.map(recover,[(c,e) for c in m['ROLES'] for e in (0,1)])
out={k:[list(dict.fromkeys(row[k][i] for row in rows)) for i in range(3)] for k in rows[0]}
(m['folder']/(sys.argv[2]+'-facts.json')).write_text(json.dumps(out))
