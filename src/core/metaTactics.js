import { formatEnglishName as name } from "./names.js";
import { getDefensiveTypes, getMoveStab } from "./automation.js";
import { semLendasZStatus } from "./battleGimmicks.js";
import { battleMovePresentation } from "./battleMovePresentation.js";
import { getAbilityMoveBlock, getMoveStatProfile, ignoresGhostTypeImmunity } from "./specialMechanics.js";
import { isGrounded, moveHasTrait } from "./traitMechanics.js";
import { optionTier } from "./metaGallery.js";
import { openProfiles, semLendasData, semLendasMatchup, semLendasMoveClass } from "./semLendas.js";

// Read the actions selected together by the evaluator. Their storage order is
// not necessarily turn order (notably sleep before boosts and Baton Pass).
const sleepMoves = new Set(["spore", "sleep-powder", "sing", "hypnosis", "lovely-kiss", "dark-void", "yawn"]);
const powders = new Set(["spore", "sleep-powder", "rage-powder"]);
const barriers = {
    "light-screen": "Light Screen reduz o dano especial para toda a equipe",
    reflect: "Reflect reduz o dano físico para toda a equipe",
};
const entryEffects = {
    "stealth-rock": "o rival perde HP a cada entrada, sobretudo se tiver fraqueza a Pedra",
    spikes: "os adversários que não estiverem suspensos perdem HP ao entrar",
    "toxic-spikes": "rivais que não estiverem suspensos podem ser envenenados na entrada",
    "sticky-web": "rivais que não estiverem suspensos perdem Velocidade na entrada",
};
const passedBoost = {
    "swords-dance": "Ataque", "belly-drum": "Ataque", "hone-claws": "Ataque e precisão",
    "nasty-plot": "Ataque Especial", "tail-glow": "Ataque Especial", "calm-mind": "Ataque Especial e Defesa Especial",
    "iron-defense": "Defesa", "cotton-guard": "Defesa", "acid-armor": "Defesa", harden: "Defesa",
    "dragon-dance": "Ataque e Velocidade", "quiver-dance": "Ataque Especial, Defesa Especial e Velocidade",
    "bulk-up": "Ataque e Defesa", curse: "Ataque e Defesa", "shell-smash": "Ataque, Ataque Especial e Velocidade",
    "work-up": "Ataque e Ataque Especial", growth: "Ataque e Ataque Especial", agility: "Velocidade",
    stockpile: "Defesa e Defesa Especial", coil: "Ataque, Defesa e precisão",
};
const riskOfBoost = {
    "belly-drum": "Só faça isso se puder gastar metade do HP máximo e ainda aguentar a resposta.",
    "shell-smash": "As duas Defesas caem. Um golpe de prioridade pode decidir a luta antes do seu ataque.",
    curse: "A Velocidade cai, então conte com a possibilidade de receber outro golpe antes de atacar.",
};

function passPlay({ required, ability }) {
    const [boost] = required;
    if (boost === "shed-tail") return [
        "se o rival estiver prestes a trocar, use Shed Tail. Seu aliado entra atrás de um substituto e pode se fortalecer com menos risco.",
        ability === "Regenerator"
            ? "Regenerator recupera parte do HP gasto assim que você sai. Volte com mais da metade do HP para repetir a jogada."
            : "Reserve mais da metade do HP para pagar o custo de Shed Tail.",
    ];
    const sleep = required.find(m => sleepMoves.has(m));
    const opening = sleep === "yawn" ? "use Yawn para ameaçar o alvo com sono. Se ele trocar, aproveite para usar "
        : sleep ? `se ${name(sleep)} adormecer o alvo, use ` : "assim que puder passar uma rodada sem atacar, use ";
    const gain = passedBoost[boost];
    const recipient = gain?.startsWith("Ataque Especial") ? "um atacante especial"
        : gain?.startsWith("Ataque") && !gain.includes("Especial") ? "um atacante físico"
        : gain?.startsWith("Defesa") ? "um aliado que precise aguentar mais golpes" : "um aliado que possa atacar antes do rival";
    const cost = ability === "Suction Cups" ? "Suction Cups impede que o rival force sua saída. Ainda assim, passe o aumento antes que ele o apague."
        : boost === "shell-smash" ? "A queda nas duas Defesas também passa para o aliado. Cuidado com golpes de prioridade."
        : boost === "curse" ? "O aliado também recebe a queda de Velocidade. Prefira quem aguente o primeiro golpe."
        : riskOfBoost[boost] || "Passe os aumentos antes que o rival apague os estágios ou force a sua saída.";
    return [
        `${opening}${name(boost)}. Com Baton Pass, transfira ${gain ? `o aumento de ${gain}` : "os aumentos"} para ${recipient}.`,
        cost,
    ];
}

function setupPlay({ required, move, format, attacks, status }) {
    const [boost, strike] = required;
    const hit = move(strike);
    const action = name(boost);
    const opening = status.includes("substitute") ? "se Substitute puder segurar o próximo golpe, use "
        : format === 3 ? "quando o rival precisar trocar, use " : "se puder aguentar a resposta, use ";
    const stat = hit.stat;
    const effect = ["stored-power", "power-trip"].includes(strike)
        ? `${hit.name} ganha potência com cada estágio positivo, inclusive os de ${passedBoost[boost] || "outros atributos"}.`
        : hit.source === "defense"
            ? `Depois, use ${hit.name}. Na disputa de 2d6 contra a Defesa do alvo, sua Defesa substitui o Ataque.`
            : `Depois, ataque com ${hit.name} para aproveitar o aumento de ${stat}.`;
    const other = attacks.find(m => m.id !== strike && m.source !== hit.source && m.direct && !neverFollow.has(m.id));
    let risk = riskOfBoost[boost];
    if (other && !["shell-smash", "work-up", "growth"].includes(boost) && hit.source !== "defense") {
        risk ||= `Se não houver tempo para se fortalecer, ${other.name} ataca pelo lado ${other.category === "special" ? "especial" : "físico"} e dispensa ${action}.`;
    }
    return [`${opening}${action}. ${effect}`, risk];
}

