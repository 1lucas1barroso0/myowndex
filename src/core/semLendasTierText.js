// Short tactical readings of the estimated tier. These are editorial descriptions
// of verifiable characteristics, not inferred contributions to the numerical model.
import { semLendasBattleForms, semLendasMatchup, semLendasMoveClass, semLendasMoves, semLendasRanking, semLendasData } from "./semLendas.js";
import { formatEnglishName } from "./names.js";

const types = { normal: "Normal", fire: "Fogo", water: "Água", electric: "Elétrico", grass: "Planta",
    ice: "Gelo", fighting: "Lutador", poison: "Veneno", ground: "Terra", flying: "Voador",
    psychic: "Psíquico", bug: "Inseto", rock: "Pedra", ghost: "Fantasma", dragon: "Dragão",
    dark: "Sombrio", steel: "Aço", fairy: "Fada" };
const statNames = ["HP", "Ataque", "Defesa", "Ataque Especial", "Defesa Especial", "Velocidade"];
const join = list => list.join(" e ");
const typeList = values => join(values.map(t => types[t]));

// Signature mechanics and exceptional cases that cannot be explained by base stats alone.
const editorial = {
    "glalie": [
        "Moody e Protect ajudam a acumular estágios; Substitute protege e Sheer Cold ameaça nocautes.",
        "Tera cobre fraquezas durante a preparação de Moody; Sheer Cold ameaça alvos compatíveis."
    ],
    "scovillain": [
        "Moody, Leech Seed, Protect e Substitute favorecem a preparação, mas exigem espaço para agir.",
        "Tera pode sustentar a estratégia de Moody; a Mega Evolução troca essa habilidade pela própria da forma."
    ],
    "octillery": [
        "Moody pode fortalecer Octillery com o tempo; a lentidão limita sua chance de preparação.",
        "Dynamax ou Tera ampliam suas opções; Moody ainda precisa de tempo para gerar vantagem."
    ],
    "bibarel": [
        "Simple, Unaware e Moody são opções diferentes: pode acumular, ignorar ou buscar aumentos aleatórios.",
        "Tera protege contra fraquezas; Simple, Unaware e Moody continuam sendo alternativas, não efeitos simultâneos."
    ],
    "passimian": [
        "Receiver pode herdar a habilidade de um aliado derrotado; Defiant é uma alternativa ofensiva.",
        "Tera melhora resistências e Receiver pode herdar habilidades compatíveis em duplas."
    ],

    "incineroar": [
        "Intimidate, Fake Out e Parting Shot enfraquecem os rivais e dão espaço aos aliados.",
        "Tera prolonga sua presença em campo; Intimidate e Parting Shot continuam valiosos contra Pokémon transformados."
    ],
    "scizor": [
        "Technician e Swords Dance fazem de Bullet Punch um ataque prioritário muito forte.",
        "Mega Scizor melhora a força e a resistência de Bullet Punch; Tera pode evitar a fraqueza a Fogo."
    ],
    "pinsir": [
        "Ataque alto e Swords Dance dão força aos golpes físicos, mas falta resistência especial.",
        "Mega Pinsir ganha Aerilate, que transforma seus golpes Normais em ataques Voadores muito fortes."
    ],
    "gardevoir": [
        "Moonblast e Psychic aproveitam o alto Ataque Especial. Também protege e fortalece aliados.",
        "Mega Gardevoir usa Pixilate para transformar Hyper Voice em um forte ataque de Fada."
    ],
    "rhyperior": [
        "Ataque e Defesa altos; Solid Rock reduz o dano das fraquezas, mas Água e Planta ainda ameaçam.",
        "Tera pode eliminar as fraquezas quádruplas; Dynamax amplia sua resistência e força física."
    ],
    "milotic": [
        "Recover e a alta Defesa Especial ajudam a resistir; Competitive pune reduções de atributos.",
        "Tera melhora suas resistências sem abrir mão de Recover e Competitive."
    ],
    "flygon": [
        "Boa Velocidade, Earthquake e Levitate permitem atacar e entrar em campo contra Terra.",
        "Tera Aço cobre Gelo, e Levitate mantém a imunidade a Terra."
    ],
    "decidueye": [
        "Spirit Shackle prende o alvo; combina boa força ofensiva e golpes de apoio.",
        "Tera Fantasma reforça Spirit Shackle e pode ajudá-lo a sobreviver aos confrontos."
    ],
    "glaceon": [
        "Ice Beam causa muito dano, mas a lentidão e as poucas resistências dificultam atacar.",
        "Tera melhora sua defesa, mas Glaceon continua lento."
    ],
    "mimikyu": [
        "Disguise abre espaço para Swords Dance; Shadow Sneak ajuda a finalizar rivais.",
        "Disguise facilita a preparação de Swords Dance e o Mimikium Z concentra muito dano."
    ],
    "meowscarada": [
        "Flower Trick sempre acerta criticamente; Knock Off e U-turn aproveitam sua Velocidade.",
        "Tera Planta reforça Flower Trick, mas Meowscarada continua frágil."
    ],
    "lucario": [
        "Ataca bem pelos dois lados e conta com Extreme Speed, mas é frágil.",
        "Mega Lucario ganha Velocidade e Adaptability, tornando seus golpes ainda mais fortes."
    ],
    "empoleon": [
        "Água e Aço dão muitas resistências; combina ataque especial forte e recuperação.",
        "Tera pode proteger de Terra, e Max Steelspike reforça a Defesa dos aliados."
    ],
    "greninja": [
        "Velocidade alta e Protean permitem explorar fraquezas rapidamente, mas é frágil.",
        "Mega Greninja ganha poder de ataque. Antes da Mega Evolução, Protean permite mudar de tipo ao usar um golpe."
    ],
    "breloom": [
        "Spore abre espaço para atacar; Technician fortalece Mach Punch.",
        "Tera pode eliminar a fraqueza quádrupla a Voador, facilitando Spore e Mach Punch."
    ],
    "blissey": [
        "Resiste muito bem a ataques especiais e se cura com Soft-Boiled; golpes físicos são seu ponto fraco.",
        "Tera Fantasma evita golpes Lutadores, mas a Defesa Física continua baixa."
    ],
    "chansey": [
        "Eviolite e Soft-Boiled tornam Chansey difícil de derrotar com ataques especiais.",
        "Tera Fantasma protege de Lutador sem perder Eviolite; golpes físicos ainda ameaçam."
    ],
    "snorlax": [
        "HP e Defesa Especial enormes sustentam seu alto Ataque, mesmo sendo lento.",
        "Gigantamax amplia seu HP e G-Max Replenish pode recuperar Berries usadas."
    ],
    "clefable": [
        "Magic Guard ou Unaware, recuperação e Moonblast fazem dele um parceiro resistente e versátil.",
        "Mega Clefable amplia a força especial; Tera pode preservar Magic Guard ou Unaware com melhores resistências."
    ],
    "tyrantrum": [
        "Rock Head permite usar Head Smash sem recuo, aproveitando seu alto Ataque.",
        "Tera defensivo cobre fraquezas ou Tera Pedra reforça Head Smash."
    ],
    "garganacl": [
        "Purifying Salt, Salt Cure e Recover permitem resistir e desgastar rivais.",
        "Tera melhora suas resistências, deixando Salt Cure e Recover ainda mais difíceis de superar."
    ],
    "tinkaton": [
        "Gigaton Hammer causa muito dano; Knock Off e Thunder Wave ajudam a equipe.",
        "Tera cobre Fogo ou Terra, mas a força limitada dos demais golpes pesa contra rivais transformados."
    ],
    "gholdengo": [
        "Good as Gold bloqueia golpes de Status e Make It Rain causa muito dano.",
        "Tera melhora suas resistências ou reforça Make It Rain sem perder Good as Gold."
    ],
    "kingambit": [
        "Supreme Overlord e Sucker Punch fazem dele uma ameaça no fim da luta.",
        "Tera Fantasma elimina a fraqueza a Lutador e abre espaço para Supreme Overlord."
    ],
    "clodsire": [
        "Recuperação, Toxic e Water Absorb ou Unaware fazem dele uma boa defesa especial.",
        "Tera cobre fraquezas sem perder Water Absorb ou Unaware; seu dano continua limitado."
    ],
    "annihilape": [
        "Rage Fist cresce a cada golpe recebido, enquanto Drain Punch recupera HP.",
        "Tera melhora sua defesa e dá mais tempo para fortalecer Rage Fist."
    ],
    "maushold": [
        "Technician e Population Bomb causam muito dano; Friend Guard também ajuda aliados.",
        "Tera Normal amplia Population Bomb, mas Fantasmas e sua fragilidade limitam o ataque."
    ],
    "skeledirge": [
        "Torch Song aumenta seu Ataque Especial enquanto Unaware e Slack Off sustentam a defesa.",
        "Tera cobre fraquezas e dá mais tempo para acumular força com Torch Song."
    ],
    "quaquaval": [
        "Aqua Step aumenta a Velocidade e Moxie aumenta o Ataque após nocautes.",
        "Tera Água fortalece Aqua Step, ajudando a conseguir o primeiro nocaute e ativar Moxie."
    ],
    "corviknight": [
        "Aço e Voador, Defesa alta e Roost tornam Corviknight um defensor resistente.",
        "Gigantamax oferece G-Max Wind Rage; Tera pode cobrir Fogo ou Elétrico."
    ],
    "magikarp": [
        "Ataque muito baixo e poucos golpes úteis.",
        "Dynamax aumenta o HP, mas não resolve o Ataque muito baixo."
    ],
    "ditto": [
        "Imposter copia o rival e pode virar o jogo contra quem aumentou os próprios atributos.",
        "Imposter continua útil contra rivais fortalecidos, mas não garante acesso às gimmicks copiadas."
    ],
    "smeargle": [
        "Sketch combina Spore, Moody e Baton Pass; o baixo HP e as Defesas exigem proteção.",
        "Moody e Baton Pass criam apoios fortes; Tera pode proteger Smeargle, mas sua fragilidade permanece."
    ],
    "shedinja": [
        "Wonder Guard bloqueia muitos ataques, mas qualquer dano que passe derruba seu único HP.",
        "Tera pode reduzir fraquezas de Wonder Guard, mas o dano indireto continua fatal."
    ],
    "shuckle": [
        "Defesas enormes, Sticky Web e Stealth Rock ajudam a equipe; quase não causa dano.",
        "Tera melhora resistências, mas não corrige a falta de força ofensiva."
    ],
    "slaking": [
        "Truant limita Slaking em duelo; Skill Swap de um aliado pode liberar seu Ataque e HP enormes.",
        "Skill Swap de um aliado remove Truant; Tera e Dynamax podem ampliar sua ameaça."
    ],
    "palafin": [
        "Zero to Hero libera uma forma muito forte após a troca; Jet Punch ataca com prioridade.",
        "Tera Água reforça Jet Punch da forma Hero, que já tem Ataque enorme."
    ],
    "wishiwashi": [
        "Schooling dá grande força e resistência, perdidas quando seu HP cai demais.",
        "Tera fortalece seus ataques de Água, mas é preciso preservar o HP para manter Schooling."
    ],
    "pikachu": [
        "Light Ball dá força aos ataques e Nuzzle paralisa; Pikachu é bastante frágil.",
        "Gigantamax paralisa rivais com G-Max Volt Crash, mas Pikachu continua dependente de Light Ball."
    ],
    "gengar": [
        "Ataque Especial e Velocidade altos fazem Shadow Ball e Sludge Bomb ameaças imediatas.",
        "Mega Gengar ganha ainda mais força e Velocidade; Gigantamax também pode prender rivais."
    ],
    "aerodactyl": [
        "Velocidade altíssima, Rock Slide e Stealth Rock dão controle desde o início da luta.",
        "Mega Aerodactyl soma Tough Claws à ótima Velocidade; Tera pode cobrir suas fraquezas."
    ],
    "dracovish": [
        "Strong Jaw torna Fishious Rend devastador quando Dracovish age primeiro.",
        "Tera Água amplia Fishious Rend, mas o controle de Velocidade continua decisivo."
    ],
    "ursalunabloodmoon": [
        "Blood Moon e Mind's Eye causam dano até em Fantasmas; é forte, mas lento.",
        "Tera Normal ou Normalium Z amplia o poder de Blood Moon, apesar da baixa Velocidade."
    ],
    "sneasler": [
        "Ataque e Velocidade altos, Dire Claw e Unburden permitem finalizar rivais rapidamente.",
        "Tera Voador cobre Terra e reforça Acrobatics, que combina bem com Unburden."
    ],
    "samurotthisui": [
        "Sharpness fortalece Ceaseless Edge, que causa dano e espalha Spikes.",
        "Tera Veneno cobre Fada e Planta sem perder a força de Sharpness."
    ],
    "basculegion": [
        "Adaptability e Last Respects fazem dele um grande finalizador quando aliados caem.",
        "Tera Fantasma amplia ainda mais Last Respects no fim da luta."
    ],
    "chandelure": [
        "Ataque Especial enorme e Flash Fire fazem dele um atacante forte, embora não muito rápido.",
        "Mega Chandelure chega a 175 de Ataque Especial e melhora as duas Defesas."
    ],
    "ceruledge": [
        "Bitter Blade recupera HP enquanto ataca; Shadow Sneak finaliza rivais rápidos.",
        "Mesmo com Tera, rivais transformados podem resistir a Bitter Blade e Shadow Sneak."
    ],
    "aegislash": [
        "Stance Change alterna altas Defesas e alto poder ofensivo; King's Shield ajuda a controlar a troca.",
        "Tera melhora as resistências sem perder a alternância de Stance Change."
    ],
    "unown": [
        "Hidden Power é sua única opção de ataque, e seus atributos são baixos.",
        "Nem Tera nem Dynamax resolvem o repertório limitado a Hidden Power."
    ],
    "eiscue": [
        "Ice Face protege do primeiro golpe físico, mas não de ataques especiais.",
        "Tera facilita a preparação de Belly Drum, mas ataques especiais contornam Ice Face."
    ],
    "minior": [
        "Shields Down libera uma forma veloz e ofensiva; Shell Smash reforça essa vantagem.",
        "Tera pode proteger Minior durante Shell Smash, antes de aproveitar a forma Core."
    ],
    "armarouge": [
        "Armor Cannon e Expanding Force aproveitam seu alto Ataque Especial; Wide Guard protege aliados.",
        "Tera Psíquico reforça Expanding Force; Tera defensivo ajuda Armarouge a resistir e usar Wide Guard."
    ],
    "gallade": [
        "Sharpness fortalece Sacred Sword e Psycho Cut, que aproveitam seu alto Ataque.",
        "Mega Gallade ganha força e Velocidade; a forma regular pode manter Sharpness com Tera."
    ],
    "toucannon": [
        "Skill Link garante todos os acertos de Bullet Seed e Rock Blast; Beak Blast pune contato físico.",
        "Tera reforça seus ataques, mas a baixa Velocidade pesa contra rivais transformados."
    ],
    "venusaur": [
        "Chlorophyll, Sleep Powder e Giga Drain fazem dele um bom atacante e parceiro de apoio.",
        "Mega Venusaur reduz o dano de Fogo e Gelo com Thick Fat e ganha resistência."
    ],
    "blastoise": [
        "Shell Smash transforma sua boa resistência em uma ameaça ofensiva veloz.",
        "Mega Blastoise fortalece seus golpes de pulso com Mega Launcher."
    ],
    "arcanine": [
        "Intimidate e Will-O-Wisp enfraquecem atacantes físicos; Flare Blitz e Extreme Speed ameaçam.",
        "Tera melhora as resistências de um atacante que também protege a equipe com Intimidate."
    ],
    "arcaninehisui": [
        "Rock Head permite usar Head Smash e Flare Blitz sem recuo, mas Água e Terra ameaçam muito.",
        "Tera pode eliminar as fraquezas quádruplas de um atacante capaz de usar Head Smash sem recuo."
    ],
    "machamp": [
        "Guts ou No Guard tornam seus golpes físicos muito perigosos; Wide Guard ajuda aliados.",
        "Dynamax dá resistência, mas Machamp ainda depende de apoio para agir antes de rivais rápidos."
    ],
    "slowbro": [
        "Regenerator, boa Defesa e Trick Room fazem dele um ótimo parceiro para equipes lentas.",
        "Mega Slowbro amplia muito a Defesa; Tera preserva Regenerator para trocas."
    ],
    "slowbrogalar": [
        "Regenerator e Trick Room sustentam um atacante que pode usar golpes físicos ou especiais.",
        "Tera cobre suas fraquezas e mantém a recuperação de Regenerator."
    ],
    "mukalola": [
        "Bom HP, Defesa Especial e Knock Off; Poison Touch pode desgastar quem recebe seus ataques.",
        "Tera pode cobrir Terra e preservar sua boa resistência especial."
    ],
    "exeggutor": [
        "Ataque Especial alto; Chlorophyll ou Trick Room compensam a lentidão.",
        "Tera cobre a fraqueza a Inseto e ajuda os fortes ataques especiais de Exeggutor."
    ],
    "exeggutoralola": [
        "Ataque Especial alto e Trick Room aproveitam a lentidão; Gelo é uma grande ameaça.",
        "Tera elimina a fraqueza quádrupla a Gelo e abre espaço para atacar."
    ],
    "starmie": [
        "Velocidade, Recover e ampla variedade de ataques especiais permitem enfrentar muitos tipos.",
        "Mega Starmie ganha atributos e Tera é uma alternativa para mudar suas resistências."
    ],
    "lapras": [
        "HP alto e Freeze-Dry permitem resistir e ameaçar até outros Pokémon de Água.",
        "Gigantamax cria proteção para a equipe com G-Max Resonance."
    ],
    "slowking": [
        "Regenerator e boa Defesa Especial sustentam Trick Room e ataques especiais.",
        "Tera ajuda a manter Regenerator e sua função de controle por mais tempo."
    ],
    "slowkinggalar": [
        "Regenerator, boa Defesa Especial e forte ataque especial sustentam trocas e Trick Room.",
        "Tera pode cobrir fraquezas sem abrir mão da recuperação de Regenerator."
    ],
    "skarmory": [
        "Defesa alta, imunidade a Terra e Spikes ajudam a proteger a equipe e desgastar rivais.",
        "Tera pode cobrir Fogo ou Elétrico enquanto mantém sua ótima Defesa."
    ],
    "porygon2": [
        "Eviolite e Recover fazem dele um defensor difícil de derrubar; Icy Wind ajuda a equipe.",
        "Tera melhora suas resistências, mas rivais transformados podem forçar mais recuperação."
    ],
    "hariyama": [
        "Muito HP, Guts e Fake Out permitem atacar forte e abrir espaço aos aliados.",
        "Dynamax amplia o HP, mas a baixa Velocidade e as Defesas pesam contra rivais transformados."
    ],
    "medicham": [
        "Pure Power dobra o Ataque; Fake Out e golpes prioritários ajudam a aproveitar essa força.",
        "Mega Medicham combina Pure Power com Ataque e Velocidade maiores."
    ],
    "grumpig": [
        "Thick Fat, boa Defesa Especial e golpes de controle ajudam a equipe a resistir.",
        "Tera melhora resistências, mas seu ataque é menos ameaçador contra rivais transformados."
    ],
    "altaria": [
        "Boa defesa e Roost sustentam Tailwind, mas Gelo é uma fraqueza grave.",
        "Mega Altaria elimina a fraqueza quádrupla a Gelo e ganha Pixilate."
    ],
    "chimecho": [
        "Levitate, recuperação e Trick Room dão utilidade aos aliados, mas falta força física.",
        "Mega Chimecho melhora os atributos e ganha novas resistências."
    ],
    "torterra": [
        "Shell Smash aproveita seu alto Ataque; a boa Defesa dá espaço para se preparar.",
        "Tera cobre a fraqueza quádrupla a Gelo e facilita Shell Smash."
    ],
    "infernape": [
        "Velocidade, boa força dos dois lados e Fake Out oferecem ataque e apoio rápidos.",
        "Tera reforça seus ataques fortes, e Dynamax dá mais resistência ao atacante veloz."
    ],
    "staraptor": [
        "Intimidate ou Reckless combinam com Brave Bird e seu alto Ataque.",
        "Tera Voador reforça Brave Bird; Dynamax pode aumentar a Velocidade da equipe."
    ],
    "luxray": [
        "Intimidate e alto Ataque permitem enfraquecer rivais e ameaçar com golpes físicos.",
        "Tera cobre Terra, mas Luxray continua mais lento que muitos rivais transformados."
    ],
    "bronzong": [
        "Defesas altas, Levitate ou Heatproof e Trick Room sustentam equipes lentas.",
        "Tera amplia suas opções defensivas, mas o dano limitado pesa contra rivais transformados."
    ],
    "electivire": [
        "Ataque alto e variedade de golpes físicos permitem explorar várias fraquezas.",
        "Tera reforça o ataque ou cobre Terra; Dynamax aproveita sua variedade de golpes."
    ],
    "mamoswine": [
        "Ataque alto, Earthquake e Ice Shard ameaçam rivais rápidos e Dragões.",
        "Tera pode cobrir fraquezas enquanto mantém a força de Earthquake e Ice Shard."
    ],
    "porygonz": [
        "Adaptability e alto Ataque Especial tornam os ataques Normais muito fortes.",
        "Tera Normal amplia a força de Adaptability e Z-Move oferece dano concentrado."
    ],
    "emboar": [
        "Reckless fortalece golpes com recuo; muito HP e alto Ataque sustentam o dano.",
        "Mega Emboar ganha força e resistência para aproveitar seus golpes físicos."
    ],
    "musharna": [
        "Muito HP, Ataque Especial alto e Trick Room favorecem batalhas com parceiros lentos.",
        "Tera melhora as resistências e Dynamax aproveita seu alto HP."
    ],
    "audino": [
        "Regenerator, muito HP e golpes de cura ajudam aliados, mas causa pouco dano.",
        "Mega Audino ganha Defesas altas e o tipo Fada, reforçando seu papel de apoio."
    ],
    "conkeldurr": [
        "Guts e Ataque enorme tornam Drain Punch e Mach Punch muito fortes.",
        "Tera Lutador reforça seus ataques, ou Tera defensivo ajuda a manter Guts em campo."
    ],
    "darmanitangalar": [
        "Gorilla Tactics e Ataque enorme causam dano imediato; fica preso ao golpe escolhido.",
        "Tera Gelo reforça seus ataques; Gorilla Tactics dá força imediata, mas limita sua escolha de golpes."
    ],
    "sigilyph": [
        "Magic Guard evita dano indireto e permite aproveitar Calm Mind e recuperação.",
        "Tera melhora suas resistências sem abandonar Magic Guard."
    ],
    "archeops": [
        "Ataque e Velocidade altos, mas Defeatist reduz sua força quando perde muito HP.",
        "Dynamax aumenta a resistência, mas Defeatist ainda reduz sua força quando o HP baixa."
    ],
    "reuniclus": [
        "Muito HP e Ataque Especial; Magic Guard e Trick Room ajudam a atacar por mais tempo.",
        "Tera cobre fraquezas e preserva Magic Guard durante sua preparação."
    ],
    "jellicent": [
        "Water Absorb, Recover e Trick Room ajudam a controlar a luta com boa Defesa Especial.",
        "Tera cobre fraquezas enquanto mantém a recuperação e o controle de Trick Room."
    ],
    "eelektross": [
        "Levitate elimina sua fraqueza natural a Terra; ataca bem pelos dois lados.",
        "Tera pode combinar novas resistências com Levitate, mantendo ataques variados."
    ],
    "beheeyem": [
        "Analytic recompensa agir depois, e Trick Room aproveita sua lentidão e alto Ataque Especial.",
        "Tera fortalece seu ataque especial ou cobre fraquezas durante Trick Room."
    ],
    "golurk": [
        "Iron Fist e alto Ataque fazem seus socos fortes; tem duas imunidades pelos tipos.",
        "Tera melhora a defesa, mas a lentidão pode pesar contra rivais transformados."
    ],
    "braviary": [
        "Defiant pune redução de atributos e Brave Bird aproveita o alto Ataque.",
        "Tera Voador reforça Brave Bird; Max Airstream acelera a equipe."
    ],
    "braviaryhisui": [
        "Tinted Lens torna seus ataques especiais difíceis de resistir; Tailwind apoia aliados.",
        "Dynamax pode melhorar a Velocidade, mas sua defesa limita o tempo em campo."
    ],
    "volcarona": [
        "Quiver Dance aumenta força especial, resistência especial e Velocidade de uma vez.",
        "Tera elimina a fraqueza quádrupla a Pedra e facilita Quiver Dance."
    ],
    "chesnaught": [
        "Defesa alta, Spiky Shield e ataques de recuperação sustentam o combate físico.",
        "Tera cobre a fraqueza quádrupla a Voador; sua Defesa segue valiosa."
    ],
    "delphox": [
        "Ataque Especial e Velocidade altos, com Nasty Plot e bons golpes de Fogo e Psíquico.",
        "Mega Delphox aumenta sua força especial e Velocidade."
    ],
    "gogoat": [
        "HP enorme, Sap Sipper e Horn Leech sustentam ataques físicos e recuperação.",
        "Tera melhora as resistências, mas Gogoat tem dificuldade contra ataques físicos muito fortes."
    ],
    "hawlucha": [
        "Unburden e Swords Dance permitem atacar muito rápido após consumir o item.",
        "Tera Voador fortalece Acrobatics e facilita aproveitar Unburden."
    ],
    "trevenant": [
        "Harvest e recuperação sustentam o combate prolongado; Trick Room aproveita a lentidão.",
        "Tera cobre fraquezas enquanto Harvest pode recuperar Berries usadas."
    ],
    "noivern": [
        "Velocidade alta e Tailwind ajudam a equipe; Gelo ameaça bastante.",
        "Tera cobre a fraqueza quádrupla a Gelo, permitindo aproveitar sua Velocidade."
    ],
    "decidueyehisui": [
        "Triple Arrows enfraquece defesas e aproveita seu alto Ataque; Voador ameaça muito.",
        "Tera pode cobrir a fraqueza quádrupla a Voador, dando espaço para Triple Arrows."
    ],
    "primarina": [
        "Ataque e Defesa Especiais altos, com bons golpes de Água e Fada.",
        "Tera reforça seus ataques especiais ou protege suas Defesas; Dynamax aproveita o bom HP."
    ],
    "oricoriopompom": [
        "Dancer copia golpes de dança, e Revelation Dance aproveita seu ataque especial; Tailwind apoia aliados.",
        "Tera muda suas resistências e pode reforçar Revelation Dance, mas sua Defesa é modesta."
    ],
    "tsareena": [
        "Queenly Majesty bloqueia golpes prioritários contra a equipe; alto Ataque e recuperação ajudam.",
        "Tera cobre fraquezas, mas a Velocidade mediana dificulta enfrentar rivais transformados."
    ],
    "oranguru": [
        "Instruct permite ao aliado repetir um golpe, e Trick Room favorece equipes lentas.",
        "Tera ajuda a resistir, mas seu maior valor continua no apoio, não na transformação."
    ],
    "golisopod": [
        "First Impression aproveita o alto Ataque e a Defesa é ótima; Emergency Exit força trocas.",
        "Mega Golisopod melhora seus atributos; Emergency Exit limita a permanência da forma regular."
    ],
    "turtonator": [
        "Boa Defesa e Shell Smash permitem preparar ataques especiais fortes.",
        "Tera ajuda na preparação, mas precisa de tempo para superar rivais transformados."
    ],
    "drampa": [
        "Ataque Especial enorme e Berserk recompensam sobreviver a golpes; é muito lento.",
        "Tera cobre fraquezas e Dynamax amplia o HP para aproveitar seu Ataque Especial."
    ],
    "cinderace": [
        "Velocidade e Ataque altos, com Libero e Pyro Ball para pressionar rivais.",
        "Gigantamax oferece G-Max Fireball, mas a resistência limitada pesa contra rivais transformados."
    ],
    "hatterene": [
        "Magic Bounce devolve vários golpes de Status; Trick Room aproveita o alto Ataque Especial.",
        "Gigantamax pode confundir rivais com G-Max Smite; Tera cobre fraquezas."
    ],
    "grimmsnarl": [
        "Prankster dá prioridade a barreiras e outros golpes de apoio; também tem alto Ataque.",
        "Tera ajuda a manter barreiras em campo; Gigantamax oferece G-Max Snooze."
    ],
    "mrrime": [
        "Bom Ataque Especial, Fake Out e controle de Velocidade ajudam a equipe.",
        "Tera melhora resistências do tipo Gelo e mantém suas opções de apoio."
    ],
    "indeedeef": [
        "Psychic Surge bloqueia prioridades contra alvos no chão, e Follow Me protege aliados.",
        "Tera melhora a defesa enquanto Psychic Surge protege parceiros de golpes prioritários."
    ],
    "wyrdeer": [
        "Intimidate, bom HP e Trick Room ajudam parceiros lentos, com força dos dois lados.",
        "Tera melhora resistências sem perder Intimidate e Trick Room."
    ],
    "kleavor": [
        "Sharpness fortalece Stone Axe, que causa dano e prepara Stealth Rock.",
        "Tera reforça Stone Axe ou cobre fraquezas, mantendo a pressão de Sharpness."
    ],
    "overqwil": [
        "Intimidate, alto Ataque e Spikes combinam pressão física e apoio.",
        "Tera pode cobrir Terra enquanto mantém Intimidate ou reforçar seus ataques."
    ],
    "bellibolt": [
        "Electromorphosis fortalece ataques Elétricos após receber golpes; tem bastante HP.",
        "Dynamax aumenta a resistência, mas a lentidão pesa contra rivais transformados."
    ],
    "bombirdier": [
        "Rocky Payload fortalece golpes de Pedra; Knock Off e Tailwind oferecem apoio.",
        "Tera Pedra reforça Rocky Payload, ou Tera defensivo ajuda a manter Tailwind."
    ],
    "flamigo": [
        "Scrappy permite acertar Fantasmas com golpes Lutadores; Ataque alto e boa Velocidade.",
        "Tera Lutador fortalece Close Combat, e Max Airstream acelera a equipe."
    ],
    "farigiraf": [
        "Armor Tail bloqueia prioridades contra aliados; Trick Room e bom HP sustentam o apoio.",
        "Tera melhora a resistência sem perder a proteção de Armor Tail."
    ],
    "dudunsparce": [
        "Muito HP, Serene Grace e recuperação ajudam a durar e atrapalhar rivais.",
        "Tera melhora suas resistências e mantém Serene Grace; Dynamax aproveita seu HP."
    ],
    "dudunsparcethreesegment": [
        "Muito HP, Serene Grace e recuperação ajudam a durar e atrapalhar rivais.",
        "Tera melhora suas resistências e mantém Serene Grace; Dynamax aproveita seu HP."
    ],
    "archaludon": [
        "Stamina aumenta a Defesa ao receber golpes; Electro Shot pode elevar o Ataque Especial.",
        "Tera cobre fraquezas sem perder Stamina; Dynamax aproveita a força física e especial."
    ],
    "bulbasaur": [
        "Chlorophyll e Leech Seed dão apoio, mas os atributos ainda são baixos.",
        "Tera cobre fraquezas, mas o baixo poder de ataque limita seu impacto."
    ],
    "ivysaur": [
        "Eviolite melhora a resistência e Leech Seed desgasta os rivais; ainda falta Velocidade.",
        "Tera protege de Fogo ou Gelo sem abrir mão de Eviolite."
    ],
    "caterpie": [
        "String Shot atrapalha a Velocidade dos rivais, mas quase não causa dano.",
        "Dynamax não resolve os atributos baixos nem o repertório reduzido."
    ],
    "metapod": [
        "Harden aumenta a Defesa, mas Metapod quase não tem como atacar.",
        "Mesmo com Dynamax, faltam golpes para aproveitar a resistência."
    ],
    "weedle": [
        "Tem poucos golpes e pouca força; pode desacelerar rivais com String Shot.",
        "Dynamax não corrige o repertório reduzido nem a fragilidade."
    ],
    "kakuna": [
        "Tem alguma Defesa, mas quase nenhuma força ofensiva.",
        "Dynamax melhora o HP, mas faltam ataques fortes."
    ],
    "rattata": [
        "Guts fortalece seus golpes físicos, mas o HP é muito baixo.",
        "Tera reforça seus ataques, mas a baixa resistência dificulta sobreviver aos rivais."
    ],
    "raticate": [
        "Guts aumenta bastante o dano de Facade, mas Raticate é frágil.",
        "Tera Normal reforça Facade; a pouca resistência limita seu tempo em campo."
    ],
    "azumarill": [
        "Huge Power dobra o Ataque e Aqua Jet ajuda a finalizar rivais rápidos.",
        "Tera Água amplia a força de Aqua Jet sem perder Huge Power."
    ],
    "marill": [
        "Huge Power compensa o Ataque baixo, mas Marill ainda é lento e frágil.",
        "Tera reforça seus golpes, mas os atributos modestos limitam o dano."
    ],
    "azurill": [
        "Huge Power dá alguma força a seus golpes, mas os atributos são muito baixos.",
        "Dynamax ajuda a resistir, mas o baixo poder de ataque ainda pesa."
    ],
    "cubone": [
        "Thick Club dobra o Ataque, mas Cubone tem pouca Velocidade e HP.",
        "Tera pode cobrir fraquezas sem abrir mão de Thick Club."
    ],
    "marowak": [
        "Thick Club dobra o Ataque; sua Defesa é boa, mas é lento.",
        "Tera pode cobrir fraquezas enquanto Thick Club mantém o alto Ataque."
    ],
    "marowakalola": [
        "Thick Club e Rock Head permitem ataques muito fortes sem o recuo de Flare Blitz.",
        "Tera muda suas resistências sem perder Thick Club; a baixa Velocidade ainda limita."
    ],
    "comfey": [
        "Triage dá prioridade aos golpes de recuperação e ajuda Comfey a sustentar aliados.",
        "Tera pode proteger Comfey enquanto Triage mantém a prioridade de cura."
    ],
    "raichualola": [
        "Surge Surfer dobra a Velocidade no Electric Terrain; fora dele, Raichu é frágil.",
        "Dynamax pode criar Electric Terrain com Max Lightning e ativar Surge Surfer."
    ],
    "raichu": [
        "Velocidade, Fake Out e Lightning Rod permitem atacar cedo e proteger aliados.",
        "Tera melhora a defesa enquanto Lightning Rod protege de golpes Elétricos."
    ],
    "eevee": [
        "Adaptability fortalece golpes Normais, mas os atributos baixos limitam seu dano.",
        "Extreme Evoboost aumenta seus atributos, mas Eevee precisa de tempo para aproveitar o Z-Move."
    ],
    "pidgeot": [
        "Boa Velocidade e Tailwind ajudam a equipe, embora o Ataque seja modesto.",
        "Mega Pidgeot ganha força especial e No Guard garante a precisão de Hurricane."
    ],
    "volbeat": [
        "Prankster permite usar golpes de apoio antes de muitos rivais, mas causa pouco dano.",
        "Tera pode ajudar a resistir enquanto Prankster mantém o valor de seus golpes de apoio."
    ],
    "illumise": [
        "Prankster dá prioridade aos golpes de apoio, mas falta força ofensiva.",
        "Tera melhora suas resistências, mas o maior valor continua no apoio de Prankster."
    ],
    "slurpuff": [
        "Unburden aumenta a Velocidade após consumir o item, abrindo espaço para ataques fortes.",
        "Tera facilita aproveitar Unburden, mas exige preparação."
    ],
    "wobbuffet": [
        "Shadow Tag prende rivais; Counter e Mirror Coat devolvem dano, mas depende dos ataques recebidos.",
        "Tera pode mudar suas resistências, mas Wobbuffet continua dependente dos golpes do rival."
    ],
    "wynaut": [
        "Shadow Tag e golpes que devolvem dano ajudam em confrontos específicos, mas tem atributos baixos.",
        "Tera melhora resistências, mas Wynaut depende demais dos ataques do rival."
    ],
    "linoone": [
        "Belly Drum aumenta muito o Ataque, mas custa HP e exige uma abertura.",
        "Tera Normal fortalece seus golpes físicos após Belly Drum."
    ],
    "zangoose": [
        "Toxic Boost aumenta a força física quando envenenado, mas o dano do veneno encurta sua luta.",
        "Tera Normal reforça Facade sem perder Toxic Boost."
    ],
    "seviper": [
        "Ataque e Ataque Especial bons, mas a baixa Velocidade e resistência dificultam agir.",
        "Tera melhora suas resistências, mas Seviper continua lento."
    ],
    "ledian": [
        "Boa Defesa Especial, mas o Ataque muito baixo limita seu papel ao apoio.",
        "Dynamax amplia o HP, mas Ledian continua com pouco poder ofensivo."
    ],
    "gligar": [
        "Eviolite e boa Defesa ajudam a resistir; imunidade a Terra facilita entrar em campo.",
        "Tera pode cobrir Gelo sem perder Eviolite."
    ],
    "gliscor": [
        "Poison Heal recupera HP todo turno se estiver envenenado; ótima Defesa física.",
        "Tera cobre a fraqueza quádrupla a Gelo, mantendo Poison Heal."
    ],
    "scyther": [
        "Technician fortalece golpes de baixa potência; boa Velocidade e Eviolite ajudam a resistir.",
        "Tera pode cobrir a fraqueza quádrupla a Pedra sem abrir mão de Technician."
    ],
    "maractus": [
        "Chlorophyll acelera sob sol; Spikes e golpes de Planta oferecem apoio.",
        "Tera cobre suas fraquezas, mas Maractus ainda depende de apoio para agir cedo."
    ],
    "lopunny": [
        "Boa Velocidade e golpes de apoio, mas o Ataque da forma regular é modesto.",
        "Mega Lopunny ganha Ataque, Velocidade e Scrappy para acertar Fantasmas."
    ],
    "persian": [
        "Boa Velocidade e Technician ajudam a usar Fake Out e golpes rápidos.",
        "Tera reforça seus ataques, mas Persian continua frágil."
    ],
    "persianalola": [
        "Fur Coat reduz o dano físico recebido; boa Velocidade e Parting Shot ajudam aliados.",
        "Tera pode melhorar a defesa especial sem perder Fur Coat."
    ]
};

