import { calculateStat, convertToTTRPG, fetchCached } from "./mechanics.js";
import { clampFinite, finiteNumberOrNull, integerInRange, quantizeStepDown } from "./math.js";
import { randomChance, secureRandomId } from "./random.js";
import { getStorageScope, readDurableStorage, readStorage, removeDurableStorage, removeStorage, writeDurableStorage, writeStorage } from "./storage.js";
import { requestPersistentStorage } from "./storageBudget.js";
import { getPokemonReferenceForMode, getStoredCurrentPokemonReference } from "./referenceGames.js";
import { normalizeGrowthData } from "./experience.js";
import { getFixedFormGender, getPokemonGenderRate } from "./pokemonGender.js";
import { applyRecordAppearance } from "./pokemonRecordForms.js";
import { getNaturalLevelUpLearnset } from "./moveLearnMethods.js";

export const TEAM_STORAGE_KEY = "myowndex_rotom_v4";
export const LEGACY_TEAM_STORAGE_KEY = "myowndex_rotom_v3";
export const TEAM_SCHEMA_VERSION = 6;
export const RPG_SCALE_VERSION = 3;
export const STAT_KEYS = ["hp", "attack", "defense", "special-attack", "special-defense", "speed"];
export const RPG_STATUSES = ["", "burn", "freeze", "paralysis", "poison", "bad-poison", "sleep"];

const now = () => Date.now();
const asArray = value => Array.isArray(value) ? value : [];
const asText = value => typeof value === "string" ? value : "";
const itemSlug = value => asText(value).trim().toLowerCase().replace(/[\s_]+/g, "-");

// The Box keeps its chosen item; only its availability belongs to the journey.
// A different item is a fresh choice, so an old consumption marker cannot follow it.
export const getPokemonConsumedItem = pokemon => {
    const consumedItem = itemSlug(pokemon?.rpg?.consumedItem);
    return consumedItem && consumedItem === itemSlug(pokemon?.item) ? consumedItem : "";
};

const normalizeItemJourneyOrigin = value => {
    const id = asText(value?.id).slice(0, 80);
    const itemId = itemSlug(value?.itemId).slice(0, 80);
    const sequence = integerInRange(value?.sequence, 0, Number.MAX_SAFE_INTEGER, 0);
    return itemId && (id || sequence > 0) ? { id, itemId, sequence } : null;
};

export const getPokemonItemOrigin = pokemon => {
    const origin = normalizeItemJourneyOrigin(pokemon?.rpg?.itemOrigin);
    return origin?.itemId === itemSlug(pokemon?.item) ? origin : null;
};

export const replacePokemonHeldItem = (pokemon, item) => {
    const itemId = itemSlug(item);
    const rpg = { ...pokemon?.rpg };
    delete rpg.consumedItem;
    if (itemId) rpg.itemOrigin = { id: createId("item"), itemId, sequence: 0 };
    else delete rpg.itemOrigin;
    return { ...pokemon, item: asText(item).toLowerCase(), rpg };
};

export const createId = (prefix = "box") => {
    return secureRandomId(prefix);
};

export const clampInteger = (value, minimum, maximum, fallback = minimum) => {
    return integerInRange(value, minimum, maximum, fallback);
};

export const normalizeStats = (stats, fallback, maximum) => Object.fromEntries(
    STAT_KEYS.map(stat => [stat, clampInteger(stats?.[stat], 0, maximum, fallback)])
);

const normalizeMoves = moves => {
    const normalized = asArray(moves).slice(0, 4).map(asText);
    while (normalized.length < 4) normalized.push("");
    return normalized;
};

const normalizeOptionalNumber = (value, minimum, maximum, step = null) => {
    if (value === "" || value == null) return null;
    const parsed = finiteNumberOrNull(value);
    if (parsed == null) return null;
    if (!step) return clampFinite(parsed, minimum, maximum, minimum);
    return quantizeStepDown(parsed, step, { minimum, maximum, fallback: minimum });
};