function supportPlay({ required, attacks, ability, format, status }) {
    const fake = required.includes("fake-out");
    const tool = required.find(m => m !== "fake-out");
    const lead = fake ? "abra com Fake Out para tentar fazer o alvo hesitar. " : "";
    const paired = format === 1 || format === 2;
    const priority = ability === "Prankster";
    const support = {
        "helping-hand": "use Helping Hand quando o ataque de um aliado estiver perto de nocautear o alvo. O reforço pode evitar que o rival tenha outra ação.",
        "wide-guard": "antecipe um golpe que atinja vários alvos e use Wide Guard. Seu parceiro pode atacar enquanto a equipe fica protegida desse golpe.",
        "quick-guard": "use Quick Guard quando o adversário tentar finalizar um aliado com prioridade. Assim o aliado pode agir antes de cair.",
        tailwind: "use Tailwind para acelerar a equipe. Aproveite as próximas rodadas para atacar rivais que normalmente agiriam primeiro.",
        "trick-room": "use Trick Room se os seus atacantes forem mais lentos que o rival. Entre golpes de mesma prioridade, o mais lento age primeiro.",
        coaching: paired ? "use Coaching para aumentar o Ataque e a Defesa de um aliado físico. Ele ganha força e aguenta melhor a resposta."
            : "Coaching exige um aliado em campo. Aqui, aproveite a abertura para atacar ou trocar.",
        "knock-off": "use Knock Off para remover o item do alvo antes que ele consiga usá-lo.",
        encore: "quando o rival usar um golpe de apoio, aproveite Encore para prendê-lo nessa ação.",
        taunt: "use Taunt para impedir que o alvo se cure ou se fortaleça com golpes de status.",
        "revival-blessing": "use Revival Blessing para trazer de volta um aliado que ainda possa derrotar a maior ameaça do outro lado.",
        entrainment: `use Entrainment para passar ${ability} a um aliado compatível que aproveite esse efeito melhor do que você.`,
        "skill-swap": "use Skill Swap para tirar uma habilidade importante do alvo e ficar com ela. Confira antes o que ele recebe em troca.",
        "simple-beam": "use Simple Beam em um aliado que vai se fortalecer. Com Simple, tanto os aumentos quanto as quedas de estágio dobram.",
    };
    const follow = support[tool];
    const move = attacks.find(a => a.id !== "fake-out");
    const priorityTool = priority && ["taunt", "encore"].includes(tool);
    const tip = priorityTool
        ? `Com Prankster, ${name(tool)} ganha prioridade, mas falha contra o tipo Sombrio.${status.includes("light-screen") ? " Contra ataques especiais, prefira Light Screen." : ""}`
        : tool === "trick-room" ? "Confira a Velocidade dos dois lados antes de inverter a ordem. O adversário também pode se beneficiar."
        : tool === "helping-hand" && move ? `Se o parceiro for se proteger, ataque com ${move.name}. Helping Hand só reforça o golpe daquela rodada.`
        : tool === "wide-guard" ? "Se o rival mirar apenas um Pokémon, Wide Guard não cobre essa ameaça."
        : tool === "quick-guard" ? "Golpes sem prioridade passam por essa proteção."
        : tool === "tailwind" ? "Ataques com prioridade ainda podem passar à frente da equipe."
        : tool === "knock-off" ? "Priorize quem depende do item para aguentar golpes ou agir primeiro."
        : tool === "encore" ? "Se o alvo trocar, quem entrar estará livre de Encore." : "";
    if (!required.length) return [`se um aliado cair, ${ability} pode assumir a habilidade dele. Considere qual efeito vale a pena herdar antes de escolher a dupla.`];
    if (!follow) return [lead + "Dê ao parceiro a chance de eliminar uma ameaça ou se preparar.", "Depois da entrada, Fake Out exige uma nova troca para voltar a funcionar."];
    return [lead + (fake ? firstUpper(follow) : follow), tip];
}

function pivotPlay({ required, ability, status }) {
    const pivot = required.at(-1);
    const start = required.includes("fake-out") ? "abra com Fake Out para tentar fazer o alvo hesitar. " : "";
    if (pivot === "parting-shot") {
        const action = "Com Parting Shot, reduza o Ataque e o Ataque Especial do alvo e traga um aliado com menos risco.";
        const guard = status.find(m => barriers[m]);
        return [start + action, ability === "Prankster"
            ? `Prankster dá prioridade a Parting Shot, mas a troca falha contra o tipo Sombrio.${guard ? ` Contra esse alvo, ${barriers[guard]}.` : ""}`
            : ability === "Intimidate" ? "Volte contra um atacante físico para reduzir o Ataque dele de novo com Intimidate." : ""];
    }
    if (pivot === "teleport") return ["use Teleport se puder aguentar o golpe. Ao agir depois do rival, você traz um aliado sem expô-lo ao ataque daquela rodada.",
        "Sem um aliado na reserva, essa troca não oferece saída."];
    return [`use ${name(pivot)} quando esperar uma troca. Você acerta quem entrar e só então escolhe qual aliado vai enfrentá-lo.`,
        pivot === "volt-switch" ? "Se o alvo for imune a Elétrico, Volt Switch não causa dano nem permite a troca."
        : ability === "Regenerator" ? "Com Regenerator, cada saída também recupera parte do seu HP."
        : "Se agir primeiro, escolha um aliado que resista ao golpe que ainda vem."];
}

function disruptPlay({ required, status, ability, attack }) {
    const [reset] = required;
    const hazard = status.find(m => entryEffects[m]);
    const responses = {
        haze: ["use Haze quando o rival acumular aumentos. Os estágios voltam ao normal nos dois lados.", "Use antes de fortalecer a sua equipe para não apagar a própria vantagem."],
        "clear-smog": ["acerte Clear Smog para zerar os estágios do alvo sem desfazer os aumentos dos seus aliados.", "Contra o tipo Aço, o golpe de Veneno não acerta e os aumentos do alvo ficam intactos."],
        "topsy-turvy": ["use Topsy-Turvy depois que o rival se fortalecer. Os aumentos viram reduções e deixam o alvo exposto.", "Se o alvo já estiver enfraquecido, inverter os estágios pode ajudá-lo."],
        "heart-swap": ["use Heart Swap para trocar seus estágios pelos de um rival que já se fortaleceu.", "Quanto maior a vantagem do rival antes da troca, mais você ganha com ela."],
        "perish-song": ["use Perish Song para obrigar o adversário a trocar ou cair ao fim da contagem.", "Planeje a saída de quem ouvir o canto do seu lado. A contagem também vale para a sua equipe."],
    };
    if (responses[reset]) return responses[reset];
    const lead = hazard
        ? `coloque ${name(hazard)} antes de usar ${name(reset)}. Ao forçar a troca, você apaga os aumentos do rival e ${entryEffects[hazard]}.`
        : `use ${name(reset)} para expulsar quem já se fortaleceu. A troca forçada apaga os aumentos do alvo.`;
    const tip = ability === "Prankster" && ["roar", "whirlwind"].includes(reset)
        ? `Mesmo com Prankster, ${name(reset)} costuma agir tarde e falha contra alvos do tipo Sombrio.`
        : attack ? `Sem reservas do outro lado, a troca forçada perde o efeito. ${attack.name} é a opção para causar dano.` : "";
    return [lead, tip];
}

function wearDown(ctx) {
    const { required, attacks, attack } = ctx;
    const [heal, shield, effect = heal] = required;
    const drained = effect === "leech-seed";
    const pressure = {
        toxic: "Toxic faz o alvo perder cada vez mais HP enquanto permanecer em campo",
        "will-o-wisp": "Will-O-Wisp queima o alvo e enfraquece a maioria dos ataques físicos",
        "salt-cure": "Salt Cure causa dano a cada rodada e pune especialmente os tipos Água e Aço",
    };
    if (drained) {
        const answer = attacks.find(m => m.type && m.direct && typeEffect(ctx, m, "grass") > 1 && !neverFollow.has(m.id));
        return [`use Leech Seed para drenar HP. Na rodada seguinte, ${name(shield)} pode impedir o ataque sem interromper a recuperação.`,
            answer ? `O tipo Planta bloqueia Leech Seed. Se for o único tipo do alvo, ${answer.name} é supereficaz.`
                : `Contra o tipo Planta, Leech Seed falha. Não gaste uma rodada tentando recuperar HP dessa maneira.`];
    }
    const timing = heal === "wish" ? `Use Wish antes de ${name(shield)} para se proteger enquanto a cura não chega.`
        : `Ganhe uma rodada com ${name(shield)} e recupere HP com ${name(heal)}.`;
    const limit = { toxic:"Aço e Veneno costumam impedir o envenenamento", "will-o-wisp":"O tipo Fogo impede a queimadura" }[effect];
    const lead = `${pressure[effect]}. ${timing}`;
    if (!limit) return [lead, "Espere uma rodada antes de repetir a proteção. Usos seguidos podem falhar."];
    if (attack.id === "first-impression") return [lead, `${limit}. Se precisar de dano imediato, abra com First Impression. Depois da primeira rodada em campo, o golpe falha.`];
    const blocks = effect === "toxic" ? ["steel","poison"] : ["fire"];
    const blocked = blocks.find(type => attack.type && typeEffect(ctx,attack,type) === 0);
    if (blocked) return [lead, `O tipo ${ctx.types[blocked]} bloqueia tanto ${name(effect)} quanto ${attack.name}. ${ctx.format === 0 ? "A cura só prolonga o duelo contra esse alvo." : "Guarde um aliado que possa enfrentá-lo."}`];
    const weakness = blocks.find(type => attack.type && attack.direct && typeEffect(ctx,attack,type) > 1);
    if (weakness) return [lead, `${limit}. Contra um alvo apenas do tipo ${ctx.types[weakness]}, prefira ${attack.name} pelo dano supereficaz.`];
    const counter = attack.id === "counter" ? "Counter só devolve dano se você sofrer um golpe físico." : `Se o alvo for imune ao efeito, ataque com ${attack.name}.`;
    return [lead, `${limit}. ${counter}`];
}