// Only describe mechanics present in the actual regular learnset or ability list.
const techniques = [
    ["salt-cure","Salt Cure desgasta o adversário mesmo depois do primeiro golpe"],
    ["ceaseless-edge","Ceaseless Edge causa dano e espalha Spikes"],
    ["stone-axe","Stone Axe causa dano e coloca Stealth Rock"],
    ["bitter-blade","Bitter Blade recupera HP enquanto ataca"],
    ["fishious-rend","Fishious Rend recompensa agir antes do alvo"],
    ["bolt-beak","Bolt Beak fica mais forte quando age antes do alvo"],
    ["last-respects","Last Respects fica mais forte conforme aliados caem"],
    ["population-bomb","Population Bomb pode acertar muitas vezes"],
    ["flower-trick","Flower Trick causa acertos críticos garantidos"],
    ["gigaton-hammer","Gigaton Hammer tem grande força, mas não pode ser repetido logo em seguida"],
    ["jet-punch","Jet Punch permite atacar antes de golpes sem prioridade"],
    ["dire-claw","Dire Claw pode causar condições além do dano"],
    ["rage-fist","Rage Fist fica mais forte conforme recebe golpes"],
    ["make-it-rain","Make It Rain causa dano alto, mas reduz o Ataque Especial"],
    ["torch-song","Torch Song fortalece o Ataque Especial a cada uso"],
    ["aqua-step","Aqua Step aumenta a Velocidade enquanto ataca"],
    ["triple-arrows","Triple Arrows combina dano com efeitos que podem abrir espaço para os próximos ataques"],
    ["lumina-crash","Lumina Crash reduz bastante a Defesa Especial do alvo"],
    ["icy-wind","Icy Wind desacelera adversários"],
    ["spore","Spore pode adormecer o alvo"],
    ["sticky-web","Sticky Web reduz a Velocidade de adversários afetados que entram em campo"],
    ["follow-me","Follow Me protege aliados ao atrair ataques"],
    ["rage-powder","Rage Powder pode atrair ataques que iriam atingir aliados"],
    ["wide-guard","Wide Guard protege a equipe contra golpes que atingem vários alvos"],
    ["tailwind","Tailwind acelera a equipe"],
    ["trick-room","Trick Room favorece Pokémon mais lentos"],
    ["fake-out","Fake Out pode interromper um rival na entrada em campo"],
    ["nuzzle","Nuzzle causa dano e pode paralisar"],
    ["knock-off","Knock Off pode retirar o item do adversário"],
    ["defog","Defog ajuda a limpar perigos do campo"],
    ["rapid-spin","Rapid Spin remove perigos do campo e pode aumentar a Velocidade"],
    ["stealth-rock","Stealth Rock desgasta adversários que entram em campo"],
    ["toxic-spikes","Toxic Spikes pode envenenar adversários que entram em campo"],
    ["leech-seed","Leech Seed desgasta o alvo e recupera HP"],
    ["will-o-wisp","Will-O-Wisp pode queimar e enfraquecer atacantes físicos"],
    ["haze","Haze limpa as mudanças nos estágios de atributos"],
    ["parting-shot","Parting Shot enfraquece o alvo antes de trocar de Pokémon"],
    ["u-turn","U-turn permite atacar e trocar na mesma ação"],
    ["volt-switch","Volt Switch permite atacar e trocar na mesma ação"],
    ["flip-turn","Flip Turn permite atacar e trocar na mesma ação"],
    ["recover","Recover ajuda a permanecer em campo"],
    ["roost","Roost recupera HP"],
    ["synthesis","Synthesis recupera HP, com efeito que depende do clima"],
    ["slack-off","Slack Off recupera HP"],
    ["wish","Wish pode ajudar a recuperar HP depois de uma troca"],
    ["shell-smash","Shell Smash aumenta o poder de ataque e a Velocidade, mas reduz as Defesas"],
    ["quiver-dance","Quiver Dance aumenta Ataque Especial, Defesa Especial e Velocidade"],
    ["dragon-dance","Dragon Dance aumenta Ataque e Velocidade"],
    ["swords-dance","Swords Dance aumenta bastante o Ataque"],
    ["nasty-plot","Nasty Plot aumenta bastante o Ataque Especial"],
    ["calm-mind","Calm Mind aumenta Ataque Especial e Defesa Especial"],
    ["bulk-up","Bulk Up aumenta Ataque e Defesa"],
    ["body-press","Body Press usa a Defesa para causar dano"],
    ["thunder-wave","Thunder Wave pode paralisar rivais"],
    ["encore","Encore pode prender o adversário no último golpe usado"],
    ["reflect","Reflect protege a equipe de parte do dano físico"],
    ["light-screen","Light Screen reduz parte do dano especial recebido pela equipe"],
    ["helping-hand","Helping Hand fortalece o ataque de um aliado"],
    ["aqua-jet","Aqua Jet oferece um golpe com prioridade"],
    ["mach-punch","Mach Punch permite atacar com prioridade"],
    ["bullet-punch","Bullet Punch oferece prioridade com um ataque de Aço"],
    ["ice-shard","Ice Shard oferece prioridade com um ataque de Gelo"],
    ["shadow-sneak","Shadow Sneak ajuda a acertar antes de golpes sem prioridade"],
    ["sucker-punch","Sucker Punch pode agir primeiro contra quem está prestes a atacar"],
];
const abilityFacts = {
    "huge-power":"Huge Power dobra o Ataque",
    "pure-power":"Pure Power dobra o Ataque",
    "gorilla-tactics":"Gorilla Tactics aumenta o Ataque, mas limita a escolha de golpes",
    "speed-boost":"Speed Boost aumenta a Velocidade ao passar das rodadas",
    "intimidate":"Intimidate reduz o Ataque dos oponentes afetados ao entrar",
    "prankster":"Prankster dá prioridade a golpes de Status",
    "regenerator":"Regenerator recupera HP nas trocas",
    "magic-guard":"Magic Guard protege contra dano indireto",
    "unaware":"Unaware ignora aumentos e reduções de estágios relevantes do adversário",
    "adaptability":"Adaptability fortalece golpes dos próprios tipos",
    "sturdy":"Sturdy pode evitar cair de uma vez quando está com HP cheio",
    "multiscale":"Multiscale reduz o dano recebido enquanto o HP está cheio",
    "levitate":"Levitate oferece imunidade a golpes de Terra",
    "flash-fire":"Flash Fire permite absorver golpes de Fogo",
    "water-absorb":"Water Absorb recupera HP ao receber golpes de Água",
    "volt-absorb":"Volt Absorb recupera HP ao receber golpes Elétricos",
    "lightning-rod":"Lightning Rod pode absorver golpes Elétricos e fortalecer o Ataque Especial",
    "storm-drain":"Storm Drain pode absorver golpes de Água e fortalecer o Ataque Especial",
    "sap-sipper":"Sap Sipper dá imunidade a Planta e aumenta o Ataque ao receber esses golpes",
    "thick-fat":"Thick Fat reduz dano de Fogo e Gelo",
    "fur-coat":"Fur Coat reforça muito a Defesa Física",
    "ice-scales":"Ice Scales reduz dano de ataques especiais",
    "drought":"Drought coloca o sol em campo",
    "drizzle":"Drizzle coloca chuva em campo",
    "sand-stream":"Sand Stream chama uma tempestade de areia",
    "snow-warning":"Snow Warning traz neve",
    "swift-swim":"Swift Swim dobra a Velocidade na chuva",
    "chlorophyll":"Chlorophyll dobra a Velocidade sob sol",
    "sand-rush":"Sand Rush dobra a Velocidade na tempestade de areia",
    "slush-rush":"Slush Rush aumenta a Velocidade sob neve",
    "guts":"Guts aumenta o Ataque quando sofre uma condição",
    "moxie":"Moxie aumenta o Ataque após nocautear um adversário",
    "contrary":"Contrary inverte mudanças nos estágios de atributos",
    "technician":"Technician fortalece golpes de baixa potência",
    "friend-guard":"Friend Guard reduz o dano recebido por aliados",
    "disguise":"Disguise protege do dano do primeiro golpe que rompe o disfarce",
    "poison-heal":"Poison Heal permite recuperar HP quando está envenenado",
    "tinted-lens":"Tinted Lens aumenta o dano de ataques pouco eficazes",
    "simple":"Simple amplia as mudanças de estágios",
    "strong-jaw":"Strong Jaw fortalece golpes de mordida",
    "sharpness":"Sharpness fortalece golpes cortantes",
    "punk-rock":"Punk Rock fortalece golpes sonoros e reduz o dano recebido deles",
    "skill-link":"Skill Link ajuda golpes de vários acertos a atingir o máximo",
    "protean":"Protean permite mudar de tipo ao usar um golpe",
    "libero":"Libero permite mudar de tipo ao usar um golpe",
    "triage":"Triage dá prioridade a golpes de recuperação",
    "grassy-surge":"Grassy Surge cria Grassy Terrain ao entrar",
    "psychic-surge":"Psychic Surge cria Psychic Terrain ao entrar",
    "electric-surge":"Electric Surge cria Electric Terrain ao entrar",
    "misty-surge":"Misty Surge cria Misty Terrain ao entrar",
    "earth-eater":"Earth Eater recupera HP ao receber golpes de Terra",
    "well-baked-body":"Well-Baked Body dá imunidade a Fogo e aumenta a Defesa",
    "purifying-salt":"Purifying Salt protege de condições e reduz dano de Fantasma",
    "good-as-gold":"Good as Gold bloqueia muitos golpes de Status de outros Pokémon",
    "supreme-overlord":"Supreme Overlord fortalece ataques conforme aliados caem",
};
const attacks = ["boomburst","eruption","water-spout","close-combat","flare-blitz","brave-bird","headlong-rush",
    "leaf-storm","hydro-pump","thunderbolt","ice-beam","earthquake","moonblast","shadow-ball","energy-ball",
    "flamethrower","surf","psychic","sludge-bomb","dark-pulse","flash-cannon","bug-buzz","rock-slide",
    "stone-edge","play-rough","iron-head","liquidation","leaf-blade","aura-sphere","dragon-pulse",
    "drain-punch","seed-bomb","x-scissor","power-gem","air-slash","body-slam","fire-punch","ice-punch",
    "thunder-punch","waterfall","crunch","poison-jab","dragon-claw","dual-wingbeat","hyper-voice","earth-power",
    "razor-shell","bite","spark","aqua-tail","discharge","dazzling-gleam","swift","tackle"];
