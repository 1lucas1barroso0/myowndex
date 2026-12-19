import { rollDie, secureRandomId } from "./random.js";
import { getFumbleSuggestion, rollAttributeTest, rollPercentTest, attributeTestSucceeds } from "./rpgRules.js";
import { normalizeRollHistory, normalizeRollRecord } from "./rollHistory.js";
import { getScopedBrowserStorage, getStorageScope, readDurableStorage, readStorage, writeDurableStorage, writeStorage } from "./storage.js";

export const LOCAL_ROLL_PREFIX = "myowndex_local_roll_v2:";
export const LOCAL_ROLL_LIMIT = 100;
export const LOCAL_ROLL_HISTORY_KEY = "myowndex_local_roll_history_v3";
export const LOCAL_ROLL_MODES = { normal: "Normal", advantage: "Vantagem", disadvantage: "Desvantagem" };
export const LOCAL_DICE_SIDES = [4, 6, 8, 10, 12, 20, 100];
const localContext = value => value === "aventura" ? "aventura" : value === "guia" ? "guia" : "central";
const integer = (value, min, max, name) => {
    if (!["number", "string"].includes(typeof value) || String(value).trim() === "" || !Number.isInteger(Number(value)) || Number(value) < min || Number(value) > max) throw new RangeError(`${name}: use um número inteiro entre ${min} e ${max}.`);
    return Number(value);
};
export function localRollSpec(input = {}) {
    const kind = input.kind || "attribute";
    if (!["attribute", "percent", "free"].includes(kind)) throw new RangeError("Escolha um tipo de rolagem válido.");
    const mode = input.mode || "normal";
    if (!Object.hasOwn(LOCAL_ROLL_MODES, mode)) throw new RangeError("Escolha um modo de rolagem válido.");
    const common = { kind, mode: kind === "free" ? "normal" : mode, label: String(input.label || "").trim().slice(0, 80) };
    if (kind === "percent") return { ...common, chance: integer(input.chance ?? 50, 0, 100, "Chance") };
    if (kind === "free") {
        const sides = integer(input.sides ?? 6, 4, 100, "Faces");
        if (!LOCAL_DICE_SIDES.includes(sides)) throw new RangeError("Escolha d4, d6, d8, d10, d12, d20 ou d100.");
        return { ...common, sides, quantity: integer(input.quantity ?? 1, 1, 20, "Quantidade"), modifier: integer(input.modifier ?? 0, -99999, 99999, "Modificador") };
    }
    return { ...common, attribute: integer(input.attribute ?? 0, -99999, 99999, "Modificador"), opposition: input.opposition === "" || input.opposition == null ? null : integer(input.opposition, -99999, 99999, "Dificuldade") };
}
export function localRollOdds(input) {
    const spec = localRollSpec(input);
    if (spec.kind === "free") return { minimum: spec.quantity + spec.modifier, maximum: spec.quantity * spec.sides + spec.modifier };
    if (spec.kind === "percent") {
        const p = spec.chance / 100;
        return { success: spec.mode === "advantage" ? 1 - (1-p)**2 : spec.mode === "disadvantage" ? p*p : p };
    }
    let outcomes = 0, successes = 0, criticals = 0, fumbles = 0;
    for (let a=1; a<=6; a++) for (let b=1; b<=6; b++) for (let c=1; c<=(spec.mode === "normal" ? 1 : 6); c++) {
        const values = spec.mode === "normal" ? [a,b] : [a,b,c].sort((x,y)=>x-y);
        const kept = spec.mode === "advantage" ? values.slice(-2) : values.slice(0,2);
        outcomes++;
        if (attributeTestSucceeds(kept[0]+kept[1]+spec.attribute,spec.opposition,kept.every(v=>v===6))) successes++;
        if (kept.every(v=>v===6)) criticals++;
        if (kept.every(v=>v===1)) fumbles++;
    }
    return { success: spec.opposition === null ? null : successes/outcomes, critical: criticals/outcomes, fumble: fumbles/outcomes };
}
export function performLocalRoll(input, options = {}) {
    const spec = localRollSpec(input);
    // Validate before consuming entropy. The immutable receipt is complete before
    // persistence or animation; neither can reroll an outcome.
    const id = options.id ?? secureRandomId("local-roll");
    const createdAt = options.createdAt ?? Date.now();
    const random = options.random;
    let result;
    if (spec.kind === "attribute") {
        const test = rollAttributeTest({ ...spec, random });
        result = { values: test.dice, kept: test.kept, total: test.total, success: test.success, critical: test.critical, fumble: test.fumble, margin: test.margin, criticalRule: 2 };
        if (test.fumble) result.suggestion = getFumbleSuggestion(random);
    } else if (spec.kind === "percent") {
        const test = rollPercentTest({ ...spec, random });
        result = { values: test.rolls, kept: [test.result], total: test.result, success: test.success };
    } else {
        const values = Array.from({length:spec.quantity},()=>rollDie(spec.sides, random));
        result = { values, kept: [...values], total: values.reduce((a,b)=>a+b,0)+spec.modifier, success:null };
    }
    return Object.freeze({ version:2, id, createdAt, context:localContext(options.context), spec:Object.freeze(spec), ...result, values:Object.freeze(result.values), kept:Object.freeze(result.kept) });
}
const sortRecords = (a,b) => b.createdAt-a.createdAt || b.id.localeCompare(a.id);
export function mergeLocalRolls(...histories) {
    const unique = new Map();
    for (const entry of histories.flat()) if (entry?.id && !unique.has(entry.id)) unique.set(entry.id, entry);
    return [...unique.values()].sort(sortRecords).slice(0,LOCAL_ROLL_LIMIT);
}
export function normalizeLocalRollReceipt(value) {
    try {
        if (["__proto__","constructor","prototype"].includes(value?.id)) return null;
        if (value?.legacy === true) {
            const record=normalizeRollRecord(value);
            if(!record)return null;
            return { ...record, version:1, legacy:true, createdAt:Math.min(record.createdAt,8640000000000000),total:record.result,
                spec:{kind:record.kind,mode:record.mode,label:record.label},context:localContext(record.context) };
        }
        if (value?.version === 3) {
            if (typeof value.id !== "string" || !/^[a-zA-Z0-9_-]{1,120}$/.test(value.id) || !Number.isSafeInteger(value.createdAt) || value.createdAt < 0 || value.createdAt > 8640000000000000 || value.spec?.kind !== "pokemon" || !["combat","capture","trainer-item","initiative","advance-turn","opposed"].includes(value.spec.action)) return null;
            const groups = Array.isArray(value.groups) ? value.groups.slice(0,120).map(group => ({ label:String(group?.label || "Dados").slice(0,80), values:Array.isArray(group?.values) ? group.values.slice(0,66).filter(v=>Number.isInteger(v) && v>=1 && v<=100) : [] })) : [];
            return Object.freeze({ version:3, id:value.id, createdAt:value.createdAt, context:localContext(value.context),
                spec:Object.freeze({ kind:"pokemon", action:value.spec.action, mode:Object.hasOwn(LOCAL_ROLL_MODES,value.spec.mode) ? value.spec.mode : "normal", label:String(value.spec.label || "Jogada Pokémon").slice(0,80) }),
                detail:String(value.detail || "").slice(0,1200), groups:Object.freeze(groups), values:Object.freeze(groups.flatMap(group=>group.values)), kept:Object.freeze([]),
                success:typeof value.success === "boolean" ? value.success : null, critical:value.critical === true, fumble:value.fumble === true,
            });
        }
        if (!value || value.version !== 2 || typeof value.id !== "string" || !/^[a-zA-Z0-9_-]{1,120}$/.test(value.id) || !Number.isSafeInteger(value.createdAt) || value.createdAt < 0 || value.createdAt > 8640000000000000 || !value.spec) return null;
        const spec = localRollSpec(value.spec);
        const sides = spec.kind === "attribute" ? 6 : spec.kind === "percent" ? 100 : spec.sides;
        const count = spec.kind === "attribute" ? spec.mode === "normal" ? 2 : 3 : spec.kind === "percent" ? spec.mode === "normal" ? 1 : 2 : spec.quantity;
        if (!Array.isArray(value.values) || value.values.length !== count || !value.values.every(v=>Number.isInteger(v) && v>=1 && v<=sides)) return null;
        const ordered = [...value.values].sort((a,b)=>a-b);
        const kept = spec.kind === "attribute" ? spec.mode === "advantage" ? ordered.slice(-2) : spec.mode === "disadvantage" ? ordered.slice(0,2) : value.values : spec.kind === "percent" ? [spec.mode === "disadvantage" ? Math.max(...value.values) : Math.min(...value.values)] : value.values;
        const total = kept.reduce((a,b)=>a+b,0)+(spec.attribute ?? spec.modifier ?? 0);
        if (total !== value.total || JSON.stringify(kept) !== JSON.stringify(value.kept)) return null;
        const success = spec.kind === "percent" ? total <= spec.chance : spec.kind === "attribute" && spec.opposition !== null ? (value.criticalRule === 2 ? attributeTestSucceeds(total,spec.opposition,kept.every(v=>v===6)) : total > spec.opposition) : null;
        if (value.success !== success) return null;
        if (spec.kind === "attribute" && (value.critical !== kept.every(v=>v===6) || value.fumble !== kept.every(v=>v===1))) return null;
        return Object.freeze({ version:2, ...(value.criticalRule===2 ? {criticalRule:2} : {}), id:value.id, createdAt:value.createdAt, spec:Object.freeze(spec), values:Object.freeze([...value.values]), kept:Object.freeze([...kept]), total, success, critical:spec.kind === "attribute" && kept.every(v=>v===6), fumble:spec.kind === "attribute" && kept.every(v=>v===1), margin:spec.kind === "attribute" && spec.opposition !== null ? total-spec.opposition : null, context:localContext(value.context), suggestion:spec.kind === "attribute" && value.fumble ? String(value.suggestion || "").slice(0,300) : "" });
    } catch { return null; }
}
const validReceipt = normalizeLocalRollReceipt;
export const normalizeLocalRollHistory = values => mergeLocalRolls((Array.isArray(values) ? values : []).map(normalizeLocalRollReceipt).filter(Boolean));

