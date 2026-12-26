import { formatEnglishName as name } from "./names.js";
import { battleMovePresentation } from "./battleMovePresentation.js";
import { semLendasData, semLendasMoveClass } from "./semLendas.js";

function offenseEvidence(ctx, prose) {
    const [first, second] = ctx.attacks;
    if (!first) return "";
    const label = attack => ctx.isMax ? battleMovePresentation(ctx.token,attack.move).label : attack.name;
    const primary = label(first);
    if (second && ctx.coverage.get(second.id) > 0 && label(second) !== primary) {
        const other = label(second);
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

export function describeOption(entry, shown, mode, evidence, lexicon, formatOverride) {
    const [ability, element, pairs, support, plan, required, selected] = evidence;
    const { formats } = shown.ratings[mode];
    const format = formatOverride ?? formats.indexOf(Math.max(...formats));
    const kind = shown.gimmick || "base";
    const moveNames = (selected ?? [...new Set([...pairs.map(([index])=>index),...support,...required])])
        .map(index=>name(semLendasData.moves[index]));
    const movesText = moveNames.length ? ` Golpes: ${moveNames.join(", ")}.` : "";
    const type = lexicon.types[element.toLowerCase()] || element;
    const activation = kind === "tera" ? ` Terastalize no tipo ${type}.`
        : kind === "stellar" ? " Use o Tera Estelar."
        : kind === "z" && type ? ` Use o Cristal Z do tipo ${type}.`
        : "";
    const build = `Habilidade: ${ability}.${movesText}${activation}`;
    if (kind === "bond" && !entry.nativeBond)
        return [`${build} Battle Bond depende de um nocaute direto e fica fora da classificação.`];

    const isMax = kind === "dyna" || kind === "gmax";
    const token = { gimmickState: {active:kind}, speciesName:entry.species, formName:entry.form };
    const attacks = pairs.map(([index]) => {
        const id = semLendasData.moves[index];
        const [type, category] = semLendasMoveClass(id,shown.version);
        return {id,name:name(id),move:{name:id,type:{name:type},damage_class:{name:category}}};
    });
    const ctx = {entry,shown,format,isMax,token,attacks,
        coverage:new Map(pairs.map(([index,count])=>[semLendasData.moves[index],count]))};
    const roles = {
        setup:"a combinação de preparo e ataque", sustain:"a combinação de recuperação e ataque",
        support:"o apoio à equipe", pivot:"a capacidade de trocar mantendo a iniciativa",
        attrition:"o desgaste ao longo da luta", disrupt:"a capacidade de interromper a estratégia rival",
        pass:"a transferência de aumentos a um aliado", moody:"o acúmulo de aumentos ao longo da luta",
    };
    const moves = [...new Set(required.length ? required : support)].map(index=>name(semLendasData.moves[index]));
    const list = moves.length > 1 ? moves.slice(0,-1).join(", ") + " e " + moves.at(-1) : moves[0];
    const opening = `${contexts[format]}, ${entry.name} joga com ${ability}`;
    const strategy = list && !isMax ? `${opening}. O forte é ${roles[plan] || "a combinação de golpes"} com ${list}.`
        : `${opening}${isMax ? ` durante o ${kind==="gmax" ? "Gigantamax" : "Dynamax"}` : ""}.`;
    const abilityFact = lexicon.abilityFacts[ability.toLowerCase().replace(/[' ]+/g,"-")];
    const snowBlizzard = !isMax && ability === "Snow Warning" && attacks.some(attack=>attack.id==="blizzard");
    const explanation = snowBlizzard
        ? `${contexts[format]}, Snow Warning traz neve assim que ${entry.name} entra em campo. Na neve, Blizzard dispensa a rolagem de acerto.`
        : strategy;
    const forcesSwitch = format !== 0 && !isMax && required.some(index=>["roar","whirlwind"].includes(semLendasData.moves[index]));
    const followUp = forcesSwitch ? `${list} força a troca de um rival, o que corta o efeito dos aumentos que ele acumulou.`
        : snowBlizzard && list ? `O conjunto avaliado também usa ${list}.` : "";
    const openingText = forcesSwitch && !snowBlizzard ? opening + "." : explanation;
    const offense = offenseEvidence(ctx,openingText);
    const veil = !isMax && ability === "Snow Warning" && support.some(index=>semLendasData.moves[index]==="aurora-veil")
        ? "A neve também permite usar Aurora Veil para proteger a equipe." : "";
    return [[openingText,!snowBlizzard && abilityFact && abilityFact+".",offense,followUp,veil,build].filter(Boolean).join(" "),tierEvidence(ctx,mode)].filter(Boolean);
}
