import { formatEnglishName as name } from "./names.js";
import { battleMovePresentation } from "./battleMovePresentation.js";
import { semLendasData, semLendasMoveClass } from "./semLendas.js";

function offenseEvidence(ctx, prose) {
    const [first, second] = ctx.attacks;
    if (!first) return "";
    const label = attack => ctx.isMax ? battleMovePresentation(ctx.token,attack.move).label : attack.name;
    const primary = label(first);
    if (!ctx.isMax && first.id === "first-impression") {
        const follow = second && !prose.includes(label(second)) ? ` Depois, ${label(second)} mantém a pressão.` : "";
        return `First Impression só funciona como golpe de abertura ao entrar em campo.${follow}`;
    }
    if (second && ctx.coverage.get(second.id) > 0 && label(second) !== primary) {
        const other = label(second);
        if (!ctx.isMax && second.id === "first-impression")
            return `First Impression é uma opção na entrada. Depois, a pressão fica por conta de ${primary}.`;
        if (!ctx.isMax && second.id === "freeze-dry" && first.type === "ice")
            return `${other} complementa ${primary} contra Pokémon de Água.`;
        return `${primary} é o ataque principal, com ${other} para os confrontos em que ele rende menos.`;
    }
    if (!prose.includes(primary)) return `${primary} é o ataque principal.`;
    return "";
}

function tierEvidence(ctx, mode) {
    const rating = ctx.shown.ratings[mode];
    if (!rating.tier) return "";
    const other = rating.peer;
    const tie = other && rating.score === other.ratings[mode].score
        && rating.orderScore !== other.ratings[mode].orderScore;
    if (tie) {
        const direction = rating.orderScore > other.ratings[mode].orderScore ? "à frente" : "atrás";
        return `A média dos quatro formatos dá o tier ${rating.tier}. A nota arredondada empata com a de ${other.name}, mas a nota exata deixa esta opção ${direction}.`;
    }
    return "O tier geral reúne os resultados dos quatro formatos.";
}

const contexts = ["No duelo", "Em duplas", "Em grupo", "No individual 6×6"];

export function describeFormatBuild(entry, shown, evidence, lexicon, format) {
    const [ability, element, pairs, support, plan, required, selected, zMove] = evidence;
    const kind = shown.gimmick || "base";
    const indices = selected ?? [...new Set([...pairs.map(([index])=>index),...support,...required])];
    const moves = indices.map(index=>name(semLendasData.moves[index]));
    const type = lexicon.types[element.toLowerCase()] || element;
    const source = Number.isInteger(zMove) ? name(semLendasData.moves[zMove]) : "";
    const evolutionItem = kind === "primal" ? (entry.dex === 382 ? "Blue Orb" : "Red Orb")
        : kind === "ultra" ? "Ultranecrozium Z"
        : shown.stone && kind === "mega" ? name(shown.stone) : "";
    const activation = kind === "tera" && type ? `Tipo Tera ${type}`
        : kind === "stellar" ? "Tera Estelar"
        : kind === "z" && type ? `Cristal Z do tipo ${type}${source ? ` com ${source}` : ""}`
        : evolutionItem;

    const isMax = kind === "dyna" || kind === "gmax";
    const token = { gimmickState: {active:kind}, speciesName:entry.species, formName:entry.form };
    const attacks = pairs.map(([index]) => {
        const id = semLendasData.moves[index];
        const [type, category] = semLendasMoveClass(id,shown.version);
        return {id,name:name(id),type,move:{name:id,type:{name:type},damage_class:{name:category}}};
    });
    const ctx = {isMax,token,attacks,coverage:new Map(pairs.map(([index,count])=>[semLendasData.moves[index],count]))};
    const actionNames = required.map(index=>name(semLendasData.moves[index]));
    const [first, second] = actionNames;
    const abilityFact = lexicon.abilityFacts[ability.toLowerCase().replace(/[' ]+/g,"-")];
    const snowBlizzard = !isMax && ability === "Snow Warning" && attacks.some(attack=>attack.id==="blizzard");
    const veil = !isMax && ability === "Snow Warning" && support.some(index=>semLendasData.moves[index]==="aurora-veil");
    const switchMove = format !== 0 ? required.find(index=>["roar","whirlwind"].includes(semLendasData.moves[index])) : undefined;
    const tactics = [];

    if (snowBlizzard) tactics.push("Snow Warning traz neve na entrada, e Blizzard dispensa a rolagem de acerto enquanto ela durar.");
    else if (ability === "Imposter") tactics.push("Imposter deixa você copiar o adversário ao entrar em campo.");
    else if (abilityFact) tactics.push(abilityFact+".");

    if (isMax) {
        const move = attacks[0] && battleMovePresentation(token,attacks[0].move);
        if (move) tactics.push(`${attacks[0].name} vira ${move.label} durante o ${kind==="gmax" ? "Gigantamax" : "Dynamax"}.`);
        else tactics.push(`A estratégia considera a forma ${kind==="gmax" ? "Gigantamax" : "Dynamax"}.`);
    } else if (plan === "setup" && first && second) {
        const prep = lexicon.techniques.find(([id])=>id===semLendasData.moves[required[0]])?.[1];
        tactics.push(prep ? `${prep}. ${second} aproveita esse aumento.` : `A sequência combina o preparo com ${first} e o ataque com ${second}.`);
    } else if (plan === "sleep" && first) {
        tactics.push(first === "Yawn" ? "Yawn ameaça colocar o rival para dormir no fim da rodada seguinte."
            : `Se ${first} colocar o rival para dormir, abre espaço para atacar ou se proteger.`);
    } else if (switchMove !== undefined) {
        tactics.push(`${name(semLendasData.moves[switchMove])} pode forçar a troca de um rival e tirar de campo quem vinha se fortalecendo.`);
    } else {
        const facts = required.map(index=>lexicon.techniques.find(([id])=>id===semLendasData.moves[index])?.[1]).filter(Boolean);
        if (facts.length) tactics.push(...facts.slice(0,2).map(fact=>fact+"."));
        else if (plan === "sustain" && first && second) tactics.push(`${first} recupera HP para continuar pressionando com ${second}.`);
        else if (plan === "disrupt" && first === "Clear Smog") tactics.push("Clear Smog remove as mudanças de atributos do alvo quando acerta.");
        else if (plan === "pass" && first && second === "Baton Pass") tactics.push(`Baton Pass transfere a um aliado os aumentos de ${first}.`);
    }

    const offense = offenseEvidence(ctx,tactics.join(" "));
    if (offense) tactics.push(offense);
    if (veil) tactics.push("A mesma neve permite usar Aurora Veil para proteger a equipe.");
    return {ability,moves,activation,strategy:tactics.join(" ")};
}

export function describeOption(entry, shown, mode, evidence, lexicon, formatOverride) {
    const {formats} = shown.ratings[mode];
    const format = formatOverride ?? formats.indexOf(Math.max(...formats));
    const {ability,moves,activation,strategy} = describeFormatBuild(entry,shown,evidence,lexicon,format);
    const moveText = moves.length ? ` Golpes: ${moves.join(", ")}.` : "";
    const build = `Habilidade: ${ability}.${moveText}${activation ? ` ${activation}.` : ""}`;
    if (shown.gimmick === "bond" && !entry.nativeBond)
        return [`${build} Battle Bond depende de um nocaute direto e fica fora da classificação.`];

    const reading = `${contexts[format]}, ${entry.name} usa esta build. ${strategy ? strategy+" " : ""}${build}`;
    return [reading,tierEvidence({entry,shown},mode)].filter(Boolean);
}