function trapPlay({ required, ability, attack }) {
    if (required.includes("perish-song")) return [
        `prenda o alvo com ${ability} e use Perish Song. Ganhe tempo com Protect e use Disable para cortar a resposta que ele acabou de mostrar.`,
        "Saia antes de a contagem chegar a zero. Um adversário do tipo Fantasma pode escapar da armadilha.",
    ];
    const hit = name(required[0]);
    return [`aproveite ${ability} para manter em campo um rival que perderia a troca de golpes. ${required[0] === "mirror-coat"
        ? "Se ele atacar pelo lado especial, devolva o dano com Mirror Coat."
        : `Use ${hit} antes que ele consiga virar o confronto.`}`,
        ability === "Arena Trap" ? "Escolha um alvo no chão. Pokémon do tipo Fantasma e alvos suspensos escapam."
            : `O tipo Fantasma pode sair mesmo com ${ability}.${attack?.id === "foul-play" ? " Foul Play aproveita o Ataque do rival." : ""}`];
}

function sleepPlay({ required, attack, format, status }) {
    const [sleep] = required;
    const yawn = sleep === "yawn";
    const lead = yawn
        ? `use Yawn cedo. ${format === 0 ? "Sem reserva, o alvo não pode trocar para evitar o sono." : "Se o rival ficar, corre o risco de dormir. Se trocar, abre espaço para você agir."}`
        : `tente adormecer o alvo com ${name(sleep)}. ${status.includes("substitute")
            ? "Se conseguir, use Substitute antes que ele acorde para proteger o próximo ataque."
            : `Se ele dormir, ataque com ${attack.name} antes que possa reagir.`}`;
    return [lead, powders.has(sleep) ? `${name(sleep)} falha contra o tipo Planta e contra Overcoat.`
        : yawn ? "O sono demora a chegar. Não dependa de Yawn para impedir o ataque desta rodada."
        : "Se errar puder custar a luta, prefira atacar logo a apostar no sono."];
}

function knockOut({ required, attack, ability, format }) {
    const [move] = required;
    const immune = move === "sheer-cold" ? "Gelo" : move === "fissure" ? "Voador" : "Fantasma";
    const lead = `prefira ${attack.name} quando o dano já bastar. Reserve ${name(move)} para um alvo difícil de derrubar que justifique o risco de errar.`;
    if (ability === "Supreme Overlord" && format === 0) return [lead, `Sem aliados derrotados, Supreme Overlord não reforça ${attack.name}. O tipo ${immune} é imune a ${name(move)}.`];
    return [lead, `O tipo ${immune} é imune a ${name(move)}. ${["Mold Breaker","Turboblaze","Teravolt"].includes(ability)
        ? `${ability} pode ignorar Sturdy, mas a imunidade do tipo continua valendo.`
        : "Sturdy também impede o nocaute instantâneo."}`];
}

function fallbackPlay({ attack, ability, status }) {
    if (ability === "Imposter" || status.includes("transform")) {
        return [`${ability === "Imposter" ? "entre com Imposter" : "use Transform"} diante de um rival que já se fortaleceu. Você copia os golpes e os aumentos dele.`,
            "Seu HP continua o mesmo. Evite copiar um alvo que só vence porque aguenta muitos golpes."];
    }
    if (!attack) {
        const defensive = status.find(m => m === "iron-defense" || m === "harden");
        if (defensive) return [`${name(defensive)} aumenta a Defesa e ganha tempo contra golpes físicos.`, "Sem um ataque nesse conjunto, prolongar a luta não basta para derrubar o rival."];
        if (status.includes("sketch")) return ["use Sketch para copiar um golpe útil que o alvo acabou de usar.", "Até copiar uma opção ofensiva, você depende do que o adversário mostrar."];
        return ["use Protect para descobrir como o adversário pretende atacar.", "Sem dano direto nesse conjunto, um aliado precisa aproveitar a rodada de proteção."];
    }
    if (ability === "Wonder Guard") return [`use ${attack.name} contra rivais que não tenham golpes supereficazes. Wonder Guard bloqueia os outros ataques diretos.`,
        "Dano indireto ainda passa. Evite queimadura, envenenamento e clima que cause dano."];
    return [`pressione desde a primeira rodada com ${attack.name}.`];
}

function selectPlan(ctx) {
    const { plan, required, attack, ability, format } = ctx;
    switch (plan) {
    case "setup": return setupPlay(ctx);
    case "pass": return passPlay(ctx);
    case "support": return supportPlay(ctx);
    case "pivot": return pivotPlay(ctx);
    case "disrupt": return disruptPlay(ctx);
    case "attrition": return wearDown(ctx);
    case "trap": return trapPlay(ctx);
    case "sleep": return sleepPlay(ctx);
    case "ohko": return knockOut(ctx);
    case "redirect": {
        const redirect = required.at(-1);
        const aid = required.length > 1 ? ` Se não precisar proteger o parceiro, tente adormecer o rival com ${name(required[0])}.` : "";
        return [`use ${name(redirect)} para atrair o ataque enquanto um aliado se fortalece ou finaliza o alvo.${aid}`,
            "Golpes que atingem vários alvos ainda alcançam o parceiro." + (powders.has(redirect) ? " Rivais do tipo Planta ignoram Rage Powder." : "")];
    }
    case "field": {
        const [field] = required;
        if (!entryEffects[field]) return [`use ${name(field)} para limpar as armadilhas antes que seus aliados tenham de entrar.`,
            field === "defog" ? "Defog também remove as suas armadilhas. Limpe o campo antes de preparar novas." : "Rapid Spin precisa acertar para limpar o campo. Cuidado com a entrada de um Fantasma."];
        return [`use ${name(field)} cedo. ${firstUpper(entryEffects[field])}.`,
            `Se não houver mais reservas do outro lado, ataque com ${attack.name}. A armadilha só causa efeito na entrada.`];
    }
    case "moody": {
        const wait = required.includes("protect") ? "alterne Protect e Substitute para ganhar rodadas com Moody" : "Moody altera os atributos no fim da rodada";
        const strike = ctx.move(required.at(-1));
        const stat = strike.source === "defense" ? "a Defesa" : "o " + strike.stat;
        return [`${wait}. Se ${stat} subir, aproveite para usar ${strike.name}.`,
            "Moody também pode reduzir um atributo importante. Se já puder finalizar o alvo, ataque sem esperar outro aumento."];
    }
    case "sustain": {
        const [heal, strike] = required;
        const timing = heal === "wish" ? "use Wish com antecedência. A cura chega no fim da rodada seguinte."
            : `use ${name(heal)} enquanto ainda puder aguentar outro golpe.`;
        return [`${timing} Quando a cura superar o dano recebido, passe ao ataque com ${name(strike)}.`,
            ability === "Regenerator" && format !== 0 ? `Quando não houver tempo para ${name(heal)}, troque. Regenerator recupera parte do HP na saída.` : ""];
    }
    default: return fallbackPlay(ctx);
    }
}