/** Read a server receipt without consuming entropy or saving a second history.
 * The shared-room response keeps presentation under result and draws under audit. */
export function authoritativeLocalRollReceipt(response, input) {
    const audit = response?.audit;
    if (!response?.serverAuthoritative || !audit || !["attribute", "percent", "free"].includes(audit.type)) return null;
    let spec;
    try { spec = localRollSpec(input); } catch { return null; }
    if (spec.kind !== audit.type) return null;
    const stamp = response.createdAt;
    const createdAt = typeof stamp === "number" ? stamp : Date.parse(typeof stamp === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(stamp) ? stamp.replace(" ", "T")+"Z" : stamp);
    return normalizeLocalRollReceipt({ version:2, id:response.id, createdAt, context:"aventura", spec, criticalRule:audit.criticalRule,
        values:audit.rawDice, kept:audit.keptDice, total:audit.result, success:audit.success, critical:Boolean(audit.critical), fumble:Boolean(audit.fumble), suggestion:audit.fumbleSuggestion,
    });
}

export const createPokemonRollReceipt = ({ action, label, detail, groups = [], success = null, critical = false, fumble = false, mode = "normal" }, options = {}) => {
    const receipt = normalizeLocalRollReceipt({ version:3, id:options.id || secureRandomId("local-pokemon"), createdAt:options.createdAt ?? Date.now(), context:options.context, spec:{ kind:"pokemon", action, mode, label }, detail, groups, success, critical, fumble });
    if (!receipt) throw new RangeError("Não foi possível registrar essa jogada.");
    return receipt;
};
function browserStorage() { return getScopedBrowserStorage(); }
export function readLocalRolls(storage = browserStorage()) {
    if (arguments.length === 0) {
        const aggregate = readStorage(LOCAL_ROLL_HISTORY_KEY, null);
        if (aggregate !== null) return normalizeLocalRollHistory(aggregate);
    }
    const entries = [];
    if (!storage) return entries;
    try {
        for (let i=0; i<storage.length; i++) {
            const key = storage.key(i);
            if (!key?.startsWith(LOCAL_ROLL_PREFIX)) continue;
            try { const value = validReceipt(JSON.parse(storage.getItem(key))); if (value) entries.push(value); } catch { /* An invalid record never changes a valid outcome. */ }
        }
        const legacy = normalizeRollHistory(JSON.parse(storage.getItem("myowndex_guide_roll_history_v1") || "[]"));
        for (const value of legacy) entries.push({ ...value, legacy:true, total:value.result, spec:{kind:value.kind,mode:value.mode,label:value.label}, context:value.context });
    } catch { /* Keep every record already recovered if storage becomes unavailable. */ }
    return mergeLocalRolls(entries);
}
export function saveLocalRoll(record, storage = browserStorage()) {
    if (arguments.length === 1) {
        if (!validReceipt(record)) return false;
        const current = readLocalRolls();
        const duplicate = current.find(entry=>entry.id===record.id);
        if (duplicate) return JSON.stringify(duplicate)===JSON.stringify(validReceipt(record));
        return writeStorage(LOCAL_ROLL_HISTORY_KEY, normalizeLocalRollHistory([record,...current]));
    }
    if (!storage || !validReceipt(record)) return false;
    try {
        const key = LOCAL_ROLL_PREFIX+record.id;
        const existing = storage.getItem(key);
        if (existing !== null) return JSON.stringify(JSON.parse(existing)) === JSON.stringify(record);
        // One key per receipt prevents two open tabs from overwriting each other.
        storage.setItem(key,JSON.stringify(record));
        try {
            const keys=[];
            for (let i=0;i<storage.length;i++) { const k=storage.key(i); if(k?.startsWith(LOCAL_ROLL_PREFIX)) keys.push(k); }
            if (keys.length>LOCAL_ROLL_LIMIT) {
                const keep = new Set(readLocalRolls(storage).filter(r=>!r.legacy).map(r=>LOCAL_ROLL_PREFIX+r.id));
                for(const k of keys) if(!keep.has(k)) storage.removeItem(k);
            }
        } catch { /* Cleanup failure does not invalidate an already saved result. */ }
        return true;
    } catch { return false; }
}
export function clearLocalRolls(storage = browserStorage()) {
    if (arguments.length === 0) return writeStorage(LOCAL_ROLL_HISTORY_KEY, []);
    if (!storage) return false;
    try {
        const keys=[];
        for(let i=0;i<storage.length;i++) {
            const key=storage.key(i);
            if(key?.startsWith(LOCAL_ROLL_PREFIX)) keys.push(key);
        }
        for(const key of keys) storage.removeItem(key);
        storage.removeItem("myowndex_guide_roll_history_v1");
        return true;
    } catch { return false; }
}
export function localRollText(record) {
    if (record.legacy) return `${record.label}: ${record.values.join(" + ")} · ${record.detail}`;
    if (record.version === 3) return `${record.spec.label}\n${record.detail}${record.groups.length ? "\n"+record.groups.map(group=>`${group.label}: ${group.values.join(" • ")}`).join("\n") : ""}\n${new Date(record.createdAt).toISOString()} · ${record.id} · ${record.context} · Rolagem local`;
    const { spec } = record;
    const modifier = spec.attribute ?? spec.modifier ?? 0;
    const equation = `${record.kept.join(" + ")}${modifier ? modifier < 0 ? ` − ${Math.abs(modifier)}` : ` + ${modifier}` : ""} = ${record.total}`;
    const kind = spec.kind === "free" ? `${spec.quantity}d${spec.sides}` : spec.kind === "percent" ? "d100" : spec.mode === "normal" ? "2d6" : "3d6";
    const verdict = record.critical ? (record.criticalRule===2 && record.success!==null ? (record.success?" · Sucesso crítico":" · Crítico bloqueado") : " · Crítico potencial") : record.fumble ? " · Erro crítico" : "";
    const target = spec.kind === "percent" ? ` · chance ${spec.chance}%` : spec.opposition !== null && spec.opposition !== undefined ? ` · dificuldade ${spec.opposition} (dois 6 têm a exceção da regra 1.3)` : "";
    return `${spec.label ? spec.label+" · " : ""}${kind} · ${LOCAL_ROLL_MODES[spec.mode]}\nDados: ${record.values.join(" • ")}\nCálculo: ${equation}${target}${record.success === null ? "" : record.success ? " · Sucesso" : " · Falha"}${verdict}${record.suggestion ? `\nSugestão: ${record.suggestion}` : ""}\n${new Date(record.createdAt).toISOString()} · ${record.id} · ${record.context} · Rolagem local`;
}

