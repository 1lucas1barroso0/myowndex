"""Recompute the tactical audit from the frozen inputs. Python 3.10+ and NumPy."""
import json
import math
import subprocess
import re
import sys
import os
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, replace
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent
DATA = json.loads((Path(sys.argv[3])).read_text(encoding='utf-8'))
ELENCO = DATA['profiles']
CARTAS = DATA['cards']
TIPOS = tuple(DATA['chart'])
TIPO = {t:i for i,t in enumerate(TIPOS)}
N = len(ELENCO)
INDEX={r["id"]:i for i,r in enumerate(ELENCO)}
# Upper bands require positive average margins: B >= neutral, A >= 10 points, S >= 20.
CORTES = (('S',90),('A',80),('B',70),('C',54),('D',43),('E',0))
# Minimum useful head-to-head gap: approximately half a regular tier step
# on the existing 70 + 48 * margin score scale. Not a win probability.
MIN_TIER_MARGIN = 0.10
ROLES = ('duelo','dupla','grupo','equipe')
WEIGHTS = np.ones((N,N))  # no previous rating or other modality in the opponent weights
np.fill_diagonal(WEIGHTS,0)
WEIGHTS /= WEIGHTS.sum(axis=1,keepdims=True)
assert N>=955 and np.all((WEIGHTS>0).sum(axis=1)==N-1)
rules = DATA['eligibility']
assert {p['dex'] for p in ELENCO} == set(range(1, rules['dex_limit']+1)) - set(rules['excluded_dex'])
assert N == rules['dex_limit'] - len(rules['excluded_dex']) + rules['extra_forms']
assert len({p['id'] for p in ELENCO})==N
IMUNES = {'Levitate':'Ground','Earth Eater':'Ground','Volt Absorb':'Electric','Lightning Rod':'Electric',
          'Motor Drive':'Electric','Water Absorb':'Water','Dry Skin':'Water','Storm Drain':'Water',
          'Sap Sipper':'Grass','Flash Fire':'Fire','Well-Baked Body':'Fire'}
BYPASS = {"Mold Breaker", "Teravolt", "Turboblaze"}
GHOST_BYPASS = {"Scrappy", "Mind's Eye"}
TYPED_ABILITIES = {"Aerilate":"Flying", "Pixilate":"Fairy", "Refrigerate":"Ice",
                   "Galvanize":"Electric", "Dragonize":"Dragon"}
TYPE_WEATHER = {"Drought":"Fire", "Drizzle":"Water", "Sand Stream":"Rock", "Snow Warning":"Ice"}
ALLY_ROLES = {"proteção de equipe","barreira","pivô","redirecionamento","controle de velocidade"}
# One action, in order: Attack, Sp. Atk, Speed, Defense, Sp. Def, other
# positive stages (accuracy/evasion). The last column is relevant to Stored Power.
STAGES = {
    'swordsdance':(2,0,0,0,0,0), 'nastyplot':(0,2,0,0,0,0), 'dragondance':(1,0,1,0,0,0),
    'quiverdance':(0,1,1,0,1,0), 'calmmind':(0,1,0,0,1,0), 'bulkup':(1,0,0,1,0,0),
    'shellsmash':(2,2,2,-1,-1,0), 'agility':(0,0,2,0,0,0), 'coil':(1,0,0,1,0,1),
    'shiftgear':(1,0,2,0,0,0), 'growth':(1,1,0,0,0,0), 'workup':(1,1,0,0,0,0),
    'honeclaws':(1,0,0,0,0,1), 'rockpolish':(0,0,2,0,0,0), 'autotomize':(0,0,2,0,0,0),
    'geomancy':(0,2,2,0,2,0), 'curse':(1,0,-1,1,0,0), 'cosmicpower':(0,0,0,1,1,0),
    'defendorder':(0,0,0,1,1,0), 'stockpile':(0,0,0,1,1,0), 'amnesia':(0,0,0,0,2,0),
    'victorydance':(1,0,1,1,0,0), 'clangoroussoul':(1,1,1,1,1,0), 'noretreat':(1,1,1,1,1,0),
    'tailglow':(0,3,0,0,0,0), 'filletaway':(2,2,2,0,0,0), 'bellydrum':(6,0,0,0,0,0),
    'cottonguard':(0,0,0,3,0,0), 'minimize':(0,0,0,0,0,2), 'doubleteam':(0,0,0,0,0,1),
    'acupressure':(0,0,0,0,0,2), 'howl':(1,0,0,0,0,0),
    **dict.fromkeys(('irondefense','acidarmor','shelter','barrier'), (0,0,0,2,0,0)),
    **dict.fromkeys(('harden','withdraw','defensecurl'),(0,0,0,1,0,0)),
}
SETUP_MOVES=frozenset(STAGES)
LOCKED={'choiceband','choicespecs','choicescarf'}
NO_STATUS=LOCKED|{'assaultvest'}
SNOWBALL={'storedpower','powertrip'}
FIXED={'nightshade','seismictoss','dragonrage','sonicboom','superfang','ruination','naturesmadness',
       'finalgambit','endeavor','metalburst','counter','mirrorcoat','comeuppance','bide','psywave',
       'fissure','guillotine','horndrill','sheercold'}
ZERO=(0.,)*6
FIELD_TYPES = {"soak":"Water","magicpowder":"Psychic","forestscurse":"+Grass","trickortreat":"+Ghost"}
# Relevant item and ability effects represented in the tactical model.
TYPE_BOOST_ITEMS=dict(zip(
    "silkscarf blackbelt sharpbeak poisonbarb softsand hardstone silverpowder spelltag metalcoat charcoal mysticwater miracleseed magnet twistedspoon nevermeltice dragonfang blackglasses pixieplate".split(),
    "Normal Fighting Flying Poison Ground Rock Bug Ghost Steel Fire Water Grass Electric Psychic Ice Dragon Dark Fairy".split()))
ITEMS = ("leftovers","lifeorb","choiceband","choicespecs","choicescarf","assaultvest",
         "eviolite","focussash","airballoon","heavydutyboots","lightball","thickclub",
         "sitrusberry","chestoberry","flameorb","toxicorb","expertbelt","powerherb","safetygoggles","mentalherb","rockyhelmet","lightclay",
         "blacksludge","lumberry","covertcloak","muscleband","wiseglasses","widelens",
         "weaknesspolicy","loadeddice","shellbell","whiteherb","mirrorherb",*TYPE_BOOST_ITEMS)
GMAX_TYPES=dict(zip(
    "venusaur charizard blastoise butterfree pikachu meowth machamp gengar kingler lapras eevee snorlax garbodor rillaboom cinderace inteleon corviknight orbeetle drednaw coalossal flapple appletun sandaconda toxtricity toxtricitylowkey centiskorch hatterene grimmsnarl alcremie copperajah duraludon".split(),
    "Grass Fire Water Bug Electric Normal Fighting Ghost Water Ice Normal Normal Poison Grass Fire Water Flying Psychic Water Rock Grass Grass Ground Electric Electric Fire Fairy Dark Fairy Steel Dragon".split()))
GMAX_TYPES.update({'melmetal':'Steel','urshifu':'Dark','urshifurapidstrike':'Water'})
Z_STATUS=json.loads((ROOT.parent/'src/data/sem-lendas-z-status.json').read_text())
Z_STATUS={k.replace('-',''):v for k,v in Z_STATUS.items()}
CLAMPERL_ITEMS = ('deepseatooth', 'deepseascale')
USE_SETUP = np.mean([bool(SETUP_MOVES.intersection(p["kit"][-1])) for p in ELENCO])
MECHANICS = {m: set(flags) for m,flags in DATA["mechanics"].items()}
# Verified Sheer Force affected moves; utility scores are not secondary-effect flags.
SHEER_FORCE=set('airslash ancientpower astonish bite blizzard bodyslam bounce breakingswipe bubble bubblebeam bugbuzz bulldoze burningjealousy chargebeam chillingwater confusion crunch crushclaw darkpulse dragonrush dragonbreath dynamicpunch earthpower ember esperwing extrasensory fakeout fireblast firefang firepunch flamecharge flamewheel flamethrower flareblitz flashcannon focusblast forcepalm gunkshot headbutt heatwave hurricane icebeam icefang icepunch iciclecrash icywind ironhead irontail lavaplume liquidation lowsweep lunge metalclaw mudbomb muddywater mudshot mudslap mysticalfire playrough poisonfang poisonjab poisonsting poisontail pounce poweruppunch psybeam psychic psychicnoise razorshell rockclimb rockslide rocksmash rocktomb sandsearstorm scald scorchingsands secretpower shadowball signalbeam skittersmack skyattack sludgebomb sludgewave snarl snore steelwing stomp stoneaxe strugglebug throatchop thunder thunderfang thunderbolt thunderpunch trailblaze twister upperhand waterpulse waterfall zapcannon zenheadbutt acid acidspray alluringvoice anchorshot appleacid aquastep aurawheel aurorabeam axekick barbbarrage bittermalice blazekick blazingtorque bleakwindstorm blueflare boltstrike boneclub buzzybuzz ceaselessedge chatter clangoroussoulblaze combattorque constrict crosspoison diamondstorm direclaw discharge dizzypunch doubleironbash drumbeating eeriespell electroshot electroweb energyball fierydance fierywrath firelash floatyfall freezeshock freezingglare genesissupernova glaciate gravapple heartstamp hyperfang iceburn infernalparade inferno leaftornado lick luminacrash lusterpurge magicaltorque malignantchain matchagotcha meteormash mirrorshot mistball moonblast mortalspin mountaingale mysticalpower needlearm nightdaze noxioustorque nuzzle octazooka ominouswind orderup powdersnow psyshieldbash pyroball rapidspin relicsong rollingkick sacredfire saltcure searingshot seedflare shadowbone shellsidearm silverwind sizzlyslide sludge smog spark sparklingaria spiritbreak spiritshackle splishysplash springtidestorm steameruption steamroller stokedsparksurfer strangesteam syrupbomb thundershock thunderouskick torchsong triattack triplearrows tropkick twineedle volttackle wickedtorque wildboltstorm zingzap'.split())
HIGH_CRIT=set("aeroblast aircutter aquacutter attackorder blazekick crabhammer crosschop crosspoison drillrun esperwing karatechop leafblade nightslash poisontail psychocut razorleaf razorwind shadowclaw slash spacialrend stoneedge triplearrows snipeshot".split())
MULTI_HIT = set("armthrust barrage bonesrush bonerush bulletseed cometpunch doubleslap furyattack furyswipes iciclespear pinmissile rockblast scaleshot spikecannon tailslap watershuriken".split())
# The version chooses legal moves, not obsolete combat properties.
def current_cards():
    def read(path): return json.loads((ROOT.parent/path).read_text())
    catalog=read('public/catalog/v1/move.json')['entries']
    changes=[read('src/data/'+name+'.json')['moves'] for name in
             ('champions-move-overrides','current-battle-reference','champions-patch-1-3-0')]
    by_move={}
    for name,entry in catalog.items():
        meta=entry.get('battleData',{})
        detail={**meta.get('base',{}),**meta.get('champions',{})}
        for layer in changes: detail.update(layer.get(name,{}))
        by_move[name.replace('-','').replace('visegrip','vicegrip')]=detail
    powers,accuracy,sure={}, {},set()
    for k,row in CARTAS.items():
        v,m=k.split(':',1)
        rule=by_move.get(m,{})
        if not rule: continue
        row[0]=rule.get('category',row[0])
        row[1]=rule.get('type',row[1])
        row[5]=rule.get('priority',row[5])
        acc=rule.get('accuracy',100)
        if acc is True or acc is None:
            sure.add(m)
            acc=100
        accuracy[k]=acc
        bp=rule.get('basePower',0)
        if bp: powers[k]=bp
    # Keep the audit's recoil, multi-hit and conditional discounts. Use the
    # current Champions card if present; otherwise use the newest legal card.
    next_name={n.replace('-','').replace('visegrip','vicegrip'):n for n in catalog}
    by_name={}
    for k,row in CARTAS.items():
        v,m=k.split(':',1)
        if int(v) in (24,30,31): continue
        if m not in by_name or int(v)>by_name[m][0]: by_name[m]=(int(v),row.copy())
    for k,row in CARTAS.items():
        v,m=k.split(':',1)
        if m in by_name:
            row[2:5]=by_name[m][1][2:5]
        bp=powers.get(k)
        if bp and m in by_move and row[0]!='Status':
            # Preserve discounts relative to the original power and accuracy.
            source=by_name.get(m,(int(v),))[0]
            name=next_name.get(m)
            if not name: continue
            meta=catalog[name].get('battleData',{})
            old=dict(meta.get('base',{}))
            if source==32:
                old.update(meta.get('champions',{}))
                old.update(changes[-1].get(name,{}))
            elif source in (24,30,31): continue
            old_acc=old.get('accuracy',100)
            if old_acc is True or old_acc is None: old_acc=100
            if old.get('basePower') and old_acc:
                row[2]*=bp/old['basePower']*accuracy[k]/old_acc
    inputs={m:[m,next_name.get(m,m),c[0]] for k,c in CARTAS.items()
            for m in [k.split(':',1)[1]] if c[0]!='Status'}
    contest=json.loads(subprocess.check_output(['node',str(ROOT/'atributos-meta.mjs')],
                        input=json.dumps(list(inputs.values())),text=True))
    return powers,accuracy,sure,contest['result'],frozenset(contest['blocked'])