const legacyScale20 = (value, isHp = false) => {
    const numeric = finiteNumberOrNull(value);
    if (numeric == null || numeric <= 0) return isHp ? 1 : 0;
    const scaled = numeric / 20;
    const whole = Math.floor(scaled);
    const fraction = scaled - whole;
    const rounded = fraction + Number.EPSILON * 16 >= 0.56 ? Math.ceil(scaled) : whole;
    return isHp ? Math.max(1, rounded) : rounded;
};

export const normalizeRpgData = (value = {}) => {
    const source = value && typeof value === "object" ? value : {};
    const status = asText(source.status);
    const pp = asArray(source.pp).slice(0, 4).map(entry => normalizeOptionalNumber(entry, 0, 99, 1));
    while (pp.length < 4) pp.push(null);
    return {
        scaleVersion: clampInteger(source.scaleVersion, 1, RPG_SCALE_VERSION, source.currentHp == null ? RPG_SCALE_VERSION : 1),
        ...(source.shortRestUsed ? { shortRestUsed: true } : {}),
        xp: integerInRange(source.xp, 0, Number.MAX_SAFE_INTEGER, 0),
        ...normalizeGrowthData(source),
        currentHp: normalizeOptionalNumber(source.currentHp, 0, 99999, 1),
        status: RPG_STATUSES.includes(status) ? status : "",
        sleepTurns: status === "sleep" && source.sleepTurns != null ? clampInteger(source.sleepTurns, 0, 2, 0) : null,
        freezeTurns: status === "freeze" && source.freezeTurns != null ? clampInteger(source.freezeTurns, 0, 2, 0) : null,
        caughtWith: asText(source.caughtWith).slice(0, 80),
        ...(itemSlug(source.consumedItem) ? { consumedItem: itemSlug(source.consumedItem).slice(0, 80) } : {}),
        ...(normalizeItemJourneyOrigin(source.itemOrigin) ? { itemOrigin: normalizeItemJourneyOrigin(source.itemOrigin) } : {}),
        originalTrainer: asText(source.originalTrainer).slice(0, 120),
        notes: asText(source.notes).slice(0, 2000),
        animeNotes: asText(source.animeNotes).slice(0, 1000),
        pp
    };
};

const normalizeSceneEditBase = value => {
    const rpg = normalizeRpgData(value);
    return { currentHp: rpg.currentHp, status: rpg.status, sleepTurns: rpg.sleepTurns,
        freezeTurns: rpg.freezeTurns, pp: rpg.pp, shortRestUsed: Boolean(rpg.shortRestUsed),
        item: itemSlug(value?.item), consumedItem: rpg.consumedItem || "", itemOrigin: rpg.itemOrigin || null };
};

const normalizeGender = (gender, rate) => {
    if (rate === -1) return "N";
    if (rate === 0) return "M";
    if (rate === 8) return "F";
    return ["M", "F"].includes(gender) ? gender : "M";
};

const speciesShell = input => {
    const source = input?.species && typeof input.species === "object" ? input.species : {};
    const name = asText(input?.formName || input?.speciesName || source.name || input?.species).toLowerCase();
    return {
        ...source,
        name,
        species: source.species || (name ? {
            name: asText(input?.speciesName || name).toLowerCase(),
            url: ""
        } : undefined)
    };
};