const contexts = ["No duelo", "Em duplas", "Em grupo", "No individual 6×6"];
const firstUpper = s => s[0].toUpperCase() + s.slice(1);
const statIndex = { attack: 1, defense: 2, "special-attack": 3, "special-defense": 4, speed: 5 };
const fixed = new Set(["seismic-toss","night-shade","dragon-rage","sonic-boom","super-fang","ruination","nature-s-madness",
    "endeavor","counter","mirror-coat","metal-burst","psywave","final-gambit","sheer-cold","guillotine","fissure","horn-drill"]);
const neverFollow = new Set(["first-impression", "fake-out", "explosion", "self-destruct", "misty-explosion", "final-gambit"]);
const typeShift = { Aerilate: "flying", Galvanize: "electric", Pixilate: "fairy", Refrigerate: "ice", Dragonize: "dragon" };
const fieldPower = {
    "Electric Surge": ["electric", "Electric Terrain"], "Grassy Surge": ["grass", "Grassy Terrain"],
    "Psychic Surge": ["psychic", "Psychic Terrain"], Drizzle: ["water", "a chuva"], Drought: ["fire", "o sol"],
};

// Resolve stat and type from the battle rules before suggesting coverage.
// An uncertain type is never used to claim a weakness or recommend a crystal.
function describeMove(ctx, id) {
    const { shown, token, ability, isMax, statNames } = ctx;
    const [baseType, category] = semLendasMoveClass(id, shown.version) || [];
    const move = { name: id, type: {name:baseType}, damage_class: {name:category} };
    const profile = getMoveStatProfile({ move, attacker: token });
    const source = profile.attackKey;
    const direct = !fixed.has(id) && profile.attackSource === "attacker" && category !== "status";
    let type = baseType;
    if ((id === "judgment" && ability === "Multitype") || (id === "multi-attack" && token.ability === "rks-system")) type = shown.types[0];
    else if (id === "techno-blast") type = ({douse:"water", shock:"electric", chill:"ice", burn:"fire"})[ctx.entry.form.split("-").at(-1)] || baseType;
    else if (id === "revelation-dance") type = ctx.kind === "tera" ? token.teraType : shown.types[0];
    else if (id === "tera-blast" && ctx.kind === "tera") type = token.teraType;
    else if (!isMax && id === "weather-ball") type = ({Drizzle:"water", Drought:"fire", "Sand Stream":"rock","Snow Warning":"ice"})[ability];
    else if (!isMax && ["hidden-power", "terrain-pulse"].includes(id)) type = null;
    else if (!isMax && ability === "Normalize") type = "normal";
    else if (!isMax && type === "normal" && typeShift[ability]) type = typeShift[ability];
    else if (!isMax && ability === "Liquid Voice" && moveHasTrait(move, "sound")) type = "water";
    return { id, name: name(id), type, baseType, category, direct, source, stat: statNames[statIndex[source]], move: {...move, type:{name:type}} };
}

function typeEffect(ctx, move, target) {
    if (ignoresGhostTypeImmunity(ctx.token, move.type, [target])) return 1;
    if (move.id === "freeze-dry" && target === "water") return 2;
    if (move.id === "thousand-arrows" && target === "flying") return 1;
    return semLendasMatchup(move.type, [target]);
}

function alternative(ctx, first) {
    if (!first?.type || !first.direct || first.id === "flying-press") return "";
    for (const next of ctx.attacks) {
        if (!next.type || !next.direct || next.type === first.type || neverFollow.has(next.id) || next.id === "flying-press") continue;
        // The second attack must improve a real matchup in the stored panel.
        if (!ctx.coverage.get(next.id)) continue;
        const target = Object.keys(ctx.types).find(t => typeEffect(ctx, first, t) <= .5 && typeEffect(ctx, next, t) > 1);
        if (target) return `Contra um alvo apenas do tipo ${ctx.types[target]}, prefira ${next.name}. ${first.name} ${typeEffect(ctx, first, target) ? "enfrenta resistência" : "não acerta"}, e ${next.name} é supereficaz.`;
    }
    return "";
}

function vulnerabilities(ctx, defendingTypes, ability) {
    return Object.keys(ctx.types).flatMap(type => {
        const move = {type:{name:type}, damage_class:{name:"physical"}};
        let factor = semLendasMatchup(type, defendingTypes);
        if (factor <= 1 || getAbilityMoveBlock({defender:{ability}, move, effectiveness:factor})?.absorbed) return [];
        if (ability === "thick-fat" && ["ice","fire"].includes(type)) factor /= 2;
        return factor > 1 ? [{type, factor}] : [];
    }).sort((a,b) => b.factor - a.factor);
}

function exposure(ctx) {
    const { format, types, token } = ctx;
    const [bad] = vulnerabilities(ctx, getDefensiveTypes(token), token.ability);
    if (!bad) return "";
    const threat = `golpes de ${types[bad.type]}`;
    if (format === 3) return `Guarde um aliado que resista a ${threat} para cobrir essa fraqueza nas trocas.`;
    if (format) return `Peça a um aliado que pressione quem ameaça você com ${threat}.`;
    return `Contra ${threat}, você não pode recorrer à troca. Evite gastar a primeira rodada sem pressionar o rival.`;
}

