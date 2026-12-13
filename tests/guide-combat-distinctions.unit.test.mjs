import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMoveResolution } from '../src/core/room.js';
import { RPG_RULE_SECTIONS } from '../src/core/rpgRules.js';
import { GUIDE_PAPER_STEPS } from '../src/core/guidePaperSteps.js';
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
    assert.equal(boosted.attackTest.total, regular.attackTest.total + 15);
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
    assert.equal(defended.defenseTest.total, regular.defenseTest.total + 15);
    assert.equal(defended.moveConnected, true);
    assert.equal(defended.damageHit, false);
    assert.equal(defended.damage, 0);
    const special = { ...move, name: 'water-pulse', power: 60, accuracy: 100, damage_class: { name: 'special' } };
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

test('Body Press uses Defense in its contest and ceiling; Unaware ignores relevant stages', () => {
    const bodyPress = { ...move, name: 'body-press', power: 80, type: { name: 'fighting' } };
    const plain = resolve({}, {}, bodyPress);
    const ironDefense = resolve({ stages: { defense: 2 } }, {}, bodyPress);
    const attackBoost = resolve({ stages: { attack: 2 } }, {}, bodyPress);
    assert.equal(ironDefense.attackTest.total, plain.attackTest.total + 15);
    assert.equal(ironDefense.ceiling, 2 * plain.ceiling);
    assert.equal(ironDefense.rawDamagePerHit, plain.rawDamagePerHit);
    assert.equal(attackBoost.attackTest.total, plain.attackTest.total);
    const unaware = resolve({ stages: { defense: 2 } }, { ability: 'unaware' }, bodyPress);
    assert.equal(unaware.attackTest.total, plain.attackTest.total);
});

test('Tinted Lens and Hex change damage rather than the contest; immunity remains', () => {
    const resisted = resolve({}, { types: ['rock'] });
    const tinted = resolve({ ability: 'tinted-lens' }, { types: ['rock'] });
    assert.equal(tinted.attackTest.total, resisted.attackTest.total);
    assert.equal(tinted.rawDamagePerHit, 2 * resisted.rawDamagePerHit);
    const immune = resolve({ ability: 'tinted-lens' }, { types: ['ghost'] });
    assert.equal(immune.damageHit, false);
    const hex = { ...move, name: 'hex', power: 65, type: { name: 'ghost' }, damage_class: { name: 'special' } };
    const clean = resolve({ types: ['ghost'] }, { types: ['water'] }, hex);
    const poisoned = resolve({ types: ['ghost'] }, { types: ['water'], status: 'poison' }, hex);
    assert.equal(poisoned.attackTest.total, clean.attackTest.total);
    assert.equal(poisoned.rawDamagePerHit, 19);
    assert.equal(clean.rawDamagePerHit, 10);
});

test('Guide makes turn order, direct KO, passive effects, field and automation limits discoverable', () => {
    const byId = Object.fromEntries(RPG_RULE_SECTIONS.flatMap(s => s.rules).map(r => [r.id, r]));
    assert.match(byId['3.1'].body, /Sucker Punch.*prioridade/);
    assert.match(byId['3.3'].body, /teste automático de repetição/);
    assert.match(byId['3.4'].body, /Guillotine.*Sturdy/);
    assert.match(byId['6.3'].body, /1\/8 do HP máximo/);
    assert.match(byId['6.4'].body, /não registra automaticamente.*Stealth Rock/s);
    assert.match(byId['7.1'].body, /Stamina aumenta a Defesa.*Supreme Overlord conta parceiros.*Spicy Spray de Mega Scovillain/s);
    assert.match(byId['7.3'].body, /Z-Move.*dispensa a disputa e o teste de precisão/);
    assert.match(byId['8.2'].body, /não promete automação/);
});

test('Unaware: Guide and paper rules match both directions of the accuracy calculation', () => {
    const byId = Object.fromEntries(RPG_RULE_SECTIONS.flatMap(s => s.rules).map(r => [r.id, r]));
    assert.match(byId['7.1'].body, /Ao defender, ignora os estágios do atributo ofensivo usado pelo atacante e os estágios de Precisão dele/);
    assert.match(byId['7.1'].body, /Ao atacar, ignora os estágios do atributo defensivo usado pelo alvo e os estágios de Evasão dele/);
    assert.match(byId['7.1'].body, /Movimentos de Status seguem suas próprias regras/);
    assert.match(GUIDE_PLAY_STEPS['7.1'].join(' '), /teste de acerto de movimentos de dano/);
    assert.match(GUIDE_PAPER_STEPS['7.1'].join(' '), /Precisão do atacante ao defender; os defensivos e de Evasão do alvo ao atacar/);
    const selected = { ...move, accuracy: 75 };
    for (const stage of [-3, 3]) {
        const defense = resolve({ stages: { attack: stage, accuracy: stage } }, { ability: 'unaware' }, selected);
        assert.equal(defense.accuracyState.adjustedAccuracy, 75);
        assert.equal(defense.accuracyState.accuracyStageIgnored, true);
        assert.equal(defense.attackTest.total, resolve({}, {}, selected).attackTest.total);
        const offense = resolve({ ability: 'unaware' }, { stages: { defense: stage, evasion: stage } }, selected);
        assert.equal(offense.accuracyState.adjustedAccuracy, 75);
        assert.equal(offense.accuracyState.evasionStageIgnored, true);
        assert.equal(offense.defenseTest.total, resolve({}, {}, selected).defenseTest.total);
    }
    const status = { ...selected, name: 'will-o-wisp', power: null, damage_class: { name: 'status' } };
    assert.equal(resolve({ ability: 'unaware' }, { stages: { evasion: 3 } }, status).accuracyState.adjustedAccuracy, 37);
    assert.equal(resolve({ stages: { accuracy: -3 } }, { ability: 'unaware' }, status).accuracyState.adjustedAccuracy, 37);
    const sword = { ...selected, name: 'sacred-sword', reference_ruleset: 'champions', type: { name: 'fighting' } };
    const result = resolve({}, { stages: { defense: 3, evasion: 3 } }, sword);
    assert.equal(result.defenderStagesIgnored, true);
    assert.equal(result.accuracyState.evasionStageIgnored, false);
    assert.equal(result.accuracyState.adjustedAccuracy, 37);
});