RAW_POWER,RAW_ACCURACY,SURE_MOVES,CONTEST,BLOCKED_AFTER_SETUP=current_cards()
SPREAD_MOVES=set('earthquake rockslide heatwave discharge blizzard dazzlinggleam muddywater surf hypervoice snarl waterspout eruption expandingforce makeitrain sludgewave petalblizzard razorleaf bulldoze icywind electroweb breaking swipe'.replace('breaking swipe','breakingswipe').split())
DANO_INDIRETO={'willowisp','toxic','leechseed','sandstorm','stealthrock','spikes','toxicspikes','saltcure'}
PESO_ALVO={'lowkick','grassknot'}
PESO_REL={'heavyslam','heatcrash'}
CLIMA={'sunnyday':'Drought','raindance':'Drizzle','sandstorm':'Sand Stream','snowscape':'Snow Warning'}
CONDITIONS={'futuresight':.55,'doomdesire':.55,'fakeout':.30,'counter':.55,'mirrorcoat':.55,'metalburst':.55,'comeuppance':.55,'eruption':.72,'waterspout':.72,'dragonenergy':.72,'hardpress':.75,'outrage':.8,'thrash':.8,'petaldance':.8,'focuspunch':.55,'solarbeam':.69,'solarblade':.69,'waterspout':.83,
            'eruption':.83,'lastresort':.73,'phantomforce':.76,'meteorbeam':.70}

def tipo_dano(atk,defender):
    strong,weak,immune=DATA['chart'][atk]
    return 2 if defender in strong else .5 if defender in weak else 0 if defender in immune else 1

def multiplicador(t, tipos, a='', item='', override='', contact=False):
    if override=='spectral' and t in ('Normal','Fighting'):
        effect=math.prod(tipo_dano(t,d) for d in tipos if d!='Ghost')
    elif override=='freezedry':
        effect=math.prod(2 if d=='Water' else tipo_dano('Ice',d) for d in tipos)
    elif override=='flyingpress':
        effect=math.prod(tipo_dano('Fighting',d)*tipo_dano('Flying',d) for d in tipos)
    else:
        effect=math.prod(tipo_dano(t,d) for d in tipos)
    if IMUNES.get(a)==t or item=='airballoon' and t=='Ground': return 0.
    if a=='Wonder Guard' and effect<=1: return 0.
    if a=='Thick Fat' and t in ('Fire','Ice'): effect*=.5
    if a in ('Heatproof','Water Bubble') and t=='Fire': effect*=.5
    if a=='Purifying Salt' and t=='Ghost': effect*=.5
    if a=='Dry Skin' and t=='Fire': effect*=1.25
    if a=='Fluffy':
        if t=='Fire': effect*=2
        if contact: effect*=.5
    if a in ('Filter','Solid Rock','Prism Armor') and effect>1: effect*=.75
    return effect

def defesa(tipos, a, item='', contact=False):
    return np.array([multiplicador(t,tipos,a,item,contact=contact) for t in TIPOS])

@dataclass
class Perfil:
    kind: str
    tipos: tuple
    stats: tuple
    ability: str
    mass: float
    version: int
    pool: tuple
    cards_version: int
    util: float = 0.
    utility_slots: int = 0
    preparation: tuple = ZERO
    selected: tuple | None = None
    plan: tuple = ()
    @property
    def moves(self):
        return self.pool if self.selected is None else self.selected
    tera: str = ''
    item: str = ''
    preferred_types: tuple = ()
    states: tuple = ()
    key: str = ''
    max_layer: bool = False
    bond: bool = False
    context: str = 'duelo'
    z_type: str = ''
    z_move: str = ''
    gmax: bool = False
    gmax_type: str = ''

    @property
    def is_max(self):
        return self.max_layer or self.kind in ('Dynamax','Gigantamax')

    def defense(self):
        return self.tipos if not self.tera or self.tera=='Stellar' else (self.tera,)

    def defense_states(self):
        natural = self.defense()
        if self.tera: return ((natural,1.),)
        if self.preferred_types:
            return ((natural,.72), *((ts,.28/len(self.preferred_types)) for ts in self.preferred_types))
        return ((natural,1.),)

    def effective_mass(self):
        return self.mass*(.5 if self.ability=='Light Metal' else 2 if self.ability=='Heavy Metal' else 1)

    def bulk(self):
        hp,_,df,_,sd,_=self.stats
        if self.states:
            _, stats, chance, _ = self.states
            df=df*(1-chance)+stats[2]*chance
            sd=sd*(1-chance)+stats[4]*chance
        df+=20; sd+=20
        hp=1 if hp==1 else hp+75
        if self.item=='eviolite': df*=1.5; sd*=1.5
        if self.item=='assaultvest': sd*=1.5
        if self.ability in ('Multiscale','Shadow Shield','Sturdy','Disguise','Ice Face'): df*=1.12; sd*=1.12
        if self.ability=='Fur Coat': df*=2
        if self.ability=='Ice Scales': sd*=2
        # Stamina applies after taking physical contact or other damaging hits;
        # one opportunity, not maximum stages.
        if self.ability=='Stamina': df*=1.20
        if self.item=='deepseascale': sd*=2
        factor=1.21 if self.is_max and hp!=1 else 1
        factor *= {"leftovers":1.075,"sitrusberry":1.06,"lifeorb":.93,
                   "heavydutyboots":1.07,"focussash":1.06,"blacksludge":1.075,
                   "shellbell":1.05,"lumberry":1.03,"covertcloak":1.04}.get(self.item,1.)
        return np.array([max(43,90*math.sqrt(hp*df/(165*110))),max(43,90*math.sqrt(hp*sd/(165*110)))])*factor

def row_profile(kind, values, key, card_version=None):
    ts,stats,a,w,v,ms=values
    return Perfil(kind,tuple(ts),tuple(stats),a,w,v,tuple(ms),card_version or v,key=key)

BASE = [row_profile('regular',p['kit'],p['id']) for p in ELENCO]

# MyOwnDex RPG rules 1.1, 2.1–2.3, 3.3–3.4. Standardized level 50,
# IV 31, neutral nature and no EV investment; future builds can vary these.
DICE=np.array([a+b for a in range(1,7) for b in range(1,7)])
DIFFERENCE=DICE[:,None]-DICE[None,:]
WIN=np.array([np.mean(DIFFERENCE+d>0) for d in range(-11,12)])
def rpg_attr(original):
    return np.maximum(0,np.ceil(np.asarray(original)/10-.5)).astype(int)
DICE_CDF=np.array([np.count_nonzero(DICE<=d) for d in range(13)])
def dice_cdf(d):
    return DICE_CDF[np.clip(d,0,12)]
def contest_critical_probability(atk,defense):
    a=rpg_attr(atk)+12; d=rpg_attr(defense)
    return dice_cdf(2*a-d-1)/1296
def contest_probability(atk,defense):
    a=rpg_attr(atk); d=rpg_attr(defense)
    ordinary=WIN[np.clip(a-d,-11,11)+11]
    # Double six succeeds even on tie/lower total unless the full opposing
    # total reaches double the full attacking total. Count only newly won rolls.
    override=(dice_cdf(2*(a+12)-d-1)-dice_cdf(a+12-d-1))/1296
    return ordinary+override
def stage_factor(v):
    return 1+v/2 if v>=0 else 1/(1-v/2)

def contest_defenses(p):
    df,sd=p.stats[2]+20,p.stats[4]+20
    if p.states:
        _,stats,chance,_=p.states
        df=df*(1-chance)+(stats[2]+20)*chance
        sd=sd*(1-chance)+(stats[4]+20)*chance
    df*=stage_factor(p.preparation[3]); sd*=stage_factor(p.preparation[4])
    if p.item=='eviolite': df*=1.5; sd*=1.5
    if p.ability=='Stamina': df*=1.20
    if p.item=='deepseascale': sd*=2
    return df,sd
def rpg_hp(p):
    return 1 if p.stats[0]==1 else max(1,math.floor((p.stats[0]+75)*(2 if p.is_max else 1)/8+.5))
def expected_direct(power,boost,effectiveness,damage_modifier,hp,probability,survival,critical=False):
    # Power is already discounted for some conditional effects. Ordinary
    # damage starts with Power/10, not attack/defense. Full HP protection
    # applies once: approximate two opportunities, one with protection.
    damage=np.maximum(1,np.ceil(power*boost*effectiveness*damage_modifier/10-.5))
    if not critical: damage=np.minimum(damage,50*np.maximum(1,effectiveness))
    damage=np.where(effectiveness>0,damage,0)
    first=np.where(survival & (damage>=hp) & (damage<3*hp),hp-1,np.minimum(damage,hp))
    second=np.minimum(damage,hp)
    return probability*(first+second)/(2*hp)

@dataclass(frozen=True)
class Alvo:
    normal: np.ndarray
    contact: np.ndarray
    natural: np.ndarray
    suppressed: np.ndarray
    spectral: np.ndarray
    freeze: np.ndarray
    fly: np.ndarray
    changed: dict
    bulk: np.ndarray
    bulk_suppressed: np.ndarray
    mass: np.ndarray
    maxed: np.ndarray
    wonder: np.ndarray
    attack: np.ndarray
    hp: np.ndarray
    removable: np.ndarray
    abilities: np.ndarray
    contest: np.ndarray
    defense_item: np.ndarray
    equipped: np.ndarray
    rpg_hp: np.ndarray
    survival: np.ndarray

def required_item(key):
    return (key.startswith(('arceus','silvally','genesect')) and key not in ('arceus','silvally','genesect')) or key in ('ogerponwellspringmask','ogerponhearthflamemask','ogerponcornerstonemask','giratinaorigin','dialgaorigin','palkiaorigin')

def alvo(sets, alterations=True):
    def values(p, fld='', ability=None, contact=False, transition=''):
        a=p.ability if ability is None else ability
        item=p.item
        result=np.zeros(len(TIPOS))
        for ts,w in p.defense_states():
            if transition and not p.tera:
                if transition.startswith('+') and transition[1:] not in ts:
                    ts=(*ts,transition[1:])
                elif not transition.startswith('+'):
                    ts=(transition,)
            if fld=='natural': result+=w*defesa(ts,'')
            elif fld=='spectral':
                row=defesa(ts,a,item,contact)
                for t in ('Normal','Fighting'):
                    row[TIPO[t]]=multiplicador(t,ts,a,item,'spectral',contact)
                result+=w*row
            else:
                result+=w*defesa(ts,a,item,contact)
        return result

    def dual_move(p, kind, t):
        return sum(w*multiplicador(t,ts,p.ability,p.item,kind) for ts,w in p.defense_states())

    return Alvo(
        np.asarray([values(p) for p in sets]),
        np.asarray([values(p,contact=True) for p in sets]),
        np.asarray([values(p,'natural') for p in sets]),
        np.asarray([values(p,ability=p.ability if p.ability=='Prism Armor' else '') for p in sets]),
        np.asarray([values(p,'spectral') for p in sets]),
        np.asarray([dual_move(p,'freezedry','Ice') for p in sets]),
        np.asarray([dual_move(p,'flyingpress','Fighting') for p in sets]),
        {typ:np.asarray([values(p,transition=typ) for p in sets]) for typ in FIELD_TYPES.values()} if alterations else {},
        np.asarray([p.bulk() for p in sets]),
        np.asarray([replace(p,ability='').bulk() for p in sets]),
        np.asarray([p.effective_mass() for p in sets]),
        np.asarray([p.is_max for p in sets]),
        np.asarray([p.ability=='Wonder Guard' for p in sets]),
        np.asarray([(p.stats[1]+20)*stage_factor(p.preparation[0]) for p in sets]),
        np.asarray([1 if p.stats[0]==1 else (p.stats[0]+75)*(2 if p.is_max else 1) for p in sets]),
        np.asarray([bool(p.item) and p.ability!='Sticky Hold' and p.kind not in ('Mega','Mega Z','Z-Move') for p in sets]),
        np.asarray([p.ability for p in sets]),
        np.asarray([contest_defenses(p) for p in sets]),
        np.asarray([p.item for p in sets]),
        np.asarray([bool(p.item) or required_item(p.key) or p.kind in ('Mega','Mega Z','Ultra','Primal','Z-Move') for p in sets]),
        np.asarray([rpg_hp(p) for p in sets]),
        np.asarray([p.stats[0]!=1 for p in sets]),
    )

