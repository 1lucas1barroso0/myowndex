import md from '../data/champions-md-learnsets.json' with { type: 'json' };
import patch from '../data/champions-patch-1-3-0.json' with { type: 'json' };

// An official, released patch takes precedence over older community snapshots.
// Keep it separate from the regenerable pinned catalogue and raw API caches.
export const getChampionsPatchMove = name => patch.moves[name] || null;
export const getChampionsPatchText = (kind, name) => {
    const pair = patch.texts[`${kind}:${name}`];
    return pair ? { ...pair, originalLanguage: 'en', source: pair.source || patch.source, version: 'champions', sourceKind: 'editorial' } : null;
};

export const applyChampionsLearnsetPatch = pokemon => {
    if (!pokemon || typeof pokemon.name !== 'string' || !Array.isArray(pokemon.moves)) return pokemon;
    const pool = md.learnsets[md.aliases[pokemon.name] || pokemon.name.replace(/-/g, '')];
    const additions = [...new Set([...(pool || []), ...Object.entries(patch.learnsets).filter(([, names]) => names.includes(pokemon.name)).map(([name]) => name)])];
    if (!additions.length) return pokemon;
    let moves = pokemon.moves;
    // Replace stale Champions-only entries for newly released forms, retaining every historical game record.
    if (pool) {
        const allowed = new Set(additions);
        moves = moves.flatMap(entry => {
            if (allowed.has(entry.move?.name)) return [entry];
            const details = (entry.version_group_details || []).filter(detail => detail.version_group?.name !== 'champions');
            return details.length === (entry.version_group_details || []).length ? [entry] : details.length ? [{ ...entry, version_group_details: details }] : [];
        });
        if (moves.length === pokemon.moves.length && moves.every((entry, index) => entry === pokemon.moves[index])) moves = pokemon.moves;
    }
    for (const name of additions) {
        const index = moves.findIndex(entry => entry.move?.name === name);
        const current = moves[index];
        if (current?.version_group_details?.some(detail => detail.version_group?.name === 'champions')) continue;
        const detail = {
            level_learned_at: 0,
            move_learn_method: { name: 'train' },
            version_group: { name: 'champions', url: 'https://pokeapi.co/api/v2/version-group/32/' },
        };
        const entry = { ...current,
            move: current?.move || { name, url: `https://pokeapi.co/api/v2/move/${patch.moveIds[name] || md.moveIds[name]}/` },
            version_group_details: [...(current?.version_group_details || []), detail],
        };
        if (moves === pokemon.moves) moves = [...moves];
        if (index < 0) moves.push(entry); else moves[index] = entry;
    }
    return moves === pokemon.moves ? pokemon : { ...pokemon, moves };
};

export const getChampionsMDRoster = () => [...md.roster];
export const getChampionsMDMegaForms = () => [...md.megaForms];
export const getChampionsMDItems = () => [...patch.items, ...patch.megaStones];
export const getChampionsFormAbility = name => name === "greninja-battle-bond" ? "battle-bond" : patch.formAbilities?.[name] || null;
export const applyChampionsFormAbility = pokemon => {
    const ability = getChampionsFormAbility(pokemon?.name);
    return ability ? {...pokemon, abilities:[{ability:{name:ability,url:`https://pokeapi.co/api/v2/ability/${ability === 'special-order' ? 315 : ability}/`},is_hidden:false,slot:1}]} : pokemon;
};
