// Short tactical readings of the estimated tier. These are editorial descriptions
// of verifiable characteristics, not inferred contributions to the numerical model.
import { semLendasBattleForms, semLendasMatchup, semLendasMoveClass, semLendasMoves, semLendasRanking, semLendasData, semLendasItems } from "./semLendas.js";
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
    incineroar: [
        "Intimidate enfraquece o ataque físico dos rivais, Fake Out interrompe uma ação e Parting Shot permite sair de campo enfraquecendo o alvo. É especialmente útil ao lado de aliados.",
        "Tera pode protegê-lo de Água ou Terra enquanto Intimidate e Parting Shot continuam ajudando a equipe. Seu valor não depende de gastar Dynamax nele.",
    ],
    scizor: [
        "Technician fortalece Bullet Punch, que aproveita os 130 de Ataque e ataca com prioridade. Swords Dance permite aumentar ainda mais o dano, mas Fogo é uma fraqueza grave.",
        "Mega Scizor melhora Ataque e Defesa e mantém Technician para Bullet Punch; Tera pode protegê-lo de Fogo. A pedra da Mega ocupa o espaço do item.",
    ],
    pinsir: [
        "Com 125 de Ataque e Swords Dance, Pinsir é um atacante físico forte. Não tem a mesma facilidade para receber golpes especiais.",
        "Mega Pinsir ganha o tipo Voador e Aerilate, que converte golpes Normais em Voadores. A nova combinação traz uma fraqueza quádrupla a Pedra.",
    ],
    gardevoir: [
        "Moonblast e Psychic aproveitam o Ataque Especial alto; Trace também pode copiar uma habilidade útil do rival. Sua Defesa Física é muito menor que a Especial.",
        "Mega Gardevoir ganha força especial, e Pixilate transforma Hyper Voice em um ataque de Fada. A Defesa Física continua sendo um ponto a proteger.",
    ],
    rhyperior: [
        "Com 140 de Ataque e 130 de Defesa, Rhyperior bate forte com Earthquake e Stone Edge. Solid Rock reduz dano supereficaz, mas Água e Planta ainda exigem muita atenção.",
        "Tera pode reduzir suas fraquezas a Água e Planta, enquanto Max Quake ajuda a reforçar a Defesa Especial da equipe. Precisa de apoio para compensar a Velocidade baixa.",
    ],
    milotic: [
        "Tem boa Defesa Especial, Recover para recuperar HP e Scald para tentar queimar atacantes físicos. Competitive pode punir quem reduz seus atributos.",
        "Dynamax aumenta o HP de Milotic e Max Geyser coloca chuva em campo. Tera pode ajudar contra Elétrico ou Planta, sem mudar seu papel de resistência e apoio.",
    ],
    flygon: [
        "Levitate dá imunidade a Terra e Earthquake aproveita seu Ataque. A boa Velocidade permite agir cedo, mas Gelo é uma fraqueza quádrupla pelos tipos.",
        "Tera Aço pode transformar a fraqueza a Gelo em resistência e Levitate ajuda contra Terra. Pode pressionar com Earthquake sem depender de Mega.",
    ],
    decidueye: [
        "Spirit Shackle prende o alvo em campo e seu Ataque favorece golpes físicos. Sua Velocidade mediana dificulta enfrentar rivais rápidos sem apoio.",
        "Pode usar Tera Fantasma para fortalecer Spirit Shackle ou escolher um tipo defensivo. A Velocidade mediana ainda dificulta disputar o primeiro golpe.",
    ],
    glaceon: [
        "Tem 130 de Ataque Especial e boa Defesa Física; Ice Beam aproveita essa força. Seu tipo tem poucas resistências, e a Velocidade é baixa.",
        "Tera pode trocar as fraquezas do tipo Gelo por resistências mais úteis. Dynamax oferece mais HP para aproveitar o Ataque Especial, mas custa um recurso da equipe.",
    ],
    mimikyu: [
        "Disguise ajuda Mimikyu a ter uma oportunidade de usar Swords Dance. Play Rough e Shadow Sneak oferecem dano e prioridade, mas o Ataque inicial não é tão alto.",
        "Disguise dá espaço para preparar Swords Dance; Tera Fantasma reforça Shadow Sneak e Mimikium Z oferece um golpe forte. É preciso escolher a melhor oportunidade para cada recurso.",
    ],
    meowscarada: [
        "Flower Trick acerta criticamente e Knock Off retira itens. Com Velocidade alta, Meowscarada pode atacar e sair com U-turn, mas não gosta de receber golpes.",
        "Tera Planta reforça Flower Trick e Tera defensivo pode aliviar a fraqueza quádrupla a Inseto. Sua Velocidade ajuda, mas não garante agir antes de rivais que aumentaram atributos.",
    ],
    lucario: [
        "Pode atacar pelo lado físico ou especial, com Close Combat ou Aura Sphere. Extreme Speed e outros golpes com prioridade ajudam, mas Lucario tem HP e Defesas modestos.",
        "Mega Lucario ganha força e Velocidade, e Adaptability fortalece seus golpes de Lutador e Aço. Continua precisando cuidar dos golpes supereficazes.",
    ],
    empoleon: [
        "Água e Aço dão várias resistências; Surf e Flash Cannon aproveitam o Ataque Especial. Roost ajuda a sustentar a defesa, mas sua Velocidade é baixa.",
        "Tera Voador pode dar imunidade a Terra, enquanto Max Steelspike reforça a Defesa da equipe. Precisa de planejamento para não expor Empoleon a Elétrico.",
    ],
    greninja: [
        "Protean permite adaptar o tipo ao golpe, e sua Velocidade elevada ajuda a escolher quando atacar ou trocar com U-turn. As Defesas são baixas.",
        "Pode manter Protean para adaptar os tipos ou escolher Battle Bond para tentar ganhar força após um nocaute. A Mega é outra opção, mas fora dessas vantagens Greninja é frágil.",
    ],
    breloom: [
        "Spore permite colocar o adversário para dormir e Technician fortalece Mach Punch. Tem Ataque alto, mas é vulnerável a Voador e não é muito rápido.",
        "Tera pode aliviar a fraqueza quádrupla a Voador, criando mais chances de usar Spore e Mach Punch. Ainda depende de escolher bem quando entrar em campo.",
    ],
    blissey: [
        "Seu HP e sua Defesa Especial enormes permitem aguentar ataques especiais e se recuperar com Soft-Boiled. Ataques físicos são perigosos para sua Defesa muito baixa.",
        "Tera Fantasma pode dar imunidade a Lutador e Dynamax amplia seu HP, mas não corrige a Defesa Física baixa. É melhor usar os recursos para sustentar sua função defensiva.",
    ],
    chansey: [
        "HP e Defesa Especial altos, com Eviolite e Soft-Boiled, permitem resistir a muitos golpes especiais. O Ataque e a Defesa Física são muito baixos.",
        "Tera Fantasma pode proteger de Lutador sem perder Eviolite. Ainda precisa evitar ataques físicos fortes e não costuma ser a melhor escolha para gastar Dynamax.",
    ],
    snorlax: [
        "Tem muito HP, bom Ataque e Defesa Especial. Rest permite recuperar HP, mas sua Velocidade baixa e Defesa Física mais modesta exigem cuidado.",
        "Gigantamax dá acesso a G-Max Replenish e aumenta seu HP por pouco tempo. Com seu Ataque elevado, pode aproveitar bem esse recurso, mas rivais rápidos ainda agem antes.",
    ],
    clefable: [
        "Magic Guard evita dano indireto, enquanto Unaware é uma alternativa contra rivais que aumentam atributos. Moonblast e recuperação permitem atacar e defender por bastante tempo.",
        "Mega Clefable ganha o tipo Voador e melhora o Ataque Especial; a forma regular ainda tem Magic Guard e Unaware como alternativas. É preciso escolher a forma e a habilidade adequadas.",
    ],
    tyrantrum: [
        "Rock Head permite usar Head Smash sem dano de recuo. Seu Ataque alto ameaça bastante, mas a Velocidade e a Defesa Especial são mais baixas.",
        "Tera Pedra reforça Head Smash, enquanto Tera defensivo pode reduzir suas muitas fraquezas. Dynamax também oferece mais HP para aproveitar seus golpes físicos.",
    ],
    garganacl: [
        "Salt Cure desgasta o rival ao longo da batalha; Purifying Salt protege de condições e Recover ajuda a resistir. A baixa Velocidade não incomoda tanto quando o plano é defender.",
        "Tera pode mudar as resistências de Garganacl sem perder Purifying Salt; isso facilita permanecer em campo com Salt Cure e Recover. Não precisa gastar Dynamax para cumprir esse papel.",
    ],
    tinkaton: [
        "Gigaton Hammer causa muito dano, e Knock Off e Thunder Wave oferecem apoio. O Ataque base é modesto e Gigaton Hammer não pode ser repetido logo depois.",
        "Tera pode proteger Tinkaton de Terra ou Fogo, e Max Steelspike oferece apoio à Defesa da equipe. Ainda precisa escolher outros golpes quando não pode usar Gigaton Hammer.",
    ],
    gholdengo: [
        "Good as Gold bloqueia muitos golpes de Status, e Make It Rain aproveita o Ataque Especial alto. Recover ajuda a permanecer em campo, mas Make It Rain reduz sua própria força especial.",
        "Tera pode mudar suas resistências e um Z-Move de Aço concentra dano em uma ação. Good as Gold continua útil contra rivais que tentam atrapalhá-lo com Status.",
    ],
    kingambit: [
        "Supreme Overlord fortalece Kingambit conforme aliados caem; Sucker Punch ajuda a compensar a Velocidade baixa. Sua fraqueza quádrupla a Lutador exige cuidado.",
        "Tera Fantasma pode tornar a fraqueza a Lutador uma imunidade. Assim, Kingambit ganha mais oportunidades para usar Sucker Punch e aproveitar Supreme Overlord no fim da luta.",
    ],
    clodsire: [
        "HP e Defesa Especial altos, Toxic e Spikes permitem desgastar adversários. Pode escolher Water Absorb contra Água ou Unaware contra aumentos de atributos; a Defesa Física é menor.",
        "Tera pode ajudar contra Terra ou Psíquico enquanto Clodsire mantém Water Absorb ou Unaware. Seu papel de resistência e desgaste costuma valer mais que gastar uma transformação ofensiva.",
    ],
    annihilape: [
        "Rage Fist fica mais forte conforme Annihilape recebe golpes, e Drain Punch ajuda a recuperar HP. Precisa sobreviver o suficiente para aproveitar esse aumento de dano.",
        "Tera pode melhorar a defesa de Annihilape enquanto Rage Fist fica mais forte. Dynamax aumenta o HP temporariamente, mas os Max Moves não preservam todos os efeitos do golpe regular.",
    ],
    maushold: [
        "Technician fortalece Population Bomb, que pode acertar muitas vezes, e Tidy Up ajuda a preparar o ataque. Sem acertar os vários golpes, seu Ataque base é modesto.",
        "Tera Normal fortalece Population Bomb, mas o adversário pode mudar para Fantasma. É preciso proteger Maushold e escolher o momento em que vale a pena investir no ataque.",
    ],
    skeledirge: [
        "Torch Song aumenta o Ataque Especial a cada uso; Unaware ajuda a conter rivais que aumentam atributos. Slack Off permite recuperar HP, mas Skeledirge é lento.",
        "Tera pode proteger Skeledirge de Água ou Terra, dando mais tempo para usar Torch Song e Slack Off. Unaware continua valendo contra os aumentos relevantes dos rivais.",
    ],
    quaquaval: [
        "Aqua Step aumenta a Velocidade enquanto ataca, e Moxie fortalece o Ataque após um nocaute. Precisa encontrar uma abertura para começar essa sequência.",
        "Tera Água fortalece Aqua Step; Dynamax oferece outra forma de atacar e apoiar, mas troca os efeitos de Aqua Step pelos Max Moves. O primeiro nocaute continua importante para Moxie.",
    ],
    corviknight: [
        "Aço e Voador oferecem muitas resistências e imunidade a Terra. Roost ajuda a permanecer em campo, e Body Press aproveita a Defesa alta para causar dano.",
        "Gigantamax dá acesso a G-Max Wind Rage; também pode usar Tera para enfrentar Fogo ou Elétrico. Sua resistência e utilidade continuam sendo mais importantes do que o dano direto.",
    ],
    magikarp: [
        "Tem boa Velocidade para um Pokémon tão frágil, mas quase não tem golpes úteis nem força para aproveitar isso.",
        "Dynamax aumenta seu HP por pouco tempo e Hydro Pump pode virar um Max Move. Mesmo assim, faltam atributos ofensivos e opções para enfrentar rivais mais fortes.",
    ],
    ditto: [
        "Imposter copia a forma do adversário e pode virar o jogo contra quem já aumentou seus atributos. O próprio HP é baixo e seu desempenho depende de quem está do outro lado.",
        "Imposter continua sendo sua principal arma contra rivais preparados. Transformar-se não garante acesso às gimmicks do alvo, então é uma escolha bastante dependente do confronto.",
    ],
    smeargle: [
        "Sketch dá acesso a um repertório enorme, inclusive golpes de sono, proteção e apoio. Os atributos ofensivos são baixos; seu valor está em preparar a vitória, não em causar muito dano.",
        "O repertório de Sketch permite preparar aliados e explorar Z-Moves compatíveis. Ainda é frágil e precisa de proteção contra adversários que podem usar gimmicks para atacar cedo.",
    ],
    shedinja: [
        "Wonder Guard bloqueia muitos golpes, mas seu único ponto de HP torna qualquer fraqueza ou dano indireto decisivo. Precisa de confrontos escolhidos com cuidado.",
        "Tera pode reduzir as fraquezas que atravessam Wonder Guard, mas o único ponto de HP continua um risco. Condições e dano indireto ainda podem derrubá-lo.",
    ],
    shuckle: [
        "As duas Defesas são enormes, e Sticky Web e Stealth Rock ajudam a equipe. Com pouco HP, Ataque e Velocidade, precisa de tempo e aliados para tirar proveito disso.",
        "Tera pode melhorar suas resistências, mas gastar esse recurso não resolve a falta de força ofensiva. Sticky Web e Stealth Rock continuam sendo suas contribuições mais claras.",
    ],
    slaking: [
        "Tem 160 de Ataque e 150 de HP, mas Truant limita a frequência das ações. Seu poder e sua resistência são muito altos quando consegue atacar.",
        "Battle Bond personalizada permite trocar Truant por uma habilidade que recompensa o primeiro nocaute direto. Com seu Ataque e HP enormes, ainda pode aproveitar Dynamax e Tera.",
    ],
    palafin: [
        "Zero to Hero recompensa a troca: ao voltar como Hero, Palafin tem grande força física e Jet Punch para atacar com prioridade. Precisa sair de campo primeiro.",
        "A forma Hero pode aproveitar Tera Água e Dynamax com seu Ataque elevado. Para chegar a ela, precisa manter Zero to Hero e fazer a troca; Battle Bond não substitui essa transformação.",
    ],
    wishiwashi: [
        "Schooling torna a forma School muito mais forte e resistente. Quando o HP fica baixo, Wishiwashi volta à forma Solo e perde boa parte dessa força.",
        "Pode reforçar os ataques de Água com Tera Água e usar Dynamax, mas Schooling continua ligado à condição de HP. A forma Solo tem atributos muito inferiores.",
    ],
    pikachu: [
        "Light Ball aumenta sua força ofensiva e sua Velocidade ajuda a agir cedo. Nuzzle também serve de apoio, mas Pikachu é frágil e depende bastante do item.",
        "Gigantamax dá acesso a G-Max Volt Crash, que pode paralisar adversários. Light Ball ainda ajuda a causar dano, mas fora da transformação Pikachu continua frágil.",
    ],
    gengar: [
        "Com 130 de Ataque Especial e 110 de Velocidade, Shadow Ball e Sludge Bomb ameaçam antes de muitos rivais reagirem. A baixa Defesa exige cuidado.",
        "Mega Gengar fica ainda mais rápido e forte no ataque especial; Gigantamax oferece G-Max Terror como outra opção. É perigoso, mas não pode usar todos os recursos sem planejamento.",
    ],
    aerodactyl: [
        "A Velocidade de 130 ajuda Aerodactyl a agir cedo, seja atacando com Rock Slide ou preparando Stealth Rock. Sua Defesa não é tão alta quanto a Velocidade.",
        "Mega Aerodactyl ganha Ataque e Velocidade, com Tough Claws para golpes de contato como Dual Wingbeat. Pode iniciar com Battle Bond e aproveitar os aumentos se conseguir o nocaute antes da Mega.",
    ],
    dracovish: [
        "Strong Jaw fortalece Fishious Rend, que causa muito mais dano quando Dracovish age primeiro. Sua Velocidade mediana torna o controle da ordem das ações importante.",
        "Tera Água pode reforçar Fishious Rend, mas rivais também podem usar Tera para resistir a Água. Dracovish depende bastante de conseguir atacar primeiro com seu golpe principal.",
    ],
    ursalunabloodmoon: [
        "Blood Moon aproveita os 135 de Ataque Especial, e Mind's Eye permite acertar Fantasmas com ataques Normais. Tem ótima Defesa Física, mas é lento e mais vulnerável a ataques especiais.",
        "Tera Normal fortalece Blood Moon, e Normalium Z oferece outra forma de concentrar força em um golpe. A baixa Velocidade e a Defesa Especial continuam pesando.",
    ],
    sneasler: [
        "Com 130 de Ataque e 120 de Velocidade, Close Combat e Dire Claw fazem Sneasler ameaçar cedo. Unburden pode acelerar ainda mais, mas sua Defesa Física é baixa.",
        "Tera Voador pode transformar a fraqueza a Terra em imunidade e fortalecer Acrobatics. Unburden e o alto Ataque ajudam a aproveitar a abertura, mas precisam de boa preparação.",
    ],
    samurotthisui: [
        "Sharpness fortalece Ceaseless Edge, que também espalha Spikes. Razor Shell e Sacred Sword aproveitam a mesma habilidade; sua Defesa Especial mais baixa pede cuidado.",
        "Pode usar Tera Veneno para resistir a Fada e Planta enquanto mantém Sharpness para os golpes cortantes. Isso abre mais oportunidades para espalhar Spikes com Ceaseless Edge.",
    ],
    basculegion: [
        "Adaptability fortalece os ataques dos próprios tipos, e Last Respects cresce conforme aliados caem. Wave Crash também ameaça, mas pode custar HP.",
        "Tera Fantasma reforça Last Respects, sobretudo no fim da batalha. Dynamax oferece outra forma de aproveitar seu HP alto, mas nem sempre é melhor do que preservar o golpe regular.",
    ],
    chandelure: [
        "Com 145 de Ataque Especial, Shadow Ball e Flamethrower causam muito dano. Flash Fire oferece uma entrada segura contra Fogo, mas a Velocidade mediana dificulta agir primeiro.",
        "Mega Chandelure chega a 175 de Ataque Especial e melhora as duas Defesas. A transformação ajuda a pressionar rivais, sem eliminar a necessidade de cuidar das fraquezas de tipo.",
    ],
    ceruledge: [
        "Bitter Blade permite atacar e recuperar HP, enquanto Shadow Sneak ajuda a finalizar rivais mais rápidos. Weak Armor pode acelerar Ceruledge à custa da Defesa.",
        "Tera pode proteger Ceruledge de Água ou Terra e facilitar o uso de Bitter Blade. A recuperação ajuda, mas adversários transformados podem resistir aos golpes de Fogo e Fantasma.",
    ],
    aegislash: [
        "Stance Change alterna entre a defesa da forma Shield e o ataque da forma Blade. King's Shield ajuda a controlar esse ritmo; atacar no momento errado pode deixá-lo exposto.",
        "Tera pode melhorar as resistências de Aegislash sem abandonar Stance Change. Usar as duas formas no momento certo continua mais importante do que apenas aumentar o dano.",
    ],
    unown: [
        "Hidden Power é praticamente sua única opção de ataque. Pouca resistência e um repertório tão curto dificultam encontrar respostas para diferentes adversários.",
        "Mesmo com Tera ou Dynamax, o repertório continua restrito a Hidden Power. É difícil justificar um recurso da equipe quando outros Pokémon oferecem mais alternativas.",
    ],
    eiscue: [
        "Ice Face protege de um golpe físico e a forma Noice ganha Velocidade quando o gelo quebra. Ataques especiais conseguem contornar essa proteção.",
        "Tera pode aliviar fraquezas do tipo Gelo, e Belly Drum pode preparar ataques fortes. Ice Face ajuda contra golpes físicos, mas não protege de ataques especiais.",
    ],
    minior: [
        "Shields Down protege enquanto mantém a carapaça; a forma Core fica mais rápida e ofensiva. Precisa controlar o próprio HP para aproveitar os dois estados.",
        "Tera pode proteger Minior durante a preparação de Shell Smash. Shields Down ainda depende do HP, e perder a carapaça cedo demais deixa a forma Core vulnerável.",
    ],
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
    "unaware":"Unaware permite ignorar aumentos de atributos relevantes do adversário",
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
    const utility = specific.filter(([m])=>m!=="trick-room" || speed<=65);
    const useful = utility.find(([m])=>["spore","sticky-web","follow-me","rage-powder","tailwind","trick-room","fake-out","nuzzle","parting-shot","recover","shell-smash","quiver-dance","dragon-dance","swords-dance","nasty-plot","body-press"].includes(m)) || utility[0];
    const bestOffense = Math.max(atk,spa);
    const bulk = Math.sqrt(hp*Math.min(def,spd));
    const lowDef = def<=spd ? "Defesa Física" : "Defesa Especial";
    let weakness;
    if (severe.length) weakness = `Pelos tipos, recebe dano quádruplo de ${typeList(severe)}.`;
    else if (bestOffense<65 && bulk<65) weakness = `Com ${bestOffense} no melhor atributo de ataque, tem dificuldade para causar muito dano.`;
    else if (bulk<58) weakness = `O HP de ${hp} e a ${lowDef} de ${Math.min(def,spd)} deixam pouca margem para receber golpes.`;
    else if (speed<65) weakness = `Com ${speed} de Velocidade, costuma precisar de ajuda para agir primeiro.`;
    else if (Math.min(def,spd)<75) weakness = `A ${lowDef} de ${Math.min(def,spd)} pede cuidado.`;
    else if (weak.length>=4) weakness = `Precisa ter cuidado com ataques de ${typeList(weak.slice(0,2))}, entre outras fraquezas.`;
    else if (bestOffense<85) weakness = `Seu maior atributo ofensivo é ${bestOffense}, o que limita a pressão direta.`;
    else if (speed<95) weakness = `A Velocidade de ${speed} pode dificultar agir antes de rivais rápidos.`;
    else if (hp<85) weakness = `Com ${hp} de HP, precisa evitar receber golpes desnecessários.`;
    else if (weak.length) weakness = `Ainda precisa respeitar ataques de ${typeList(weak.slice(0,2))}.`;
    else weakness = "Precisa saber escolher o golpe certo para cada rival.";
    let strength;
    if (ability && ["huge-power","pure-power","gorilla-tactics","speed-boost","prankster","regenerator","magic-guard","unaware","adaptability","fur-coat","ice-scales","good-as-gold","supreme-overlord","drought","drizzle","intimidate","technician","contrary","strong-jaw","sharpness","skill-link","guts","swift-swim","chlorophyll","grassy-surge","electric-surge","psychic-surge","friend-guard","disguise","poison-heal"].includes(ability)) {
        strength = abilityFacts[ability] + "." + (useful ? ` ${useful[1]}.` : "");
    } else if (specific.length && techniques.indexOf(specific[0])<19) strength = specific[0][1] + ".";
    else if (speed>=105 && primary && bestOffense>=75) strength = `A Velocidade de ${speed} ajuda a agir cedo com ${formatEnglishName(primary)}.`;
    else if (bestOffense>=95 && primary && damage.some(([m,,category])=>m===primary&&category===role)) strength = `Com ${bestOffense} de ${atk>=spa?"Ataque":"Ataque Especial"}, pode pressionar usando ${formatEnglishName(primary)}.`;
    else if (bulk>=88) strength = `Com ${hp} de HP e ${def}/${spd} nas Defesas, tem boa resistência${useful?` e pode ajudar com ${formatEnglishName(useful[0])}`:""}.`;
    else if (useful) strength = useful[1] + ".";
    else if (ability) strength = abilityFacts[ability] + ".";
    else if (immune.length) strength = `O tipo ${typeList(entry.types)} dá imunidade a ${typeList(immune)}.`;
    else if (primary) {
        const category = damage.find(([m])=>m===primary)?.[2];
        strength = `Pode atacar com ${formatEnglishName(primary)}, usando seus ${category==="physical"?atk:spa} de ${category==="physical"?"Ataque":"Ataque Especial"}.`;
    }
    else strength = `Tem ${hp} de HP e ${speed} de Velocidade, mas poucas opções de ataque.`;
    return { moves, damage, preferred, primary, useful, ability, severe, weak, strength, weakness, bulk, bestOffense, role, speed };
}

