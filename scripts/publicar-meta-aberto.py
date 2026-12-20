"""Package the two independent audit results; never reuse ranks across rosters."""
import json,sys,re
from collections import Counter
from pathlib import Path
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
AUDIT=Path(sys.argv[1])
def read(p):return json.loads(Path(p).read_text())
def dump(p,obj):Path(p).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n')
restricted=read(AUDIT/'restricted-final.json');opened=read(AUDIT/'open-final.json')
base=read(ROOT/'src/data/sem-lendas.json')['profiles']; roster=read(AUDIT/'open/open-published.json')['profiles']
assert set(restricted)=={p['id'] for p in base} and set(opened)=={p['id'] for p in roster}
assert set(restricted)<set(opened) and set(p['dex'] for p in roster)==set(range(1,1026))
modes=('without','with');tiers='SABCDE';labels=('Sem gimmicks','Com gimmicks')
def bucket(score):return next(t for t,c in zip(tiers,(90,80,70,54,43,0)) if score>=c)
for ranks in (restricted,opened):
    for rr in ranks.values():
        for mode in modes:assert rr[mode]['tier']==bucket(rr[mode]['score'])
def rows(p,ranking):
    return dict(id=p['id'],dex=p['dex'],name=p['name'],pokemonId=p['pokemonId'],sprite=p['sprite'],types=p['types'],**{m:[ranking[p['id']][m]['score'],ranking[p['id']][m]['tier']] for m in modes})
dump(ROOT/'src/data/sem-lendas-tiers-mode.json',restricted)
dump(ROOT/'src/data/meta-aberto.json',dict(version='2.5.2',profiles=[rows(p,opened) for p in roster]))
def ordered(group,ranks,mode):return sorted(group,key=lambda p:(-ranks[p['id']][mode]['score'],p['dex'],p['name']))
def table(group,ranks,mode):
    return '| Posição | Pokémon | Nota | Tier |\n|---:|---|---:|---|\n'+'\n'.join(f"| {i} | {p['name']} | "+format(ranks[p['id']][mode]['score'],'.1f').replace('.',',')+f" | {ranks[p['id']][mode]['tier']} |" for i,p in enumerate(ordered(group,ranks,mode),1))+'\n'
def counts(group,ranks):
    return {m:dict(Counter(ranks[p['id']][m]['tier'] for p in group)) for m in modes}
def summary(group,ranks):
    c=counts(group,ranks)
    return '| Tier | Sem gimmicks | Com gimmicks |\n|---|---:|---:|\n'+'\n'.join(f'| {t} | {c["without"].get(t,0)} | {c["with"].get(t,0)} |' for t in tiers)+f'\n| Total | {len(group)} | {len(group)} |\n'
typenames=dict(zip('water normal grass flying bug poison psychic fire rock ground electric ghost dark fighting fairy steel ice dragon'.split(),'Água Normal Planta Voador Inseto Veneno Psíquico Fogo Pedra Terra Elétrico Fantasma Sombrio Lutador Fada Aço Gelo Dragão'.split()))
def typetable(group,ranks,mode):
    out='| Tipo | Total | S | A | B | C | D | E |\n|---|---:|---:|---:|---:|---:|---:|---:|\n'
    for k,n in typenames.items():
        c=Counter(ranks[p['id']][mode]['tier'] for p in group if k in p['types'])
        out+='| '+' | '.join(map(str,[n,sum(c.values()),*[c[t] for t in tiers]]))+' |\n'
    return out
def audit_data(group,ranks,tag):
    result={'counts':counts(group,ranks),'tier_separation':{},'profiles':[]}
    for mode in modes:
        mats=np.load(AUDIT/f'{tag}-final-{mode}.npz')
        labelsarr=np.array([ranks[p['id']][mode]['tier'] for p in group]);pop=[t for t in tiers if np.any(labelsarr==t)]
        result['tier_separation'][mode]={}
        for hi,lo in zip(pop,pop[1:]):
            rows_=np.flatnonzero(labelsarr==hi);cols=np.flatnonzero(labelsarr==lo)
            result['tier_separation'][mode][hi+'/'+lo]={k:round(float(mats[f'arr_{j}'][np.ix_(rows_,cols)].mean()),4) for j,k in enumerate(('duelo','dupla','grupo','equipe'))}
    for p in group:result['profiles'].append([p['id'],*[ranks[p['id']][m] for m in modes]])
    return result
