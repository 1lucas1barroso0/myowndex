"""Recover selected abilities and move types without repeating matchup matrices."""
import runpy,sys,json,os
from pathlib import Path
from multiprocessing import get_context
m=runpy.run_path(str(Path(__file__).with_name('opcoes-meta.py')))
def recover(args):
 c,e=args
 result={}
 for p,opts in zip(m['ELENCO'],m['builds'](c,e),strict=True):
  for key,q in opts.items():
   typ=q.tera or q.z_type or q.gmax_type
   attacks=[move for move in q.moves if m['card'](q,move)[0]!='Status']
   same=[move for move in attacks if m['card'](q,move)[1]==typ]
   mv=max(same or attacks,key=lambda move:(m['projected_power'](q,move),move),default='')
   result[p['id']+':'+key]=[q.ability,typ,mv]
 return result
with get_context('fork').Pool(3) as pool:
 rows=pool.map(recover,[(c,e) for c in m['ROLES'] for e in (0,1)])
out={k:[list(dict.fromkeys(row[k][i] for row in rows)) for i in range(3)] for k in rows[0]}
(m['folder']/(sys.argv[2]+'-facts.json')).write_text(json.dumps(out))
