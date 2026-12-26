"""Store move indices, not duplicated display names. No score is changed."""
import base64,gzip,json,sys
from pathlib import Path
def read(p):return json.loads(Path(p).read_text())
d=read('src/data/sem-lendas.json');b=read('src/data/vale-tudo-catalogo.json')
moves=d['moves']+b['moves']
def norm(s):return s.replace('-','').replace('visegrip','vicegrip')
idx={norm(m):i for i,m in enumerate(moves)}
def pack(row):
    a,t,attacks,support,plan,required,selected,z_move=row
    return [a,t,[[idx[norm(m)],v] for m,v in attacks],[idx[norm(m)] for m in support],plan,[idx[norm(m)] for m in required],[idx[norm(m)] for m in selected],idx[norm(z_move)] if z_move else None]
for group in ['restricted','open']:
    data=read(Path(sys.argv[1])/f'{group}-readings.json')
    options=read(f'src/data/meta-opcoes-{group}.json')
    out={}
    for mode,entries in options.items():
        for k in entries:
            key=mode+'|'+k
            formats=[pack(row) for row in data[key]]
            best=max(range(4),key=lambda i:entries[k][i+1])
            out[key]=formats[best][:6]+[formats]
    packed=json.dumps(out,separators=(',',':')).encode()
    payload=base64.b64encode(gzip.compress(packed,mtime=0)).decode('ascii')
    Path(f'src/data/meta-leituras-{group}.json').write_text(json.dumps(payload)+'\n')