export const normalizePokemon = input => {
    const source = input && typeof input === "object" ? input : {};
    const savedSpecies = speciesShell(source);
    const genderRate = getPokemonGenderRate({ ...source, species: savedSpecies });
    const species = getFixedFormGender({ ...source, species: savedSpecies })
        ? { ...savedSpecies, gender_rate: genderRate }
        : savedSpecies;
    const customStatEntries = source.customStats && typeof source.customStats === "object"
        ? STAT_KEYS
            .filter(stat => Object.prototype.hasOwnProperty.call(source.customStats, stat))
            .map(stat => [stat, clampInteger(source.customStats[stat], 1, 255, 1)])
        : [];
    const customStats = customStatEntries.length ? Object.fromEntries(customStatEntries) : null;

    const normalizedRpg = normalizeRpgData(source.rpg);
    const speciesHpBase = finiteNumberOrNull(species?.stats?.find(entry => entry?.stat?.name === "hp")?.base_stat);
    const knownHpBase = customStats?.hp ?? speciesHpBase;
    let rpg = normalizedRpg.currentHp == null || normalizedRpg.scaleVersion >= RPG_SCALE_VERSION
        ? { ...normalizedRpg, scaleVersion: RPG_SCALE_VERSION }
        : { ...normalizedRpg };
    if (normalizedRpg.currentHp != null
        && normalizedRpg.scaleVersion < RPG_SCALE_VERSION
        && knownHpBase != null) {
        const hpBase = integerInRange(knownHpBase, 1, 255, 1);
        const speciesName = species?.species?.name || species?.name || "";
        const rawMaxHp = calculateStat(
            hpBase,
            normalizeStats(source.evs, 0, 252).hp,
            normalizeStats(source.ivs, 31, 31).hp,
            clampInteger(source.level, 1, 200, 5),
            1,
            true,
            speciesName,
        );
        const oldMaxHp = normalizedRpg.scaleVersion === 1 ? legacyScale20(rawMaxHp, true) : Math.max(1, Math.floor(rawMaxHp / 10 + 0.5));
        const newMaxHp = convertToTTRPG(rawMaxHp, true);
        const oldCurrentHp = clampInteger(normalizedRpg.currentHp, 0, oldMaxHp, oldMaxHp);
        const currentHp = oldCurrentHp <= 0
            ? 0
            : oldCurrentHp >= oldMaxHp
                ? newMaxHp
                : Math.max(1, Math.min(newMaxHp, Math.floor(oldCurrentHp * newMaxHp / oldMaxHp)));
        rpg = { ...normalizedRpg, currentHp, scaleVersion: RPG_SCALE_VERSION };
    }
    if (rpg.consumedItem && !getPokemonConsumedItem({ item: source.item, rpg })) {
        rpg = { ...rpg };
        delete rpg.consumedItem;
    }
    if (rpg.itemOrigin && !getPokemonItemOrigin({ item: source.item, rpg })) {
        rpg = { ...rpg };
        delete rpg.itemOrigin;
    }

    const editRevision = integerInRange(source.editRevision, 0, Number.MAX_SAFE_INTEGER, 0);
    return {
        id: asText(source.id) || createId("partner"),
        species,
        ...(source.semLendasEntry ? { semLendasEntry: asText(source.semLendasEntry).slice(0, 80),
            ...(["with", "without"].includes(source.semLendasMode) ? { semLendasMode: source.semLendasMode } : {}) } : {}),
        nickname: asText(source.nickname),
        ...(editRevision ? { editRevision } : {}),
        ...(source.sceneEditBase ? { sceneEditBase: normalizeSceneEditBase(source.sceneEditBase) } : {}),
        level: clampInteger(source.level, 1, 200, 5),
        item: asText(source.item).toLowerCase(),
        ability: asText(source.ability).toLowerCase(),
        nature: asText(source.nature).toLowerCase() || "hardy",
        moves: normalizeMoves(source.moves),
        ivs: normalizeStats(source.ivs, 31, 31),
        evs: normalizeStats(source.evs, 0, 252),
        canGMax: Boolean(source.canGMax),
        ...(source.canTerastallize === false ? { canTerastallize: false } : {}),
        shiny: Boolean(source.shiny),
        canDynamax: source.canDynamax == null ? Number(source.dynamaxLevel)>0 : Boolean(source.canDynamax),
        dynamaxLevel: clampInteger(source.dynamaxLevel, 0, 10, 0),
        teraType: asText(source.teraType).toLowerCase(),
        friendship: clampInteger(source.friendship, 0, 255, 70),
        gender: normalizeGender(source.gender, genderRate),
        genderRate,
        genderLocked: Boolean(source.genderLocked),
        formKey: asText(source.formKey).toLowerCase().slice(0, 120),
        formId: source.formId == null ? null : integerInRange(source.formId, 1, 20000, 1),
        customStats,
        customTypes: asArray(source.customTypes).filter(Boolean).slice(0, 2).map(value => asText(value).toLowerCase()),
        rpg
    };
};