function attackAdvice(ctx, hit) {
    if (!hit) return "";
    const {ability, shown, token, format} = ctx;
    const n = hit.name;
    if (hit.id === "foul-play") return "Priorize quem já aumentou o Ataque. Foul Play usa o próprio Ataque do alvo contra ele.";
    if (hit.id === "body-press") return "Body Press usa a sua Defesa para atacar. Aumentá-la também ajuda a aguentar golpes físicos.";
    if (hit.id === "psyshock" || hit.id === "secret-sword" || hit.id === "psystrike")
        return `Escolha ${n} contra rivais com Defesa menor que a Defesa Especial. O golpe usa seu Ataque Especial contra a Defesa deles.`;
    if (hit.id === "future-sight") return "Future Sight atinge o campo mais tarde. Coordene o próximo ataque para que o rival tenha de aguentar os dois juntos.";
    if (["blast-burn","hydro-cannon","frenzy-plant","hyper-beam","giga-impact","rock-wrecker","prismatic-laser","roar-of-time"].includes(hit.id))
        return `Guarde ${n} para finalizar. Se o rival sobreviver, você fica exposto durante a recarga.`;
    if (["overheat","leaf-storm","draco-meteor","superpower","make-it-rain","psycho-boost","fleur-cannon","close-combat"].includes(hit.id)) {
        const drop = hit.id === "superpower" ? "o Ataque e a Defesa" : hit.id === "close-combat" ? "as Defesas" : "o Ataque Especial";
        if (ability === "Contrary") return `Contrary inverte a queda de atributos. Em vez de perder força, você aumenta ${drop} com ${n}.`;
        return `${n} reduz ${drop} de quem o usa. ${format === 3 ? "Se precisar recuperar esses atributos, troque." : "Tente finalizar antes que o rival aproveite a queda."}`;
    }
    if (["double-edge","brave-bird","flare-blitz","wave-crash","volt-tackle","wood-hammer","head-smash","wild-charge"].includes(hit.id)) {
        if (["Magic Guard","Rock Head"].includes(ability)) return `${ability} evita o recuo de ${n}. Aproveite para manter a pressão sem gastar HP a cada acerto.`;
        return `Conte com o dano de recuo de ${n}. Se o seu HP já estiver baixo, o golpe pode derrubar você também.`;
    }
    if (hit.id === "steel-beam" || hit.id === "mind-blown" || hit.id === "chloroblast")
        return ability !== "Magic Guard" ? `Reserve ${n} para uma troca decisiva. O golpe custa metade do HP máximo.` : "";
    if (hit.id === "facade") return "Com queimadura, envenenamento ou paralisia, Facade ganha potência. Aproveite antes que o desgaste tire você da luta.";
    const fact = ctx.techniques.find(([move]) => move === hit.id);
    if (fact) return fact[1] + ".";
    if (hit.direct && shown.stats[statIndex[hit.source]] < 50) return `Com ${shown.stats[statIndex[hit.source]]} de ${hit.stat} base, prefira finalizar alvos já enfraquecidos.`;
    if (hit.direct && getMoveStab(token, hit.type) > 1)
        return `${n} aproveita o bônus de tipo. Procure um alvo com ${hit.category === "physical" ? "Defesa" : "Defesa Especial"} baixa para pressionar desde o primeiro acerto.`;
    return "";
}

function contextAdvice(ctx, hit) {
    const {ability, format, status, attacks, plan, required} = ctx;
    if (ability === "Zero to Hero") return format === 0
        ? "Zero to Hero exige uma troca. Sem reserva no duelo, você precisa vencer na forma inicial."
        : "Faça a troca antes de se fortalecer. Zero to Hero permite voltar na Forma Herói, mas sair apaga os aumentos de estágio.";
    if (ability === "Truant") return "Truant deixa uma rodada sem ação depois de cada jogada. Ataque só se puder sobreviver à resposta.";
    if (ability === "Prankster" && plan === "disrupt" && required[0] === "topsy-turvy")
        return "Prankster dá prioridade a Topsy-Turvy, mas alvos do tipo Sombrio bloqueiam a inversão.";
    if (ability === "Moxie" && plan === "setup" && hit.source === "special-attack" && attacks.some(m=>m.source === "attack"))
        return format === 0
            ? `Se precisar atacar de imediato, use ${attacks.find(m=>m.source === "attack").name}. Moxie só aumenta o Ataque após o nocaute que já encerra o duelo.`
            : `Depois de um nocaute, Moxie aumenta o Ataque. ${attacks.find(m=>m.source === "attack").name} aproveita esse aumento.`;
    if (ability === "Intimidate" && plan === "pivot") return "Volte contra um atacante físico para reduzir o Ataque dele de novo com Intimidate.";
    if (ability === "Regenerator" && format === 3 && plan !== "pass")
        return "Se o rival ameaçar o nocaute, troque. Regenerator recupera parte do HP na saída e facilita uma nova entrada.";
    if (ability === "Unaware" && plan === "sustain") return "Unaware ignora os aumentos ofensivos do rival ao receber o golpe. Isso ajuda a manter o ciclo de cura.";
    if (ability === "Contrary" && hit && ["leaf-storm","superpower","overheat","close-combat"].includes(hit.id))
        return attackAdvice(ctx, hit);
    if (ability === "Speed Boost" && status.includes("protect")) return "Use Protect para ganhar uma rodada de Speed Boost e tentar agir primeiro na próxima.";
    const field = fieldPower[ability];
    if (field && hit && field[0] === hit.type && (!ability.endsWith("Surge") || isGrounded(ctx.token)))
        return `${ability} ativa ${field[1]} na entrada. Aproveite para atacar com ${hit.name} enquanto durar o reforço.`;
    return "";
}

