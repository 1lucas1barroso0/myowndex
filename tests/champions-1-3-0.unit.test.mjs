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
test('Fire Boost remains a distinct status even when the ability is suppressed',()=>{
 const normal={ability:'flash-fire',specialState:{markers:['flash-fire-boost']}};assert.deepEqual(setAbilitySuppressed(normal,true).specialState.markers,['flash-fire-boost']);
 const mega={...normal,gimmickState:{active:'mega'}};assert.deepEqual(setAbilitySuppressed(mega,true).specialState.markers,['flash-fire-boost']);
});

import { activateCommanderPairs, normalizeRoomSnapshot, createRoomSnapshot, getRoundMoveBlockReason, applyEndOfRoundEffects } from '../src/core/room.js';
import { commanderEffect } from '../src/core/commander.js';
test('Commander links survive normalization, block actions, boost once, and release on Dondozo faint',()=>{
 const host={id:'dozo',speciesName:'dondozo',side:'ally',name:'Dondozo',currentHp:80,maxHp:80};
 const guest={id:'tatsu',speciesName:'tatsugiri-droopy',name:'Tatsugiri',side:'ally',ability:'commander',currentHp:30,maxHp:30};
 const active=activateCommanderPairs([host,guest],1);
 assert.equal(active[0].stages.defense,2);assert.equal(active[0].stages.speed,2);
 assert.equal(activateCommanderPairs(active,2)[0].stages.defense,2);
 const room=normalizeRoomSnapshot({...createRoomSnapshot(),tokens:active});
 assert.ok(commanderEffect(room.tokens[1],'guest'));
 assert.ok(getRoundMoveBlockReason({snapshot:room,token:room.tokens[1]}));
 assert.match(getSpecialMoveBlockReason({move:{name:'tackle'},attacker:room.tokens[0],defender:room.tokens[1]}),/Commander/);
 const released=normalizeRoomSnapshot({...room,tokens:[{...room.tokens[0],currentHp:0},room.tokens[1]]});
 assert.equal(commanderEffect(released.tokens[1],'guest'),undefined);
});
test('Order Up adds the form-specific boost and only on connection',()=>{
 const host={id:'d',speciesName:'dondozo',name:'Dondozo',side:'ally',currentHp:80,maxHp:80,moves:['order-up']};
 const guest={id:'t',speciesName:'tatsugiri-stretchy',name:'Tatsugiri',side:'ally',ability:'commander',currentHp:30,maxHp:30};
 const enemy={id:'e',name:'Opponent',side:'opponent',currentHp:100,maxHp:100};
 const tokens=[...activateCommanderPairs([host,guest],1),enemy];
 const move=getCurrentMoveReference({name:'order-up',type:{name:'dragon'},damage_class:{name:'physical'},meta:{}});
 const run=hit=>applyMoveConsequences({tokens,attackerId:'d',defenderId:'e',move,resolution:{hit,damage:10},consumePp:false,random:{nextUint32:()=>2}}).tokens[0];
 assert.equal(run(true).stages.speed,3);assert.equal(run(false).stages.speed,2);
});
test('new Champions moves use the current PP and maximum power without mutating source',()=>{
 const raw={name:'dragon-energy',power:1,accuracy:100,pp:5};
 assert.equal(getCurrentMoveReference(raw).power,150);assert.equal(getCurrentMoveReference(raw).pp,8);assert.equal(raw.power,1);
 assert.equal(getCurrentMoveReference({name:'thunder-cage',pp:10}).pp,16);
 assert.equal(getCurrentMoveReference({name:'conversion',accuracy:null}).accuracy,null);
});
test('Magma Storm traps on real damage and deals residual damage until the source leaves',()=>{
 const a={id:'a',name:'Heatran',side:'ally',currentHp:80,maxHp:80,moves:['magma-storm']};
 const b={id:'b',name:'Target',side:'opponent',currentHp:80,maxHp:80};
 const move=getCurrentMoveReference({name:'magma-storm',type:{name:'fire'},damage_class:{name:'special'},meta:{}});
 const tokens=applyMoveConsequences({tokens:[a,b],attackerId:'a',defenderId:'b',move,resolution:{hit:true,damage:10},consumePp:false,random:{nextUint32:()=>2}}).tokens;
 assert.ok(tokens[1].volatileEffects.some(e=>e.id==='bound'));
 const room={...createRoomSnapshot(),tokens};
 const after=applyEndOfRoundEffects(room,{nextUint32:()=>2}).room;
 assert.equal(after.tokens[1].currentHp,60);
 const gone=applyEndOfRoundEffects({...room,tokens:[tokens[1]]},{nextUint32:()=>2}).room;
 assert.equal(gone.tokens[0].currentHp,70);
});

import { getAffectedMoveTargets, getMoveStab } from '../src/core/automation.js';
test('Storm Drain redirects a single Water target but Stalwart and spread moves bypass redirection',()=>{
 const a={id:'a',side:'ally',currentHp:10};const b={id:'b',side:'opponent',currentHp:10};const c={id:'c',side:'opponent',currentHp:10,ability:'storm-drain'};
 const move={name:'water-gun',type:{name:'water'},target:{name:'selected-pokemon'}};
 assert.deepEqual(getAffectedMoveTargets([a,b,c],a,b,move),[c]);
 assert.deepEqual(getAffectedMoveTargets([a,b,c],{...a,ability:'stalwart'},b,move),[b]);
 assert.deepEqual(getAffectedMoveTargets([a,b,c],a,b,{...move,target:{name:'all-opponents'}}),[b,c]);
});
test('Conversion changes current type and STAB, preserving the original types',()=>{
 const a={id:'p',name:'Porygon-Z',types:['normal'],originalTypes:['normal'],currentHp:20,maxHp:20,moves:['thunderbolt','conversion']};
 const move=getCurrentMoveReference({name:'conversion',damage_class:{name:'status'},target:{name:'user'},meta:{}});
 const result=applyMoveConsequences({tokens:[a],attackerId:'p',move,resolution:{hit:true,damage:0},consumePp:false,random:{nextUint32:()=>2}}).tokens[0];
 assert.deepEqual(result.types,['electric']);assert.deepEqual(result.originalTypes,['normal']);assert.equal(getMoveStab(result,'electric'),1.5);assert.equal(getMoveStab(result,'normal'),1);
});