function maxReading(entry, t) {
    const choices = Object.keys(maxEffects).filter(type=>t.damage.some(([,mt,c])=>mt===type&&c===t.role));
    const type = choices.find(type=>type==="flying" && t.speed>=55 && t.speed<=100 && t.bestOffense>=90)
        || choices.find(type=>entry.types.includes(type) && type===(t.role==="physical"?"fighting":"poison"))
        || choices.find(type=>entry.types.includes(type))
        || choices.find(type=>type===(t.role==="physical"?"fighting":"poison")) || choices[0];
    if (type) {
        const move = attacks.find(m=>t.damage.some(([id,mt,c])=>id===m&&mt===type&&c===t.role))
            || t.damage.find(([,mt,c])=>mt===type&&c===t.role)?.[0];
        const [max,effect]=maxEffects[type];
        return `Com Dynamax, ${formatEnglishName(move)} pode virar ${max} e ${effect}.`;
    }
    return "";
}

function teraReading(entry, t) {
    const vulnerability = t.severe[0] || t.weak[0];
    if (!vulnerability) return "";
    const candidates = Object.keys(types).filter(type=>semLendasMatchup(vulnerability,[type])<1);
    const chosen = candidates.sort((a,b)=>{
        const risk = type=>Object.keys(types).filter(x=>semLendasMatchup(x,[type])>1).length - (entry.types.includes(type)?1:0);
        return risk(a)-risk(b);
    })[0];
    if (!chosen) return "";
    const immunity = semLendasMatchup(vulnerability,[chosen])===0;
    return `Tera ${types[chosen]} pode ${immunity?"dar imunidade":"dar resistência"} a ${types[vulnerability]}, uma fraqueza pelos tipos da forma regular.`;
}

