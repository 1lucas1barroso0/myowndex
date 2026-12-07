export const SEM_LENDAS_EDITION = "2026-12-06";
export const SEM_LENDAS_MODES = Object.freeze({ without: "Sem gimmicks", with: "Com gimmicks" });

export function semLendasFormat(mode) {
    if (!Object.hasOwn(SEM_LENDAS_MODES, mode)) throw new RangeError("Escolha a modalidade do Sem Lendas.");
    return { id: "sem-lendas", edition: SEM_LENDAS_EDITION, mode };
}

export const semLendasTrainer = token => token?.semLendasTrainer
    || (token?.ownerPlayerId ? `player:${token.ownerPlayerId}` : `combatant:${token?.id}`);

export function semLendasGimmickAvailable(token, snapshot, kind, move = "") {
    if (!snapshot?.semLendas) return true;
    if (snapshot.semLendas.mode !== "with" || snapshot.semLendasUsed?.includes(semLendasTrainer(token))) return false;
    const routes = token.semLendasRoutes || {};
    if (kind === "mega") return Boolean(routes.mega || routes["mega-z"]);
    if (kind === "tera" && token.teraType === "stellar") return Boolean(routes.stellar);
    if (kind === "z") return Array.isArray(routes.z) && routes.z.includes(move);
    return Boolean(routes[kind]);
}

export function recordSemLendasGimmick(snapshot, token) {
    if (!snapshot.semLendas) return snapshot;
    return { ...snapshot, semLendasUsed: [...new Set([...(snapshot.semLendasUsed || []), semLendasTrainer(token)])] };
}
