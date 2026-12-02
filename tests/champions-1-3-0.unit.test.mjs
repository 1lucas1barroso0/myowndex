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

import { applyChampionsFormAbility } from '../src/core/championsPatch.js';
import { getDamageTraitModifiers } from '../src/core/traitMechanics.js';
test('all M-D Mega forms have their separate current ability overlays',()=>{
 for(const [name,ability] of [['heatran-mega','water-compaction'],...['curly','droopy','stretchy'].map(form=>['tatsugiri-'+form+'-mega','special-order'])]){
  const raw={name,abilities:[]};assert.equal(applyChampionsFormAbility(raw).abilities[0].ability.name,ability);assert.deepEqual(raw.abilities,[]);
 }
});
test('Toxic Boost distinguishes Champions from historical physical damage',()=>{
 const attacker={ability:'toxic-boost',status:'poison',currentHp:100,maxHp:100};const move={name:'tackle',damage_class:{name:'physical'},type:{name:'normal'},power:40};
 assert.equal(getDamageTraitModifiers({attacker,move}).multiplier,1.5);
 assert.equal(getDamageTraitModifiers({attacker,move:getCurrentMoveReference(move)}).multiplier,2);
});
test('Water Compaction does not absorb Water damage and raises Defense after a hit',()=>{
 const attacker={id:'user',name:'User',currentHp:100,maxHp:100,moves:['water-gun']};const defender={id:'target',name:'Target',ability:'water-compaction',currentHp:100,maxHp:100};const move={name:'water-gun',type:{name:'water'},damage_class:{name:'special'},meta:{}};
 const result=applyMoveConsequences({tokens:[attacker,defender],attackerId:'user',defenderId:'target',move:getCurrentMoveReference(move),resolution:{hit:true,damage:10},consumePp:false,random:{nextUint32:()=>2}}).tokens.find(t=>t.id==='target');
 assert.equal(result.currentHp,90);assert.equal(result.stages.defense,2);
});

import { getChampionsMDRoster, getChampionsMDMegaForms, getChampionsMDItems } from '../src/core/championsPatch.js';
import { megaFormFor } from '../src/core/battleGimmicks.js';
test('M-D all roster forms have a pinned, non-level-up training pool',()=>{
 assert.equal(getChampionsMDRoster().length,26);assert.equal(getChampionsMDMegaForms().length,6);assert.equal(getChampionsMDItems().length,12);
 for(const name of [...getChampionsMDRoster(),...getChampionsMDMegaForms()]){
  const p=applyChampionsLearnsetPatch({name,moves:[]});assert.ok(p.moves.length>20,name);assert.ok(p.moves.every(m=>m.version_group_details[0].move_learn_method.name==='train' && !m.move.url.includes('undefined')),name);
  assert.equal(applyChampionsLearnsetPatch(p),p);
 }
});
test('Battle Bond Greninja can Mega Evolve with its stone',()=>assert.equal(megaFormFor({speciesName:'greninja-battle-bond',speciesId:10116,item:'greninjanite'}),'greninja-mega'));

import { applyMirrorHerbs } from '../src/core/automation.js';
import { setAbilitySuppressed } from '../src/core/traitMechanics.js';
test('Mirror Herb copies actual opposing stage increases once without copying existing stages',()=>{
 const holder={id:'a',name:'Holder',side:'player',currentHp:100,maxHp:100,item:'mirror-herb',stages:{attack:1}};const enemy={id:'b',name:'Opponent',side:'enemy',currentHp:100,maxHp:100,stages:{attack:2,speed:2}};
 const after=[holder,{...enemy,stages:{attack:4,speed:1,'special-attack':1}}];const result=applyMirrorHerbs([holder,enemy],after,1);
 assert.equal(result[0].item,'');assert.equal(result[0].stages.attack,3);assert.equal(result[0].stages.speed,0);assert.equal(result[0].stages['special-attack'],1);assert.equal(applyMirrorHerbs([holder,enemy],result,2)[0].stages.attack,3);
});
test('suppressed Flash Fire cannot carry an inactive boost into a later Mega Evolution',()=>{
 const normal={ability:'flash-fire',specialState:{markers:['flash-fire-boost']}};assert.deepEqual(setAbilitySuppressed(normal,true).specialState.markers,[]);
 const mega={...normal,gimmickState:{active:'mega'}};assert.deepEqual(setAbilitySuppressed(mega,true).specialState.markers,['flash-fire-boost']);
});
