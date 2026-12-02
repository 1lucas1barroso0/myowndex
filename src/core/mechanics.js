import { applyChampionsLearnsetPatch, applyChampionsFormAbility } from './championsPatch.js';
import { formatEnglishName } from "./names.js";
import { canWriteRegenerableCache, jsonByteSize } from "./storageBudget.js";
import {
    clampFinite,
    finiteNumberOrNull,
    integerInRange,
    MAX_SAFE_GAME_INTEGER,
    roundRpgScaledValue,
    safeDivide,
} from "./math.js";

export const apiCache = new Map();
export const API_CACHE_LIMIT = 256;
export const API_MEMORY_CACHE_BYTES = 4 * 1024 * 1024;
export const API_DISK_CACHE_BYTES = 8 * 1024 * 1024;
export const API_CACHE_ENTRY_BYTES = 1024 * 1024;
const memoryWeights = new Map();
let memoryBytes = 0;

const apiRequests = new Map();
const apiFailures = new Map();
const API_CACHE_NAME = "myowndex-api-v5";
const DEFAULT_CACHE_AGE = 6 * 60 * 60 * 1000;
const DEFAULT_TIMEOUT = 12000;
const FAILURE_COOLDOWN = 15 * 1000;
const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const canUseCacheStorage = () => typeof window !== "undefined" && typeof window.caches !== "undefined";
let cacheGeneration = 0;
let persistentCacheQueue = Promise.resolve();
let persistentSequence = 0;
let lastPersistentTouch = null;

const rememberMemory = (key, entry, bytes = jsonByteSize(entry.data)) => {
    memoryBytes -= memoryWeights.get(key)?.bytes || 0;
    memoryWeights.delete(key);
    apiCache.delete(key);
    if (bytes > API_CACHE_ENTRY_BYTES) return;
    apiCache.set(key, entry);
    memoryWeights.set(key, { bytes, entry });
    memoryBytes += bytes;
    while (apiCache.size > API_CACHE_LIMIT || memoryBytes > API_MEMORY_CACHE_BYTES) {
        const oldest = apiCache.keys().next().value;
        memoryBytes -= memoryWeights.get(oldest)?.bytes || 0;
        memoryWeights.delete(oldest);
        apiCache.delete(oldest);
    }
};

const touchMemory = (key, entry) => {
    // A cache hit only changes recency. Its snapshot was already measured when
    // inserted; serializing a full learnset again blocks repeated UI reads.
    if (memoryWeights.get(key)?.entry !== entry) { rememberMemory(key, entry); return; }
    apiCache.delete(key);
    apiCache.set(key, entry);
};

const serializeApiData = data => {
    try {
        const text = JSON.stringify(data);
        return typeof text === "string" ? { text, bytes: new TextEncoder().encode(text).byteLength }
            : { text: null, bytes: Infinity };
    } catch { return { text: null, bytes: Infinity }; }
};

// Only the public catalogue belongs in this optional, regenerable disk cache.
// Room sessions, credentials and Boxes retain their separate storage policies.
const isCatalogueUrl = url => {
    try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" && parsed.hostname === "pokeapi.co"
            && parsed.pathname.startsWith("/api/v2/") && !parsed.username && !parsed.password;
    } catch { return false; }
};

const queuePersistentCache = (operation, generation = cacheGeneration) => {
    persistentSequence += 1;
    const task = persistentCacheQueue.then(async () => {
        if (generation !== cacheGeneration || !canUseCacheStorage()) return;
        await operation(await window.caches.open(API_CACHE_NAME));
    }).catch(() => {
        // Storage denial or a full disk never interrupts a catalogue request.
    });
    persistentCacheQueue = task;
    return task;
};

const trimPersistentCache = async cache => {
    const keys = await cache.keys();
    const weights = await Promise.all(keys.map(async key => {
        const response = await cache.match(key);
        const weight = Number(response?.headers.get("x-myowndex-bytes"));
        return Number.isFinite(weight) && weight > 0 ? weight : API_CACHE_ENTRY_BYTES;
    }));
    let bytes = weights.reduce((total, size) => total + size, 0);
    let count = keys.length;
    for (let index = 0; index < keys.length && (count > API_CACHE_LIMIT || bytes > API_DISK_CACHE_BYTES); index++) {
        await cache.delete(keys[index]);
        bytes -= weights[index];
        count -= 1;
    }
};