export const compactSpecies = species => {
    if (!species || typeof species !== "object") return {};
    // Keep the catalogue fields used offline; other generations can be fetched again.
    // In particular, the full sprites catalogue can exceed localStorage quota for large PCs.
    const spriteKeys = [
        "front_default", "front_shiny", "front_female", "front_shiny_female",
        "back_default", "back_shiny", "back_female", "back_shiny_female"
    ];
    const pickSprites = (source, keys) => Object.fromEntries(keys
        .filter(key => Object.prototype.hasOwnProperty.call(source, key))
        .map(key => [key, source[key]]));
    let sprites = species.sprites;
    if (sprites && typeof sprites === "object") {
        const artwork = sprites.other?.["official-artwork"];
        const animated = sprites.versions?.["generation-v"]?.["black-white"]?.animated;
        sprites = pickSprites(sprites, spriteKeys);
        if (artwork && typeof artwork === "object") {
            sprites.other = { "official-artwork": pickSprites(artwork, ["front_default", "front_shiny"]) };
        }
        if (animated && typeof animated === "object") {
            sprites.versions = { "generation-v": { "black-white": { animated: pickSprites(animated, spriteKeys) } } };
        }
    }
    return {
        id: species.id,
        name: species.name,
        species: species.species ? {
            name: species.species.name,
            url: species.species.url
        } : undefined,
        abilities: species.abilities,
        sprites,
        stats: species.stats,
        types: species.types,
        ...(getStoredCurrentPokemonReference(species) ? { reference_current: getStoredCurrentPokemonReference(species) } : {}),
        height: species.height,
        weight: species.weight,
        gender_rate: species.gender_rate
    };
};

export const compactPokemon = pokemon => {
    const normalized = normalizePokemon(pokemon);
    const result = { ...normalized, species: compactSpecies(normalized.species) };
    if (!normalized.canDynamax && normalized.dynamaxLevel === 0) delete result.canDynamax;
    if (!normalized.editRevision) delete result.editRevision;
    return result;
};

export const normalizeTeam = input => {
    const source = input && typeof input === "object" ? input : {};
    const id = asText(source.id) || createId("box");
    const rawUpdatedAt = finiteNumberOrNull(source.updatedAt);
    return {
        id,
        shareId: asText(source.shareId) || id,
        name: asText(source.name || source.boxName).trim().slice(0, 80) || "Box",
        versionGroup: asText(source.versionGroup || source.ruleset) || "auto",
        updatedAt: rawUpdatedAt == null ? now() : integerInRange(rawUpdatedAt, 0, Number.MAX_SAFE_INTEGER, now()),
        pokemon: asArray(source.pokemon || source.partners).slice(0, 6).map(normalizePokemon)
    };
};

export const compactTeam = team => ({
    ...normalizeTeam(team),
    pokemon: asArray(team?.pokemon).slice(0, 6).map(compactPokemon)
});

export const dedupeTeams = teams => {
    const byShareId = new Map();
    asArray(teams).forEach(rawTeam => {
        const team = normalizeTeam(rawTeam);
        const current = byShareId.get(team.shareId);
        if (!current || team.updatedAt >= current.updatedAt) byShareId.set(team.shareId, team);
    });
    return [...byShareId.values()];
};

export const createTeam = (name = "Nova Box") => {
    const id = createId("box");
    return normalizeTeam({ id, shareId: id, name, updatedAt: now(), pokemon: [] });
};

