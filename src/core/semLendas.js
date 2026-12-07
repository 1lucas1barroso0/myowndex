import data from "../data/sem-lendas.json" with { type: "json" };
import forms from "../data/forms.json" with { type: "json" };
import { megaFormFor, megaStoneIds, canUseZMove, zCrystalIds } from "./battleGimmicks.js";
import { createId, normalizePokemon, normalizeTeam, STAT_KEYS } from "./team.js";
import { selectDexSpecies } from "./dexCollection.js";
import { randomChoice, randomInt } from "./random.js";
import { SEM_LENDAS_EDITION } from "./semLendasFormat.js";

if (data.edition !== SEM_LENDAS_EDITION) throw new Error("Edição Sem Lendas incompatível.");
export const semLendasData = data;
const excludedDex = new Set(data.excluded.excluded_dex);
const excludedLines = new Set(data.excluded.excluded_families);
export const SEM_LENDAS_TEAM_LIMIT = 6;
const searchableRoster = data.profiles.map(entry => ({ ...entry, speciesId: entry.dex, speciesName: entry.species, formKey: entry.form }));
const byEntry = new Map(data.profiles.map(entry => [entry.id, entry]));
const byResource = new Map(data.profiles.map(entry => [entry.pokemonId, entry]));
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
        return { error: "forma fora do elenco regular" };
    }
    return { entry };
}

const COMMON_ITEMS = [
    "leftovers", "life-orb", "choice-band", "choice-specs", "choice-scarf", "assault-vest", "eviolite",
    "focus-sash", "air-balloon", "heavy-duty-boots", "light-ball", "thick-club", "sitrus-berry",
    "flame-orb", "toxic-orb", "expert-belt", "rocky-helmet", "light-clay",
];
const LEGENDS_ITEMS = new Set(["leftovers", "life-orb", "sitrus-berry", "focus-sash", "rocky-helmet", "expert-belt"]);
const unavailable = new Set(data.championsUnavailableItems);
const itemToken = (entry, pokemon) => ({
    speciesName: entry.species, speciesId: entry.pokemonId, formName: entry.form,
    currentHp: 1, moves: clean(pokemon?.moves).map(name => name === "vise-grip" ? "vice-grip" : name),
});
const supports = (entry, kinds) => entry.routes.some(([kind]) => kinds.includes(kind));
export function semLendasItems(entry, mode) {
    const regular = [19, 24].includes(entry.version) ? [] : COMMON_ITEMS.filter(item =>
        (entry.version !== 30 || LEGENDS_ITEMS.has(item))
        && (entry.version !== 32 || !unavailable.has(moveId(item)))
        && (item !== "eviolite" || entry.evolves)
        && (item !== "light-ball" || entry.dex === 25)
        && (item !== "thick-club" || [104, 105].includes(entry.dex)));
    if (entry.dex === 366 && ![19, 24, 30, 32].includes(entry.version)) regular.push("deep-sea-tooth", "deep-sea-scale");
    if (mode !== "with") return regular;
    const token = itemToken(entry);
    const mega = supports(entry, ["mega", "mega-z"]) ? megaStoneIds.filter(item => megaFormFor({ ...token, item })) : [];
    const zPool = new Set(entry.routes.filter(([kind]) => kind === "z").flatMap(([, , moves]) => moves));
    const zOptions = [...zPool].map(index => data.moves[index]);
    const z = zCrystalIds.filter(item => zOptions.some(name => crystalWorks({ ...token, item, moves: [name] }, name)));
    return [...new Set([...regular, ...mega, ...z])];
}
function crystalWorks(token, name) {
    const [type, category] = data.moveTypes[name] || [];
    return Boolean(type && canUseZMove(token, { name, type: { name: type }, damage_class: { name: category } }));
}

export function semLendasRoutes(entry, pokemon) {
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
    return result;
}