const touchPersistentCache = (url, generation) => {
    if (!canUseCacheStorage() || !isCatalogueUrl(url)) return Promise.resolve();
    // Merge only adjacent reads of the same URL while their touch is pending.
    // A different read, write or clear breaks the batch and keeps exact LRU order.
    if (lastPersistentTouch?.url === url && lastPersistentTouch.generation === generation
        && lastPersistentTouch.sequence === persistentSequence) return lastPersistentTouch.task;
    const task = queuePersistentCache(async cache => {
        // Read again inside the queue so a touch cannot restore an older response
        // over a refresh that completed while the original read was in flight.
        const response = await cache.match(url);
        if (!response) return;
        await cache.delete(url);
        await cache.put(url, response);
        await trimPersistentCache(cache);
    }, generation);
    const touch = { url, generation, sequence: persistentSequence, task };
    lastPersistentTouch = touch;
    void task.then(() => { if (lastPersistentTouch === touch) lastPersistentTouch = null; });
    return task;
};

const readPersistentApiCache = async (url) => {
    if (!canUseCacheStorage() || !isCatalogueUrl(url)) return null;
    try {
        await persistentCacheQueue;
        const response = await (await window.caches.open(API_CACHE_NAME)).match(url);
        if (!response) return null;
        return {
            data: await response.json(),
            cachedAt: integerInRange(response.headers.get("x-myowndex-cached-at"), 0, MAX_SAFE_GAME_INTEGER, 0)
        };
    } catch {
        return null;
    }
};

const writePersistentApiCache = (url, serialized, generation, cachedAt) => {
    if (!canUseCacheStorage() || !isCatalogueUrl(url) || serialized.text == null) return Promise.resolve();
    const { bytes, text } = serialized;
    if (bytes > API_CACHE_ENTRY_BYTES) return Promise.resolve();
    return queuePersistentCache(async cache => {
        if (!await canWriteRegenerableCache(bytes)) return;
        await cache.put(url, new Response(text, {
            headers: {
                "content-type": "application/json; charset=utf-8",
                "x-myowndex-cached-at": String(cachedAt),
                "x-myowndex-bytes": String(bytes)
            }
        }));
        await trimPersistentCache(cache);
    }, generation);
};

const retryDelay = (response, attempt) => {
    const retryAfter = finiteNumberOrNull(response?.headers?.get?.("retry-after"));
    if (retryAfter != null && retryAfter >= 0) return Math.min(3000, retryAfter * 1000);
    return Math.min(2000, 250 * (2 ** attempt));
};

export const fetchJsonWithRetry = async (url, timeoutMs = DEFAULT_TIMEOUT) => {
    let lastError = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), timeoutMs);
        let response = null;
        try {
            response = await fetch(url, {
                signal: controller.signal,
                headers: { Accept: "application/json" }
            });
            if (!response.ok) {
                const error = new Error(`API ${response.status}`);
                error.retryable = response.status === 408 || response.status === 429 || response.status >= 500;
                throw error;
            }
            return await response.json();
        } catch (error) {
            lastError = error;
            const retryable = error?.name === "AbortError" || error?.retryable || error instanceof TypeError;
            if (!retryable || attempt === 2) break;
            await wait(retryDelay(response, attempt));
        } finally {
            clearTimeout(timeout);
        }
    }
    throw lastError || new Error("API unavailable");
};