export function createDexPartner(formData, { genderRate, formKey = "", formId = null, versionGroup = "auto", id } = {}) {
    const rate = getPokemonGenderRate({ pokemonName: formData.name, formKey }, genderRate);
    let gender = "N";
    if (rate === 0) gender = "M";
    else if (rate === 8) gender = "F";
    else if (rate > 0) gender = randomChance(rate, 8) ? "F" : "M";
    const learnset = getNaturalLevelUpLearnset(formData, versionGroup, 5);
    return normalizePokemon({
        id, species: { ...formData, gender_rate: rate }, level: 5, friendship: 70,
        ability: formData.abilities?.[0]?.ability?.name || "", teraType: formData.types?.[0]?.type?.name || "",
        nature: "hardy", moves: learnset.moves.map(move => move.name),
        gender, genderRate: rate, genderLocked: false, formKey, formId,
    });
}

export const removeTeamById = (teams, teamId) => {
    const source = asArray(teams);
    const index = source.findIndex(team => team.id === teamId);
    if (index < 0) return { teams: source, removed: null, index: -1 };
    return {
        teams: source.filter((_, teamIndex) => teamIndex !== index),
        removed: source[index],
        index
    };
};

export const restoreTeamAt = (teams, team, index = 0) => {
    if (!team) return asArray(teams);
    const withoutDuplicate = asArray(teams).filter(candidate => candidate.id !== team.id && candidate.shareId !== team.shareId);
    const targetIndex = integerInRange(index, 0, withoutDuplicate.length, 0);
    return [
        ...withoutDuplicate.slice(0, targetIndex),
        team,
        ...withoutDuplicate.slice(targetIndex)
    ];
};

// Manual PC edits are distinct from battle progress. A stale scene must not
// silently overwrite a newer source sheet when the player returns to it.
export const markPokemonEdited = (previous, next) => ({ ...next,
    sceneEditBase: previous?.sceneEditBase || normalizeSceneEditBase({ ...previous?.rpg, item: previous?.item }),
    editRevision: Math.min(Number.MAX_SAFE_INTEGER, integerInRange(previous?.editRevision, 0, Number.MAX_SAFE_INTEGER, 0) + 1) });

export const touchTeam = team => ({
    ...team,
    id: asText(team?.id) || createId("box"),
    shareId: asText(team?.shareId || team?.id) || createId("share"),
    updatedAt: now()
});

export const loadTeams = (options = {}) => {
    const current = readStorage(TEAM_STORAGE_KEY, null, options);
    if ([4, 5, TEAM_SCHEMA_VERSION].includes(current?.schema) && Array.isArray(current.teams)) {
        return dedupeTeams(current.teams);
    }
    const legacy = readStorage(LEGACY_TEAM_STORAGE_KEY, [], options);
    return dedupeTeams(Array.isArray(legacy) ? legacy : []);
};

export const saveTeams = (teams, options = {}) => {
    const compact = dedupeTeams(teams).map(compactTeam);
    const saved = writeStorage(TEAM_STORAGE_KEY, {
        schema: TEAM_SCHEMA_VERSION,
        savedAt: now(),
        teams: compact
    }, options);
    if (saved) removeStorage(LEGACY_TEAM_STORAGE_KEY, options);
    return saved;
};

export const loadTeamsDurable = async (options = {}) => {
    const scope = Object.prototype.hasOwnProperty.call(options, "scope") ? options.scope : getStorageScope();
    const current = await readDurableStorage(TEAM_STORAGE_KEY, null, { scope });
    if ([4, 5, TEAM_SCHEMA_VERSION].includes(current?.schema) && Array.isArray(current.teams)) return dedupeTeams(current.teams);
    const legacy = await readDurableStorage(LEGACY_TEAM_STORAGE_KEY, [], { scope });
    return dedupeTeams(Array.isArray(legacy) ? legacy : []);
};

export const saveTeamsDurable = async (teams, options = {}) => {
    const scope = Object.prototype.hasOwnProperty.call(options, "scope") ? options.scope : getStorageScope();
    const compact = dedupeTeams(teams).map(compactTeam);
    const saved = await writeDurableStorage(TEAM_STORAGE_KEY, {
        schema: TEAM_SCHEMA_VERSION, savedAt: now(), teams: compact,
    }, { scope });
    if (saved) {
        await removeDurableStorage(LEGACY_TEAM_STORAGE_KEY, { scope });
        if (compact.length) void requestPersistentStorage();
    }
    return saved;
};