const maxEffects = {
    flying:["Max Airstream","aumentar a Velocidade da equipe"],
    fighting:["Max Knuckle","aumentar o Ataque da equipe"],
    poison:["Max Ooze","aumentar o Ataque Especial da equipe"],
    ground:["Max Quake","reforçar a Defesa Especial da equipe"],
    steel:["Max Steelspike","reforçar a Defesa da equipe"],
    fire:["Max Flare","colocar sol em campo"],
    water:["Max Geyser","colocar chuva em campo"],
    electric:["Max Lightning","criar Electric Terrain"],
    ghost:["Max Phantasm","reduzir a Defesa dos adversários"],
    dark:["Max Darkness","reduzir a Defesa Especial dos adversários"],
    dragon:["Max Wyrmwind","reduzir o Ataque dos adversários"],
    normal:["Max Strike","reduzir a Velocidade dos adversários"],
    bug:["Max Flutterby","reduzir o Ataque Especial dos adversários"],
    ice:["Max Hailstorm","colocar neve em campo"],
    rock:["Max Rockfall","chamar uma tempestade de areia"],
    grass:["Max Overgrowth","criar Grassy Terrain"],
    psychic:["Max Mindstorm","criar Psychic Terrain"],
    fairy:["Max Starfall","criar Misty Terrain"],
};