const fetchCachedRaw = async (url, options = {}) => {
    if (!url) return null;
    const {
        maxAgeMs = DEFAULT_CACHE_AGE,
        timeoutMs = DEFAULT_TIMEOUT,
        forceRefresh = false
    } = options;
    const key = String(url);
    const now = Date.now();
    const memory = apiCache.get(key);
    const generation = cacheGeneration;
    if (!forceRefresh && memory && now - memory.cachedAt <= maxAgeMs) {
        touchMemory(key, memory);
        void touchPersistentCache(key, generation);
        return memory.data;
    }
    if (apiRequests.has(key)) return apiRequests.get(key);

    const request = (async () => {
        const persisted = await readPersistentApiCache(key);
        const stale = memory || persisted;
        if (!forceRefresh && persisted && now - persisted.cachedAt <= maxAgeMs) {
            if (generation === cacheGeneration) {
                rememberMemory(key, persisted);
                void touchPersistentCache(key, generation);
            }
            return persisted.data;
        }
        const failedAt = apiFailures.get(key) || 0;
        if (!forceRefresh && Date.now() - failedAt < FAILURE_COOLDOWN) return stale?.data ?? null;
        apiFailures.delete(key);
        try {
            const data = await fetchJsonWithRetry(key, timeoutMs);
            const entry = { data, cachedAt: Date.now() };
            if (generation === cacheGeneration) {
                const serialized = serializeApiData(data);
                rememberMemory(key, entry, serialized.bytes);
                apiFailures.delete(key);
                if (data != null) void writePersistentApiCache(key, serialized, generation, entry.cachedAt);
            }
            return data;
        } catch {
            if (generation === cacheGeneration) {
                apiFailures.delete(key);
                apiFailures.set(key, Date.now());
                while (apiFailures.size > API_CACHE_LIMIT) apiFailures.delete(apiFailures.keys().next().value);
            }
            if (stale?.data != null) {
                if (generation === cacheGeneration) rememberMemory(key, stale);
                return stale.data;
            }
            return null;
        }
    })();

    apiRequests.set(key, request);
    try {
        return await request;
    } finally {
        // A clear may have started a newer request for this same URL.
        if (apiRequests.get(key) === request) apiRequests.delete(key);
    }
};

export const fetchCached = async (url, options = {}) => applyChampionsFormAbility(applyChampionsLearnsetPatch(await fetchCachedRaw(url, options)));

export const clearApiCache = async () => {
    cacheGeneration += 1;
    persistentSequence += 1;
    lastPersistentTouch = null;
    apiCache.clear();
    memoryWeights.clear();
    memoryBytes = 0;
    apiRequests.clear();
    apiFailures.clear();
    // Serialize deletion with older writes so they cannot recreate the cache
    // after clearing. In-flight callers still receive their own response.
    const task = persistentCacheQueue.then(async () => {
        if (canUseCacheStorage()) await window.caches.delete(API_CACHE_NAME);
    }).catch(() => {});
    persistentCacheQueue = task;
    await task;
};

export const RPG_SCALE_DIVISOR = 10;
export const RPG_HP_DIVISOR = 8;

export const convertToTTRPG = (value, isHp = false) => {
    const numericValue = finiteNumberOrNull(value);
    if (numericValue == null || numericValue <= 0) return isHp ? 1 : 0;
    return roundRpgScaledValue(safeDivide(numericValue, isHp ? RPG_HP_DIVISOR : RPG_SCALE_DIVISOR), {
        minimumWhenPositive: isHp ? 1 : 0,
        halfUp: isHp,
    });
};

export const calculateStat = (base, ev, iv, level, natureMulti, isHp, speciesName) => {
    if (isHp && speciesName?.toLowerCase() === "shedinja") return 1;
    const b = integerInRange(base, 1, 255, 1);
    const e = integerInRange(ev, 0, 252, 0);
    const i = integerInRange(iv, 0, 31, 0);
    const l = integerInRange(level, 1, 200, 1);
    const nature = clampFinite(natureMulti, 0.9, 1.1, 1);
    if (isHp) return Math.floor(((2 * b + i + Math.floor(e / 4)) * l) / 100) + l + 10;
    return Math.floor((Math.floor(((2 * b + i + Math.floor(e / 4)) * l) / 100) + 5) * nature);
};

