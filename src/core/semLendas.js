import modeRankings from "../data/sem-lendas-tiers-mode.json" with { type: "json" };
import additions from "../data/vale-tudo-catalogo.json" with { type: "json" };
import openRanks from "../data/meta-aberto.json" with { type: "json" };
import original from "../data/sem-lendas.json" with { type: "json" };
import forms from "../data/forms.json" with { type: "json" };
import references from "../data/sem-lendas-references.json" with { type: "json" };
import heldItems from "../data/sem-lendas-held-items.json" with { type: "json" };
import battleForms from "../data/sem-lendas-battle-forms.json" with { type: "json" };
import { gmaxFormFor, getZAMegaFormData, megaFormFor, megaStoneIds, canUseZMove, zCrystalIds } from "./battleGimmicks.js";
import { getChampionsFormAbility } from "./championsPatch.js";
import { getGigantamaxSignature } from "./battleMovePresentation.js";
import { createDexPartner, createId, normalizePokemon, normalizeTeam, STAT_KEYS } from "./team.js";
import { fetchCached } from "./mechanics.js";
import { formatEnglishName } from "./names.js";
import { loadPokemonFormLearnset } from "./moveLearnMethods.js";
import { applyRecordAppearance } from "./pokemonRecordForms.js";
import { selectDexSpecies } from "./dexCollection.js";
import { SEM_LENDAS_EDITION, SEM_LENDAS_CURRENT_RULES, semLendasCustomBond, nativeBond } from "./semLendasFormat.js";

const data = { ...original, moves: [...original.moves, ...additions.moves], moveTypes: {...original.moveTypes,...additions.moveTypes} };
const openScores = new Map(openRanks.profiles.map(p=>[p.id,p]));
export const openProfiles = [...data.profiles,...additions.profiles].map(entry => {
    const score = openScores.get(entry.id);
    const ranking = Object.fromEntries(["with","without"].map(mode=>[mode,{score:score[mode][0],tier:score[mode][1]}]));
    return {...entry, openRanking:ranking};
});
if (data.edition !== SEM_LENDAS_EDITION) throw new Error("Edição Sem Lendas incompatível.");
export const semLendasData = data;
export function semLendasRanking(entry, mode) {
    if (mode !== "without" && mode !== "with") throw new Error("Modalidade Sem Lendas inválida.");
    if (entry.ratings?.[mode]) return entry.ratings[mode];
    const ranking = entry.openRanking?.[mode] || modeRankings[entry.id]?.[mode];
    if (!ranking) throw new Error(`Classificação ausente: ${entry.id} · ${mode}.`);
    return ranking;
}
// Each dual-type entry contributes once to each of its two type rows.
export function semLendasTypeTierCounts(mode, roster = data.profiles) {
    const counts = Object.fromEntries(Object.keys(data.chart).map(type =>
        [type, Object.fromEntries(["S","A","B","C","D","E"].map(tier => [tier, 0]))]));
    for (const entry of roster) {
        const { tier } = semLendasRanking(entry, mode);
        for (const type of new Set(entry.types)) counts[type][tier]++;
    }
    return counts;
}
export const completeTierRows = (columns, count = 0) => Math.max(2, Math.ceil(count / Math.max(1, columns))) * Math.max(1, columns);
const excludedDex = new Set(data.excluded.excluded_dex);
const excludedLines = new Set(data.excluded.excluded_families);
export const SEM_LENDAS_TEAM_LIMIT = 6;
const searchableRoster = data.profiles.map(entry => ({ ...entry, speciesId: entry.dex, speciesName: entry.species, formKey: entry.form }));
const byEntry = new Map(data.profiles.map(entry => [entry.id, entry]));
const byResource = new Map(data.profiles.map(entry => [entry.pokemonId, entry]));
const byName = new Map(data.profiles.map(entry => [entry.name, entry]));
const byFormId = new Map([...forms.defaults, ...forms.entries].map(form => [form.formId, form]));
const catalogue = new Map([...forms.defaults, ...forms.entries].map(form => [form.name, form]));
const moveId = value => String(value || "").toLowerCase().replaceAll("-", "");
const sortedKeys = object => JSON.stringify(Object.entries(object || {}).sort(([left], [right]) => left.localeCompare(right)));
const clean = list => Array.isArray(list) ? list.filter(Boolean) : [];