NORMAL=alvo(BASE)

def peso_potencia(move,own,target):
    if move in PESO_REL:
        ratio=own/np.maximum(.01,target)
        return np.select([ratio>=5,ratio>=4,ratio>=3,ratio>=2],[120,100,80,60],default=40)
    return np.select([target<10,target<25,target<50,target<100,target<200],[20,40,60,80,100],default=120)

def card(p,m):
    return CARTAS[f'{p.cards_version}:{m}']

def contest_keys(p,m):
    if p.is_max:
        special=card(p,m)[0]=='Special'
        return ('spa' if special else 'atk'),int(special)
    return CONTEST[m][int(bool(p.tera))]

def uncontested(p,m):
    return (p.is_max or m in SURE_MOVES or (m=='blizzard' and TYPE_WEATHER.get(p.ability)=='Ice')
            or m in ('swift','aerialace','magicalleaf','shockwave','shadowpunch','disarmingvoice',
                     'smartstrike','feintattack','aurasphere','hyperspacehole','hyperspacefury','flowertrick','trumpcard','struggle'))

def stages(p,move):
    if p.is_max or move not in STAGES or p.ability=='Contrary': return ZERO
    if move=='curse' and 'Ghost' in p.defense(): return ZERO
    if move in ('filletaway','bellydrum','clangoroussoul') and p.stats[0]==1: return ZERO
    v=STAGES[move]
    if p.item=='whiteherb': v=tuple(max(0,x) for x in v)
    if p.ability=='Simple': v=tuple(min(6,2*x) for x in v)
    return v

def setup_gain(p,setup,m):
    """Benefit to this attack, distinct from passing boosts or gaining initiative."""
    a,b,_,d,_,_=v=stages(p,setup)
    if not any(v) or card(p,m)[0]=='Status' or m in FIXED: return 0.
    if m==p.z_move or m in BLOCKED_AFTER_SETUP or not action_available(p,m): return 0.
    if m in SNOWBALL: return sum(max(0,x) for x in v)
    if uncontested(p,m): return 0.
    src=contest_keys(p,m)[0]
    if src=='higher':
        x,y=p.stats[1]+20,p.stats[3]+20
        return 2*(max(x*stage_factor(a),y*stage_factor(b))/max(x,y)-1)
    if src=='ratio': return max(a,b)
    return {'atk':a,'spa':b,'def':d,'target':0}[src]

SURGES={'Electric Surge','Misty Surge','Grassy Surge','Psychic Surge'}
TERRAINS={'electricterrain','mistyterrain','grassyterrain','psychicterrain'}

# A duel has no reserves to enter the field or be forced out.
DUEL_ENTRY_ONLY={'stealthrock','spikes','toxicspikes','stickyweb','roar','whirlwind'}

def action_available(p,m):
    # Check preconditions on the equipped set, never the entire species list.
    if p.is_max or p.z_move==m: return True
    if p.context=='duelo' and m in DUEL_ENTRY_ONLY: return False
    if m=='snore': return p.ability=='Comatose' or ('rest' in p.moves and p.item not in ('chestoberry','lumberry'))
    if m=='dreameater': return bool(set(p.moves)&SLEEP)
    if m=='burnup': return 'Fire' in p.defense()
    if m=='doubleshock': return 'Electric' in p.defense()
    if m=='belch': return p.item.endswith('berry')
    if m in ('fling','naturalgift'): return bool(p.item) and (m=='fling' or p.item.endswith('berry'))
    if m=='steelroller': return p.ability in SURGES or bool(set(p.moves)&TERRAINS)
    if m=='lastresort': return len(p.moves)>1 and p.item not in LOCKED
    return True

def projected_power(p,m):
    cat,t,power,_,_,_=card(p,m)
    if cat=='Status' or not action_available(p,m): return 0.
    src=contest_keys(p,m)[0]
    _,a,d,b,_,_=p.stats
    stat={'atk':a,'spa':b,'def':d,'target':80,'higher':max(a,b),'ratio':max(a,b)}[src]
    # A cheap shortlist only. Final attacks use the same roll model as the matrix.
    if m in FIXED or uncontested(p,m): stat=80
    if p.is_max: power=max(75,min(145,power*.75+44))
    if not p.is_max: power*=CONDITIONS.get(m,1.)
    if t in p.tipos: power*=1.5
    if t==p.tera or p.tera=='Stellar': power*=1.12
    if m in ('steelbeam','chloroblast','mindblown','explosion','selfdestruct','mistyexplosion','finalgambit'): power*=.55
    return power*math.sqrt((stat+20)/100)

def expected_stages(p,boost):
    chance=min(.50,max(.15,.25+.003*(p.bulk().min()-65)))+(.08 if p.context!='duelo' else 0)
    if boost=='geomancy' and p.item!='powerherb': chance*=.55
    if boost in ('bellydrum','clangoroussoul','filletaway'): chance*=.65
    return tuple(float(chance*x) for x in stages(p,boost))

def improves_attack(p,boost,move):
    """A compatible attribute alone does not guarantee any benefit in this RPG."""
    before=replace(p,preparation=ZERO,selected=p.selected or (boost,move))
    after=replace(before,preparation=expected_stages(before,boost))
    initial=golpes(before,(move,),NORMAL)[0][1]
    ready=golpes(after,(move,),NORMAL)[0][1]
    return float((ready-initial)@WEIGHTS[INDEX[p.key]])>1e-10

def best_setup(p,moves,attacks,screen=False):
    """A stat boost must have a beneficiary. Baton Pass is handled independently."""
    options=[]
    for boost in sorted(moves & SETUP_MOVES):
        v=stages(p,boost)
        if not any(v): continue
        cost={'bellydrum':.6,'filletaway':.6,'clangoroussoul':.75,'geomancy':1 if p.item=='powerherb' else .55}.get(boost,1)
        for move in attacks:
            gain=setup_gain(p,boost,move)
            if gain<=0: continue
            power=projected_power(p,move)
            if move in SNOWBALL: power=max(power,(1+gain)*20*(1.5 if card(p,move)[1] in p.tipos else 1))
            if power<=0: continue
            merit=power*(1+.5*gain+.2*max(0,v[2]))*cost
            options.append((merit,boost,move))
    for _,boost,move in sorted(options,reverse=True):
        if screen or improves_attack(p,boost,move): return boost,move
    return None,None