dump(ROOT/'docs/META-2.5.2-auditoria.json',dict(version='2.5.2',restricted=audit_data(base,restricted,'restricted'),open=audit_data(roster,opened,'open')))
new_count=len(roster);extra=new_count-len(base)
doc=ROOT/'docs/META-2.5.2.md'
doc.write_text(f'''# Meta MyOwnDex 2.5.2

## Elencos
O Sem Lendas conserva {len(base)} representantes; o Elenco completo retira apenas as exclusões por categoria e inclui {new_count} representantes de todas as 1.025 espécies. Ambos têm duas modalidades, mesmas regras, mesmos cortes e o mesmo método de avaliação. As configurações temporárias e cosméticas não são novas inscrições. São {extra} representantes adicionais; o total anterior de 1.176 era uma contagem preliminar, não uma lista nominal auditada.

## Críticos
Dois 6 de quem age vencem uma disputa a menos que a oposição alcance o dobro do total completo (dados + atributo). A ação sem checagem não rola 2d6: não pode produzir esse crítico. Golpe que causa dano por declaração pode aproveitar sua chance aumentada de crítico por d100 ou garantia apenas depois de conectar. Nos golpes com disputa, o d100 de crítico não substitui vencer a oposição; imunidade, bloqueio e precisão continuam independentes. +1 = 13%, arredondado de 12,5% para um único d100; +2 = 50%; +3 ou garantia = 100%.

## Sem Lendas
{summary(base,restricted)}
## Elenco completo
{summary(roster,opened)}
## Método e limites
O método de [2.5.1](SEM-LENDAS-2.5.1.md) é aplicado separadamente aos dois elencos. O novo cálculo inclui aumentos de chance e críticos garantidos de golpes, sem usar notas externas. Equipamento permanece contexto. A extensão usa dados PokeAPI no mesmo commit fixado no catálogo, metadata de movimentos do aplicativo e os learnsets e patch Champions do repositório. As transformações de Zacian/Zamazenta não são inscritas como representantes independentes; Eternamax é forma de chefe, não uma inscrição regular. As rotas adicionais têm aproximações de efeito e oportunidade, não constituem uma simulação completa de cada mecânica do jogo. Não comprovam uma ordem universal nem uma taxa de vitória. Há efeitos condicionais, parceiros, capacidades narrativas e combinações de itens e habilidades que o modelo não simula integralmente.

[Indicadores e separação de tiers](META-2.5.2-auditoria.json).
''')
for file in ('Meta_Pokemon.md','Meta_Pokemon_Tiers.md'):
    f=ROOT.parent/'meta-docs'/file;s=f.read_text()
    s=s.replace('**221** | **1.176**','**'+str(extra)+'** | **'+f'{new_count:,}'.replace(',','.')+'**').replace('33 | 61 | 94','33 | '+str(extra-155-5)+' | '+str(33+extra-155-5))
    s=s.replace('Dos 221 banidos, 200 pertencem diretamente às categorias. São 109 lendários, 49 míticos, 11 pseudolendários, 11 Ultra Beasts e 22 Pokémon Paradoxo, descontando Koraidon e Miraidon, presentes em duas categorias. A regra de linha acrescenta 20 espécies e uma forma regional, Sliggoo de Hisui.',f'Dos {extra} representantes adicionais, 155 são espécies numeradas anteriormente excluídas e os demais são formas regulares delas. As linhas evolutivas completas voltam ao elenco aberto.')
    s=s.replace('A versão 2.5.1 estima','A versão 2.5.2 estima').replace('revisão de 19 de dezembro de 2026','revisão de 20 de dezembro de 2026')
    if file.endswith('Tiers.md'):
        s=re.sub(r'\| Tier \| Sem gimmicks \| Com gimmicks \|\n\|---\|---:\|---:\|\n(?:\| [SABCDE] \|[^\n]+\n){6}',summary(base,restricted),s,count=1)
        p=s.index('### Quantidades por tipo e tier');q=s.index('### Combinações de tipos',p)
        s=s[:p]+'### Quantidades por tipo e tier\n\n470 representantes de tipo único; 485 de tipo duplo; 148 tipagens. Cada tipo duplo conta nas duas linhas correspondentes (1.440 presenças).\n\n'+''.join('#### '+l+'\n\n'+typetable(base,restricted,m)+'\n' for m,l in zip(modes,labels))+s[q:]
        p=s.index('### Sem gimmicks',s.index('## Classificação'));q=s.index('## Como a lista foi calculada',p)
        s=s[:p]+''.join('### '+l+'\n\n'+table(base,restricted,m)+'\n' for m,l in zip(modes,labels))+s[q:]
        s+='\n## Elenco completo — classificação independente\n\n'+summary(roster,opened)+'\n'+''.join('### '+l+'\n\n'+typetable(roster,opened,m)+'\n'+table(roster,opened,m)+'\n' for m,l in zip(modes,labels))
    else:s+='\n## Elenco completo (easter egg interno)\n\n'+f'Inclui os {new_count} representantes regulares sem as exclusões de categorias do Sem Lendas. Mantém os mesmos critérios, duas modalidades, cortes e regras. O ranking é recalculado contra o elenco completo; não altera a inscrição no campeonato.\n'
    s+='\nAtualização 2.5.2 — crítico por disputa e crítico de dano são distintos. A ação sem disputa não rola 2d6. +1 = 13% no d100, +2 = 50%, +3 ou garantia = crítico após o golpe conectar. [Auditoria atual](https://github.com/1lucas1barroso0/myowndex/blob/main/docs/META-2.5.2.md).\n'
    f.write_text(s)
print('restricted',counts(base,restricted),'open',counts(roster,opened))
