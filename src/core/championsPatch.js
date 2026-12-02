import patch from '../data/champions-patch-1-3-0.json' with { type: 'json' };

// An official, released patch takes precedence over older community snapshots.
// Keep it separate from the regenerable pinned catalogue and raw API caches.
export const getChampionsPatchMove = name => patch.moves[name] || null;
export const getChampionsPatchText = (kind, name) => {
    const pair = patch.texts[`${kind}:${name}`];
    return pair ? { ...pair, originalLanguage: 'en', source: pair.source || patch.source, version: 'champions', sourceKind: 'editorial' } : null;
};

export const applyChampionsLearnsetPatch = pokemon => {
    if (!pokemon || !Array.isArray(pokemon.moves)) return pokemon;
    const additions = Object.entries(patch.learnsets).filter(([, names]) => names.includes(pokemon.name));
    if (!additions.length) return pokemon;
    let moves = pokemon.moves;
    for (const [name] of additions) {
        const index = moves.findIndex(entry => entry.move?.name === name);
        const current = moves[index];
        if (current?.version_group_details?.some(detail => detail.version_group?.name === 'champions')) continue;
        const detail = {
            level_learned_at: 0,
            move_learn_method: { name: 'train' },
            version_group: { name: 'champions', url: 'https://pokeapi.co/api/v2/version-group/32/' },
        };
        const entry = { ...current,
            move: current?.move || { name, url: `https://pokeapi.co/api/v2/move/${patch.moveIds[name]}/` },
            version_group_details: [...(current?.version_group_details || []), detail],
        };
        if (moves === pokemon.moves) moves = [...moves];
        if (index < 0) moves.push(entry); else moves[index] = entry;
    }
    return moves === pokemon.moves ? pokemon : { ...pokemon, moves };
};

export const getChampionsFormAbility = name => patch.formAbilities?.[name] || null;
export const applyChampionsFormAbility = pokemon => {
    const ability = getChampionsFormAbility(pokemon?.name);
    return ability ? {...pokemon, abilities:[{ability:{name:ability,url:`https://pokeapi.co/api/v2/ability/${ability}/`},is_hidden:false,slot:1}]} : pokemon;
};