def golpes(p, pool, target):
    result=[]
    _,atk,de,spa,_,_=p.stats
    if p.states:
        _,stats,chance,_=p.states
        atk=atk*(1-chance)+stats[1]*chance
        spa=spa*(1-chance)+stats[3]*chance
    atk+=20; spa+=20; de+=20
    if p.ability=='Battle Bond' or p.bond:
        factor={'duelo':1.,'dupla':1.10,'grupo':1.15,'equipe':1.20}[p.context]
        atk*=factor; spa*=factor
    atk*=stage_factor(p.preparation[0]); spa*=stage_factor(p.preparation[1]); de*=stage_factor(p.preparation[3])
    if p.ability in ('Huge Power','Pure Power'): atk*=2
    if p.ability in ('Gorilla Tactics','Hustle') and not p.is_max:
        atk*=1.5 if p.ability=='Gorilla Tactics' else 1.2
    if p.ability=='Guts': atk*=1.36 if p.item in ('flameorb','toxicorb') else 1.10
    if p.ability=='Defeatist': atk*=.82; spa*=.82
    if p.ability=='Slow Start': atk*=.65
    # Expected fallen allies are a scenario assumption, not a permanent boost.
    if p.ability=='Supreme Overlord':
        factor=1+.10*{'duelo':0.,'dupla':2.5,'grupo':2.5,'equipe':2.5}[p.context]
        atk*=factor; spa*=factor
    availability={'Truant':.54,'Emergency Exit':.88,'Wimp Out':.88}.get(p.ability,1.)
    item = p.item if not p.is_max or p.item not in ('choiceband','choicespecs','choicescarf') else ''
    if item=='lightball': atk*=2; spa*=2
    if item=='thickclub': atk*=2
    if item=='deepseatooth': spa*=2
    crystal=p.z_move if not p.is_max else None
    # A type-changing move must occupy a selected status slot.
    active_status=set(p.moves) if not p.is_max and item not in NO_STATUS else set()
    field = [target.changed[typ] for m,typ in FIELD_TYPES.items() if m in active_status and typ in target.changed]
    own_weather = TYPE_WEATHER.get(p.ability)
    for m in pool:
        cat,t,power,_,_,prio=card(p,m)
        if cat=='Status' or t not in TIPO: continue
        if not action_available(p,m):
            result.append((m,np.zeros(N)))
            continue
        if m in BLOCKED_AFTER_SETUP and any(p.preparation):
            # An opening attack may still be selected, but it comes before
            # the boost. The same constraint applies outside the main combo.
            result.extend(golpes(replace(p,preparation=ZERO),(m,),target))
            continue
        if m=='judgment' and p.key.startswith('arceus'): t=p.tipos[0]
        if m=='multiattack' and p.key.startswith('silvally'): t=p.tipos[0]
        if m=='technoblast' and p.key.startswith('genesect'):
            t=next((t for suffix,t in [('douse','Water'),('shock','Electric'),('burn','Fire'),('chill','Ice')] if p.key.endswith(suffix)),t)
        if m=='revelationdance': t=p.tera if p.tera in TIPO else p.tipos[0]
        if m=='terablast' and p.tera in TIPO:
            t=p.tera
            cat='Physical' if atk>spa else 'Special'
        if m=='weatherball' and own_weather and not p.is_max: t=own_weather; power*=2
        if not p.is_max and m not in ('revelationdance','terablast','weatherball'):
            if p.ability=='Normalize': t='Normal'; power*=1.2
            elif t=='Normal' and p.ability in TYPED_ABILITIES:
                t=TYPED_ABILITIES[p.ability]; power*=1.2
            elif p.ability=='Liquid Voice' and 'sound' in MECHANICS.get(m,()): t='Water'
        j=TIPO[t]
        source,def_index=contest_keys(p,m)
        if source=='higher':
            def_index=int(atk<=spa)
            source=('atk','spa')[def_index]
        elif source=='ratio':
            def_index=(atk*target.contest[:,1]<=spa*target.contest[:,0])
        c=(source=='spa') if source!='ratio' else def_index
        # A changed defensive stat does not change the category of the damage.
        if source=='ratio': metric=np.where(c,spa,atk)
        elif source=='target': metric=target.attack
        elif source=='def': metric=de
        elif c: metric=spa
        else: metric=atk
        if m in PESO_REL|PESO_ALVO and not p.is_max:
            power=peso_potencia(m,p.effective_mass(),target.mass)*~target.maxed
        elif p.is_max:
            power=max(75,min(145,power*.75+44))
            if p.gmax_type==t and p.key in ('rillaboom','cinderace','inteleon'): power=160
        elif m in CONDITIONS and not (m in ('solarbeam','solarblade') and own_weather=='Fire'):
            power*=CONDITIONS[m]

        # Cards already include a generic recoil discount; these moves
        # specifically spend half of maximum HP, limiting a two-action window.
        if m in ('steelbeam','mindblown','chloroblast') and not p.is_max: power*=.75
        if m=='electroshot' and not p.is_max:
            power=130*(1.0 if item=='powerherb' or own_weather=='Water' else .70)
        flags=MECHANICS.get(m,())
        if not p.is_max:
            if p.ability=='Strong Jaw' and 'bite' in flags: power=np.asarray(power)*1.5
            if p.ability=='Sharpness' and 'slicing' in flags: power=np.asarray(power)*1.5
            if p.ability=='Tough Claws' and 'contact' in flags: power=np.asarray(power)*1.3
            if p.ability=='Iron Fist' and 'punch' in flags: power=np.asarray(power)*1.2
            if p.ability=='Mega Launcher' and 'pulse' in flags: power=np.asarray(power)*1.5
            if p.ability=='Punk Rock' and 'sound' in flags: power=np.asarray(power)*1.3
            if p.ability=='Sheer Force' and m in SHEER_FORCE: power=np.asarray(power)*1.3
            if m=='lastrespects':
                # 50 plus 50 per faint; early/mid/late battle windows are distinct.
                power=50+50*{'duelo':0.,'dupla':1.5,'grupo':1.5,'equipe':2.5}[p.context]
            if m=='ragefist':
                power=50+50*{'duelo':1.,'dupla':1.5,'grupo':2.,'equipe':2.5}[p.context]
            if p.ability=='Parental Bond' and m not in MULTI_HIT and m not in ('explosion','selfdestruct','mistyexplosion','finalgambit','fissure','guillotine','horndrill','sheercold') and (p.context=='duelo' or m not in SPREAD_MOVES): power=np.asarray(power)*1.25
            if p.ability=='Contrary' and m in ('superpower','leafstorm','overheat','dracometeor','psychoboost','makeitrain','fleurcannon','closecombat'):
                # Follow-up, not a free boost to the first hit.
                if m not in ('closecombat',): power=np.asarray(power)*1.20
            if m in ('fishiousrend','boltbeak'): power=np.asarray(power)*(1+.65*np.clip((p.stats[5]-40)/90,0,1))
        # Multi-hit cards already encode the unassisted mean (2.96 hits).
        # Skill Link / Loaded Dice increase that mean, not the per-hit power.
        if not p.is_max and m!=crystal and m in MULTI_HIT:
            power=np.asarray(power)*(5/2.96 if p.ability=='Skill Link' else 4.5/2.96 if item=='loadeddice' else 1.)
        # Eligibility comes from per-hit base power, not accuracy-discounted
        # total damage. Variable-power moves still need an estimated threshold.
        if p.ability=='Technician' and not p.is_max and m!=crystal:
            base=RAW_POWER.get(f'{p.cards_version}:{m}')
            if m in PESO_REL|PESO_ALVO: power=np.where(np.asarray(power)<=60,np.asarray(power)*1.5,power)
            elif base is not None and 0<base<=60: power=np.asarray(power)*1.5
        if p.ability=='Grassy Surge' and t=='Grass':
            power=np.asarray(power)*1.3
            if m=='grassyglide' and not p.is_max: prio=max(prio,1.)
        if p.ability=='Psychic Surge' and t=='Psychic':
            power=np.asarray(power)*1.3
            if m=='expandingforce' and not p.is_max: power*=1.5
        if p.ability=='Electric Surge' and t=='Electric':
            power=np.asarray(power)*1.3
        if p.ability=='Analytic':
            # Expected effect in slower matchups; not unconditional 30%.
            power=np.asarray(power)*(1+.3*np.clip((90-p.stats[5])/90,0,1))
        boost=(2.0 if p.ability=='Adaptability' else 1.5) if t in p.tipos else 1.
        if p.ability in ('Protean','Libero') and not p.tera and t not in p.tipos:
            boost=1.25  # one activation per entry in modern games
        if p.tera and p.tera!='Stellar' and p.ability=='Adaptability' and t in p.tipos and t!=p.tera: boost=1.5
        if p.tera=='Stellar': boost*=1.08  # temporary type-specific boost
        elif p.tera==t:
            boost=2.25 if p.ability=='Adaptability' and t in p.tipos else 2.0 if t in p.tipos or p.ability=='Adaptability' else 1.5
        if m in SNOWBALL and not p.is_max and m!=crystal:
            stages=sum(max(0,v) for v in p.preparation)
            if p.ability=='Speed Boost': stages+=1.0 if p.context=='duelo' else 1.6
            if p.ability=='Moody': stages+=.8
            power=20+20*stages
        if m=='facade' and item in ('flameorb','toxicorb') and not p.is_max: power*=1.65
        if m==crystal: power=np.asarray(power)*1.25
        if p.kind=='Mega Z': power=np.asarray(power)*.90
        if m=='knockoff' and not p.is_max: power=np.asarray(power)*np.where(target.removable,1.5,1.)
        if item in ('choiceband','choicespecs','muscleband','wiseglasses'):
            special=item in ('choicespecs','wiseglasses')
            power=np.asarray(power)*np.where(c==special,1.5 if item in LOCKED else 1.1,1.)
        if item=='lifeorb': power=np.asarray(power)*1.3
        if TYPE_BOOST_ITEMS.get(item)==t: power=np.asarray(power)*1.2
        if p.ability=='Water Bubble' and t=='Water': power=np.asarray(power)*2

        contact='contact' in MECHANICS.get(m,()) and not p.is_max and p.kind!='Z-Move'
        if p.ability in BYPASS or p.ability=='Neutralizing Gas': effectiveness=target.suppressed[:,j]
        elif p.ability in GHOST_BYPASS and t in ('Normal','Fighting'): effectiveness=target.spectral[:,j]
        elif m=='freezedry' and not p.is_max: effectiveness=target.freeze
        elif m=='flyingpress' and not p.is_max: effectiveness=target.fly
        else: effectiveness=(target.contact if contact else target.normal)[:,j]
        if p.ability=='Tinted Lens':
            effectiveness=effectiveness*np.where(target.natural[:,j]<1,2.,1.)
        if item=='expertbelt':
            effectiveness=effectiveness*np.where(target.natural[:,j]>1,1.16,1.)
        if field and not p.is_max and item not in ('assaultvest','choiceband','choicespecs','choicescarf') and m not in ('freezedry','flyingpress'):
            # A separate action to alter a target's type costs time. The best
            # available direct move is still evaluated against the original type.
            shifted=np.maximum.reduce([s[:,j] for s in field])
            effectiveness=effectiveness+.30*np.maximum(shifted-effectiveness,0.)
        if p.ability not in BYPASS and p.ability!='Neutralizing Gas':
            blocked=(np.isin(target.abilities,['Dazzling','Queenly Majesty','Armor Tail']) if prio>0 and not p.is_max else np.zeros(N,dtype=bool))
            if 'sound' in flags and not p.is_max: blocked|=target.abilities=='Soundproof'
            if 'bullet' in flags and not p.is_max: blocked|=target.abilities=='Bulletproof'
            effectiveness=np.where(blocked,0.,effectiveness)
        if m=='poltergeist' and not p.is_max and m!=crystal:
            # NORMAL is the neutral shortlist. The actual matrix checks each
            # target, including an occupied stone/crystal slot and species items.
            if target is not NORMAL or os.environ.get('AUDIT_NO_ITEMS')=='1':
                effectiveness=effectiveness*target.equipped
        if p.ability=='Gale Wings' and t=='Flying' and not p.is_max:
            prio+=.45
        # Priority helps slow attackers actually land a hit; Max attacks lose
        # the base move's priority. Conditional move availability is in cards.
        if p.is_max: prio=0.
        priority_bonus=(.07+.10*np.clip((95-p.stats[5])/75,0,1))*min(2,max(0,prio))
        # Numeric accuracy requires a contest; Max/Z and moves without
        # numerical accuracy bypass it. Cards include accuracy as an estimate.
        acc=RAW_ACCURACY.get(f'{p.cards_version}:{m}',100)
        sure=uncontested(p,m) or m==crystal
        defense=target.contest[:,def_index] if source!='ratio' else np.where(c,target.contest[:,1],target.contest[:,0])
        if not hasattr(target,'_memo'):
            object.__setattr__(target,'_memo',{})
        memo=target._memo
        mk=(def_index,float(metric)) if np.ndim(metric)==0 else None
        if sure: chance,basecrit=1.,0.
        elif mk in memo: chance,basecrit=memo[mk]
        else:
            chance,basecrit=contest_probability(metric,defense),contest_critical_probability(metric,defense)
            if mk is not None: memo[mk]=(chance,basecrit)
        precision=1. if sure or p.ability=='No Guard' else min(1,acc/100*(1.1 if item=='widelens' else 1)*(1.3 if p.ability=='Compound Eyes' else 1))
        if 0<acc<100 and not p.is_max and m!=crystal: power=np.asarray(power)*100/acc
        reduction=np.ones(N)
        reduction*=np.where((def_index==1)&(target.defense_item=='assaultvest'),2/3,1.)
        if p.ability not in BYPASS and p.ability!='Neutralizing Gas':
            reduction*=np.where(np.where(c,target.abilities=='Ice Scales',target.abilities=='Fur Coat'),.5,1.)
        if m in ('nightshade','seismictoss','dragonrage','sonicboom','superfang','ruination','naturesmadness') and not p.is_max:
            # Fixed damage ignores resistance, not immunity. Standardized level 50.
            fixed={'nightshade':50,'seismictoss':50,'dragonrage':40,'sonicboom':20}.get(m)
            fraction=np.minimum(1,np.maximum(1,np.floor(fixed/8+.5))/target.rpg_hp) if fixed is not None else .40
            result.append((m,np.log1p(3*fraction*(effectiveness>0)*availability*chance*precision)))
        else:
            crit_chance=basecrit
            # Enhanced criticals are a second roll only after a valid hit, never
            # a substitute for its contest. Declarations have no natural d6 crit.
            guaranteed=m in ("stormthrow","frostbreath","zippyzap","surgingstrikes","wickedblow","flowertrick") and not p.is_max and m!=crystal
            stage=(int(m in HIGH_CRIT and not p.is_max and m!=crystal)+int(p.ability=="Super Luck")+int(item in ("scopelens","razorclaw")))
            extra=1. if guaranteed or stage>=3 else .5 if stage==2 else .13 if stage==1 else 0.
            crit_chance=crit_chance+(chance-crit_chance)*extra
            if p.ability not in BYPASS and p.ability!='Neutralizing Gas':
                if 'crit' not in memo: memo['crit']=~np.isin(target.abilities,['Battle Armor','Shell Armor'])
                crit_chance=crit_chance*memo['crit']
            normal=expected_direct(power,boost,effectiveness,reduction,target.rpg_hp,(chance-crit_chance)*precision,target.survival)
            critical=expected_direct(power,boost*1.5,effectiveness,reduction,target.rpg_hp,crit_chance*precision,target.survival,critical=True)
            fraction=normal+critical
            result.append((m,np.log1p(3*fraction*availability*(1+priority_bonus))))
    return result


def eligible_items(registry, catalog):
    """Versions permit equipment. Only current, documented effects enter the model."""
    modeled = set(ITEMS).union(CLAMPERL_ITEMS)
    result = {}
    for version, names in registry.items():
        permitted = set()
        for slug in names:
            item = slug.replace('-', '').lower()
            if item not in modeled:
                continue
            rules = catalog['entries'].get(slug, {}).get('mechanics', {})
            effect = rules.get('base', {}).get('effect')
            if not effect or effect not in catalog['texts']:
                raise ValueError(f'Item sem efeito atual no catálogo: {slug} (versão {version})')
            permitted.add(item)
        result[version] = frozenset(permitted)
    return result

VALID_ITEMS = eligible_items(
    json.loads((ROOT.parent / 'src/data/sem-lendas-held-items.json').read_text())['versions'],
    json.loads((ROOT.parent / 'public/catalog/v1/item.json').read_text()),
)

def item_options(p, evolves):
    if required_item(p.key): return ('',)
    if os.environ.get('AUDIT_NO_ITEMS')=='1': return ('',)
    if p.kind in ('Mega','Mega Z','Z-Move','Primal','Ultra'):
        return ('',)
    kinds = [*ITEMS]
    if p.key=='clamperl': kinds.extend(CLAMPERL_ITEMS)
    forbidden = set()
    if not evolves: forbidden=forbidden|{'eviolite'}
    if p.key!='pikachu': forbidden=forbidden|{'lightball'}
    if p.key not in ('marowak','marowakalola','cubone'): forbidden=forbidden|{'thickclub'}
    if p.ability not in ('Guts','Poison Heal','Quick Feet','Toxic Boost','Flare Boost','Magic Guard'): forbidden=forbidden|{'flameorb','toxicorb'}
    if 'Poison' not in p.tipos: forbidden=forbidden|{'blacksludge'}
    if p.is_max:
        forbidden=forbidden|{'choiceband','choicespecs','choicescarf'}
    valid=VALID_ITEMS[str(p.version)]
    return ('',*(item for item in kinds if item not in forbidden and item in valid))