export function validateSemLendasTeam(input, mode) {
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
        if ((entry.abilities.length || pokemon.ability) && !entry.abilities.includes(pokemon.ability)) issues.push("escolha uma habilidade própria da forma");
        const learnset = new Set(semLendasMoves(entry).map(moveId));
        const moves = clean(pokemon.moves);
        if (moves.length < 1 || moves.length > 4 || new Set(moves.map(moveId)).size !== moves.length || moves.some(move => !learnset.has(moveId(move)))) issues.push("revise os golpes do repertório regular");
        const item = pokemon.item || "";
        if (item && !semLendasItems(entry, mode).includes(item)) issues.push("item fora das opções verificadas nesta modalidade");
        if (mode === "with") {
            const routes = semLendasRoutes(entry, pokemon);
            if (megaStoneIds.includes(item)) {
                const form = megaFormFor({ ...itemToken(entry, pokemon), item });
                if (!form || !routes[form.endsWith("-mega-z") ? "mega-z" : "mega"]) {
                    issues.push("os golpes escolhidos não são compatíveis com a Mega equipada");
                }
            }
            if (zCrystalIds.includes(item) && !routes.z) issues.push("o cristal exige um golpe compatível");
            if (pokemon.teraType && !Object.hasOwn(data.chart, pokemon.teraType) && pokemon.teraType !== "stellar") issues.push("tipo Tera inválido");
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

export function drawSemLendasTeam({ count, mode, type = "", existing = [], random }) {
    const exclude = new Set(existing.map(pokemon => findSemLendasEntry(pokemon).entry?.id));
    const choices = data.profiles.filter(entry => !exclude.has(entry.id) && entry.moves.length && (!type || entry.types.includes(type)));
    const capacity = Math.max(0, SEM_LENDAS_TEAM_LIMIT - existing.length);
    if (!Number.isInteger(count) || count < 1 || count > capacity || count > choices.length) {
        throw new RangeError("Ajuste a quantidade ou o tipo do sorteio.");
    }
    return Array.from({ length: count }, () => {
        const [entry] = choices.splice(randomInt(choices.length, random), 1);
        const pokemon = makeSemLendasPokemon(entry);
        const route = mode === "with" ? entry.routes.find(([kind, , moves]) => kind === "tera" && moves.length) : null;
        const moves = route ? route[2].map(index => data.moves[index]) : semLendasMoves(entry);
        pokemon.ability = randomChoice(entry.abilities, random) || "";
        pokemon.moves = Array.from({ length: Math.min(4, moves.length) }, () => moves.splice(randomInt(moves.length, random), 1)[0]);
        if (route) pokemon.teraType = randomChoice(entry.types, random);
        return normalizePokemon(pokemon);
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
        const trainer = token.semLendasTrainer;
        if (!trainer || !semLendasEntry(token.semLendasEntry)) throw new RangeError("Inscreva o Pokémon por uma equipe Sem Lendas.");
        if (!previous) {
            const entry = semLendasEntry(token.semLendasEntry);
            if (token.gimmickState.active || token.gimmickState.used.length || token.teraActive ||
                token.speciesId !== entry.pokemonId || token.formName !== entry.form) {
                throw new RangeError("A inscrição exige a forma regular antes da batalha.");
            }
            const pokemon = { id: token.pokemonId, formKey: token.formName,
                species: { id: token.speciesId, name: entry.pokemonName, species: { url: String(entry.dex) } },
                ability: token.ability, item: token.traitState?.item?.originalId || token.item,
                moves: token.moves, teraType: token.teraType };
            if (sortedKeys(token.semLendasRoutes) !== sortedKeys(semLendasRoutes(entry, pokemon))
                || token.originalTypes.join("/") !== entry.types.join("/")) {
                throw new RangeError("Os dados desta inscrição não correspondem à edição do Sem Lendas.");
            }
            const added = groups.get(trainer) || [];
            added.push({ pokemon, size: token.semLendasTeamSize });
            groups.set(trainer, added);
            continue;
        }
        if (trainer !== previous.semLendasTrainer || token.semLendasEntry !== previous.semLendasEntry
            || token.semLendasTeamSize !== previous.semLendasTeamSize
            || token.ownerPlayerId !== previous.ownerPlayerId || token.teamShareId !== previous.teamShareId
            || sortedKeys(token.semLendasRoutes) !== sortedKeys(previous.semLendasRoutes)
            || JSON.stringify(token.moves) !== JSON.stringify(previous.moves)) {
            throw new RangeError("A configuração inscrita é mantida durante a partida.");
        }
        const addedUses = token.gimmickState.used.filter(kind => !previous.gimmickState.used.includes(kind));
        const activation = token.gimmickState.active && token.gimmickState.active !== previous.gimmickState.active;
        if (addedUses.length || activation || (token.teraActive && !previous.teraActive)) {
            const kind = token.gimmickState.active;
            if (addedUses.length !== 1 || addedUses[0] !== kind || !activation
                || !current.tokens.some(candidate => candidate.id === token.id)
                || !getChoices(previous, { phase: current.phase, snapshot: { ...current, semLendasUsed: updated.semLendasUsed } })
                    .some(option => option.id === kind && (option.form || "") === token.gimmickState.form)) {
                throw new RangeError("A gimmick está indisponível para este treinador nesta batalha.");
            }
            updated = recordUse(updated, token);
        }
    }
    for (const [trainer, members] of groups) {
        if ([...before.values()].some(token => token.semLendasTrainer === trainer)) throw new RangeError("Este treinador já inscreveu uma equipe.");
        if (members.some(({ size }) => size && size !== members.length)) throw new RangeError("Inscreva a equipe inteira de uma vez.");
        const errors = validateSemLendasTeam({ pokemon: members.map(member => member.pokemon) }, current.semLendas.mode);
        if (errors.length) throw new RangeError(errors[0]);
    }
    return updated;
}