function traits(entry) {
    const moves = semLendasMoves(entry);
    const [hp, atk, def, spa, spd, speed] = entry.stats;
    const match = Object.keys(semLendasData.chart).map(t => [t,semLendasMatchup(t,entry.types)]);
    const severe = match.filter(([,m])=>m===4).map(([t])=>t);
    const weak = match.filter(([,m])=>m>1).map(([t])=>t);
    const immune = match.filter(([,m])=>m===0).map(([t])=>t);
    const role = atk >= spa ? "physical" : "special";
    const damage = moves.map(m => [m, ...(semLendasMoveClass(m, entry.version) || [])]).filter(([,t,c])=>t && ["physical","special"].includes(c));
    const preferred = damage.filter(([,t,c])=>entry.types.includes(t) && c===role);
    const findAttack = list => attacks.find(m=>list.some(([move])=>move===m)) || list[0]?.[0];
    const primary = findAttack(preferred) || findAttack(damage.filter(([,t])=>entry.types.includes(t))) || findAttack(damage);
    const specific = techniques.filter(([m])=>moves.includes(m));
    const ability = Object.keys(abilityFacts).find(a=>entry.abilities.includes(a));
    const utility = specific.filter(([m])=>(m!=="trick-room" || speed<=65) && (!["swords-dance","dragon-dance","bulk-up"].includes(m) || atk>=spa-10) && (!["nasty-plot","calm-mind","quiver-dance"].includes(m) || spa>=atk-10));
    const priority = ["spore","shell-smash","quiver-dance","dragon-dance","sticky-web","follow-me","rage-powder","trick-room","tailwind","fake-out","parting-shot","recover","roost","slack-off","nasty-plot","swords-dance","knock-off","rapid-spin","stealth-rock","nuzzle","wide-guard"];
    const useful = priority.map(id=>utility.find(([m])=>m===id)).find(Boolean) || utility[0];
    const bestOffense = Math.max(atk,spa);
    const powerAbility = entry.abilities.some(a=>["huge-power","pure-power","gorilla-tactics"].includes(a));
    const effectiveOffense = powerAbility ? Math.max(atk * (entry.abilities.includes("gorilla-tactics")?1.5:2),spa) : bestOffense;
    const bulk = Math.sqrt(hp*Math.min(def,spd));
    const lowDef = def<=spd ? "Defesa Física" : "Defesa Especial";
    let weakness;
    if (effectiveOffense<65 && bulk<65) weakness = "Causa pouco dano e cai com facilidade.";
    else if (severe.length) weakness = `Tem fraqueza quádrupla a ${typeList(severe)}.`;
    else if (bulk<58) weakness = "É muito frágil.";
    else if (effectiveOffense<75) weakness = "Causa pouco dano.";
    else if (speed<65 && !moves.includes("trick-room")) weakness = "É lento.";
    else if (Math.min(def,spd)<65) weakness = `Tem baixa ${lowDef.toLowerCase()}.`;
    else if (weak.length>=5) weakness = "Tem muitas fraquezas.";
    else if (effectiveOffense<90) weakness = "Seu dano é limitado.";
    else if (bulk<75) weakness = "Não resiste bem a golpes fortes.";
    else if (speed<85 && !moves.includes("trick-room")) weakness = "Tem Velocidade mediana.";
    else if (weak.length) weakness = `É vulnerável a ${typeList(weak.slice(0,2))}.`;
    else weakness = "";
    const stat = role==="physical"?"Ataque":"Ataque Especial";
    const main = primary && formatEnglishName(primary);
    const attack = main && preferred.some(([m])=>m===primary) && bestOffense>=80
        ? `${main} aproveita seu ${bestOffense>=115?"alto":"bom"} ${stat}` : "";
    const specialAbility = ability && ["huge-power","pure-power","gorilla-tactics","speed-boost","prankster","regenerator","magic-guard","unaware","adaptability","fur-coat","ice-scales","good-as-gold","supreme-overlord","drought","drizzle","intimidate","technician","contrary","strong-jaw","sharpness","skill-link","guts","swift-swim","chlorophyll","grassy-surge","electric-surge","psychic-surge","friend-guard","disguise","poison-heal"].includes(ability);
    const signature = specific.find(([m])=>techniques.findIndex(([id])=>id===m)<18);
    let strength;
    if (signature) strength = signature[1];
    else if (specialAbility) strength = abilityFacts[ability];
    else if (speed>=105 && attack) strength = `Alta Velocidade e ${main} permitem atacar cedo`;
    else if (bulk>=88 && useful) strength = `Boa resistência facilita o uso de ${formatEnglishName(useful[0])}`;
    else if (attack) strength = attack;
    else if (useful) strength = useful[1];
    else if (ability) strength = abilityFacts[ability];
    else if (bulk>=75) strength = "Tem boa resistência";
    else if (speed>=95) strength = "Tem boa Velocidade";
    else if (immune.length) strength = `Tem imunidade a ${typeList(immune)} pelos tipos`;
    else if (main && bestOffense>=65) strength = `Pode causar dano com ${main}`;
    else strength = "";
    return { moves, damage, preferred, primary, useful, ability, severe, weak, strength, weakness, bulk, bestOffense, effectiveOffense, role, speed };
}