def utility_roles(p, context):
    if p.is_max or p.item in NO_STATUS: return []
    benefits={}
    for m in sorted(p.moves):
        cat,_,_,q,role,_=card(p,m)
        if cat!='Status' or q<1 or (context=='duelo' and m in DUEL_ENTRY_ONLY and m!=p.z_move): continue
        if m in CLIMA: q*=.40
        if m=='auroraveil' and p.ability!='Snow Warning': q*=.57
        if m in ('wonderroom','magicroom','watersport','mudsport'): q*=.42
        if context!='duelo' and role in ALLY_ROLES: q*=1.18
        if role=='controle de preparo' and m in ('haze','clearsmog'):
            q*=.68+.70*USE_SETUP
        if m in SETUP_MOVES:
            # A planned boost has its own turn and beneficiary. Never buy
            # generic support points just for knowing another setup move.
            if p.selected is None: continue
        if context=='duelo' and (m in REDIRECT or m in ('helpinghand','coaching','allyswitch','batonpass','shedtail','partingshot','teleport','chillyreception')): continue
        if m=='trickroom' and p.stats[5]>80: q*=.45
        if m=='tailwind' and context=='duelo' and p.stats[5]>=100: q*=.55
        if m=='protect' and context=='duelo': q*=.55
        if q>benefits.get(role,(0.,''))[0]: benefits[role]=(q,m)
    # Reserve at most two of the four move slots for distinct status roles.
    # Damage is already scored by press(); never count it as a second role.
    return sorted(benefits.items(),key=lambda entry:(-entry[1][0],entry[0]))[:2]


def repertoire_utility(p, context):
    roles=utility_roles(p,context)
    # Generic utility reports only the roles not independently scored in the
    # action-plan exchange (hazards, screens, hazard removal etc.).
    covered=RECOVERY|SHIELD|SLEEP|PIVOT|STOP|RESET|REDIRECT|SETUP_MOVES|{'substitute','batonpass','minimize','doubleteam','acupressure','tailwind','trickroom','wideguard','quickguard','helpinghand','coaching','skillswap','entrainment','simplebeam','doodle','shedtail','revivalblessing'}
    value=sum(q/(1+.30*i) for i,(_,(q,m)) in enumerate(roles) if m not in covered)
    if p.item=='lightclay' and set(p.moves)&SCREENS: value+=1.4
    if p.item=='rockyhelmet': value+=.65
    if p.item in ('lumberry','covertcloak','whiteherb','mirrorherb'): value+=.6
    if not p.is_max and p.z_move in Z_STATUS and card(p,p.z_move)[0]=='Status': value+=1.1
    if p.gmax and any(card(p,m)[1]==p.gmax_type and card(p,m)[0]!='Status' for m in p.moves): value+=.7
    if p.ability=='Truant': value*=.6
    return value


def prepare_profile(p,context):
    """Compile ONE four-slot set per format, resource window and held item."""
    p=replace(p,context=context,selected=None,plan=(),preferred_types=(),preparation=ZERO,utility_slots=0,util=0.)
    raw=ELENCO[INDEX[p.key]]
    pool=tuple(sorted(m for m in set(p.pool)
                      if context!='duelo' or m not in DUEL_ENTRY_ONLY or m==p.z_move or p.is_max))
    available=[m for m in pool if card(p,m)[0]!='Status']
    plan=strategic_plan(raw,context,p)
    chosen=list(plan[3])
    limit=1 if p.item in LOCKED else 4
    # The activation itself needs a usable slot. Prefer a damaging move of
    # the crystal/signature type, then a supported status Z move.
    if p.z_move:
        if p.z_move not in chosen:
            if len(chosen)>=limit: chosen=[]
            chosen.append(p.z_move)
    elif p.gmax:
        candidates=[m for m in available if card(p,m)[1]==p.gmax_type]
        if candidates and not set(chosen).intersection(candidates):
            if len(chosen)>=limit: chosen=[]
            chosen.append(max(candidates,key=lambda m:(projected_power(p,m),m)))
    # Reserve the remaining slots before assigning attack, utility or counter credit.
    if p.item not in NO_STATUS and not p.is_max:
        status_limit=min(limit-int(bool(available) and not any(m in available for m in chosen)),len(chosen)+2)
        for _,(_,move) in utility_roles(p,context):
            if len(chosen)>=status_limit or sum(m not in available for m in chosen)>=2: break
            if move in chosen or move in SETUP_MOVES: continue
            if move=='haze' and set(chosen)&SETUP_MOVES: continue
            if move in ('substitute','shedtail') and p.stats[0]==1: continue
            if move=='auroraveil' and p.ability!='Snow Warning' and not set(chosen)&{'snowscape','hail'}: continue
            if move in SHIELD and set(chosen)&SHIELD: continue
            chosen.append(move)
    if not chosen and not available and p.item not in NO_STATUS and pool:
        # With status moves only, Max Guard is the sole Max action.
        chosen.append(max(pool,key=lambda m:(card(p,m)[3],m)))
    status=tuple(m for m in chosen if m not in available)
    p=replace(p,selected=tuple(chosen),utility_slots=len(status))
    boost=next((m for m in chosen if m in SETUP_MOVES and not p.is_max),None)
    if boost: p=replace(p,preparation=expected_stages(p,boost))
    if len(chosen)<limit and available:
        parts=golpes(p,available,NORMAL)
        weights=WEIGHTS[INDEX[p.key]]
        for move,_ in pick_attacks(parts,limit-len(status),weights,chosen):
            if move not in chosen: chosen.append(move)
    p=replace(p,selected=tuple(chosen))
    # Only the chosen set can grant tactical value, counterplay or type changes.
    plan=strategic_plan(raw,context,p)
    p=replace(p,plan=plan,util=repertoire_utility(p,context)*.62,preferred_types=possible_types(p))
    validate_profile(p)
    return p

def validate_profile(p):
    moves=set(p.moves)
    def check(ok,reason):
        if not ok: raise ValueError((p.key,p.kind,p.context,p.ability,p.item,p.moves,reason))
    check(len(moves)==len(p.moves)<=4 and moves<=set(p.pool),'slots or movepool')
    check(set(p.plan[3])<=moves,'plan not in set')
    status={m for m in moves if card(p,m)[0]=='Status'}
    check(p.utility_slots==len(status),'status slot accounting')
    check(not status or (p.item not in NO_STATUS and (not p.is_max or status==moves)),'blocked status')
    check(p.item not in LOCKED or len(moves)<=1,'choice lock')
    check(not (p.item and (p.kind in ('Mega','Mega Z','Z-Move','Primal','Ultra') or required_item(p.key))),'activation slot')
    if p.z_type:
        check(p.z_move in moves and card(p,p.z_move)[1]==p.z_type and
              (p.z_move not in status or p.z_move in Z_STATUS),'missing crystal move')
    if p.gmax:
        check(any(card(p,m)[1]==p.gmax_type for m in moves-status),'missing G-Max attack')
    if p.plan[2]=='setup':
        setup,attack=p.plan[3]
        check(setup_gain(p,setup,attack)>0 and improves_attack(p,setup,attack),'incompatible setup')
    if any(p.preparation):
        check(any(stages(p,m)!=ZERO for m in status),'phantom preparation')
    if p.item:
        check(p.item in item_options(p,ELENCO[INDEX[p.key]]['evolves']),'ineligible item')
    check(not (status&SETUP_MOVES and 'haze' in moves),'self reset')
    return p

def pick_attacks(parts,slots,weights,required=()):
    """Maximize marginal pressure while reserving attacks needed by the plan."""
    if not parts or slots<=0: return []
    matrix=np.stack([q for _,q in parts])
    best=np.zeros(matrix.shape[1])
    picked=[]
    chosen=set()
    mandatory={j for j,(m,_) in enumerate(parts) if m in required}
    for _ in range(min(slots,len(parts))):
        gains=np.maximum(matrix-best,0.)@weights
        if chosen: gains[list(chosen)]=-1
        if mandatory:
            k=max(mandatory,key=lambda j:(gains[j],parts[j][0]))
            mandatory.remove(k)
        else:
            k=int(np.argmax(gains))
            if gains[k]<=1e-10: break
        chosen.add(k)
        picked.append(parts[k])
        best=np.maximum(best,matrix[k])
    return picked



def possible_types(p):
    if p.tera or p.is_max: return ()
    options=set()
    if p.ability=='Forecast': options.update((t,) for t in ('Fire','Water','Ice'))
    if p.ability=='Mimicry': options.update((t,) for t in ('Electric','Grass','Psychic','Fairy'))
    if p.ability=='Color Change' or 'conversion2' in p.moves:
        options.update((t,) for t in TIPOS)
    if 'reflecttype' in p.moves: options.update((t,) for t in TIPOS)
    if 'camouflage' in p.moves: options.update((t,) for t in ('Normal','Electric','Grass','Psychic','Fairy'))
    if p.ability in ('Protean','Libero') or 'conversion' in p.moves:
        options.update((card(p,m)[1],) for m in p.moves if card(p,m)[1] in TIPO and card(p,m)[0]!='Status')
    if 'roost' in p.moves and 'Flying' in p.tipos:
        options.add(tuple(t for t in p.tipos if t!='Flying') or ('Normal',))
    if 'burnup' in p.moves and 'Fire' in p.tipos:
        options.add(tuple(t for t in p.tipos if t!='Fire'))
    if 'doubleshock' in p.moves and 'Electric' in p.tipos:
        options.add(tuple(t for t in p.tipos if t!='Electric'))
    if p.states:
        options.add(tuple(p.states[0]))
    return tuple(sorted(options-{p.tipos}))


SCREENS={'lightscreen','reflect','auroraveil'}
def selecionar(i,p,context):
    raw=ELENCO[i]
    p=replace(p,context=context)
    if raw['states'] and p.kind not in ('Mega','Mega Z','Primal','Ultra','Terapagos Stellar'):
        state=raw['states']
        if p.ability==state[3]:
            p=replace(p,states=tuple(state))
    if len(item_options(p,raw['evolves']))==1:
        return prepare_profile(replace(p,item=''),context)
    # Score choices over the legal repertoire without capping the number of moves
    # available to the analysis. Choose a single item for each evaluated route.
    phys=spec=0.
    for m in p.pool:
        if card(p,m)[0]=='Status': continue
        source=contest_keys(p,m)[0]
        if source in ('higher','ratio'): source='atk' if p.stats[1]>p.stats[3] else 'spa'
        strength=projected_power(p,m)*10
        if source=='spa': spec=max(spec,strength)
        else: phys=max(phys,strength)
    total=max(phys+spec,1)
    recovery=any(m in p.pool for m in ('recover','roost','slackoff','softboiled','milkdrink','shoreup','strengthsap'))
    hazards=defesa(p.tipos,'')[TIPO['Rock']]
    score={
        'leftovers': .085 if recovery else .064, 'sitrusberry':.08 if context!='duelo' else .055,
        'chestoberry':.14 if 'rest' in p.pool else 0.,
        'lifeorb':.145 if total>1200 else .040, 'eviolite':.16, 'assaultvest':.115,
        'focussash':.19 if p.stats[0]==1 else .12 if min(p.stats[2],p.stats[4])<65 else .034,
        'choiceband':.23*phys/total, 'choicespecs':.23*spec/total,
        'choicescarf':.16 if 70<=p.stats[5]<=123 and total>1300 else .032,
        'heavydutyboots':.13 if hazards>=4 else .084 if hazards==2 else .028,
        'airballoon':.155 if defesa(p.tipos,p.ability)[TIPO['Ground']]>=4 else .065,
        'lightball':.43 if total>700 else .12, 'thickclub':.43*phys/total,
        'deepseatooth':.39*spec/total, 'deepseascale':.19,
        'flameorb':.25*phys/total, 'toxicorb':.24 if p.ability=='Poison Heal' else .23*phys/total,
        'powerherb':.20 if set(p.pool)&{'electroshot','geomancy','meteorbeam'} else 0.,
        'safetygoggles':.07, 'mentalherb':.09 if context!='duelo' and set(p.pool)&{'trickroom','tailwind','followme'} else 0.,
        'expertbelt':.07, 'rockyhelmet':.11 if context!='duelo' and p.stats[2]>=110 else .045,
        'lightclay':.18 if context!='duelo' and any(role=='barreira' for role,_ in utility_roles(p,context)) else 0,
    }
    score.update({item:.09 if t in p.tipos else .045 for item,t in TYPE_BOOST_ITEMS.items()})
    score.update({'blacksludge':score['leftovers'],'lumberry':.075,'covertcloak':.07,
        'muscleband':.12*phys/total,'wiseglasses':.12*spec/total,'widelens':.05,
        'weaknesspolicy':.10,'loadeddice':.24 if p.ability!='Skill Link' and set(p.pool)&MULTI_HIT else 0.,
        'shellbell':.065,'whiteherb':.14 if set(p.pool)&{'shellsmash','closecombat','overheat','dracometeor'} else .02,'mirrorherb':.06})
    support = .016 if context=='duelo' else .026
    # Equivalent item classes share a shortlist. Check any item-specific
    # prerequisite again on the final set, including status and Choice locks.
    groups={}
    def item_merit(name):
        value=score.get(name,0.)
        if name in NO_STATUS: category='choiceband' if name in LOCKED else 'assaultvest'
        elif name=='chestoberry' and 'rest' in p.pool or name=='powerherb' and 'geomancy' in p.pool or name in ('focussash','eviolite'):
            category=name
        else: category=''
        if category not in groups:
            option=replace(p,item=category)
            groups[category]=(strategic_plan(raw,context,option,screen=True),repertoire_utility(option,context))
        (val,_,kind,used),utility=groups[category]
        if name=='lightclay' and set(p.pool)&SCREENS: utility+=1.4
        if name in ('lifeorb',*LOCKED,'muscleband','wiseglasses') and kind in ('pass','sleep','redirect','support','pivot','transfer','field','disrupt','trap'):
            if not any(card(p,m)[0]!='Status' for m in used): value=0.
        return value+support*utility/3+.30*val
    legal=[name for name in item_options(p,raw['evolves']) if not name or score.get(name,0.)>0]
    for name in sorted(legal,key=item_merit,reverse=True):
        chosen=prepare_profile(replace(p,item=name),context)
        if item_compatible(chosen): return chosen
    raise ValueError((p.key,'no compatible equipment'))

