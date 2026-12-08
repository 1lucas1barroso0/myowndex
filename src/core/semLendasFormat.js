export const SEM_LENDAS_EDITION = "2026-12-06";
export const SEM_LENDAS_MODES = Object.freeze({ without: "Sem gimmicks", with: "Com gimmicks" });

export function semLendasFormat(mode, rules = 2) {
    if (!Object.hasOwn(SEM_LENDAS_MODES, mode)) throw new RangeError("Escolha a modalidade do Sem Lendas.");
    return { id: "sem-lendas", edition: SEM_LENDAS_EDITION, mode, ...(rules === 2 ? { rules: 2 } : {}) };
}

export const semLendasTrainer = token => token?.semLendasTrainer
    || (token?.ownerPlayerId ? `player:${token.ownerPlayerId}` : `combatant:${token?.id}`);

export const semLendasRules = snapshot => snapshot?.semLendas?.rules === 2;
const category = kind => ({ "mega-z": "mega", dyna: "dynamax", gmax: "dynamax", stellar: "tera" }[kind] || kind);
const ledgerKey = (snapshot, token, kind) => semLendasRules(snapshot)
    ? `${semLendasTrainer(token)}|${category(kind)}` : semLendasTrainer(token);

export function semLendasGimmickAvailable(token, snapshot, kind, move = "") {
    if (!snapshot?.semLendas) return true;
    if (snapshot.semLendas.mode !== "with" || snapshot.semLendasUsed?.includes(ledgerKey(snapshot, token, kind))) return false;
    const routes = token.semLendasRoutes || {};
    if (kind === "tera" && token.teraType === "stellar") return Boolean(routes.stellar);
    if (kind === "z") return Array.isArray(routes.z) && routes.z.includes(move);
    return Boolean(routes[kind]);
}

export function recordSemLendasGimmick(snapshot, token, kind) {
    if (!snapshot.semLendas) return snapshot;
    return { ...snapshot, semLendasUsed: [...new Set([...(snapshot.semLendasUsed || []), ledgerKey(snapshot, token, kind)])] };
}