function maxReading(entry, t) {
    // Keep the reading tied to an available attacking type.
    const dyna = entry.routes.find(([kind])=>kind==="dyna");
    if (!dyna) return "";
    const damage = [...t.damage, ...dyna[2].map(id=>semLendasData.moves[id]).map(m=>[m,...(semLendasMoveClass(m,dyna[1])||[])])];
    const choices = Object.keys(maxEffects).filter(type=>damage.some(([,mt,c])=>mt===type&&c===t.role));
    const type = choices.find(type=>type==="flying" && t.speed>=55 && t.speed<=100 && t.bestOffense>=90)
        || choices.find(type=>entry.types.includes(type) && type===(t.role==="physical"?"fighting":"poison"))
        || choices.find(type=>entry.types.includes(type));
    if (!type) return "";
    const [max,effect]=maxEffects[type];
    return `Dynamax permite ${effect} com ${max}`;
}

function teraReading(entry, t) {
    const vulnerability = t.severe[0] || t.weak[0];
    return vulnerability ? `Tera pode cobrir a fraqueza a ${types[vulnerability]}` : "";
}

const sentence = text => text ? text.replace(/[.;]$/, "") + "." : "";
const combined = (first, second) => [sentence(first), sentence(second)].filter(Boolean).join(" ");