export const semLendasEntry = id => byEntry.get(id);
export const searchSemLendas = (query, generation) => selectDexSpecies(searchableRoster, {
    query, generation, variantMode: "separate",
});

export const semLendasMoves = entry => entry.moves.map(id => data.moves[id]);

export function semLendasMovePools(entry, mode) {
    const pools = new Map([[entry.version, { version: entry.version, moves: semLendasMoves(entry), kinds: [] }]]);
    if (mode === "with") {
        pools.get(entry.version).kinds.push("tera", "stellar", "dyna", "z");
        for (const [kind, version, indices] of entry.routes || []) {
            const pool = pools.get(version) || { version, moves: [], kinds: [] };
            pool.moves = [...new Set([...pool.moves, ...indices.map(index => data.moves[index])])];
            if (!pool.kinds.includes(kind)) pool.kinds.push(kind);
            pools.set(version, pool);
        }
    }
    return pools;
}

export const semLendasMoveClass = (move, version) => references.moveClasses[version]?.[move] || data.moveTypes[move]
    || (move === "vice-grip" ? ["normal", "physical"] : undefined);

export function semLendasRecordEntry(name) {
    const form = references.recordForms[name];
    if (form) {
        const entry = byEntry.get(form.owner);
        return { entry, shown: { ...form, dex: entry.dex } };
    }
    const entry = byName.get(name);
    return entry ? { entry } : null;
}

export function findSemLendasEntry(pokemon) {
    const resource = Number(pokemon.species?.id);
    const form = pokemon.formKey || pokemon.species?.name || "";
    const exact = catalogue.get(form) || (!pokemon.formKey ? byFormId.get(Number(pokemon.formId)) : null);
    const id = exact?.pokemonId || resource;
    const suppliedDex = Number(pokemon.species?.species?.url?.match(/(\d+)\/?$/)?.[1]);
    const dex = exact?.speciesId || suppliedDex || byResource.get(id)?.dex || id;
    if (excludedDex.has(dex) || excludedDex.has(resource) || excludedDex.has(suppliedDex)) {
        return { error: excludedLines.has(dex) ? "linha evolutiva banida" : "categoria banida" };
    }
    if (exact && ((resource && exact.pokemonId !== resource) || (suppliedDex && exact.speciesId !== suppliedDex))) return { error: "a forma e o número da ficha não conferem" };
    if (pokemon.formId && exact && exact.formId !== Number(pokemon.formId)) return { error: "a forma da ficha não confere" };
    const alias = id === 10260 ? 931 : id === 10262 ? 10261 : id === 10116 ? 658 : id === 10151 ? 744 : id;
    const entry = byResource.get(alias);
    if (!entry || entry.dex !== dex || (form && !exact && ![entry.species, entry.form, entry.pokemonName].includes(form))) {
        return { error: "forma não permitida neste campeonato" };
    }
    return { entry };
}

const itemToken = (entry, pokemon) => ({
    speciesName: entry.species, speciesId: entry.pokemonId, formName: entry.form,
    currentHp: 1, moves: clean(pokemon?.moves).map(name => name === "vise-grip" ? "vice-grip" : name),
});
const supports = (entry, kinds) => entry.routes.some(([kind]) => kinds.includes(kind));