def item_compatible(p):
    item=p.item
    if not item: return True
    moves=set(p.moves)
    gates={'lightclay':SCREENS,'chestoberry':{'rest'},'powerherb':{'electroshot','geomancy','meteorbeam'},
           'whiteherb':{'shellsmash','closecombat','overheat','dracometeor'},'loadeddice':MULTI_HIT}
    if item in gates: return bool(moves&gates[item])
    damage=[card(p,m) for m in moves if card(p,m)[0]!='Status']
    if item in TYPE_BOOST_ITEMS: return any(c[1]==TYPE_BOOST_ITEMS[item] for c in damage)
    if item in ('choiceband','muscleband'): return any(c[0]=='Physical' for c in damage)
    if item in ('choicespecs','wiseglasses'): return any(c[0]=='Special' for c in damage)
    if item in NO_STATUS or item in ('lifeorb','expertbelt','shellbell'): return bool(damage)
    return True


def best_legal_profile(i,p,context,mode):
    if p.kind in ('Mega','Mega Z'): return selecionar(i,p,context)
    abilities=tuple(dict.fromkeys([p.ability,*ELENCO[i]['abilities']]))
    if mode=='without': abilities=tuple(a for a in abilities if a!='Battle Bond')
    if len(abilities)==1: return selecionar(i,replace(p,ability=abilities[0]),context)
    def quality(option):
        attack=golpes(option,option.moves,NORMAL)
        average=float(WEIGHTS[i]@np.maximum.reduce([row for _,row in attack])) if attack else 0
        susceptibility=float(defesa(option.tipos,option.ability,option.item).mean())
        durability=float(option.bulk().mean())
        return average-.14*susceptibility+.0016*durability+.015*option.util+.45*unrestricted_value(ELENCO[i],context,mode,option)[0]
    options=[selecionar(i,replace(p,ability=a),context) for a in abilities]
    if 'Imposter' in abilities and not any(card(p,m)[0]!='Status' for m in p.pool):
        return next(r for r in options if r.ability=='Imposter')
    return max(options,key=lambda q:(quality(q),q.ability))


def native_bond(raw):
    return 'Battle Bond' in raw['abilities']

def ranked_keys(raw,options):
    return [k for k in options if k!='bond' or native_bond(raw)]

def activation(i,q,context,base):
    """Keep the actual version, movepool and item rules of this route."""
    if q.kind in ('Mega','Mega Z','Primal','Ultra','Terapagos Stellar'):
        if q.kind=='Terapagos Stellar': q=replace(q,tera='Stellar')
        return selecionar(i,q,context)
    q=replace(q,ability=base.ability,context=context)
    if q.kind=='Z-Move':
        if required_item(q.key): return None
        playable=[m for m in q.pool if card(q,m)[1] in TIPO and (card(q,m)[0]!='Status' or m in Z_STATUS)]
        if not playable: raise ValueError((q.key,'no Z activation'))
        signature=max(playable,key=lambda m:(projected_power(q,m) or card(q,m)[3],m))
        q=replace(q,z_type=card(q,signature)[1],z_move=signature)
    elif q.kind=='Tera':
        power=dict.fromkeys(TIPOS,0.)
        for m in q.pool:
            t=card(q,m)[1]
            if t in power: power[t]=max(power[t],projected_power(q,m))
        t=max(TIPOS,key=lambda t:power[t]/150-defesa((t,),q.ability).mean())
        q=replace(q,tera=t)
    elif q.kind=='Stellar': q=replace(q,tera='Stellar')
    elif q.kind=='Gigantamax':
        q=replace(q,gmax=True,gmax_type=GMAX_TYPES.get(q.key,q.tipos[0]))
    elif q.kind!='Dynamax': raise ValueError((q.key,q.kind))
    return selecionar(i,q,context)

def options(i,context,base=None):
    raw=ELENCO[i]
    regular=base or best_legal_profile(i,BASE[i],context,'without')
    if regular.ability=='Battle Bond': raise ValueError('Bond outside activation')
    out={'base':regular,'bond':selecionar(i,replace(BASE[i],ability='Battle Bond'),context)}
    for n,(route,version) in enumerate(zip(raw['routes'],raw['card_versions'],strict=True)):
        q=activation(i,row_profile(route[0],route[1:],raw['id'],version),context,regular)
        if q is not None: out[str(n)]=q
    return out

def route_profiles(i,context,choices,threats):
    """Screen the legal actions only. A stacked window must share a real set."""
    raw=ELENCO[i]
    candidates=[choices[k] for k in ranked_keys(raw,choices) if k!='base']
    def merit(p):
        hit=float(threats[i]@defesa(p.defense(),p.ability,p.item))/max(.65,min(1.8,float(p.bulk().mean()/85)))
        lane=golpes(p,p.moves,NORMAL)
        score=float(WEIGHTS[i]@np.maximum.reduce([x for _,x in lane])) if lane else 0.
        return score-.115*hit+(.010 if context=='duelo' else .022)*p.util+.45*p.plan[0]
    if not candidates: return choices['base'],choices['base'],0
    scored=sorted(((merit(p),p) for p in candidates),key=lambda pair:-pair[0])
    primary=scored[0][1]
    # Evaluate a second, combined window only when the same moves are eligible
    # across the active forms. A Max turn cannot also use a Z attack.
    layers=[primary]
    for _,p in scored[1:]:
        if p.ability=='Battle Bond' or primary.ability=='Battle Bond': continue
        if p.kind not in ('Dynamax','Gigantamax','Tera','Stellar','Mega','Mega Z','Primal','Ultra'): continue
        if p.kind in ('Mega','Mega Z','Primal','Ultra') and any(q.kind in ('Mega','Mega Z','Primal','Ultra','Z-Move') for q in layers): continue
        if p.is_max and any(q.is_max or q.z_type for q in layers): continue
        if p.tera and any(q.tera for q in layers): continue
        if not set(primary.moves)<=set(p.pool): continue
        if p.gmax and not any(card(primary,m)[1]==p.gmax_type and card(primary,m)[0]!='Status' for m in primary.moves): continue
        if (p.is_max or primary.is_max) and any(card(primary,m)[0]=='Status' for m in primary.moves): continue
        layers.append(p)
    if len(layers)>1:
        body=next((q for q in layers if q.kind in ('Mega','Mega Z','Primal','Ultra')),primary)
        maxed=next((q for q in layers if q.is_max),None)
        tera=next((q.tera for q in layers if q.tera),'')
        combo=replace(body,tera=tera,max_layer=bool(maxed),gmax=bool(maxed and maxed.gmax),
                      gmax_type=maxed.gmax_type if maxed else '',pool=primary.moves,selected=None,plan=(),preparation=ZERO)
        if all(f'{combo.cards_version}:{m}' in CARTAS for m in combo.pool):
            combo=selecionar(i,combo,context)
            scored.append((merit(combo),combo))
            scored.sort(key=lambda pair:-pair[0])
    return scored[0][1],scored[min(1,len(scored)-1)][1],len(scored)

def keep_sets(path,roster):
    """Intermediate only. Reuse the exact evaluated sets for all evidence."""
    Path(path).write_text(json.dumps([{k:vars(p) for k,p in opts.items()} for opts in roster],
                                    separators=(',',':'),allow_nan=False))

def recover_sets(path,context):
    def immutable(v):
        return tuple(map(immutable,v)) if isinstance(v,list) else v
    rows=json.loads(Path(path).read_text())
    for raw,opts in zip(ELENCO,rows,strict=True):
        for key,values in opts.items():
            p=Perfil(**{k:immutable(v) for k,v in values.items()})
            if p.key!=raw['id'] or p.context!=context: raise ValueError('incompatible set cache')
            if (p.ability=='Battle Bond')!=(key=='bond'): raise ValueError('unexpected Battle Bond')
            if not item_compatible(p): raise ValueError((p.key,p.item))
            opts[key]=validate_profile(p)
    return rows



def limited_pressure(parts, slots, weights):
    picked=pick_attacks(parts,slots,weights)
    return np.maximum.reduce([row for _,row in picked]) if picked else np.zeros(len(weights))


def press(att,defenders):
    tgt=alvo(defenders)
    raw=np.zeros((N,N))
    for i,p in enumerate(att):
        parts=golpes(p,p.moves,tgt)
        if p.selected is None: raise ValueError((p.key,'unresolved set'))
        if parts: raw[i]=np.maximum.reduce([row for _,row in parts])
        indirect = not p.is_max and p.item not in ('assaultvest','choiceband','choicespecs','choicescarf')
        if (indirect and set(p.moves)&DANO_INDIRETO) or p.ability in ('Sand Stream','Iron Barbs','Rough Skin'):
            raw[i,tgt.wonder]=np.maximum(raw[i,tgt.wonder],.85)
    for i,p in enumerate(att):
        if p.ability=='Imposter':
            # A copied opponent attacks its own typing, not Ditto's HP/type.
            raw[i]=np.maximum(raw[i],.80*np.diag(raw)+.12)
    return raw

def velocidade(sets):
    return np.asarray([
        ((1-p.states[2])*p.stats[5]+p.states[2]*p.states[1][5] if p.states else p.stats[5])
        *stage_factor(p.preparation[2])
        *(1.28 if p.item=='choicescarf' and not p.is_max else 1)
        *({'duelo':1.,'dupla':1.10,'grupo':1.15,'equipe':1.20}[p.context] if p.ability=='Battle Bond' or p.bond else 1)
        *(1.35 if p.ability=='Unburden' and p.item in ('focussash','sitrusberry') else 1)
        *(1.35 if p.ability=='Speed Boost' else 1)
        *(1.30 if p.ability in ('Swift Swim','Chlorophyll','Sand Rush','Slush Rush','Surge Surfer') and p.context!='duelo' else 1)
        *(.7 if p.ability=='Slow Start' else 1)
        for p in sets
    ])

def rock_entry_pressure(att, defenders):
    # Only a selected Stealth Rock slot contributes; one expected entry,
    # not perpetual damage. No Boots/Magic Guard entry loss.
    rock=np.array([0. if p.item=='heavydutyboots' or p.ability=='Magic Guard'
        else .125*math.prod(tipo_dano('Rock',t) for t in p.tipos) for p in defenders])
    has=np.array(['stealthrock' in p.moves
        and p.context!='duelo' for p in att])
    return has[:,None]*rock[None,:]*.55