export function semLendasTierExplanation(entry, mode, shown = entry) {
    const rank = semLendasRanking(entry,mode);
    const manual = editorial[entry.id]?.[mode==="with"?1:0];
    if (manual && (mode!=="with" || shown===entry)) return manual;
    const t=traits(entry);
    const low = ["C","D","E"].includes(rank.tier);
    const good = ["S","A"].includes(rank.tier);
    if (mode==="without") {
        const useful = t.useful && !t.strength.includes(formatEnglishName(t.useful[0])) ? t.useful[1] : "";
        if (rank.tier==="E" && t.effectiveOffense<65 && t.bulk<65) return useful
            ? `Pouca força e resistência. Ainda pode ajudar com ${formatEnglishName(t.useful[0])}.`
            : `Com ${t.effectiveOffense} de ${t.role==="physical"?"Ataque":"Ataque Especial"}, causa pouco dano e cai com facilidade.`;
        if (low) {
            const limit = t.effectiveOffense<70 && t.bulk<75 ? `Causa pouco dano com ${t.effectiveOffense} de ${t.role==="physical"?"Ataque":"Ataque Especial"} e tem pouca resistência` : t.weakness.replace(/\.$/,"");
            return combined(limit || "Tem dificuldade contra adversários mais fortes", t.strength || useful);
        }
        if (good && useful) return combined(t.strength, useful);
        return combined(t.strength || useful || "Tem atributos equilibrados", t.weakness);
    }
    const forms = semLendasBattleForms(entry);
    const mega = (shown.gimmick==="mega" ? [shown] : shown.gimmick==="gmax" ? [] : forms.filter(f=>f.gimmick==="mega")).sort((a,b)=>Math.max(b.stats[1],b.stats[3])-Math.max(a.stats[1],a.stats[3]))[0];
    if (mega) {
        const boosts = [1,2,3,4,5].filter(i=>mega.stats[i]>entry.stats[i]).sort((a,b)=>(mega.stats[b]-entry.stats[b])-(mega.stats[a]-entry.stats[a])).slice(0,2);
        const change = boosts.map(i=>statNames[i]).join(" e ");
        const ability = Object.keys(abilityFacts).find(a=>mega.abilities.includes(a));
        return combined(`${mega.name} ${change?`ganha ${change}`:"muda seus atributos"}`, ability?abilityFacts[ability]:"");
    }
    const gmax = (shown.gimmick==="gmax" ? [shown] : forms).find(f=>f.gimmick==="gmax"&&f.signature);
    if (gmax) return sentence(`${gmax.name} aumenta o HP e libera ${gmax.signature[1]}`);
    const tera = teraReading(entry,t);
    const max = maxReading(entry,t);
    if (low) {
        const [hp,,def,,spd,speed] = entry.stats;
        const limit = t.effectiveOffense<75 ? `o ${t.role==="physical"?"Ataque":"Ataque Especial"} de ${t.bestOffense} limita o dano`
            : t.bulk<65 ? `o HP de ${hp} e a ${def<=spd?"Defesa":"Defesa Especial"} de ${Math.min(def,spd)} ainda limitam sua resistência`
            : speed<70 ? `a Velocidade de ${speed} dificulta agir primeiro`
            : `a ${def<=spd?"Defesa":"Defesa Especial"} de ${Math.min(def,spd)} limita sua resistência`;
        const benefit = t.useful && t.effectiveOffense<75 ? `Pode ajudar com ${formatEnglishName(t.useful[0])}` : "";
        if (tera && (t.severe.length || t.bulk>=65)) return sentence(`${tera}, mas ${limit}`);
        if (benefit) return combined(benefit, `Mesmo com Dynamax, ${limit}`);
        return sentence(`Dynamax dá mais resistência por pouco tempo, mas ${limit}`);
    }
    const ownAttack = t.damage.find(([move,type,category])=>move===t.primary && entry.types.includes(type) && category===t.role);
    const offensive = ownAttack && t.bestOffense>=85 ? `Tera ${types[ownAttack[1]]} reforça ${formatEnglishName(t.primary)}` : "";
    if (t.severe.length && tera) return combined(tera, t.strength);
    if (t.speed>=105 && t.bestOffense>=105 && t.primary && !t.ability) return sentence(`Velocidade e força ajudam a aproveitar ${formatEnglishName(t.primary)}; Tera pode mudar suas resistências`);
    if (rank.tier==="B" && t.weakness) return combined(offensive || tera || max || "Dynamax aumenta seu HP", t.strength || t.weakness);
    if (offensive) return combined(offensive, t.strength && !t.strength.includes(formatEnglishName(t.primary)) ? t.strength : t.useful && !t.strength.includes(formatEnglishName(t.useful[0])) ? t.useful[1] : "");
    if (tera && t.bulk>=75) return combined(tera, t.strength);
    return combined(max || tera || "Dynamax aumenta seu HP", t.strength);
}

