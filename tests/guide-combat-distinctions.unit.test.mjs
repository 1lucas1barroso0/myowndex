import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMoveResolution } from '../src/core/room.js';
import { RPG_RULE_SECTIONS } from '../src/core/rpgRules.js';
import { GUIDE_PLAY_STEPS } from '../src/core/guidePlaySteps.js';
import { CONDITION_HELP } from '../src/core/conditionHelp.js';

const token = (patch = {}) => ({
    id: 'attacker', level: 65, maxHp: 30, currentHp: 30, types: ['normal'],
    originalTypes: ['normal'], originalStats: { attack: 150, defense: 150, 'special-attack': 150, 'special-defense': 150, speed: 150 },
    stages: {}, ability: '', item: '', status: '', ...patch,
});
const move = {
    name: 'tackle', power: 40, accuracy: 100, type: { name: 'normal' },
    damage_class: { name: 'physical' }, target: { name: 'selected-pokemon' },
};
function resolve(attacker = {}, defender = {}, selected = move) {
    let i = 0;
    const draws = [.6, .6, .35, .35, 0, 0, .5];
    return calculateMoveResolution({
        attacker: token(attacker), defender: token({ id: 'defender', ...defender }),
        move: selected, random: () => draws[i++] ?? .5,
    });
}

test('RPG: increasing an offensive attribute changes the contest and ceiling, not nominal damage', () => {
    const regular = resolve();
    const boosted = resolve({ stages: { attack: 2 } });
    assert.equal(regular.damageHit, true);
    assert.equal(boosted.damageHit, true);
    assert.equal(boosted.attackTest.total, 2 * regular.attackTest.total);
    assert.equal(boosted.ceiling, 2 * regular.ceiling);
    assert.equal(boosted.rawDamagePerHit, regular.rawDamagePerHit);
    const band = resolve({ item: 'choice-band' });
    assert.equal(band.attackTest.total, regular.attackTest.total);
    assert.equal(band.rawDamagePerHit, 9);
    assert.equal(regular.rawDamagePerHit, 6);
    const burned = resolve({ status: 'burn' });
    assert.equal(burned.attackTest.total, regular.attackTest.total);
    assert.equal(burned.rawDamagePerHit, 3);
});

test('RPG: defense can prevent damage; Assault Vest mitigates without improving the contest', () => {
    const regular = resolve();
    const defended = resolve({}, { stages: { defense: 2 } });
    assert.equal(defended.defenseTest.total, 2 * regular.defenseTest.total);
    assert.equal(defended.moveConnected, true);
    assert.equal(defended.damageHit, false);
    assert.equal(defended.damage, 0);
    const special = { ...move, name: 'swift', power: 60, accuracy: null, damage_class: { name: 'special' } };
    const unmodified = resolve({}, {}, special);
    const vest = resolve({}, { item: 'assault-vest' }, special);
    assert.equal(vest.defenseTest.total, unmodified.defenseTest.total);
    assert.equal(vest.damageHit, true);
    assert.equal(vest.rawDamagePerHit, 6);
    assert.equal(unmodified.rawDamagePerHit, 9);
});

test('the first reading of the Guide separates the four effects, with the same teaching in conditions', () => {
    const rule = RPG_RULE_SECTIONS.flatMap(s => s.rules).find(r => r.id === '3.3');
    assert.match(GUIDE_PLAY_STEPS['3.3'].join(' '), /Mais Ataque:.*Mais dano:.*Mais Defesa:.*Menos dano recebido:/);
    assert.match(rule.body, /Choice Band aumenta o dano físico calculado, mas não o resultado da disputa/);
    assert.match(rule.body, /Assault Vest reduz o dano especial recebido, mas não aumenta a Defesa Especial na disputa/);
    assert.match(CONDITION_HELP.burn.what, /sem reduzir o Ataque usado na disputa/);
});