export const TEAM_HYDRATION_CONCURRENCY = 4;
const hydrationQueue = [];
let activeHydrations = 0;

const drainHydrations = () => {
    while (activeHydrations < TEAM_HYDRATION_CONCURRENCY && hydrationQueue.length) {
        const task = hydrationQueue.shift();
        activeHydrations += 1;
        Promise.resolve().then(task.run).then(task.resolve, task.reject).finally(() => {
            activeHydrations -= 1;
            drainHydrations();
        });
    }
};

const hydratePokemonData = async (pokemon, { signal, experienceMode = "rpg", versionGroup = "auto" } = {}) => {
    const stored = normalizePokemon(pokemon);
    if (signal?.aborted) return stored;
    const formName = stored.species?.name;
    if (!formName) return stored;

    const data = await fetchCached(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(formName)}`);
    if (signal?.aborted) return stored;
    if (!data) return stored;
    const speciesData = data.species?.url ? await fetchCached(data.species.url) : null;
    if (signal?.aborted) return stored;
    let hydratedSpecies = data;
    if (stored.formId) {
        const appearance = await fetchCached(`https://pokeapi.co/api/v2/pokemon-form/${stored.formId}/`);
        if (signal?.aborted) return stored;
        const exactAppearance = appearance?.id === stored.formId && appearance.pokemon?.name === data.name ? appearance : null;
        // A failed optional refresh must not replace a saved appearance with
        // the resource's default portrait or type (e.g. Arceus/Silvally).
        const savedTypes = getStoredCurrentPokemonReference(stored.species)?.types || stored.species?.types;
        hydratedSpecies = applyRecordAppearance(data, exactAppearance || {
            pokemon: { name: data.name }, sprites: stored.species?.sprites,
            ...(savedTypes?.length ? { types: savedTypes } : {}),
        });
    }
    const genderRate = getPokemonGenderRate({ ...stored, species: hydratedSpecies }, finiteNumberOrNull(speciesData?.gender_rate) ?? stored.genderRate);
    const enriched = getPokemonReferenceForMode({
        ...hydratedSpecies,
        gender_rate: genderRate
    }, versionGroup, { experienceMode });
    return normalizePokemon({
        ...stored,
        species: enriched,
        genderRate
    });
};

// Every Box shares this queue, including simultaneous hydrateTeam calls. The
// stored partner stays usable while its optional catalogue details refresh.
export const hydratePokemon = (pokemon, options = {}) => new Promise((resolve, reject) => {
    const { signal } = options;
    if (signal?.aborted) { resolve(normalizePokemon(pokemon)); return; }
    const complete = callback => value => { signal?.removeEventListener("abort", abort); callback(value); };
    const task = { run: () => hydratePokemonData(pokemon, options), resolve: complete(resolve), reject: complete(reject) };
    const abort = () => {
        const index = hydrationQueue.indexOf(task);
        if (index >= 0) { hydrationQueue.splice(index, 1); task.resolve(normalizePokemon(pokemon)); }
    };
    signal?.addEventListener("abort", abort, { once: true });
    hydrationQueue.push(task);
    drainHydrations();
});

export const hydrateTeam = async (team, options = {}) => {
    const normalized = normalizeTeam(team);
    const hydrationOptions = { ...options, versionGroup: options.versionGroup ?? normalized.versionGroup };
    const pokemon = await Promise.all(normalized.pokemon.map(pokemon => hydratePokemon(pokemon, hydrationOptions)));
    return { ...normalized, pokemon };
};

export const hydrateTeams = async (teams, options = {}) => Promise.all(asArray(teams).map(team => hydrateTeam(team, options)));