export const formatName = formatEnglishName;
const PT_BR_NUMBER_FORMAT = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
export const formatNumberPtBr = value => {
    const numericValue = finiteNumberOrNull(value);
    return numericValue == null ? "—" : PT_BR_NUMBER_FORMAT.format(numericValue);
};
export const preferredLocalizedEntry = entries => {
    const source = Array.isArray(entries) ? entries : [];
    for (const language of ["pt-br", "pt", "en"]) {
        const entry = source.find(candidate => String(candidate?.language?.name || "").toLowerCase() === language);
        if (entry) return entry;
    }
    return source[0] || null;
};
export const extractId = url => url ? String(url).split("/").filter(Boolean).pop() : "0";

export const VERSION_GROUPS = [
    { value: "auto", label: "Mais recente disponível" },
    { value: "champions", label: "Pokémon Champions" },
    { value: "mega-dimension", label: "Legends: Z-A — Mega Dimension" },
    { value: "legends-za", label: "Pokémon Legends: Z-A" },
    { value: "the-indigo-disk", label: "Scarlet/Violet — The Indigo Disk" },
    { value: "the-teal-mask", label: "Scarlet/Violet — The Teal Mask" },
    { value: "scarlet-violet", label: "Pokémon Scarlet/Violet" },
    { value: "legends-arceus", label: "Pokémon Legends: Arceus" },
    { value: "brilliant-diamond-shining-pearl", label: "Brilliant Diamond/Shining Pearl" },
    { value: "the-crown-tundra", label: "Sword/Shield — The Crown Tundra" },
    { value: "the-isle-of-armor", label: "Sword/Shield — The Isle of Armor" },
    { value: "sword-shield", label: "Pokémon Sword/Shield" },
    { value: "lets-go-pikachu-lets-go-eevee", label: "Let's Go, Pikachu!/Eevee!" },
    { value: "ultra-sun-ultra-moon", label: "Pokémon Ultra Sun/Ultra Moon" },
    { value: "sun-moon", label: "Pokémon Sun/Moon" },
    { value: "omega-ruby-alpha-sapphire", label: "Omega Ruby/Alpha Sapphire" },
    { value: "x-y", label: "Pokémon X/Y" },
    { value: "black-2-white-2", label: "Pokémon Black 2/White 2" },
    { value: "black-white", label: "Pokémon Black/White" },
    { value: "heartgold-soulsilver", label: "Pokémon HeartGold/SoulSilver" },
    { value: "platinum", label: "Pokémon Platinum" },
    { value: "diamond-pearl", label: "Pokémon Diamond/Pearl" },
    { value: "xd", label: "Pokémon XD: Gale of Darkness" },
    { value: "emerald", label: "Pokémon Emerald" },
    { value: "firered-leafgreen", label: "Pokémon FireRed/LeafGreen" },
    { value: "colosseum", label: "Pokémon Colosseum" },
    { value: "ruby-sapphire", label: "Pokémon Ruby/Sapphire" },
    { value: "crystal", label: "Pokémon Crystal" },
    { value: "gold-silver", label: "Pokémon Gold/Silver" },
    { value: "yellow", label: "Pokémon Yellow" },
    { value: "red-blue", label: "Pokémon Red/Blue" },
    { value: "blue-japan", label: "Pokémon Blue (Japan)" },
    { value: "red-green-japan", label: "Pokémon Red/Green (Japan)" }
];

export const VERSION_PRIORITY = VERSION_GROUPS.map(group => group.value).filter(value => value !== "auto");
export const VERSION_LABELS = Object.fromEntries(VERSION_GROUPS.map(group => [group.value, group.label]));

const detailOrder = detail => {
    const method = detail?.move_learn_method?.name;
    const level = integerInRange(detail?.level_learned_at, 0, 200, 0);
    if (method === "level-up") return { method: 1, level };
    if (method === "machine") return { method: 2, level: 0 };
    if (method === "tutor") return { method: 3, level: 0 };
    if (method === "egg") return { method: 4, level: 0 };
    return { method: 5, level: 0 };
};