export function semLendasBattleForms(entry) {
    const token = itemToken(entry);
    const available = new Map();
    for (const stone of megaStoneIds) {
        const form = megaFormFor({ ...token, item: stone });
        if (!form) continue;
        const kind = form.endsWith("-mega-z") ? "mega-z" : "mega";
        const route = entry.routes.find(([id]) => id === kind);
        if (route) available.set(form, route);
    }
    if (entry.openRanking) {
        const prefix = entry.pokemonName.replace(/-50$/, "");
        for (const key of Object.keys(additions.battleForms)) {
            const kind = key.endsWith("-primal") ? "primal" : key.endsWith("-ultra") ? "ultra" : key.endsWith("-gmax") ? "gmax" : key.endsWith("-mega-z") ? "mega-z" : "mega";
            if (!(key.startsWith(prefix+"-") || (kind==="ultra" && ["necrozma-dawn","necrozma-dusk"].includes(entry.form)))) continue;
            const route = entry.routes.find(([id])=>id===kind);
            if (route) available.set(key,route);
        }
    }
    const gigantamax = entry.routes.find(([id]) => id === "gmax");
    if (gigantamax) available.set(gmaxFormFor(token), gigantamax);

    return [...available].flatMap(([key, [kind, version, moves]]) => {
        const data = battleForms[key] || additions.battleForms[key];
        if (!data) return [];
        const gigantamax = kind === "gmax";
        const current = !gigantamax && getZAMegaFormData(key);
        const championsAbility = version === 32 && getChampionsFormAbility(key);
        const abilities = championsAbility ? [championsAbility] : current?.abilities?.length
            ? current.abilities.map(({ ability }) => ability.name) : data.abilities;
        return [{
            ...data, version, moves, dex: entry.dex,
            ...(gigantamax ? {} : { stone: megaStoneIds.find(item => megaFormFor({ ...token, item }) === key) }), sprite: String(data.pokemonId),
            name: formatEnglishName(key), gimmick: gigantamax ? "gmax" : ["primal","ultra"].includes(kind) ? kind : "mega",
            types: gigantamax ? entry.types : data.types,
            stats: gigantamax ? entry.stats : data.stats,
            abilities: gigantamax ? entry.abilities : abilities,
            ...(gigantamax ? { signature: getGigantamaxSignature(token) } : {}),
        }];
    });
}

export function semLendasItems(entry, mode, rules = SEM_LENDAS_CURRENT_RULES) {
    const regular = heldItems.versions[entry.version] || [];
    if (mode !== "with") return regular;
    const token = itemToken(entry);
    const mega = supports(entry, ["mega", "mega-z"]) ? megaStoneIds.filter(item => megaFormFor({ ...token, item })) : [];
    const zPool = new Set(entry.routes.filter(([kind]) => kind === "z").flatMap(([, , moves]) => moves));
    const zOptions = rules >= 2 ? semLendasMoves(entry) : [...zPool].map(index => data.moves[index]);
    const z = zCrystalIds.filter(item => zOptions.some(name => crystalWorks({ ...token, item, moves: [name] }, name, rules >= 2 ? entry.version : 18, rules)));
    return [...new Set([...regular, ...mega, ...z])];
}
function crystalWorks(token, name, version = 18, rules = 1) {
    const [type, category] = semLendasMoveClass(name, version) || [];
    return Boolean(type && canUseZMove(rules >= 2 ? { ...token, semLendasRoutes: { z: [name] } } : token, { name, type: { name: type }, damage_class: { name: category } }, rules >= 2 ? { semLendas: { mode: "with", rules } } : null));
}

export function semLendasRoutes(entry, pokemon, rules = SEM_LENDAS_CURRENT_RULES) {
    const token = itemToken(entry, pokemon);
    const result = {};
    for (const [kind, , indices] of entry.routes) {
        const pool = indices.map(index => data.moves[index]);
        if (kind === "z") {
            const usable = token.moves.every(name => pool.includes(name))
                ? token.moves.filter(name => crystalWorks({ ...token, item: pokemon.item }, name))
                : [];
            if (usable.length) result.z = usable;
        } else if (token.moves.every(name => pool.includes(name))) {
            result[kind] = true;
        }
    }
    if (rules >= 2) {
        const regular = new Set(semLendasMoves(entry));
        if (token.moves.length && token.moves.every(name => regular.has(name))) {
            Object.assign(result, { tera: true, stellar: true, dyna: true });
            const z = token.moves.filter(name => crystalWorks({ ...token, item: pokemon.item }, name, entry.version, rules));
            if (z.length) result.z = z;
            else delete result.z;
        }
    }
    return result;
}

