import assert from 'node:assert/strict';
import test from 'node:test';
import { getCurrentMoveReference } from '../src/core/championsMoves.js';
import { getMoveReferenceForMode } from '../src/core/referenceGames.js';
import { applyChampionsLearnsetPatch, getChampionsPatchText } from '../src/core/championsPatch.js';
import { getSpecialMoveBlockReason } from '../src/core/specialMechanics.js';
import { applyMoveConsequences } from '../src/core/automation.js';

test('released Champions accuracy and Rock Slide flinch do not mutate historical source', () => {
    for (const [name, old, current] of [['screech',85,100],['rock-slide',90,95],['steel-wing',90,100],['metal-sound',85,100],['frost-breath',90,100]]) {
        const raw = { name, accuracy: old, meta: { flinch_chance: name === 'rock-slide' ? 30 : 0 } };
        const result = getCurrentMoveReference(raw);
        assert.equal(result.accuracy, current);
        assert.equal(getMoveReferenceForMode(raw,'champions','game').accuracy,current);
        assert.equal(getMoveReferenceForMode(raw,'scarlet-violet','game').accuracy,old);
        assert.equal(raw.accuracy,old);
        assert.deepEqual(getCurrentMoveReference(result),result);
        if (name === 'rock-slide') {
            assert.equal(result.meta.flinch_chance,20);
            assert.equal(raw.meta.flinch_chance,30);
            assert.equal(result.effect_chance,20);
        }
    }
});
test('new training record preserves existing learn methods, identity and cached raw data', () => {
    const raw = { name:'umbreon', moves:[{move:{name:'play-rough'},version_group_details:[{version_group:{name:'scarlet-violet'},move_learn_method:{name:'machine'}}]}] };
    const patched = applyChampionsLearnsetPatch(raw);
    assert.deepEqual(patched.moves.map(e=>e.move.name).sort(),['play-rough','wonder-room']);
    assert.equal(patched.moves[0].version_group_details[0].version_group.name,'scarlet-violet');
    assert.equal(patched.moves[0].version_group_details[1].move_learn_method.name,'train');
    assert.equal(raw.moves[0].version_group_details.length,1);
    assert.equal(applyChampionsLearnsetPatch(patched),patched);
    const unrelated = {name:'pikachu',moves:[]};
    assert.equal(applyChampionsLearnsetPatch(unrelated),unrelated);
    for (const name of ['rotom','rotom-heat','rotom-wash','rotom-frost','rotom-fan','rotom-mow']) assert.equal(applyChampionsLearnsetPatch({name,moves:[]}).moves[0].move.name,'psych-up');
});
test('Champions Stalwart ignores Substitute for status and damage while historical reference does not', () => {
    const attacker = {id:'user',name:'User',ability:'stalwart',currentHp:100,maxHp:100,moves:['tackle']};
    const defender = {id:'target',name:'Target',currentHp:100,maxHp:100,volatileEffects:[{id:'substitute',amount:25,sourceMove:'substitute',turns:null}]};
    const status = {name:'growl',damage_class:{name:'status'},target:{name:'selected-pokemon'}};
    assert.match(getSpecialMoveBlockReason({move:status,attacker,defender}),/Substitute/);
    assert.equal(getSpecialMoveBlockReason({move:getCurrentMoveReference(status),attacker,defender}),'');
    const move = {name:'tackle',damage_class:{name:'physical'},type:{name:'normal'},meta:{}};
    const run = reference => applyMoveConsequences({tokens:[attacker,defender],attackerId:'user',defenderId:'target',move:reference,resolution:{hit:true,damage:10},consumePp:false,random:{nextUint32:()=>2}});
    const historical = run(move).tokens.find(t=>t.id==='target');
    const current = run(getCurrentMoveReference(move)).tokens.find(t=>t.id==='target');
    assert.equal(historical.currentHp,100);
    assert.equal(current.currentHp,90);
    assert.equal(current.volatileEffects.find(e=>e.id==='substitute').amount,25);
});
test('released changes have paired editorial text', () => {
    for (const [kind,name] of [['move','rock-slide'],['ability','flash-fire'],['ability','stalwart']]) {
        const pair = getChampionsPatchText(kind,name);
        assert.ok(pair.original && pair.portuguese && pair.source.startsWith('https://www.nintendo.com/'));
    }
});