export function semLendasTierExplanation(entry, mode, shown = entry) {
    const rank = semLendasRanking(entry,mode);
    const manual = editorial[entry.id]?.[mode==="with"?1:0];
    if (manual && (mode!=="with" || shown===entry)) return manual;
    const t=traits(entry);
    const low = ["C","D","E"].includes(rank.tier);
    if (mode==="without") {
        const other = t.useful && !t.strength.includes(t.useful[1]) && !t.strength.includes(formatEnglishName(t.useful[0]))
            && !low ? ` ${t.useful[1]}.` : "";
        const note = low && entry.evolves && t.bulk<65 && semLendasItems(entry,"without").includes("eviolite") ? " Eviolite pode ajudar a resistir." : "";
        return low ? `${t.weakness} ${t.strength}${note}` : `${t.strength}${other} ${t.weakness}`;
    }
    const forms = semLendasBattleForms(entry);
    const mega = (shown.gimmick==="mega" ? [shown] : shown.gimmick==="gmax" ? [] : forms.filter(f=>f.gimmick==="mega")).sort((a,b)=>Math.max(b.stats[1],b.stats[3])-Math.max(a.stats[1],a.stats[3]))[0];
    if (mega) {
        const boosts = [1,2,3,4,5].filter(i=>mega.stats[i]>entry.stats[i]).sort((a,b)=>(mega.stats[b]-entry.stats[b])-(mega.stats[a]-entry.stats[a])).slice(0,2);
        const change = boosts.map(i=>`${mega.stats[i]} de ${statNames[i]}`).join(" e ");
        const ability = Object.keys(abilityFacts).find(a=>mega.abilities.includes(a));
        const limitation = traits({...entry,stats:mega.stats,types:mega.types,abilities:mega.abilities,moves:mega.moves,version:mega.version}).weakness;
        return `${mega.name} ${change?`chega a ${change}`:"oferece outra combinação de atributos"}.${ability ? ` ${abilityFacts[ability]}.` : mega.types.join("/")!==entry.types.join("/")?` Com os tipos ${typeList(mega.types)}, muda também as resistências.`:""} ${limitation}`;
    }
    const gmax = (shown.gimmick==="gmax" ? [shown] : forms).find(f=>f.gimmick==="gmax"&&f.signature && t.damage.some(([,type])=>type===f.signature[0]));
    if (gmax) return `${gmax.name} oferece ${gmax.signature[1]} além do aumento temporário de HP. ${t.weakness}`;
    const tera = teraReading(entry,t);
    const max = maxReading(entry,t);
    // Different resources matter to different Pokémon; the selected mode's own tier
    // determines whether the short reading emphasizes an opportunity or its cost.
    if (low) {
        const resource = t.severe.length ? tera : (t.bestOffense<65 && tera) || max || tera;
        const limit = t.bestOffense<65 ? (t.useful ? `Mesmo assim, ${formatEnglishName(t.useful[0])} costuma ser mais útil do que tentar causar muito dano com seus atributos baixos.` : `Ainda conta com apenas ${t.bestOffense} no maior atributo ofensivo.`) : t.weakness;
        return `${resource || "Tera e Dynamax dão novas opções de defesa."} ${limit}`;
    }
    if (t.speed>=105 && t.bestOffense>=105 && t.primary && !t.ability) return `Pode buscar o primeiro nocaute com ${formatEnglishName(t.primary)} e ativar Battle Bond; a habilidade ocupa o lugar da natural. ${t.weakness}`;
    if (tera && (t.severe.length || t.weak.length>=4)) return `${tera} ${t.strength}`;
    const ownAttack = t.damage.find(([move,type])=>move===t.primary && entry.types.includes(type));
    if (ownAttack && t.bestOffense>=100 && !t.severe.length) {
        const [,type] = ownAttack;
        return `Tera ${types[type]} reforça ${formatEnglishName(t.primary)}, que aproveita os ${t.bestOffense} de ${t.role==="physical"?"Ataque":"Ataque Especial"}.${t.ability && !t.strength.includes(abilityFacts[t.ability]) ? ` ${abilityFacts[t.ability]}.` : t.useful && t.useful[0]!==t.primary ? ` ${t.useful[1]}.` : ` ${t.weakness}`}`;
    }
    if (max) return `${max} ${rank.tier==="S" || rank.tier==="A" ? t.strength : t.weakness}`;
    if (t.primary) return `Um Z-Move a partir de ${formatEnglishName(t.primary)} oferece uma oportunidade de causar mais dano. ${t.weakness}`;
    return `${tera || "Tera pode alterar suas resistências."} ${t.strength}`;
}
