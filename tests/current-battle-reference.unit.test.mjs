import assert from 'node:assert/strict';
import test from 'node:test';
import { getCurrentMoveReference } from '../src/core/championsMoves.js';
import { getMoveReferenceForMode } from '../src/core/referenceGames.js';
import { getMovePpState } from '../src/core/automation.js';
import { moveHasTrait } from '../src/core/traitMechanics.js';
import { getGuidedSequenceReason } from '../src/core/specialMechanics.js';
import reference from '../src/data/current-battle-reference.json' with { type: 'json' };
const raw = (name, power=90, pp=10, meta={}) => ({name,power,pp,accuracy:100,meta});
test('the latest battle reference is independent of where Pokémon learn their moves', () => {
    const move=raw('first-impression');
    for (const mode of ['rpg','game','free']) {
        const current=getMoveReferenceForMode(move,'auto',mode);
        assert.equal(current.power,100);
        assert.equal(current.pp,12);
        assert.equal(moveHasTrait(current,'contact'),true);
        assert.deepEqual(getCurrentMoveReference(current),current);
        assert.equal(getMoveReferenceForMode(move,'scarlet-violet',mode).power,90);
        assert.equal(getMoveReferenceForMode(move,'scarlet-violet',mode).pp,10);
    }
    assert.equal(move.pp,10);
});
test('fixed PP are verified from the full ordinary move table and do not affect historical or special PP', () => {
    assert.ok(Object.keys(reference.moves).length>=880);
    for (const [name,entry] of Object.entries(reference.moves)) {
        if (entry.pp != null) {
            assert.ok([8,12,16,20].includes(entry.pp),name);
            const current=getCurrentMoveReference(raw(name));
            assert.equal(current.pp,entry.pp,name);
            assert.deepEqual(getCurrentMoveReference(current),current,name);
        }
    }
    const protect=getCurrentMoveReference(raw('protect'));
    assert.equal(protect.pp,8);
    assert.equal(getMovePpState({moves:['protect'],pp:[10]},protect).remaining,8);
    assert.equal(getMovePpState({moves:['protect'],pp:[3]},protect).remaining,3);
    assert.equal(getCurrentMoveReference(raw('unknown-move',0,3)).pp,3);
});
test('current secondary effects, move traits and special cases are coherent with the reference', () => {
    assert.equal(getCurrentMoveReference(raw('iron-head',80,15,{flinch_chance:30})).meta.flinch_chance,20);
    assert.equal(getCurrentMoveReference(raw('moonblast',95,15,{stat_chance:30})).meta.stat_chance,10);
    const freeze=getCurrentMoveReference(raw('freeze-dry',70,20,{ailment_chance:10,ailment:{name:'freeze'}}));
    assert.equal(freeze.meta.ailment.name,'none');
    assert.equal(freeze.effect_chance,0);
    assert.equal(getCurrentMoveReference(raw('dire-claw')).meta.ailment_chance,30);
    assert.equal(getCurrentMoveReference(raw('toxic-thread')).stat_changes[0].change,-2);
    for(const [name,flag] of [['double-shock','punch'],['dragon-cheer','sound'],['shadow-claw','slicing'],['dragon-claw','slicing'],['dire-claw','slicing']]) {
        assert.equal(moveHasTrait(getCurrentMoveReference(raw(name)),flag),true);
    }
    for (const name of ['salt-cure','rage-fist','no-retreat'])
        assert.ok(getGuidedSequenceReason({move:getCurrentMoveReference(raw(name))}),name);
});