// Verified repertoire indicators for all eligible entries, not a second score.
// A listed option may require a different set from the other options.
export function semLendasStrategicOptions(entry) {
    const m = new Set(semLendasMoves(entry));
    const a = new Set(entry.abilities);
    const has = (...names) => names.some(name => m.has(name));
    const ability = (...names) => names.some(name => a.has(name));
    return [
        [has("baton-pass","stored-power","power-trip","shell-smash","quiver-dance","acupressure") || ability("moody","simple","contrary","speed-boost"), "preparação de atributos"],
        [has("minimize","double-team"), "evasão"],
        [has("spore","sleep-powder","hypnosis","lovely-kiss","yawn"), "sono"],
        [has("fissure","sheer-cold","guillotine","horn-drill"), "KO instantâneo"],
        [has("skill-swap","entrainment","doodle","simple-beam") || ability("receiver","power-of-alchemy","imposter","trace"), "mudança de habilidade"],
        [has("haze","clear-smog","taunt","encore","perish-song","roar","whirlwind") || ability("unaware","magic-bounce","good-as-gold","neutralizing-gas","no-guard"), "controle de ameaças"],
        [has("tailwind","trick-room","icy-wind","electroweb","thunder-wave") || ability("prankster","chlorophyll","swift-swim","sand-rush"), "controle de velocidade"],
        [has("stealth-rock","spikes","toxic-spikes","sticky-web","rapid-spin","defog","mortal-spin"), "controle do campo"],
        [has("fake-out","follow-me","rage-powder","wide-guard","reflect","light-screen","aurora-veil") || ability("intimidate","friend-guard","armor-tail"), "proteção de aliados"],
        [has("u-turn","volt-switch","flip-turn","parting-shot","chilly-reception","teleport") || ability("regenerator"), "trocas e posicionamento"],
        [has("recover","roost","slack-off","soft-boiled","strength-sap","rest","leech-seed"), "recuperação"],
        [has("revival-blessing","last-respects","rage-fist","shed-tail"), "efeitos especiais de equipe"],
    ].filter(([available]) => available).map(([,label]) => label);
}

// These are tactical examples. The rankings are read independently for each pool.
const plans = {
    calyrexice: [
        "Com 50 de Velocidade, Calyrex pode usar Trick Room para agir antes dos adversários mais rápidos. Glacial Lance aproveita seus 165 de Ataque e atinge os oponentes em campo. Com As One, cada nocaute que ele causa aumenta seu Ataque.",
        "Tera Gelo reforça Glacial Lance e elimina as fraquezas a Fantasma e Sombrio, mas deixa Calyrex vulnerável a Lutador."
    ],
    archaludon: [
        "Stamina aumenta a Defesa a cada golpe recebido. Isso ajuda a ganhar tempo para carregar Electro Shot, que aumenta o Ataque Especial e dispara no mesmo turno sob chuva. Contra quem prefere golpes especiais, a Defesa Especial de 65 deixa Archaludon mais exposto.",
        "Tera Voador permite escapar de Earthquake e resistir a golpes de Lutador, mas abre uma fraqueza a Gelo."
    ],
    dialgaorigin: [
        "A combinação de Aço e Dragão resiste a Água e Elétrico e neutraliza as fraquezas de Dragão a Gelo e Fada. Flash Cannon aproveita os 150 de Ataque Especial. Golpes de Terra e Lutador ainda são supereficazes.",
        "Tera Voador dá imunidade a Terra e resistência a Lutador, mas perde a resistência a Elétrico."
    ],
    tapukoko: [
        "Electric Surge ativa Electric Terrain ao entrar. Enquanto estiver no chão, Tapu Koko aproveita o campo para fortalecer seus golpes elétricos. Com 130 de Velocidade, pode usar Volt Switch cedo para trazer um aliado. Um tipo Terra pode impedir a troca.",
        "Tera Fada reforça Dazzling Gleam, que acerta os dois adversários em uma dupla."
    ],
    groudon: [
        "Drought reduz o dano de Água sob o sol. Precipice Blades usa os 150 de Ataque de Groudon para atingir vários adversários sem acertar o aliado. Contra o tipo Voador, precisa de outra opção, como Stone Edge.",
        "A Reversão Primitiva acrescenta o tipo Fogo. Enquanto Desolate Land mantiver o sol intenso, golpes ofensivos de Água falham."
    ],
    kyogre: [
        "Drizzle traz chuva e fortalece Hydro Pump, que aproveita os 150 de Ataque Especial de Kyogre. Em duplas, Icy Wind reduz a Velocidade dos adversários e pode permitir que um aliado aja antes deles.",
        "Com a Reversão Primitiva, Primordial Sea impede golpes ofensivos de Fogo enquanto a chuva intensa estiver ativa."
    ],
    smeargle: [
        "Sketch permite reunir Spore e Baton Pass. Enquanto o alvo dorme, Moody pode aumentar um atributo e reduzir outro. Baton Pass transfere as duas mudanças ao parceiro. Se Smeargle for atingido antes da troca, suas Defesas baixas dificultam o plano.",
        "Tera Fantasma pode evitar Fake Out e preservar a primeira ação."
    ],
    magikarp: [
        "Swift Swim dobra a Velocidade na chuva, mas o Ataque de 10 limita o dano de Tackle. Hydro Pump recebe o bônus do tipo Água, mas depende de apenas 15 de Ataque Especial.",
        "Dynamax aumenta o HP por alguns turnos, mas não aumenta o Ataque."
    ]
};

export function semLendasBattleReading(entry, mode, shown=entry) {
    const plan=plans[entry.id];
    if (plan && shown===entry) return plan.slice(0,mode==="with"?2:1).join(" ");
    if (shown!==entry && ["primal","ultra"].includes(shown.gimmick)) {
        const changes=shown.stats.map((v,i)=>[v-entry.stats[i],i]).sort((a,b)=>b[0]-a[0]);
        const i=changes[0][1];
        return combined(`Com a transformação em ${shown.name}, ${statNames[i]} passa de ${entry.stats[i]} para ${shown.stats[i]}`,plan?.[1] || "Neuroforce reforça os golpes supereficazes");
    }
    const t=traits(entry);
    const intro=semLendasTierExplanation(entry,mode,shown).replaceAll("; ", ". ").replace(/\. (\p{Ll})/gu,(_,c)=>". "+c.toUpperCase());
    if (shown!==entry) return intro;
    const facts=[];
    if (t.useful && !intro.includes(formatEnglishName(t.useful[0])) && !intro.includes(t.useful[1]) && !(t.role==="special" && ["dragon-dance","swords-dance","bulk-up"].includes(t.useful[0]))) facts.push(t.useful[1]);
    if (t.ability && !intro.includes(formatEnglishName(t.ability))) facts.push(abilityFacts[t.ability]);
    const move=t.preferred.find(([id])=>id===t.primary);
    if (move && !facts.some(f=>f.includes(formatEnglishName(move[0]))) && !intro.includes(formatEnglishName(move[0])) && !["body-press","foul-play","psywave","night-shade","seismic-toss","counter","mirror-coat","endeavor","super-fang","final-gambit"].includes(move[0])) {
        const [,type,category]=move;
        const i=category==="physical"?1:3;
        facts.push(`${formatEnglishName(move[0])} combina os ${entry.stats[i]} de ${statNames[i]} com o bônus do tipo ${types[type]}`);
    }
    const danger=t.severe.length?t.severe:t.weak;
    if(danger.length && !/fraqueza|vulnerável|imunidade|resiste|Tera |absorve|Levitate/.test(intro))
        facts.push(`Pelos tipos, tem fraqueza${t.severe.length?" quádrupla":""} a ${typeList(danger.slice(0,2))}`);
    return [intro.replace("Tem muitas fraquezas.",danger.length?`É vulnerável a ${typeList(danger.slice(0,2))}.`:""), ...facts.slice(0,intro.length>120?1:2).map(sentence)].join(" ").trim();
}