function playDecision(ctx, hit) {
    const { format, required, plan, ability, status, shown, token, types } = ctx;
    if (!hit) return "";
    const first = required[0];
    const stats = shown.stats;
    const high = stats[2] >= stats[4] ? 2 : 4;
    const low = high === 2 ? 4 : 2;
    const side = high === 2 ? "físicos" : "especiais";
    const shields = status.find(m=>barriers[m]);
    const hazards = status.find(m=>entryEffects[m]);
    if (plan === "support" && required.includes("coaching") && format === 3)
        return `Prefira ${hit.name} para causar dano. Em duplas ou em grupo, Coaching aumenta o Ataque e a Defesa de um aliado.`;
    if (plan === "support" && (first === "trick-room" || first === "tailwind")) {
        if (ability === "Prankster" && first === "tailwind") return "Prankster dá prioridade a Tailwind. A Velocidade extra só altera a iniciativa a partir da próxima rodada.";
        if (first === "trick-room") {
            return `Se o rival já for mais lento, ataque com ${hit.name}. Inverter a ordem daria a ele a chance de agir primeiro.`;
        }
        return `Quando a equipe já for mais rápida, ataque com ${hit.name}. Tailwind não vence a prioridade de outro golpe.`;
    }
    if (plan === "support" && first === "helping-hand") {
        if (ability === "Friend Guard") return "Friend Guard já reduz o dano que os aliados recebem. Mantenha-se em campo para protegê-los enquanto reforça os ataques.";
        if (["earthquake", "surf", "sludge-wave", "discharge", "boomburst", "lava-plume", "bulldoze", "petal-blizzard"].includes(hit.id))
            return `Se for usar ${hit.name} no lugar do apoio, combine uma proteção com o parceiro. O golpe também pode atingi-lo.`;
        if (shields) return `Se o aliado não for atacar, ${barriers[shields]}.`;
        if (hit.id === "foul-play") return "Se o rival já aumentou o Ataque, Foul Play usa essa força contra ele. É uma saída quando o parceiro não puder atacar.";
        if (hit.direct && getMoveStab(token,hit.type)>1 && stats[statIndex[hit.source]] > 100)
            return `Se o aliado não for atacar, use ${hit.name}. O bônus de tipo e os ${stats[statIndex[hit.source]]} de ${hit.stat} base permitem pressionar por conta própria.`;
        if (format && ctx.formats[0] < ctx.formats[format] && ctx.formats[0] < 70 && ctx.formats[format] >= 70)
            return `No duelo, Helping Hand perde a função. Para causar dano por conta própria, use ${hit.name}.`;
    }
    if (plan === "disrupt" && first === "haze") {
        if (shields) return `Se a ameaça vier de dano sem aumentos, ${barriers[shields]}.`;
        return `Use Haze antes de preparar seus aliados. Se o rival já perdeu os aumentos, volte a pressionar com ${hit.name}.`;
    }
    if (plan === "disrupt" && hazards && ["roar","whirlwind","circle-throw","dragon-tail"].includes(first))
        return `Guarde HP para aguentar o ataque antes de usar ${name(first)}. Sem reservas do outro lado, a sequência deixa de forçar entradas.`;
    if (plan === "disrupt" && ["circle-throw","dragon-tail"].includes(first))
        return `O golpe precisa acertar para forçar a troca. O tipo ${first === "dragon-tail" ? "Fada" : "Fantasma"} pode bloquear a jogada.`;
    if (plan === "field" && entryEffects[first]) {
        if (status.includes("taunt")) return "Se o rival tentar limpar o campo com um golpe de status, antecipe a resposta com Taunt.";
        if (shields) return `Se a equipe adversária não tiver mais reservas, novas armadilhas não rendem. Nesse caso, ${barriers[shields]}.`;
        if (stats[high]-stats[low]>=40)
            return `Prepare o campo diante de atacantes ${side}. A ${ctx.statNames[high]} base de ${stats[high]} dá mais margem para isso que a ${ctx.statNames[low]} de ${stats[low]}.`;
    }
    if (plan === "passive" && ability === "Swift Swim")
        return `Na chuva, Swift Swim dobra a Velocidade. Para aproveitar a vantagem, entre contra um alvo que ${hit.name} já consiga finalizar.`;
    if (plan === "passive" && format !== 0 && status.includes("string-shot")) return `Se ${hit.name} não bastar para finalizar, use String Shot para desacelerar o alvo e dar a um aliado a chance de agir antes dele.`;
    if (plan === "passive" && ability === "Strong Jaw" && moveHasTrait(hit.move,"bite"))
        return `${ability} reforça ${hit.name} por ser uma mordida.` + (hit.id === "fishious-rend" ? " O golpe também ganha potência se você agir antes do alvo." : "");
    if (plan === "sustain" && stats[high]-stats[low]>=40)
        return `Prefira enfrentar atacantes ${side}. A ${ctx.statNames[high]} de ${stats[high]} ajuda a segurar o dano entre as curas. A ${ctx.statNames[low]} de ${stats[low]} é o ponto fraco.`;
    if (plan === "setup" && hit.source === "defense")
        return "Prefira se preparar contra ataques físicos. A Defesa ajuda a vencer a disputa, mas não reduz o dano se o rival vencer.";
    if (plan === "setup" && ["stored-power","power-trip"].includes(hit.id))
        return `Ataque antes que o rival apague seus aumentos. Sem os estágios, ${hit.name} perde a potência acumulada.`;
    if (plan === "setup" && ability === "Sturdy" && stats[0] > 1 && !status.includes("substitute") && !riskOfBoost[first])
        return "Entre com o HP cheio para que Sturdy possa impedir um nocaute de um só golpe enquanto você se fortalece.";
    if (plan === "setup" && !riskOfBoost[first] && status.includes("trick-room"))
        return `Contra rivais mais rápidos, Trick Room pode inverter a ordem entre golpes de mesma prioridade. Só invista outra rodada se puder aguentar a resposta.`;
    if (plan === "setup" && !riskOfBoost[first] && status.includes("tailwind"))
        return "Se o problema for agir antes do alvo, use Tailwind em vez de aumentar o dano. A prioridade dos golpes ainda conta.";
    if (plan === "sustain" || plan === "passive" || (plan === "setup" && !riskOfBoost[first])) {
        const [bad] = vulnerabilities(ctx,getDefensiveTypes(token),token.ability);
        if (bad && bad.factor === 4)
            return `A fraqueza quádrupla a ${types[bad.type]} deixa pouco tempo para reagir. ${format === 3 ? "Guarde uma troca que cubra esse tipo." : "Ataque logo se o rival puder explorá-la."}`;
    }
    return "";
}

function maxPlay(ctx) {
    const { kind, attacks, shown, token, format, maxEffects } = ctx;
    const giant = kind === "gmax" ? "Gigantamax" : "Dynamax";
    const use = attacks.find(m => m.type === shown.signature?.[0]) || attacks[0];
    if (!use) {
        if (ctx.ability === "Imposter") return [`${contexts[format]}, confira os golpes que Imposter copiou antes de usar Dynamax.`, "A escolha do ataque Max depende do alvo copiado. Guarde a transformação se não tiver um golpe que resolva o confronto."];
        return [`${contexts[format]}, os golpes de status viram Max Guard durante o Dynamax.`, "A proteção ganha tempo, mas não derruba o alvo. Sem opção de dano, espere o fim da transformação para voltar a usar os golpes de status."];
    }
    const present = m => battleMovePresentation(token, m.move);
    const max = present(use);
    const signature = max.kind === "gmax-move";
    const effect = signature ? "" : maxEffects[use.type]?.[1];
    const secondary = format === 0
        ? effect?.replace(/ (a|o) (.+) da equipe$/, (_, article, stat) => ` ${article === "a" ? "sua" : "seu"} ${stat}`)
            .replace("dos adversários","do alvo")
        : effect;
    const opening = `${contexts[format]}, ${use.name} vira ${max.label} durante o ${giant}.`;
    const alt = attacks.find(m=>m !== use && m.type && m.type !== use.type && ctx.coverage.get(m.id));
    const covered = alt && Object.keys(ctx.types).find(t=>semLendasMatchup(use.type,[t]) <= .5 && semLendasMatchup(alt.type,[t]) > 1);
    const follow = covered ? `Contra um alvo apenas do tipo ${ctx.types[covered]}, troque de ataque. ${alt.name} vira ${present(alt).label} e explora a fraqueza dele.` : "";
    const effects = {
        "G-Max Snooze": "Se o alvo ficar sonolento, aguente a resposta até o sono chegar. Aproveite a primeira rodada em que ele não puder agir.",
        "G-Max Finale": "O golpe também recupera HP. Se puder aguentar a resposta, use depois de sofrer dano para aproveitar a cura.",
        "G-Max Chi Strike": "Use cedo para aumentar a chance de acertos críticos nas rodadas seguintes.",
        "G-Max Volt Crash": "A paralisia pode permitir que você ataque antes de um rival mais rápido na rodada seguinte.",
        "G-Max Foam Burst": "A queda de Velocidade dos adversários pode inverter a ordem das próximas ações.",
        "G-Max Wildfire": "Use cedo para que o dano de fim de rodada se acumule nos rivais que não forem do tipo Fogo.",
        "G-Max Cannonade": "Use cedo para acumular dano de fim de rodada contra quem não for do tipo Água.",
        "G-Max Vine Lash": "Use cedo para acumular dano de fim de rodada contra quem não for do tipo Planta.",
        "G-Max Volcalith": "Use cedo para acumular dano de fim de rodada contra quem não for do tipo Pedra.",
    };
    const benefit = effects[max.label] || (secondary ? `Use o primeiro acerto para ${secondary}.` : "");
    const advice = follow || (["fire","water"].includes(use.type) && !signature
        ? `Se o clima continuar, outro ${max.label} aproveita o reforço que o primeiro criou.`
        : `Ative o ${giant} quando puder continuar atacando. Cada rodada que o rival ganhar com proteção reduz o tempo de pressão.`);
    return [[opening,benefit].filter(Boolean).join(" "), advice];
}