// The aggregate is one atomic IndexedDB snapshot, so cloud restores and clears
// cannot resurrect an old per-receipt key. In-flight changes capture their scope.
let historyWrites = Promise.resolve();
export const flushLocalRollHistoryWrites = () => historyWrites;
const historyLock = (options, task) => {
    const locks=typeof navigator!=="undefined" ? navigator.locks : null;
    return locks?.request ? locks.request(`myowndex-local-roll-history:${options.scope ?? "guest"}`,task) : task();
};
const mutateHistory = (options, task) => {
    const run = () => historyLock(options,task);
    const next=historyWrites.then(run);
    historyWrites=next.catch(()=>undefined);
    return next;
};
const readHistoryUnlocked = async (options = {}) => {
    const aggregate = await readDurableStorage(LOCAL_ROLL_HISTORY_KEY, null, options);
    if (aggregate !== null) return normalizeLocalRollHistory(aggregate);
    return readLocalRolls(getScopedBrowserStorage(options));
};
export const readLocalRollHistoryDurable = (options = {}) => {
    const captured={scope:getStorageScope(),...options};
    return historyLock(captured,()=>readHistoryUnlocked(captured));
};
export const writeLocalRollHistoryDurable = (records, options = {}) => {
    const captured={scope:getStorageScope(),...options};
    return mutateHistory(captured,()=>writeDurableStorage(LOCAL_ROLL_HISTORY_KEY,normalizeLocalRollHistory(records),captured));
};
export const saveLocalRollDurable = (record, options = {}) => {
    if (!validReceipt(record)) return Promise.resolve(false);
    const captured = { scope:getStorageScope(), ...options };
    return mutateHistory(captured,async () => {
        const history = await readHistoryUnlocked(captured);
        const duplicate = history.find(entry=>entry.id===record.id);
        if (duplicate) return JSON.stringify(duplicate)===JSON.stringify(validReceipt(record));
        return writeDurableStorage(LOCAL_ROLL_HISTORY_KEY,normalizeLocalRollHistory([record,...history]),captured);
    });
};
export const clearLocalRollsDurable = (options = {}) => {
    const captured = { scope:getStorageScope(), ...options };
    return mutateHistory(captured,()=>writeDurableStorage(LOCAL_ROLL_HISTORY_KEY,[],captured));
};
export const deleteLocalRollDurable = (id, options = {}) => {
    if (typeof id !== "string" || !id.trim() || id !== id.trim() || id.length > 120 || ["__proto__", "constructor", "prototype"].includes(id)) return Promise.resolve(false);
    const captured = { scope:getStorageScope(), ...options };
    return mutateHistory(captured,async () => {
        const history = await readHistoryUnlocked(captured);
        // Commit the complete remaining history, including legacy migration.
        // Account capture records the removed identity as a tombstone. Removing
        // a receipt changes no Pokémon, game state or immutable dice outcome.
        return writeDurableStorage(LOCAL_ROLL_HISTORY_KEY,history.filter(record=>record.id!==id),captured);
    });
};
export function localRollEvent(record) {
    const {spec}=record;
    return { rollId:record.id, rolledAt:record.createdAt, label:spec.label || (spec.kind === "free" ? `${spec.quantity}d${spec.sides}` : spec.kind === "percent" ? "teste percentual" : "teste"), mode:spec.mode, result:record.total, ...(spec.kind === "percent" ? {rolls:record.values,chance:spec.chance} : {dice:record.values,kept:record.kept,attribute:spec.attribute ?? spec.modifier ?? 0}), success:record.success, critical:Boolean(record.critical), fumble:Boolean(record.fumble) };
}