export const getLatestVersionGroup = (moves, preferredVersion = "auto") => {
    if (!Array.isArray(moves) || moves.length === 0) return null;
    const observed = new Map();
    moves.forEach(entry => entry?.version_group_details?.forEach(detail => {
        const name = detail?.version_group?.name;
        if (!name) return;
        const id = integerInRange(extractId(detail.version_group?.url), 0, MAX_SAFE_GAME_INTEGER, 0);
        observed.set(name, Math.max(id, observed.get(name) || 0));
    }));
    if (preferredVersion && preferredVersion !== "auto") return observed.has(preferredVersion) ? preferredVersion : null;
    for (const version of VERSION_PRIORITY) if (observed.has(version)) return version;
    return [...observed.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
};

export const filterMovesByLatestVersion = (moves, preferredVersion = "auto") => {
    if (!Array.isArray(moves) || moves.length === 0) return [];
    const versionGroup = getLatestVersionGroup(moves, preferredVersion);
    if (!versionGroup) return [];
    const unique = new Map();
    moves.forEach(entry => {
        const details = (entry?.version_group_details || [])
            .filter(detail => detail?.version_group?.name === versionGroup)
            .sort((a, b) => {
                const first = detailOrder(a);
                const second = detailOrder(b);
                return first.method - second.method || first.level - second.level;
            });
        const name = entry?.move?.name;
        if (!name || details.length === 0) return;
        unique.set(name, {
            move: entry.move,
            latest_detail: details[0],
            latest_details: details,
            version_group: versionGroup
        });
    });
    return [...unique.values()].sort((a, b) => {
        const first = detailOrder(a.latest_detail);
        const second = detailOrder(b.latest_detail);
        return first.method - second.method || first.level - second.level || (a.move?.name || "").localeCompare(b.move?.name || "");
    });
};

export const dedupeByNameLatest = entries => {
    const unique = new Map();
    (Array.isArray(entries) ? entries : []).forEach(entry => {
        if (entry?.name) unique.set(entry.name, entry);
    });
    return [...unique.values()].sort((a, b) => a.name.localeCompare(b.name));
};

export const STAT_MAP = { hp: "HP", attack: "Ataque", defense: "Defesa", "special-attack": "Atq. Esp.", "special-defense": "Def. Esp.", speed: "Velocidade" };
export const NATURES = {
    hardy: {up: null, down: null}, lonely: {up: "attack", down: "defense"}, brave: {up: "attack", down: "speed"}, adamant: {up: "attack", down: "special-attack"}, naughty: {up: "attack", down: "special-defense"},
    bold: {up: "defense", down: "attack"}, docile: {up: null, down: null}, relaxed: {up: "defense", down: "speed"}, impish: {up: "defense", down: "special-attack"}, lax: {up: "defense", down: "special-defense"},
    timid: {up: "speed", down: "attack"}, hasty: {up: "speed", down: "defense"}, serious: {up: null, down: null}, jolly: {up: "speed", down: "special-attack"}, naive: {up: "speed", down: "special-defense"},
    modest: {up: "special-attack", down: "attack"}, mild: {up: "special-attack", down: "defense"}, quiet: {up: "special-attack", down: "speed"}, bashful: {up: null, down: null}, rash: {up: "special-attack", down: "special-defense"},
    calm: {up: "special-defense", down: "attack"}, gentle: {up: "special-defense", down: "defense"}, sassy: {up: "special-defense", down: "speed"}, careful: {up: "special-defense", down: "special-attack"}, quirky: {up: null, down: null}
};
export const TYPES = ["normal", "fire", "water", "electric", "grass", "ice", "fighting", "poison", "ground", "flying", "psychic", "bug", "rock", "ghost", "dragon", "dark", "steel", "fairy", "stellar"];
export const TYPE_LABELS = {
    normal: "Normal", fire: "Fire", water: "Water", electric: "Electric", grass: "Grass", ice: "Ice",
    fighting: "Fighting", poison: "Poison", ground: "Ground", flying: "Flying", psychic: "Psychic",
    bug: "Bug", rock: "Rock", ghost: "Ghost", dragon: "Dragon", dark: "Dark", steel: "Steel",
    fairy: "Fairy", stellar: "Stellar"
};
export const DAMAGE_CLASS_LABELS = { physical: "Físico", special: "Especial", status: "Status" };
export const formatType = type => TYPE_LABELS[type] || formatName(type);
export const formatDamageClass = damageClass => DAMAGE_CLASS_LABELS[damageClass] || formatName(damageClass);
// As cores dos tipos usam somente os pigmentos presentes no ícone do MyOwnDex.
// A diferença entre tipos continua clara por cor, nome e posição — nunca só pela cor.
export const TYPE_COLORS = {
    normal: "#CBD5E1", fire: "#B91C1C", water: "#0EA5E9", electric: "#FDE047",
    grass: "#4ADE80", ice: "#67E8F9", fighting: "#7F1D1D", poison: "#FB7185",
    ground: "#FDE047", flying: "#38BDF8", psychic: "#FB7185", bug: "#4ADE80",
    rock: "#991B1B", ghost: "#075985", dragon: "#0E7490", dark: "#0F172A",
    steel: "#CBD5E1", fairy: "#FB7185", stellar: "#67E8F9",
};
export const TYPE_TEXT_COLORS = {
    normal: "#0F172A", fire: "#F0FDFF", water: "#0F172A", electric: "#0F172A",
    grass: "#0F172A", ice: "#0F172A", fighting: "#F0FDFF", poison: "#0F172A",
    ground: "#0F172A", flying: "#0F172A", psychic: "#0F172A", bug: "#0F172A",
    rock: "#F0FDFF", ghost: "#F0FDFF", dragon: "#F0FDFF", dark: "#67E8F9",
    steel: "#0F172A", fairy: "#0F172A", stellar: "#0F172A",
};
export const MATCHUPS = {
    normal: { fighting: 2, ghost: 0 }, fire: { water: 2, ground: 2, rock: 2, fire: .5, grass: .5, ice: .5, bug: .5, steel: .5, fairy: .5 },
    water: { electric: 2, grass: 2, fire: .5, water: .5, ice: .5, steel: .5 }, electric: { ground: 2, electric: .5, flying: .5, steel: .5 },
    grass: { fire: 2, ice: 2, poison: 2, flying: 2, bug: 2, water: .5, electric: .5, grass: .5, ground: .5 }, ice: { fire: 2, fighting: 2, rock: 2, steel: 2, ice: .5 },
    fighting: { flying: 2, psychic: 2, fairy: 2, bug: .5, rock: .5, dark: .5 }, poison: { ground: 2, psychic: 2, grass: .5, fighting: .5, poison: .5, bug: .5, fairy: .5 },
    ground: { water: 2, grass: 2, ice: 2, poison: .5, rock: .5, electric: 0 }, flying: { electric: 2, ice: 2, rock: 2, grass: .5, fighting: .5, bug: .5, ground: 0 },
    psychic: { bug: 2, ghost: 2, dark: 2, fighting: .5, psychic: .5 }, bug: { fire: 2, flying: 2, rock: 2, grass: .5, fighting: .5, ground: .5 },
    rock: { water: 2, grass: 2, fighting: 2, ground: 2, steel: 2, normal: .5, fire: .5, poison: .5, flying: .5 }, ghost: { ghost: 2, dark: 2, poison: .5, bug: .5, normal: 0, fighting: 0 },
    dragon: { ice: 2, dragon: 2, fairy: 2, fire: .5, water: .5, electric: .5, grass: .5 }, dark: { fighting: 2, bug: 2, fairy: 2, ghost: .5, dark: .5, psychic: 0 },
    steel: { fire: 2, fighting: 2, ground: 2, normal: .5, grass: .5, ice: .5, flying: .5, psychic: .5, bug: .5, rock: .5, dragon: .5, steel: .5, fairy: .5, poison: 0 },
    fairy: { poison: 2, steel: 2, fighting: .5, bug: .5, dark: .5, dragon: 0 }
};
export const calculateDefenses = typesArr => {
    const defenses = Object.fromEntries(TYPES.map(type => [type, 1]));
    (Array.isArray(typesArr) ? typesArr : []).forEach(typeEntry => {
        const defenderType = typeEntry?.type?.name;
        if (!defenderType || !MATCHUPS[defenderType]) return;
        Object.entries(MATCHUPS[defenderType]).forEach(([attackerType, multiplier]) => {
            defenses[attackerType] *= multiplier;
        });
    });
    return defenses;
};