export function validateSemLendasTeam(input, mode, rules = SEM_LENDAS_CURRENT_RULES) {
    const roster = input?.pokemon || input?.partners || [];
    if (!Array.isArray(roster) || roster.length < 1 || roster.length > SEM_LENDAS_TEAM_LIMIT) return ["Inscreva de 1 a 6 Pokémon por treinador."];
    const identities = roster.map(item => findSemLendasEntry(item || {}));
    const ineligible = identities.flatMap(({ error }, index) => {
        const pokemon = roster[index];
        return error ? [`${pokemon?.formKey || pokemon?.species?.name || `Vaga ${index + 1}`} · ${error}.`] : [];
    });
    if (ineligible.length) return ineligible;
    const ids = new Set();
    return roster.flatMap((pokemon, index) => {
        const { entry } = identities[index];
        const name = entry.name;
        const issues = [];
        if (pokemon.id && ids.has(pokemon.id)) issues.push("a mesma ficha ocupa duas vagas");
        ids.add(pokemon.id);
        if (pokemon.customStats || clean(pokemon.customTypes).length) issues.push("use os atributos e tipos oficiais");
        if (pokemon.ability === "battle-bond" && !nativeBond(entry.id, rules) && !semLendasCustomBond(mode, rules) && !entry.abilities.includes(pokemon.ability)) issues.push(rules === 4 ? "Battle Bond não é uma habilidade oficial desta forma" : "Battle Bond só está disponível em Com gimmicks");
        else if ((entry.abilities.length || pokemon.ability) && !entry.abilities.includes(pokemon.ability) && !((semLendasCustomBond(mode, rules) || nativeBond(entry.id, rules)) && pokemon.ability === "battle-bond")) issues.push("escolha uma das habilidades da forma");
        const learnset = new Set(semLendasMoves(entry).map(moveId));
        const moves = clean(pokemon.moves);
        const item = pokemon.item || "";
        const routes = mode === "with" ? semLendasRoutes(entry, pokemon, rules) : {};
        const mega = mode === "with" && megaStoneIds.includes(item) && megaFormFor({ ...itemToken(entry, pokemon), item });
        const hasMega = mega && routes[mega.endsWith("-mega-z") ? "mega-z" : "mega"];
        const hasTera = pokemon.teraType && (Object.hasOwn(data.chart, pokemon.teraType) || pokemon.teraType === "stellar")
            && routes[pokemon.teraType === "stellar" ? "stellar" : "tera"];
        const hasMax = pokemon.canGMax ? routes.gmax : pokemon.canDynamax && routes.dyna;
        if (moves.length < 1 || moves.length > 4 || new Set(moves.map(moveId)).size !== moves.length) {
            issues.push("escolha de 1 a 4 golpes diferentes");
        } else if (!moves.every(move => learnset.has(moveId(move)))) {
            issues.push("escolha golpes do repertório regular desta forma");
        }
        if (item && !semLendasItems(entry, mode, rules).includes(item)) issues.push("troque o item para inscrever nesta modalidade");
        if (mode === "with") {
            if (megaStoneIds.includes(item) && !hasMega) issues.push("os golpes escolhidos não são compatíveis com a Mega equipada");
            if (zCrystalIds.includes(item) && !routes.z) issues.push("o cristal exige um golpe compatível");
            if (pokemon.teraType) {
                if (!Object.hasOwn(data.chart, pokemon.teraType) && pokemon.teraType !== "stellar") issues.push("tipo Tera inválido");
                else if (!hasTera) issues.push("os golpes escolhidos não são compatíveis com a Terastalização");
            }
            if ((pokemon.canGMax || pokemon.canDynamax) && !hasMax) {
                issues.push(`os golpes escolhidos não são compatíveis com ${pokemon.canGMax ? "Gigantamax" : "Dynamax"}`);
            }
        }
        return issues.map(issue => `${name} · ${issue}.`);
    });
}