function teraPlay(ctx, hit) {
    const {types, ability, kind, token, entry, attacks} = ctx;
    const regular = {...token, teraActive:false};
    if (kind === "stellar") {
        if (ability === "Teraform Zero") return "Ao entrar na Forma Stellar, Teraform Zero remove o clima e o terreno. Espere o rival depender deles para transformar.";
        const choices = attacks.filter(m=>m.direct && m.type && m.id !== "tera-blast");
        const other = choices.find(m=>m.type !== choices[0]?.type);
        if (other) return `Tera Stellar reforça ${choices[0].name} e ${other.name} sem mudar suas fraquezas. Escolha o ataque conforme o tipo do alvo.`;
        return choices.length ? `Tera Stellar reforça ${choices[0].name}, mas mantém suas fraquezas. Ative quando o dano extra puder decidir a luta.`
            : "Tera Stellar mantém as fraquezas originais. Sem um golpe de dano próprio, guarde a transformação para um aliado.";
    }
    const tera = "Tera " + types[token.teraType];
    const after = getDefensiveTypes(token);
    const removed = vulnerabilities(ctx, entry.types, token.ability).find(({type}) => semLendasMatchup(type, after) <= 1);
    const gained = vulnerabilities(ctx, after, token.ability).find(({type}) => semLendasMatchup(type, entry.types) <= 1);
    const boosted = [hit,...attacks].find(m=>m?.type && m.direct && getMoveStab(token,m.type)>getMoveStab(regular,m.type));
    const gain = boosted ? `${tera} reforça ${boosted.name}` : "";
    if (removed) {
        const def = semLendasMatchup(removed.type, after);
        const reason = def === 0 ? "dá imunidade" : def < 1 ? "dá resistência" : "remove a fraqueza";
        const loss = gained ? ` Em troca, surge uma fraqueza a ${types[gained.type]}.` : "";
        return `${gain ? gain + " e" : tera} ${reason} a ${types[removed.type]}.${loss}`;
    }
    if (gain) return `${gain}. Use a transformação quando esse reforço puder garantir o nocaute.`;
    if (entry.types.length === 1 && after[0] === entry.types[0])
        return `${tera} mantém suas fraquezas. Como a sequência não depende de dano extra desse tipo, guarde a transformação para outra ocasião.`;
    return gained ? `${tera} abre uma fraqueza a ${types[gained.type]}. Espere essa ameaça sair de campo antes de transformar.`
        : `Com ${tera}, o tipo defensivo passa a ser ${types[token.teraType]}. Confira o golpe do rival antes de gastar a transformação.`;
}

function zPlay(ctx) {
    const {attacks, token, status, ability} = ctx;
    const type = token.teraType;
    if (ability === "Imposter") return "Depois de copiar o oponente, confirme que há um golpe compatível com o cristal antes de contar com o Z-Move.";
    const source = attacks.find(m=>m.baseType===type && m.type===type);
    if (source) {
        const z = battleMovePresentation(token, source.move, {useZMove:true});
        return `Com o cristal de ${ctx.types[type]}, ${source.name} pode virar ${z.label}. Guarde o Z-Move para um alvo que resistiria ao golpe normal.`;
    }
    const tool = status.find(m => ctx.move(m).baseType === type && semLendasZStatus(m));
    if (tool) {
        const rule = semLendasZStatus(tool);
        if (rule.effect === "heal") return `Guarde o Z-Move para quando precisar de cura. A versão Z de ${name(tool)} também recupera HP.`;
        if (rule.effect === "clearnegativeboost") return `Se o rival reduzir seus atributos, use a versão Z de ${name(tool)} para limpar as quedas de estágio.`;
        if (rule.boost) {
            const boosted = Object.keys(rule.boost);
            const stat = ctx.statNames[statIndex[boosted[0]]];
            const gain = boosted.length === 1 && stat ? (stat.startsWith("Ataque") ? "o " : "a ") + stat : "vários atributos";
            return `A versão Z de ${name(tool)} aumenta ${gain}. Aproveite esse ganho enquanto estiver em campo.`;
        }
    }
    return `O cristal de ${ctx.types[type]} ocupa a vaga de item. Confirme o tipo do golpe antes de gastar o único Z-Move da batalha.`;
}

function transformation(ctx, hit) {
    const {shown, entry, kind, ability, statNames} = ctx;
    if (kind === "z") return zPlay(ctx);
    if (kind === "tera" || kind === "stellar") return teraPlay(ctx,hit);
    if (kind === "bond") {
        const next = ctx.required.includes("haze") ? "Use Haze antes do nocaute para não apagar os próprios aumentos." : "Procure finalizar um alvo já enfraquecido para ativar a habilidade.";
        return "Battle Bond aumenta Ataque, Ataque Especial e Velocidade uma vez por batalha, após um nocaute direto. " + next;
    }
    if (ability === "Desolate Land") return "Na Reversão Primitiva, Desolate Land impede golpes de dano do tipo Água enquanto o sol intenso durar. Aproveite para entrar diante deles.";
    if (ability === "Primordial Sea") return "Na Reversão Primitiva, Primordial Sea impede golpes de dano do tipo Fogo e reforça os ataques de Água enquanto a chuva intensa durar.";
    if (kind === "ultra") return "Depois de Ultra Burst, Neuroforce reforça acertos supereficazes. Transforme quando puder explorar a fraqueza de quem estiver em campo.";
    if (kind !== "mega") return "";
    const delta = shown.stats.map((n,i)=>n-entry.stats[i]);
    const source = hit?.direct && statIndex[hit.source];
    const speed = delta[5] < 0 ? " A Velocidade cai, então cuidado com quem pode atacar antes." : "";
    if (source && delta[source] > 0)
        return `A Mega Evolução aumenta ${hit.source === "defense" ? "a" : "o"} ${hit.stat} de ${entry.stats[source]} para ${shown.stats[source]}. Aproveite o ganho com ${hit.name}.${speed}`;
    const better = [5,2,4].filter(i=>delta[i]>0).sort((a,b)=>delta[b]-delta[a])[0];
    if (better) return `A Mega Evolução eleva a ${statNames[better]} de ${entry.stats[better]} para ${shown.stats[better]}. ${better === 5 ? "Transforme quando esse ganho permitir agir primeiro." : `Transforme antes de receber um golpe ${better===2 ? "físico" : "especial"} para aproveitar a resistência extra.`}`;
    return `A Mega Evolução traz ${ability}. Confira se essa habilidade compensa abrir mão da anterior antes de transformar.`;
}

function bondReading(ctx) {
    const opening = "Battle Bond ocupa a vaga da habilidade inicial.";
    if (!ctx.attack) return [opening + " Sem um golpe capaz de nocautear diretamente, esse conjunto não consegue obter o reforço por conta própria."];
    const attempt = ctx.attacks.find(m=>m.direct && !neverFollow.has(m.id));
    return [`${opening} ${attempt ? `Procure finalizar um alvo enfraquecido com ${attempt.name}. ` : ""}Uma vez por batalha, um nocaute direto aumenta Ataque, Ataque Especial e Velocidade. Sem esse nocaute, você luta sem o reforço.`];
}