import openEvidence from "../data/meta-leituras-open.json" with {type:"json"};
import restrictedEvidence from "../data/meta-leituras-restricted.json" with {type:"json"};

const formatContext=["no duelo","em duplas","em grupo","no individual 6×6"];
const movesForReading=ids=>ids.map(i=>formatEnglishName(semLendasData.moves[i]));
const numberPT=n=>n.toLocaleString("pt-BR");
const strategy={
    redirect:"desviar ataques do parceiro", pivot:"trocar de Pokémon sem perder a iniciativa", sleep:"negar ações pelo sono",
    trap:"impedir a troca do adversário", setup:"preparar uma sequência de ataques", disrupt:"interromper a preparação adversária",
    field:"controlar o campo", support:"proteger a equipe ou controlar a ordem das ações", sustain:"prolongar a permanência em campo",
    pass:"preparar a entrada do próximo aliado", attrition:"vencer pelo desgaste", ohko:"buscar um nocaute imediato, com risco de errar",
};
const fieldPower={"Electric Surge":["electric","Electric Terrain"],"Grassy Surge":["grass","Grassy Terrain"],
    "Psychic Surge":["psychic","Psychic Terrain"],Drizzle:["water","a chuva"],Drought:["fire","o sol"]};
const maxNames={electric:"Max Lightning",fire:"Max Flare",water:"Max Geyser",grass:"Max Overgrowth",ice:"Max Hailstorm",
    rock:"Max Rockfall",flying:"Max Airstream",dark:"Max Darkness",ghost:"Max Phantasm",normal:"Max Strike",bug:"Max Flutterby",
    poison:"Max Ooze",fairy:"Max Starfall",dragon:"Max Wyrmwind",steel:"Max Steelspike",psychic:"Max Mindstorm",ground:"Max Quake",fighting:"Max Knuckle"};
const rankLabels=["duelo","duplas","grupo","individual 6×6"];
export function optionReading(entry,shown,mode) {
    const rating=shown.ratings[mode];
    const {formats}=rating;
    const best=formats.indexOf(Math.max(...formats));
    const [ability,element,attacks,utility,plan,required]=(entry.openRanking?openEvidence:restrictedEvidence)[mode+"|"+entry.id+":"+shown.optionKey];
    const count=entry.openRanking?1173:954;
    const kind=shown.gimmick;
    const isMax=kind==="dyna" || kind==="gmax";
    const lines=[];
    const primary=semLendasData.moves[attacks[0]?.[0]];
    const [typ]=semLendasMoveClass(primary,shown.version)||[];
    const primaryName=primary && formatEnglishName(primary);
    const terrain=fieldPower[ability];
    const effect=abilityFacts[ability?.toLowerCase().replaceAll(" ","-")];
    const tera=types[element.toLowerCase()];
    if(kind==="bond")lines.push("O primeiro nocaute direto aumenta Ataque, Ataque Especial e Velocidade. Battle Bond só rende depois dessa vitória e toma a vaga da habilidade que ajudaria a conquistá-la.");
    else if(terrain && terrain[0]===typ) lines.push(ability+" ativa "+terrain[1]+" na entrada. "+primaryName+" aproveita esse reforço"+(shown.types.includes(typ)?" e o bônus de tipo":"")+" já na primeira ação.");
    else if(effect && !["Imposter"].includes(ability))lines.push(effect+".");
    if(["mega","primal","ultra"].includes(kind)||entry.stats[0]!==shown.stats[0]){
        const delta=shown.stats.map((s,i)=>[i,s-entry.stats[i]]).filter(x=>x[1]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
        if(delta.length)lines.push("A transformação muda "+delta.slice(0,2).map(([i])=>statNames[i]+" de "+entry.stats[i]+" para "+shown.stats[i]).join(" e ")+".");
    }
    if(kind==="tera") {
        const removed=Object.keys(types).filter(t=>semLendasMatchup(t,entry.types)>1 && semLendasMatchup(t,[element.toLowerCase()])<=1);
        lines.push("Tera "+tera+(removed.length?" elimina a fraqueza a "+typeList(removed.slice(0,2)):entry.types.includes(element.toLowerCase())?" reforça o bônus ofensivo desse tipo":" substitui as defesas originais")+" e preserva os bônus ofensivos originais.");
    }
    if(kind==="stellar")lines.push("Stellar mantém as resistências e fraquezas originais. O ganho vem de reforçar ataques de tipos diferentes.");
    if(kind==="z")lines.push("O cristal de "+tera+" concentra o efeito em uma ação e ocupa a vaga de outro item durante a batalha inteira.");
    if(isMax) {
        const move=shown.signature && shown.signature[0]===typ?shown.signature[1]:maxNames[typ];
        lines.push((move&&primaryName?primaryName+" vira "+move+". ":"")+"O HP extra dá margem para atacar sob pressão, mas os golpes de status viram Max Guard enquanto durar a transformação.");
    }
    if(attacks.length){
        const [first,second]=attacks;
        const amount=first[1]===count?"todos os "+numberPT(count)+" adversários":numberPT(first[1])+" de "+numberPT(count)+" adversários";
        const alt=second && movesForReading([second[0]])[0];
        const nextType=second && semLendasMoveClass(semLendasData.moves[second[0]],shown.version)?.[0];
        const blocked=typ && nextType && !["Scrappy","Mind's Eye"].includes(ability) &&
            Object.keys(types).find(t=>semLendasMatchup(typ,[t])===0 && semLendasMatchup(nextType,[t])>0);
        if(blocked && !["tera-blast","judgment","multi-attack","revelation-dance","techno-blast"].includes(primary))
            lines.push(alt+" cobre o tipo "+types[blocked]+", imune a "+types[typ]+".");
        if(second) lines.push("Sem itens comuns, "+formatContext[best]+", "+alt+" superou "+primaryName+" contra "+numberPT(second[1])+" dos "+numberPT(count)+" adversários.");
        else lines.push("Sem itens comuns, "+formatContext[best]+", "+primaryName+" atingiu "+amount+" na projeção de dano.");
    } else if(ability==="Imposter")lines.push("A pressão depende do adversário copiado. O HP continua sendo o de "+entry.name+", o que limita as trocas de golpes.");
    else lines.push("O conjunto avaliado não gerou dano direto. Sem um aliado para aproveitar a abertura, fica difícil encerrar o confronto.");
    const technique=techniques.find(([m])=>utility.some(i=>semLendasData.moves[i]===m));
    if(!isMax && technique && !effect)lines.push(technique[1]+".");
    else if(!isMax && !effect && required.length && strategy[plan])lines.push("Outra linha avaliada usa "+movesForReading(required.slice(0,2)).join(" e ")+" para "+strategy[plan]+".");
    const defensive=kind==="tera"?[element.toLowerCase()]:shown.types;
    const weak=Object.keys(types).map(t=>[t,semLendasMatchup(t,defensive)]).filter(([,n])=>n>1).sort((a,b)=>b[1]-a[1]);
    if(weak.length && lines.length<4){
        const [type,mult]=weak[0];
        lines.push("Na defesa, "+types[type]+" causa dano ×"+mult+" pela tipagem, antes dos efeitos de habilidades e itens.");
    }
    const positions=rating.places;
    const comparison=[];
    if(positions){
        const peak=positions.indexOf(Math.min(...positions)),floor=positions.indexOf(Math.max(...positions));
        comparison.push(positions[peak]===positions[floor]?"Ocupa a "+numberPT(positions[peak])+"ª posição nos quatro formatos.":
            "Entre as opções desta lista, vai de "+numberPT(positions[peak])+"º "+formatContext[peak]+" a "+numberPT(positions[floor])+"º "+formatContext[floor]+".");
    }
    const alternative=shown===entry?rating.peer:entry;
    if(alternative){
        const other=alternative.ratings[mode];
        const name=shown===entry?alternative.name:"a opção sem ativação";
        const comparisonName=shown===entry?"Em comparação com "+name:"Em comparação com a opção sem ativação";
        const ahead=rankLabels.filter((_,i)=>formats[i]>other.formats[i]),behind=rankLabels.filter((_,i)=>formats[i]<other.formats[i]);
        const list=values=>values.length===4?"todos os formatos":new Intl.ListFormat("pt-BR").format(values);
        if(other.score===rating.score)comparison.push("Empata com "+name+" na nota final. A ordem da lista serve apenas para desempatar.");
        else if(ahead.length&&behind.length)comparison.push(comparisonName+", ganha em "+list(ahead)+" e perde em "+list(behind)+". Pesa mais a diferença "+formatContext[formats.map((v,i)=>Math.abs(v-other.formats[i])).reduce((i,d,j,a)=>d>a[i]?j:i,0)]+".");
        else if(ahead.length||behind.length) comparison.push(comparisonName+", "+(ahead.length?"leva vantagem":"fica atrás")+" em "+list(ahead.length?ahead:behind)+".");
    }
    if(!comparison.length)comparison.push("Os quatro formatos têm o mesmo peso.");
    return [lines.join(" "),comparison.join(" ")];
}