def margin(a,b,press_a,press_b,group_weight):
    av,bv=velocidade(a),velocidade(b)
    init=.115*np.tanh((av[:,None]-bv[None,:])/42)
    support=np.array([p.util for p in a])[:,None]-np.array([p.util for p in b])[None,:]
    hazards=rock_entry_pressure(a,b)-rock_entry_pressure(b,a).T
    clash=np.tanh(1.10*(press_a-press_b.T+init+group_weight*support+hazards))
    ai=np.array([p.ability=='Imposter' for p in a])
    bi=np.array([p.ability=='Imposter' for p in b])
    if ai.any() or bi.any():
        ahp=np.array([p.stats[0] for p in a]); bhp=np.array([p.stats[0] for p in b])
        copied_hp=np.clip((ahp[:,None]-bhp[None,:])/150,-.55,.55)
        ai_scarf=np.array([p.item=='choicescarf' and not p.is_max for p in a])
        bi_scarf=np.array([p.item=='choicescarf' and not p.is_max for p in b])
        transform=np.tanh(copied_hp+.20*(ai_scarf[:,None].astype(float)-bi_scarf[None,:].astype(float)))
        clash=np.where(ai[:,None]|bi[None,:],transform,clash)
    if group_weight < .02: return clash
    # An ally can convert a free action from redirection, sleep or protection into damage.
    # Model contribution in those openings independently of the supporter's attack.
    return .69*clash+.31*np.tanh(.17*support)

# No competitive clauses: evaluate repeatable win conditions, enabling support
# and counterplay across separate duel and team contexts. These are comparative
# tactical weights, not damage multipliers or probabilities of victory.
# Each candidate is a legal route with a concrete action bundle. Value is
# estimated net initiative over a short exchange, not additional damage or a
# probability. A route may specialize; alternative routes are not added.
RECOVERY={'recover','roost','slackoff','softboiled','milkdrink','shoreup','strengthsap','synthesis','moonlight','morningsun','leechseed','healorder','lifedew','wish'}
SHIELD={'protect','detect','spikyshield','kingsshield','banefulbunker','silktrap','burningbulwark','obstruct'}
PASS={'batonpass'}
SLEEP={'spore','sleeppowder','hypnosis','sing','lovelykiss','darkvoid','yawn'}
POWDER={'spore','sleeppowder','ragepowder'}
RESET={'haze','topsyturvy','perishsong','clearsmog','roar','whirlwind','dragontail','circlethrow','heartswap'}
STOP={'encore','taunt','disable','imprison'}
PIVOT={'uturn','voltswitch','flipturn','partingshot','chillyreception','teleport'}
REDIRECT={'followme','ragepowder'}
TRAP={'shadowtag','arenatrap'}
def strategic_plan(raw,context,profile,screen=False):
    if profile.plan: return profile.plan
    moves=set(profile.moves)
    ability=profile.ability
    if profile.item in ('assaultvest','choiceband','choicespecs','choicescarf') or profile.is_max:
        moves={m for m in moves if card(profile,m)[0]!='Status'}
    moves={m for m in moves if action_available(profile,m)}
    attacks={m for m in moves if card(profile,m)[0]!='Status'}
    picks=lambda group: sorted(moves&group)
    one=lambda group: next(iter(picks(group)),None)
    hp,atk,df,spa,sd,speed=profile.stats
    # Durability governs whether a plan has time to work; priority, sash,
    # defensive typing and healing can create openings without maxing boosts.
    bulk=profile.bulk().min()
    endurance=float(np.clip((bulk-40)/65,.12,1.))
    tempo=float(np.clip(.36+.0035*(speed-50)+.24*endurance,.25,.90))
    if profile.item=='focussash': tempo=max(tempo,.75)
    if ability=='Prankster' and moves-attacks: tempo=max(tempo,.78)
    heal=one(RECOVERY); shield=one(SHIELD)
    if not heal and 'rest' in moves and profile.item=='chestoberry': heal='rest'
    shelter=one({'substitute'})
    sleep=one(SLEEP)
    if 'spore' in moves: sleep='spore'
    sleep_chance={'spore':1.,'sleeppowder':.75,'hypnosis':.60,'sing':.55,'lovelykiss':.75,'darkvoid':.50,'yawn':.65}.get(sleep,0.)
    if ability=='No Guard' and sleep and sleep!='yawn': sleep_chance=1.
    setup,follow=best_setup(profile,moves,attacks,screen)
    passable=[m for m in picks(SETUP_MOVES) if any(stages(profile,m))]
    passed=max(passable,key=lambda m:(sum(max(0,x) for x in stages(profile,m)),m),default=None)
    team=context!='duelo'
    multi=context in ('dupla','grupo')
    plans=[]
    def add(kind,required,value,attack_required=False):
        if any(m is None or m not in moves for m in required): return
        used=list(dict.fromkeys(required))
        if attack_required and not attacks.intersection(used):
            if not attacks: return
            used.append(max(attacks,key=lambda m:(projected_power(profile,m),m)))
        if len(used)>4 or (profile.item in ('choiceband','choicespecs','choicescarf') and len(used)>1): return
        plans.append((value,kind,tuple(used)))
    # Passive effects and real on-entry / switching opportunities.
    passive=0.
    if ability=='Regenerator' and team: passive+=.15
    if ability=='Poison Heal' and profile.item=='toxicorb': passive+=.18
    if ability=='Intimidate' and team: passive+=.16*(1.30 if multi else 1)
    if ability in ('Drizzle','Drought','Sand Stream','Snow Warning','Grassy Surge','Psychic Surge','Electric Surge','Misty Surge') and team: passive+=.21
    if ability in ('Good as Gold','Magic Bounce','Neutralizing Gas','Unaware','Armor Tail','Friend Guard','Purifying Salt','Magic Guard') or (ability=='Prankster' and moves-attacks): passive+=.13 if team else .10
    if ability=='Imposter': passive+=.35
    add('passive',[],passive)
    if heal and attacks: add('sustain',[heal],max(.31*endurance,passive),True)
    if heal and shield and one({'toxic','leechseed','saltcure','willowisp'}):
        add('attrition',[heal,shield,one({'toxic','leechseed','saltcure','willowisp'})],max(.47*endurance,passive))
    if ability=='Moody':
        add('moody',[],.25*endurance+passive,True)
        if shield and shelter:
            add('moody',[shield,shelter],.48*endurance+passive,True)
        if team and 'entrainment' in moves and shield:
            add('transfer',['entrainment',shield],.38*tempo+passive,True)
    if setup:
        fast=setup in ('shellsmash','quiverdance','shiftgear','filletaway') or (setup=='geomancy' and profile.item=='powerherb')
        if ability in ('Speed Boost','Simple','Moxie','Beast Boost','Soul-Heart'): fast=True
        rate=(.46 if fast else .32) if follow in SNOWBALL else (.26 if fast else .17)
        if setup in ('bellydrum','filletaway','clangoroussoul'): rate*=endurance
        if setup=='geomancy' and profile.item!='powerherb': rate*=.55
        add('setup',[setup,follow],rate*tempo+passive)
    if passed and team and 'batonpass' in moves:
        quick=passed in ('shellsmash','quiverdance','shiftgear','filletaway') or ability in ('Speed Boost','Simple')
        for extra in ([],[sleep] if sleep else [],[shield] if shield else []):
            add('pass',[passed,'batonpass',*extra],(.40 if quick else .29)*tempo+(.16*sleep_chance if extra==[sleep] and sleep else 0)+.5*passive)
    if team and ability=='Moody' and 'batonpass' in moves and shield:
        add('pass',['batonpass',shield]+([shelter] if shelter else [])+([sleep] if sleep else []),.55*tempo+passive)
    if sleep:
        accuracy=sleep_chance
        add('sleep',[sleep],.45*tempo*accuracy+passive)
        if multi and one(REDIRECT): add('redirect',[sleep,one(REDIRECT)],.48*tempo*accuracy+.22*endurance+passive)
    if team and one(PIVOT): add('pivot',[one(PIVOT)],.23*tempo+passive)
    if team and 'partingshot' in moves and 'fakeout' in moves:
        add('pivot',['fakeout','partingshot'],.39*tempo+passive)
    if team and 'shedtail' in moves: add('pass',['shedtail'],.49*tempo+passive)
    if team and one({'stealthrock','spikes','toxicspikes','stickyweb','stoneaxe','ceaselessedge'}):
        add('field',[one({'stealthrock','spikes','toxicspikes','stickyweb','stoneaxe','ceaselessedge'})],.26*tempo+passive)
    if team and one({'rapidspin','mortalspin','defog','tidyup','courtchange'}):
        add('field',[one({'rapidspin','mortalspin','defog','tidyup','courtchange'})],.23*tempo+passive)
    if team and one(RESET):
        add('disrupt',[one(RESET)],.28*tempo+passive)
    if team and 'fakeout' in moves and one({'tailwind','trickroom','coaching','knockoff','encore','taunt'}):
        add('support',['fakeout',one({'tailwind','trickroom','coaching','knockoff','encore','taunt'})],.39*tempo+passive)
    if multi:
        for group in (REDIRECT,{'wideguard','quickguard'},{'tailwind','trickroom'},{'fakeout'},{'helpinghand','coaching'},{'skillswap','entrainment','simplebeam','doodle'}):
            m=one(group)
            if m: add('redirect' if m in REDIRECT else 'support',[m],.34*tempo+passive)
    if ability in ('Shadow Tag','Arena Trap') and team:
        add('trap',[],.40*tempo+passive,True)
        if setup and follow in SNOWBALL: add('trap',[setup,follow]+([heal] if heal else []),.48*tempo+passive)
        if 'perishsong' in moves and shield:
            add('trap',['perishsong',shield]+([one(STOP)] if one(STOP) else []),.60*tempo+passive)
    if team and 'revivalblessing' in moves: add('support',['revivalblessing'],.38*tempo+passive)
    if team and ability=='Truant' and 'entrainment' in moves: add('transfer',['entrainment'],.35*tempo)
    if ability=='Wonder Guard': add('passive',[],.25)
    ohko=one({'fissure','sheercold','guillotine','horndrill'})
    if ohko: add('ohko',[ohko],(.55 if ability=='No Guard' else .21)*tempo+passive)
    if ability in ('Receiver','Power of Alchemy','Costar') and multi: add('support',[],.23*endurance+passive)
    val,kind,used=max(plans,key=lambda r:r[0])
    # Only an equipped move or an active passive response can counter a plan.
    counter=0.
    if ability in ('Unaware','Neutralizing Gas','Imposter','Magic Bounce','Good as Gold','No Guard'): counter=.23
    elif ability in ('Insomnia','Vital Spirit','Purifying Salt','Overcoat','Sturdy','Infiltrator'): counter=.12
    if profile.selected is not None:
        if one(RESET): counter=max(counter,.25)
        elif one(STOP): counter=max(counter,.17)
    return min(.80,val),counter,kind,used

def unrestricted_value(raw,context,mode,profile):
    v,c,_,_=strategic_plan(raw,context,profile)
    return v,c

def tactical_gain(context, profiles, opponents):
    plans=[strategic_plan(p,context,profile) for p,profile in zip(ELENCO,profiles)]
    attack=np.array([v for v,_,_,_ in plans]); counter=np.array([strategic_plan(p,context,q)[1] for p,q in zip(ELENCO,opponents)])
    # Plans are discounted by matchup-specific counterplay (not universal
    # prevention); Grounded trapping and powder immunities are explicit.
    gain=attack[:,None]*(1-counter[None,:])
    for i,(_,_,kind,moves) in enumerate(plans):
        if kind in ('sleep','redirect','pass') and set(moves)&POWDER:
            mask=np.array(['Grass' in p.defense() or p.ability=='Overcoat' or p.item=='safetygoggles' for p in opponents])
            gain[i,mask]*=.35
        if profiles[i].ability=='Prankster' and (kind in ('sleep','transfer','disrupt') or
                set(moves)&(STOP|{'partingshot'})) and any(card(profiles[i],m)[0]=='Status' for m in moves):
            mask=np.array(['Dark' in p.defense() for p in opponents])
            gain[i,mask]*=.35
        if kind=='trap':
            mask=np.array(['Ghost' in p.defense() or (profiles[i].ability=='Arena Trap' and ('Flying' in p.defense() or p.ability=='Levitate' or p.item=='airballoon')) for p in opponents])
            gain[i,mask]*=.20
        if kind=='ohko':
            move=next((m for m in moves if m in {'fissure','sheercold','guillotine','horndrill'}),'')
            mask=np.array([p.ability=='Sturdy' or p.is_max or
                (move=='sheercold' and 'Ice' in p.defense()) or
                (move in ('guillotine','horndrill') and 'Ghost' in p.defense() and profiles[i].ability not in GHOST_BYPASS) or
                (move=='fissure' and ('Flying' in p.defense() or p.ability=='Levitate' or p.item=='airballoon'))
                for p in opponents])
            gain[i,mask]=0.
    return plans,gain