// Only the best format has a replay of one full set. Its second attack is
// measured against the first, not against zero. Neither count represents wins.
function offenseEvidence(ctx, prose) {
    const [first, second] = ctx.attacks;
    if (!first) return "";
    const total = (ctx.entry.openRanking ? openProfiles : semLendasData.profiles).length - 1;
    const label = attack => ctx.isMax ? battleMovePresentation(ctx.token,attack.move).label : attack.name;
    const primary = label(first);
    if (second && ctx.coverage.get(second.id) > 0) {
        const count = ctx.coverage.get(second.id);
        const other = label(second);
        if (primary !== other) {
            const sample = count === 1 ? "um dos " + total : count + " dos " + total;
            return `Contra ${sample} adversários avaliados, ${other} oferece mais pressão ofensiva que ${primary}.`;
        }
    }
    const count = ctx.coverage.get(first.id);
    if (!count) return "";
    if (count < total) return `${primary} gera pressão ofensiva contra ${count} dos ${total} adversários avaliados.`;
    if (!prose.includes(primary)) return `${primary} dá uma opção de ataque contra todos os adversários avaliados.`;
    return "";
}

const formatsInProse = ["no duelo", "em duplas", "em grupo", "no individual de seis contra seis"];
function formatList(indices) {
    const names = indices.map(i => formatsInProse[i]);
    return names.length < 2 ? names[0] : names.slice(0,-1).join(", ") + " e " + names.at(-1);
}

// Compare the selected form to its own base, or explain an actual rounded tie
// using the adjacent entry already supplied by rankOptions. Only compare totals
// by the stored pre-rounding key, never by re-averaging displayed numbers.
function comparison(ctx, rating, mode) {
    const form = ctx.shown !== ctx.entry;
    const other = form ? ctx.entry.ratings?.[mode] : rating.peer?.ratings[mode];
    if (!other || !Number.isFinite(rating.orderScore) || rating.orderScore === other.orderScore) return "";
    if (!form && (rating.score !== other.score || rating.score === 100 || rating.score === 1)) return "";
    const gains = [], losses = [];
    rating.formats.forEach((value,i) => {
        if (value > other.formats[i]) gains.push(i);
        if (value < other.formats[i]) losses.push(i);
    });
    const ahead = rating.orderScore > other.orderScore;
    const lead = ahead ? gains : losses;
    const trade = ahead ? losses : gains;
    if (!lead.length) return "";
    const direction = ahead ? "acima" : "abaixo";
    if (!form) {
        const edge = ahead ? "A vantagem" : "A desvantagem";
        return `A nota exibida empata com a de ${rating.peer.name}, mas ${edge.toLowerCase()} ${formatList(lead)} deixa esta opção ${direction} na média sem arredondamento.`;
    }
    if (trade.length) {
        return `Em relação à opção sem ativação, o ganho ${formatList(gains)} ${ahead ? "compensa" : "não compensa"} a perda ${formatList(losses)} na média geral.`;
    }
    const best = lead.reduce((a,b) => Math.abs(rating.formats[a]-other.formats[a]) >= Math.abs(rating.formats[b]-other.formats[b]) ? a : b);
    const shift = ahead ? "melhora" : "piora";
    const scope = lead.length === 4 ? "nos quatro formatos" : formatList(lead);
    const peak = lead.length === 4 ? `, sobretudo ${formatsInProse[best]}` : "";
    return `Em relação à opção sem ativação, o desempenho ${shift} ${scope}${peak}.`;
}

function tierEvidence(ctx, mode) {
    const rating = ctx.shown.ratings[mode];
    if (!rating.tier) return "";
    const contrast = comparison(ctx,rating,mode);
    if (contrast) return contrast;
    const tiers = rating.formats.map(value => optionTier(Math.round(value*10)/10));
    const indices = tiers.map((_,i)=>i);
    const highest = tiers[ctx.format];
    const low = rating.formats.indexOf(Math.min(...rating.formats));
    const lowest = tiers[low];
    const strong = formatList(indices.filter(i=>tiers[i]===highest));
    const weak = formatList(indices.filter(i=>tiers[i]===lowest));
    if (highest === lowest) {
        if (rating.formats[ctx.format] === rating.formats[low]) return `Os quatro formatos rendem a mesma nota no tier ${highest}.`;
        return `Mesmo ${formatsInProse[low]}, onde o desempenho é menor, ${ctx.entry.name} se mantém no tier ${highest}.`;
    }
    if (rating.tier === highest)
        return `O desempenho ${strong} sustenta a média no tier ${highest}, apesar da queda para o tier ${lowest} ${weak}.`;
    return `O desempenho chega ao tier ${highest} ${strong}, mas cai para o tier ${lowest} ${weak}. Com os quatro formatos de mesmo peso, a média fica no tier ${rating.tier}.`;
}

function composeReading(ctx, mode, lead, detail) {
    const play = [lead,detail].filter(Boolean).join(" ");
    const ability = ctx.abilityFacts[ctx.token.ability];
    const support = !ctx.isMax && ctx.status.find(id => !play.includes(name(id)) && barriers[id]);
    const feature = ability && !play.includes(ctx.ability) ? ability : support ? barriers[support] : "";
    const tactic = [lead,feature && feature+".",offenseEvidence(ctx,play)].filter(Boolean);
    return [tactic.join(" "),[detail,tierEvidence(ctx,mode)].filter(Boolean).join(" ")].filter(Boolean);
}

// The evidence is one selected set in its best format. Never mix the moves in
// the aggregated ratings, which also cover other formats and item choices.
export function describeOption(entry, shown, mode, evidence, lexicon) {
    const [ability, element, pairs, support, plan, required] = evidence;
    const { formats } = shown.ratings[mode];
    const format = formats.indexOf(Math.max(...formats));
    const kind = shown.gimmick || "base";
    const isMax = kind === "dyna" || kind === "gmax";
    const token = {
        types: shown.types, originalTypes: shown.types, teraType: element.toLowerCase(),
        teraActive: kind === "tera" || kind === "stellar", gimmickState: {active:kind},
        ability: ability.toLowerCase().replace(/[' ]+/g,"-"), speciesName: entry.species, formName: entry.form,
        originalStats: Object.fromEntries(Object.entries(statIndex).map(([key,i])=>[key,shown.stats[i]])),
    };
    const slug = i => semLendasData.moves[i];
    const ctx = { ...lexicon, entry, shown, token, kind, isMax, ability, format, formats, plan,
        status: support.map(slug), required: required.map(slug), coverage:new Map(pairs.map(([i,n])=>[slug(i),n])) };
    ctx.move = id => describeMove(ctx, id);
    ctx.attacks = [...ctx.coverage.keys()].map(ctx.move);
    ctx.attack = ctx.attacks.find(m=>!neverFollow.has(m.id)) || ctx.attacks[0];
    if (kind === "bond" && !entry.nativeBond) return bondReading(ctx);
    if (isMax) return composeReading(ctx,mode,...maxPlay(ctx));

    const hit = ["sustain","setup"].includes(plan) ? ctx.move(ctx.required[1]) : ctx.attack;
    const [play, risk] = selectPlan(ctx);
    const lead = `${contexts[format]}, ${play}`;
    const activation = transformation(ctx,hit);
    const special = contextAdvice(ctx,hit) || playDecision(ctx,hit);
    const extra = special || risk;
    if (activation) {
        const repeatsHit = kind === "mega" && hit && extra?.includes(hit.name) && activation.includes(hit.name);
        const fits = extra && lead.length + activation.length + extra.length <= 355;
        return composeReading(ctx,mode,lead,fits && !repeatsHit && kind !== "bond" ? `${activation} ${extra}` : activation);
    }
    const fact = ctx.abilityFacts[token.ability];
    const detail = extra || alternative(ctx,hit) || attackAdvice(ctx,hit) || exposure(ctx) || (fact && fact+".");
    return composeReading(ctx,mode,lead,detail);
}
