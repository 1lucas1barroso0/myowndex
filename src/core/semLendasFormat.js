export const SEM_LENDAS_EDITION = "2026-12-06";
export const SEM_LENDAS_MODES = Object.freeze({ without: "Sem gimmicks", with: "Com gimmicks" });

// A mixed or pre-modality Box must not be advertised as a pure or gimmick team.
export function semLendasTeamModeLabel(team) {
    const partners = team?.pokemon || [];
    const registered = partners.filter(p => p.semLendasEntry);
    if (!registered.length) return "";
    const modes = new Set(registered.map(p => p.semLendasMode).filter(mode => Object.hasOwn(SEM_LENDAS_MODES, mode)));
    if (modes.size > 1) return "Modalidades mistas";
    if (registered.length !== partners.length || registered.some(p => !Object.hasOwn(SEM_LENDAS_MODES, p.semLendasMode))) return "Modalidade não definida";
    return SEM_LENDAS_MODES[[...modes][0]] || "Modalidade não definida";
}

export const SEM_LENDAS_CURRENT_RULES = 3;
export const semLendasCustomBond = (mode, rules = SEM_LENDAS_CURRENT_RULES) => rules === 2 || (rules === 3 && mode === "with");

export function semLendasFormat(mode, rules = SEM_LENDAS_CURRENT_RULES) {
    if (!Object.hasOwn(SEM_LENDAS_MODES, mode)) throw new RangeError("Escolha a modalidade do Sem Lendas.");
    return { id: "sem-lendas", edition: SEM_LENDAS_EDITION, mode, ...([2, 3].includes(rules) ? { rules } : {}) };
}

export const semLendasTrainer = token => token?.semLendasTrainer
    || (token?.ownerPlayerId ? `player:${token.ownerPlayerId}` : `combatant:${token?.id}`);

export const semLendasRules = snapshot => [2, 3].includes(snapshot?.semLendas?.rules);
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