export const mergeHydratedTeams = (currentTeams, hydratedTeams) => {
    const hydratedByIdentity = new Map();
    asArray(hydratedTeams).forEach(team => {
        hydratedByIdentity.set(team.id, team);
        hydratedByIdentity.set(team.shareId, team);
    });
    return asArray(currentTeams).map(currentTeam => {
        const hydrated = hydratedByIdentity.get(currentTeam.id) || hydratedByIdentity.get(currentTeam.shareId);
        if (!hydrated) return currentTeam;
        return {
            ...currentTeam,
            pokemon: asArray(currentTeam.pokemon).map(partner => {
                const hydratedPartner = hydrated.pokemon?.find(candidate => candidate.id === partner.id);
                // A pending catalogue request belongs to this partner and this form only.
                // Deleting, replacing or transforming a partner must not revive stale data.
                if (!hydratedPartner?.species?.name || hydratedPartner.species.name !== partner.species?.name) return partner;
                if ((hydratedPartner.formId || null) !== (partner.formId || null) || (hydratedPartner.formKey || "") !== (partner.formKey || "")) return partner;
                const enriched = {
                    ...partner,
                    species: hydratedPartner.species,
                    genderRate: hydratedPartner.genderRate
                };
                // Apply a deferred scale migration to the current edits, never
                // copy the RPG state captured by an older catalogue request.
                const normalized = normalizePokemon(enriched);
                return {
                    ...enriched,
                    ...(getFixedFormGender(enriched) ? { species: normalized.species, gender: normalized.gender, genderRate: normalized.genderRate } : {}),
                    rpg: normalized.rpg
                };
            })
        };
    });
};

export const mergeImportedTeam = (existingTeams, incomingTeam) => {
    const incoming = normalizeTeam(incomingTeam);
    const existing = dedupeTeams(existingTeams);
    const index = existing.findIndex(team => team.shareId === incoming.shareId);
    if (index === -1) {
        return { teams: [...existing, incoming], team: incoming, status: "added" };
    }
    const current = existing[index];
    if (incoming.updatedAt <= current.updatedAt) {
        return { teams: existing, team: current, status: "ignored" };
    }
    // An imported snapshot is a new source sheet even when automatic progress
    // on the other device left its edit counter unchanged. Require the scene
    // to acknowledge it before any old token can write progress back.
    const replacement = { ...incoming, id: current.id, pokemon: incoming.pokemon.map(partner => {
        const previous = current.pokemon.find(candidate => candidate.id === partner.id);
        if (!previous) return partner;
        const revision = Math.max(previous.editRevision || 0, partner.editRevision || 0);
        const imported = { ...partner, editRevision: revision === Number.MAX_SAFE_INTEGER ? 0 : revision + 1 };
        delete imported.sceneEditBase; // The explicit import supplies the whole sheet.
        return imported;
    }) };
    const merged = [...existing];
    merged[index] = replacement;
    return { teams: merged, team: replacement, status: "replaced" };
};

export const insertImportedPokemon = (existingTeams, targetTeamId, incomingPokemon) => {
    const existing = dedupeTeams(existingTeams);
    const targetIndex = existing.findIndex(team => team.id === targetTeamId);
    if (targetIndex < 0) {
        return {
            teams: existing,
            team: null,
            added: [],
            rejected: asArray(incomingPokemon).map(normalizePokemon),
            status: "missing-target",
        };
    }

    const target = existing[targetIndex];
    const freeSlots = Math.max(0, 6 - target.pokemon.length);
    const candidates = asArray(incomingPokemon).map(partner => normalizePokemon({
        ...partner,
        id: createId("partner"),
    }));
    const added = candidates.slice(0, freeSlots);
    const rejected = candidates.slice(freeSlots);
    if (!added.length) {
        return { teams: existing, team: target, added, rejected, status: "full" };
    }

    const updated = touchTeam({
        ...target,
        pokemon: [...target.pokemon, ...added],
    });
    const teams = [...existing];
    teams[targetIndex] = updated;
    return {
        teams,
        team: updated,
        added,
        rejected,
        status: rejected.length ? "partial" : "added",
    };
};
