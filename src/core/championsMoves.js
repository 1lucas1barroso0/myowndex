import current from '../data/current-battle-reference.json' with { type: 'json' };
import champions from '../data/champions-move-overrides.json' with { type: 'json' };

import { getChampionsPatchMove } from './championsPatch.js';

// Some catalog entries only include the basic move data. Keep changes in
// their natural direction here. The recipient's current ability acts on hit.
const fallbackStages = new Map([
    ['superpower', { attack: -1, defense: -1 }],
    ['overheat', { 'special-attack': -2 }],
    ['leaf-storm', { 'special-attack': -2 }],
    ['spicy-extract', { attack: 2, defense: -2 }],
]);

const targetNames = {
    normal: 'selected-pokemon', adjacentFoe: 'selected-pokemon', any: 'selected-pokemon',
    self: 'user', all: 'entire-field', allySide: 'users-field', foeSide: 'opponents-field',
    allyTeam: 'user-and-allies', adjacentAlly: 'ally', adjacentAllyOrSelf: 'user-or-ally',
    allAdjacent: 'all-other-pokemon', allAdjacentFoes: 'all-opponents', randomNormal: 'random-opponent',
    scripted: 'specific-move',
};

/**
 * Latest verified battle deltas, shared by the UI, local dice and server.
 * The tiny pinned subset is bundled; it never depends on a fetched prose cache.
 * Raw API objects, English descriptions and historical values stay untouched.
 */
export const getCurrentMoveReference = move => {
    if (!move || typeof move !== 'object' || Array.isArray(move)) return move;
    const name = String(move.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const latest = current.moves[name];
    const delta = { ...champions.moves[name], ...latest };
    const result = {
        ...move,
        reference_generation: 9,
        reference_ruleset: 'champions',
        reference_metadata_verified: Boolean(latest || champions.moves[name] || move.reference_metadata_verified),
    };
    if (delta) {
        if (delta.basePower != null) result.power = delta.basePower || null;
        if (delta.accuracy != null) result.accuracy = delta.accuracy === true ? null : delta.accuracy;
        if (delta.pp != null) result.pp = delta.pp;
        if (latest) result.reference_flags = latest.flags;
        if (delta.priority != null) result.priority = delta.priority;
        if (delta.type) result.type = { ...move.type, name: delta.type.toLowerCase() };
        if (delta.category) result.damage_class = { ...move.damage_class, name: delta.category.toLowerCase() };
        if (targetNames[delta.target]) result.target = { ...move.target, name: targetNames[delta.target] };
    }
    const patch = getChampionsPatchMove(name);
    if (patch) {
        if (patch.accuracy != null) result.accuracy = patch.accuracy;
        if (patch.basePower != null) result.power = patch.basePower || null;
        if (patch.pp != null) result.pp = patch.pp;
        if (patch.statChance != null) result.meta = {...result.meta,stat_chance:patch.statChance};
        if (patch.flinchChance != null) {
            result.effect_chance = patch.flinchChance;
            result.meta = { ...move.meta, flinch_chance: patch.flinchChance };
        }
        result.reference_metadata_verified = true;
    }
    // Literal self.boosts.spa = -2 in the same pinned Champions source.
    // Existing automation already applies user changes once for spread moves.
    if (champions.statChanges[name]) {
        result.stat_changes = champions.statChanges[name].map(({ stat, change }) => ({
            stat: { name: stat }, change,
        }));
    } else if (!result.stat_changes?.length && fallbackStages.has(name)) {
        result.stat_changes = Object.entries(fallbackStages.get(name)).map(([key, change]) => ({
            stat: { name: key }, change,
        }));
    }
    // Secondary effects must match the values displayed on the card.
    const secondary = {
        'iron-head': { flinch_chance: 20 },
        'rock-slide': { flinch_chance: 20 },
        'moonblast': { stat_chance: 10 },
        'dire-claw': { ailment_chance: 30 },
        'freeze-dry': { ailment_chance: 0, ailment: { name: 'none' } },
    }[name];
    if (secondary) {
        result.effect_chance = Object.values(secondary)[0];
        result.meta = { ...result.meta, ...secondary };
    }
    if (name === 'toxic-thread') result.stat_changes = [{ stat: { name: 'speed' }, change: -2 }];
    return result;
};