export function makeSemLendasPokemon(entry) {
    return normalizePokemon({
        id: createId("sem-lendas"), formKey: entry.form, formId: entry.formId, level: 50,
        ability: entry.abilities[0] || "", moves: [],
        species: {
            name: entry.pokemonName, id: entry.pokemonId,
            species: { name: entry.species, url: `https://pokeapi.co/api/v2/pokemon-species/${entry.dex}/` },
            types: entry.types.map(name => ({ type: { name } })),
            stats: STAT_KEYS.map((name, index) => ({ stat: { name }, base_stat: entry.stats[index] })),
            weight: entry.weight, height: entry.height,
        },
    });
}

export async function prepareSemLendasPartner(entry, id, fetcher = fetchCached) {
    const api = "https://pokeapi.co/api/v2/";
    const [species, appearance] = await Promise.all([
        fetcher(`${api}pokemon-species/${entry.dex}/`),
        entry.formId ? fetcher(`${api}pokemon-form/${entry.formId}/`) : null,
    ]);
    const data = await loadPokemonFormLearnset({
        name: entry.pokemonName, url: `${api}pokemon/${entry.pokemonId}/`,
    }, species, undefined, fetcher);
    if (data?.id !== entry.pokemonId || (entry.formId && appearance?.id !== entry.formId) || !species) {
        throw new Error(`Não consegui preparar ${entry.name}. Tente criar a Box novamente.`);
    }
    return createDexPartner(applyRecordAppearance(data, appearance), {
        id, genderRate: species.gender_rate, formKey: entry.form, formId: entry.formId,
    });
}

export function copySemLendasTeam(input) {
    const team = normalizeTeam(input);
    const id = createId("sem-lendas");
    return {
        ...team, id, shareId: id, versionGroup: "auto",
        pokemon: team.pokemon.map(pokemon => {
            const { entry } = findSemLendasEntry(pokemon);
            if (!entry) return { ...pokemon, id: createId("sem-lendas") };
            const canonical = makeSemLendasPokemon(entry);
            return { ...pokemon, id: canonical.id, formKey: canonical.formKey, formId: canonical.formId,
                species: canonical.species,
                rpg: {} };
        }),
    };
}

export function semLendasMatchup(attack, types) {
    const [strong, weak, immune] = data.chart[attack];
    return types.reduce((value, type) => value * (immune.includes(type) ? 0 : strong.includes(type) ? 2 : weak.includes(type) ? 0.5 : 1), 1);
}

