import { formatEnglishName as name } from "./names.js";
import { battleMovePresentation } from "./battleMovePresentation.js";
import { optionTier } from "./metaGallery.js";
import { openProfiles, semLendasData, semLendasMoveClass } from "./semLendas.js";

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
            return `${other} complementa ${primary} e rende mais em ${sample} confrontos avaliados.`;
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
        return `Mesmo com um resultado de tier ${lowest} ${weak}, o desempenho ${strong} mantém a média no tier ${highest}.`;
    return `O desempenho chega ao tier ${highest} ${strong}, mas cai para o tier ${lowest} ${weak}. Com os quatro formatos de mesmo peso, a média fica no tier ${rating.tier}.`;
}

const contexts = ["No duelo", "Em duplas", "Em grupo", "No individual 6×6"];

export function describeOption(entry, shown, mode, evidence, lexicon) {
    const [ability, element, pairs, support, plan, required] = evidence;
    const { formats } = shown.ratings[mode];
    const format = formats.indexOf(Math.max(...formats));
    const kind = shown.gimmick || "base";
    const moveNames = [...new Set([...pairs.map(([index])=>index),...support,...required])]
        .map(index=>name(semLendasData.moves[index]));
    const movesText = moveNames.length ? ` Golpes registrados: ${moveNames.join(", ")}.` : "";
    const type = lexicon.types[element.toLowerCase()] || element;
    const activation = kind === "tera" ? ` Terastalize no tipo ${type}.`
        : kind === "stellar" ? " Use o Tera Estelar."
        : kind === "z" && type ? ` Use o Cristal Z do tipo ${type}.`
        : "";
    const build = `Monte com ${ability}.${movesText}${activation} A configuração usa apenas o item exigido pela ativação, quando houver.`;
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
    const opening = `${contexts[format]}, ${entry.name} tem seu melhor desempenho com ${ability}`;
    const strategy = list && !isMax ? `${opening}. A avaliação destaca ${roles[plan] || "a combinação de golpes"} com ${list}.`
        : `${opening}${isMax ? ` durante o ${kind==="gmax" ? "Gigantamax" : "Dynamax"}` : ""}.`;
    const abilityFact = lexicon.abilityFacts[ability.toLowerCase().replace(/[' ]+/g,"-")];
    const snowBlizzard = !isMax && ability === "Snow Warning" && attacks.some(attack=>attack.id==="blizzard");
    const explanation = snowBlizzard
        ? `${contexts[format]}, Snow Warning traz neve assim que ${entry.name} entra em campo. Na neve, Blizzard dispensa a rolagem de acerto.`
        : strategy;
    const forcesSwitch = !isMax && required.some(index=>["roar","whirlwind"].includes(semLendasData.moves[index]));
    const followUp = forcesSwitch ? `${list} força a troca de um rival, o que corta o efeito dos aumentos que ele acumulou.`
        : snowBlizzard && list ? `O conjunto avaliado também usa ${list}.` : "";
    const openingText = forcesSwitch && !snowBlizzard ? opening + "." : explanation;
    const offense = offenseEvidence(ctx,openingText);
    return [[openingText,!snowBlizzard && abilityFact && abilityFact+".",offense,followUp,build].filter(Boolean).join(" "),tierEvidence(ctx,mode)].filter(Boolean);
}