def unrestricted_matchups(matrix, context, mode, profiles, opponents=None):
    plans,gain=tactical_gain(context,profiles,profiles if opponents is None else opponents)
    reverse=gain if opponents is None else tactical_gain(context,opponents,profiles)[1]
    # Role opportunity is less often converted in a duel; in multi/team it
    # can enable another Pokémon. Each scenario is bounded to a short exchange.
    factor={'duelo':.65,'dupla':.85,'grupo':.85,'equipe':.90}[context]
    diff=factor*(gain-reverse.T)
    direct=np.tanh(np.arctanh(np.clip(matrix,-.999999,.999999))+diff)
    if context=='duelo': return direct if opponents is None else (direct,np.zeros(N),np.zeros(N,bool))
    # A support specialist may contribute without landing an attack itself.
    # The alternative plan gets only the improvement over its existing
    # contribution, not both scores. Compare cohort midranks of net initiative
    # with the distribution of direct-role contributions in this SAME window.
    # Select the team role once against the full field, not per opposing species.
    eligible=np.array([kind in ('pass','sleep','redirect','support','pivot','transfer','trap','field','disrupt')
                       for _,_,kind,_ in plans])
    team_value=(gain*(WEIGHTS)).sum(axis=1)
    direct_value=(direct*WEIGHTS).sum(axis=1)
    # Every legal profile competes for the initiative role even if it is not
    # a dedicated supporter; zero and tied plans use the same midrank.
    ordered=np.sort(team_value); lo=np.searchsorted(ordered,team_value,side='left')
    hi=np.searchsorted(ordered,team_value,side='right')
    pct=(lo+hi)/(2*N)
    role_equivalent=np.quantile(direct_value,pct)
    gain_role=np.where(eligible,np.maximum(0,role_equivalent-direct_value),0.)
    # An alternate plan cannot contribute more than its own net initiative.
    # This caps a weak fighter's uplift without punishing its identity or
    # counting its direct role and specialist role as simultaneous.
    actual=np.minimum(gain_role,team_value)
    if opponents is not None: return direct,team_value,eligible
    adjusted=direct+actual[:,None]-actual[None,:]
    return np.clip(adjusted,-.999999,.999999)

def read_scenario(context, mode, regular=None):
    regular=regular or [best_legal_profile(i,p,context,'without') for i,p in enumerate(BASE)]
    w={'duelo':.012,'dupla':.028,'grupo':.04,'equipe':.04}[context]
    p0=press(regular,regular)
    m0=margin(regular,regular,p0,p0,w)
    if mode=='without':
        return unrestricted_matchups(m0,context,mode,regular)
    freq=np.zeros((N,len(TIPOS)))
    for i,p in enumerate(regular):
        for m in p.moves:
            cat,t,power,_,_,_=card(p,m)
            if t in TIPO and cat!='Status': freq[i,TIPO[t]]=max(freq[i,TIPO[t]],max(40,power))
    threat=WEIGHTS@freq
    threat/=np.maximum(1,threat.sum(axis=1,keepdims=True))
    roster=[options(i,context,p) for i,p in enumerate(regular)]
    if os.environ.get('AUDIT_MATRICES'):
        keep_sets(os.environ['AUDIT_MATRICES']+'-'+context+'-sets.json',roster)
    tries=[route_profiles(i,context,choices,threat) for i,choices in enumerate(roster)]
    plus=[saved[0] for saved in tries]
    second=[saved[1] for saved in tries]
    p1=press(plus,plus)
    p2=press(regular,plus); p3=press(plus,regular)
    p4=press(second,second)
    m1=margin(plus,plus,p1,p1,w)
    m2=margin(regular,plus,p2,p3,w)
    m3=margin(plus,regular,p3,p2,w)
    m4=margin(second,second,p4,p4,w)
    factors={'duelo':(.24,.40,.13,.13,.10),'dupla':(.30,.30,.15,.15,.10),
             'grupo':(.36,.26,.14,.14,.10),'equipe':(.43,.23,.12,.12,.10)}[context]
    print(f'{context}: {sum(s[2] for s in tries)} candidate configurations',flush=True)
    # Evaluate each route with its actual ability (including Mega), not the
    # untransformed profile; mix the mutually exclusive resource windows.
    r0=unrestricted_matchups(m0,context,mode,regular)
    r1=unrestricted_matchups(m1,context,mode,plus)
    r4=unrestricted_matchups(m4,context,mode,second)
    # Asymmetric windows share the same relative correction on each side.
    # Their direct effects remain independent and neither receives free access.
    r2=unrestricted_matchups(m2,context,mode,regular,plus)[0]
    r3=unrestricted_matchups(m3,context,mode,plus,regular)[0]
    return sum(x*z for x,z in zip((r0,r1,r2,r3,r4),factors))

def both_scenarios(context):
    print(context,'building sets',flush=True)
    regular=[best_legal_profile(i,p,context,'without') for i,p in enumerate(BASE)]
    return tuple(read_scenario(context,mode,regular) for mode in ('without','with'))

def label(v):
    return next(l for l,c in CORTES if v>=c)

def evaluate_context(args):
    context,mode=args
    print(mode,context,flush=True)
    return read_scenario(context,mode)


def validate_tier_separation(mode, matrices, tiers):
    """Check the tiers against actual direct comparisons, not the score cuts.

    A higher tier must hold a meaningful aggregate advantage over the tier immediately
    below it in the four contexts independently. A failed check blocks generation
    rather than silently reshuffling species or applying a population quota.
    Individual matchups can still favor a lower tier.
    """
    report={}
    populated=[tier for tier,_ in CORTES if np.any(tiers==tier)]
    for higher,lower in zip(populated,populated[1:]):
        hi=np.flatnonzero(tiers==higher)
        lo=np.flatnonzero(tiers==lower)
        margins={context:float(matrix[np.ix_(hi,lo)].mean()) for context,matrix in zip(ROLES,matrices)}
        if np.mean([margins[k] for k in ('dupla','grupo','equipe')])<MIN_TIER_MARGIN or min(margins[k] for k in ('dupla','grupo','equipe'))<0:
            raise ValueError(f"{mode}: {higher}/{lower} not competitively separated: {margins}")
        report[f"{higher}/{lower}"]={k:round(v,4) for k,v in margins.items()}
    print(mode,'direct tier separation',json.dumps(report),flush=True)
    return report


def evaluate(mode):
    workers=min(len(ROLES),max(1,int(os.environ.get('AUDIT_WORKERS','1'))))
    if os.environ.get('AUDIT_REUSE_MATRICES'):
        with np.load(os.environ['AUDIT_REUSE_MATRICES']+'-'+mode+'.npz') as saved:
            results=[saved[f'arr_{k}'] for k in range(len(ROLES))]
    elif workers==1:
        results=[evaluate_context((context,mode)) for context in ROLES]
    else:
        with ProcessPoolExecutor(max_workers=workers) as pool:
            results=list(pool.map(evaluate_context,[(context,mode) for context in ROLES]))
    # Ordinary equipment is a contextual resource, not a species attribute.
    # Split the assessment into intrinsic encounters and equipped encounters.
    # The latter retains the actual compatible Mega/Z activation windows.
    # Equal weight for two conditions, not additional points for inventory.
    intrinsic_path=os.environ.get('AUDIT_INTRINSIC_MATRICES')
    if intrinsic_path:
        intrinsic=np.load(intrinsic_path+'-'+mode+'.npz')
        results=[(.5*matrix+.5*intrinsic[f'arr_{k}']) for k,matrix in enumerate(results)]
    return rank_matrices(mode,results)

def rank_matrices(mode,results):
    # Three opponent pools are evaluated for EVERY representative in EVERY
    # context. Smooth weights include every opponent (no arbitrary top-N gate).
    # Center panels on their full-roster mean to remove the common difficulty
    # shift from facing stronger opponents, not to prescribe a distribution.
    for name,mat in zip(ROLES,results,strict=True):
        if mat.shape!=(N,N) or not np.isfinite(mat).all() or np.max(np.abs(mat))>1.000001 or not np.allclose(mat,-mat.T,atol=1e-8):
            raise ValueError((mode,name,'invalid or asymmetric matchup matrix'))
    combined=np.mean(results,axis=0)
    preliminary=(combined*WEIGHTS).sum(axis=1)
    panels=[]
    for matrix in results:
        for intensity in (0.,4.,8.):
            peer=np.exp(intensity*preliminary)
            pw=np.broadcast_to(peer,(N,N)).copy()
            np.fill_diagonal(pw,0)
            pw/=pw.sum(axis=1,keepdims=True)
            panel=(matrix*pw).sum(axis=1)
            panels.append(panel-panel.mean())
    panels=np.asarray(panels).reshape(len(ROLES),3,N)
    by_opponent=panels.mean(axis=0)
    # Singles, doubles, group and full-team panels all count equally.
    # The least favorable opponent panel prevents one favorable environment from determining rank;
    # average contexts equally, so an exceptional team specialist isn't
    # discarded solely because its duel is weak. Penalize cross-pool volatility.
    vals=by_opponent.min(axis=0)
    
    ranks=np.argsort(np.argsort(-by_opponent,axis=1,kind='stable'),axis=1,kind='stable')+1
    print(mode,'panel median rank span',float(np.median(ranks.max(axis=0)-ranks.min(axis=0))),flush=True)
    if os.environ.get('AUDIT_MATRICES'):
        np.savez_compressed(os.environ['AUDIT_MATRICES']+'-panels-'+mode+'.npz',panels=panels,ranks=ranks,score=vals)
    if os.environ.get('AUDIT_MATRICES'):
        np.savez_compressed(os.environ['AUDIT_MATRICES']+'-'+mode+'.npz', *results)
    print(mode,'net range',np.min(vals),np.quantile(vals,[.05,.25,.5,.75,.95]),np.max(vals),flush=True)
    scores=np.clip(70+48*vals,1,100)
    ranked={p['id']:{'score':round(float(scores[i]),1),'tier':label(round(float(scores[i]),1))} for i,p in enumerate(ELENCO)}
    validate_tier_separation(mode,results,np.array([ranked[p['id']]['tier'] for p in ELENCO]))
    return ranked

def main():
    published=json.loads(Path(sys.argv[1]).read_text())
    # All 324 attacker/defender pairs must match the current game catalogue.
    normalized={k.title():[sorted(t.title() for t in lane) for lane in row]
                for k,row in published['chart'].items()}
    assert normalized=={k:[sorted(lane) for lane in row] for k,row in DATA['chart'].items()}
    assert multiplicador('Psychic',('Dark','Poison'))==0
    assert multiplicador('Ground',('Electric','Flying'))==0
    assert multiplicador('Ground',('Electric',),'Levitate')==0
    assert multiplicador('Ice',('Ground','Flying'))==4
    assert multiplicador('Fire',('Water','Dragon'))==.25
    assert multiplicador('Ice',('Water','Ground'),override='freezedry')==4
    assert multiplicador('Fighting',('Ghost','Normal'),override='spectral')==2
    by_id={p['id']:p for p in published['profiles']}
    assert set(by_id)=={p['id'] for p in ELENCO}
    for p in ELENCO:
        q=by_id[p['id']]
        normalize=lambda m:m.replace('-','').replace('visegrip','vicegrip')
        assert {normalize(published['moves'][i]) for i in q['moves']}=={normalize(m) for m in p['kit'][-1]},p['id']
    mode=sys.argv[4] if len(sys.argv)>4 else 'both'
    modes=('without','with') if mode=='both' else (mode,)
    assert all(m in ('without','with') for m in modes)
    if mode=='both' and not any(os.environ.get(v) for v in ('AUDIT_REUSE_MATRICES','AUDIT_INTRINSIC_MATRICES')):
        workers=min(len(ROLES),max(1,int(os.environ.get('AUDIT_WORKERS','1'))))
        if workers==1: both=list(map(both_scenarios,ROLES))
        else:
            with ProcessPoolExecutor(max_workers=workers) as pool:
                both=list(pool.map(both_scenarios,ROLES))
        results={m:rank_matrices(m,list(matrices)) for m,matrices in zip(modes,zip(*both),strict=True)}
    else: results={m:evaluate(m) for m in modes}
    out={p['id']:{m:results[m][p['id']] for m in modes} for p in ELENCO}
    Path(sys.argv[2]).write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
if __name__=='__main__': main()