// Compare authenticated room edits against the previous state. Only the
// battle lifecycle can erase the ledger, and only the move resolver can add Z.
export function applySemLendasRoomPatch(current, next, getChoices, recordUse) {
    if (!current.semLendas && !next.semLendas) return next;
    if (JSON.stringify(current.semLendas) !== JSON.stringify(next.semLendas)) {
        throw new RangeError("O formato e a modalidade são definidos na criação da Sala.");
    }
    const before = new Map([...current.tokens, ...current.benchTokens].map(token => [token.id, token]));
    const groups = new Map();
    let updated = { ...next, semLendasUsed: [...current.semLendasUsed] };
    for (const token of [...next.tokens, ...next.benchTokens]) {
        const previous = before.get(token.id);
        if (current.semLendas.rules >= 4 && token.semLendasMode !== current.semLendas.mode) {
            throw new RangeError("A modalidade da inscrição não pode ser alterada.");
        }
        if ([3,5].includes(current.semLendas.rules) && (token.semLendasMode !== current.semLendas.mode ||
            (current.semLendas.mode === "without" && token.ability === "battle-bond" && !nativeBond(token.semLendasEntry, current.semLendas.rules)))) {
            throw new RangeError("A habilidade personalizada Battle Bond só vale na modalidade Com gimmicks.");
        }
        const trainer = token.semLendasTrainer;
        if (!trainer || !semLendasEntry(token.semLendasEntry) || (current.semLendas.rules >= 2 && token.semLendasRules !== current.semLendas.rules)) throw new RangeError("Inscreva o Pokémon por uma equipe Sem Lendas.");
        if (!previous) {
            const entry = semLendasEntry(token.semLendasEntry);
            if (token.gimmickState.active || token.gimmickState.used.length || token.teraActive ||
                token.speciesId !== entry.pokemonId || token.formName !== entry.form) {
                throw new RangeError("A inscrição exige a forma regular antes da batalha.");
            }
            const pokemon = { id: token.pokemonId, formKey: token.formName,
                species: { id: token.speciesId, name: entry.pokemonName, species: { url: String(entry.dex) } },
                ability: token.ability, item: token.traitState?.item?.originalId || token.item,
                moves: token.moves, teraType: token.teraType, canDynamax: token.canDynamax, canGMax: token.canGMax };
            if (sortedKeys(token.semLendasRoutes) !== sortedKeys(semLendasRoutes(entry, pokemon, current.semLendas.rules || 1))
                || token.originalTypes.join("/") !== entry.types.join("/")) {
                throw new RangeError("Os dados desta inscrição não correspondem à edição do Sem Lendas.");
            }
            const added = groups.get(trainer) || [];
            added.push({ pokemon, size: token.semLendasTeamSize });
            groups.set(trainer, added);
            continue;
        }
        if (trainer !== previous.semLendasTrainer || token.semLendasEntry !== previous.semLendasEntry || token.semLendasRules !== previous.semLendasRules || token.semLendasMode !== previous.semLendasMode
            || token.semLendasTeamSize !== previous.semLendasTeamSize
            || token.ownerPlayerId !== previous.ownerPlayerId || token.teamShareId !== previous.teamShareId
            || sortedKeys(token.semLendasRoutes) !== sortedKeys(previous.semLendasRoutes)
            || JSON.stringify(token.moves) !== JSON.stringify(previous.moves)) {
            throw new RangeError("A configuração inscrita é mantida durante a partida.");
        }
        const addedUses = token.gimmickState.used.filter(kind => !previous.gimmickState.used.includes(kind));
        const activation = token.gimmickState.active && token.gimmickState.active !== previous.gimmickState.active;
        if (addedUses.length || activation || (token.teraActive && !previous.teraActive)) {
            const kind = current.semLendas.rules >= 2 ? addedUses[0] : token.gimmickState.active;
            if (addedUses.length !== 1 || addedUses[0] !== kind || (!activation && !(current.semLendas.rules >= 2))
                || !current.tokens.some(candidate => candidate.id === token.id)
                || !getChoices(previous, { phase: current.phase, snapshot: { ...current, semLendasUsed: updated.semLendasUsed } })
                    .some(option => option.id === kind && (option.form || "") === (kind === "tera" ? "" : kind === "mega" && token.gimmickState.megaForm ? token.gimmickState.megaForm : token.gimmickState.form))) {
                throw new RangeError("A gimmick está indisponível para este treinador nesta batalha.");
            }
            updated = recordUse(updated, token, kind);
        }
    }
    for (const [trainer, members] of groups) {
        if ([...before.values()].some(token => token.semLendasTrainer === trainer)) throw new RangeError("Este treinador já inscreveu uma equipe.");
        if (members.some(({ size }) => size && size !== members.length)) throw new RangeError("Inscreva a equipe inteira de uma vez.");
        const errors = validateSemLendasTeam({ pokemon: members.map(member => member.pokemon) }, current.semLendas.mode, current.semLendas.rules || 1);
        if (errors.length) throw new RangeError(errors[0]);
    }
    return updated;
}
