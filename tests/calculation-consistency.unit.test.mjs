import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateStat, convertToTTRPG, calculateDefenses } from '../src/core/mechanics.js';
import { roundRpgScaledValue, applyDirectionalIntegerModifier } from '../src/core/math.js';
import { rollIntegerRatio, rollIntegerHpEffect, resolveExperienceProgress, rollDamageVariation } from '../src/core/integerRules.js';
import { rollAttributeTest, rollPercentTest, getNextLevelXp } from '../src/core/rpgRules.js';
import { countTrainerOutcomes, getGuideLevelProgress } from '../src/core/guideMath.js';
import { localRollOdds } from '../src/core/localRolls.js';
import { getBattleContestAttribute, getBattleSpeed, getBattleRpgAttribute } from '../src/core/battleStats.js';
import { localOpposedAttribute } from '../src/core/localPokemonRolls.js';
import { calculateCaptureChance, CAPTURE_BALLS } from '../src/core/capture.js';
import { calculateDynamicMovePower } from '../src/core/specialMechanics.js';
import { getChallengeReward, getAvailableEvAmount } from '../src/core/experience.js';
import { adjustMoveAccuracy, normalizeVolatileEffects, resolveKnockoutProtection } from '../src/core/automation.js';
import { applyEndOfRoundEffects, createRoomSnapshot, calculateMoveResolution, buildInitiative } from '../src/core/room.js';
import { setAbilitySuppressed } from '../src/core/traitMechanics.js';

const fraction = (n, d) => Number(BigInt(n) / BigInt(d));
const entropy = values => { let index=0; return () => values[index++] ?? .5; };
const die = (n, faces=6) => (n-.5)/faces;
const token = (patch={}) => ({ id:'a', name:'Teste', level:60, currentHp:11, maxHp:15, side:'ally',
  stats:{attack:10,defense:10,'special-attack':10,'special-defense':10,speed:10},
  originalStats:{attack:100,defense:100,'special-attack':100,'special-defense':100,speed:100},
  types:['normal'], originalTypes:['normal'], volatileEffects:[], stages:{}, ...patch });

test('manual integer stat formulas and RPG scale agree throughout the supported levels',()=>{
  let checked=0;
  for (let level=1;level<=200;level++) for(const base of [1,5,31,50,100,160,255])
    for(const iv of [0,15,31]) for(const ev of [0,3,4,127,252]) {
      const core=fraction((2*base+iv+fraction(ev,4))*level,100);
      assert.equal(calculateStat(base,ev,iv,level,1,true,'pikachu'),core+level+10);
      for(const nature of [90,100,110]) {
        assert.equal(calculateStat(base,ev,iv,level,nature/100,false,'pikachu'),fraction((core+5)*nature,100));
        checked++;
      }
    }
  for(let value=0;value<=1600;value++){
    assert.equal(convertToTTRPG(value),fraction(value+4,10));
    assert.equal(convertToTTRPG(value,true),Math.max(1,fraction(value+4,8)));
  }
  assert.equal(calculateStat(255,252,31,200,1,true,'shedinja'),1);
  assert.equal(checked,63000);
});

test('integer multipliers and half ties are not distorted by floating point',()=>{
  for(let base=0;base<=1000;base++) for(const ratio of [80,90,100,110,120,130,150,200]){
    const expected=ratio>100?Math.ceil(base*ratio/100):Math.floor(base*ratio/100);
    assert.equal(applyDirectionalIntegerModifier(base,ratio/100),expected,`${base} × ${ratio}/100`);
  }
  assert.equal(roundRpgScaledValue(5.500000000000001),5);
  assert.equal(roundRpgScaledValue(5.500001),6);
  assert.equal(roundRpgScaledValue(5.499999999999999,{halfUp:true}),6);
});

test('the original staged stat drives the same opposition, initiative and dynamic move power',()=>{
  for(let raw=1;raw<=1250;raw++) for(let stage=-6;stage<=6;stage++){
    const expected=Math.max(1,stage>=0?fraction(raw*(2+stage),2):fraction(raw*2,2-stage));
    const p=token({originalStats:{attack:raw,speed:raw},stages:{attack:stage,speed:stage}});
    assert.equal(getBattleContestAttribute(p,'attack'),expected);
    assert.equal(localOpposedAttribute(p,'attack',{}),getBattleRpgAttribute(p,'attack'));
    assert.equal(getBattleSpeed(p,{}).speed,expected);
  }
  const a=token({originalStats:{speed:99},stats:{speed:10},item:'choice-scarf',status:'paralysis'});
  const d=token({id:'b',side:'opponent',originalStats:{speed:150},stats:{speed:15}});
  const speed=getBattleSpeed(a,{}).speed;
  assert.equal(speed,74);
  assert.equal(localOpposedAttribute(a,'speed',{}),7);
  assert.equal(calculateDynamicMovePower({move:{name:'gyro-ball'},attacker:a,defender:d}).power,Math.floor(25*150/speed)+1);
  const rain=token({ability:'swift-swim',originalStats:{speed:100}});
  assert.equal(calculateDynamicMovePower({move:{name:'electro-ball'},attacker:rain,defender:token({originalStats:{speed:100}}),weather:'chuva'}).power,80);
  const turn=buildInitiative({...createRoomSnapshot('Velocidade'),tokens:[a,d]},entropy([.6,.6,.1,.1]));
  assert.equal(turn.results.find(r=>r.tokenId==='a').speedAttribute,7);
});

test('power depending on current HP uses exact integer ratios in every reachable small HP state',()=>{
  for(let max=1;max<=150;max++) for(let hp=1;hp<=max;hp++){
    const p=token({currentHp:hp,maxHp:max});
    for(const [name,power] of [['eruption',150],['water-spout',150],['dragon-energy',150],['hard-press',100],['crush-grip',120],['wring-out',120]]){
      const result=calculateDynamicMovePower({move:{name,power},attacker:p,defender:p});
      assert.equal(result.power,Math.max(1,fraction(power*hp,max)),`${name}: ${hp}/${max}`);
    }
  }
  assert.equal(calculateDynamicMovePower({move:{name:'eruption',power:150},attacker:token()}).power,110);
  assert.equal(calculateDynamicMovePower({move:{name:'facade',power:70},attacker:token({status:'sleep'})}),null);
});

test('manual probabilities match every outcome of the normal, advantage and disadvantage dice',()=>{
  for(const mode of ['normal','advantage','disadvantage']) for(let target=1;target<=12;target++){
    let successes=0,total=0;
    for(let a=1;a<=6;a++)for(let b=1;b<=6;b++)for(let c=1;c<=(mode==='normal'?1:6);c++){
      const result=rollAttributeTest({mode,opposition:target,random:entropy([die(a),die(b),die(c)])});
      successes+=Number(result.success);total++;
    }
    assert.deepEqual(countTrainerOutcomes(target,mode),{successes,total});
    assert.equal(localRollOdds({kind:'attribute',mode,opposition:target}).success,successes/total);
  }
  for(const chance of [0,1,25,50,75,99,100]) for(const mode of ['normal','advantage','disadvantage']){
    let successes=0,total=0;
    for(let a=1;a<=100;a++)for(let b=1;b<=(mode==='normal'?1:100);b++){
      const result=rollPercentTest({chance,mode,random:entropy([die(a,100),die(b,100)])});
      successes+=Number(result.success);total++;
    }
    assert.ok(Math.abs(localRollOdds({kind:'percent',mode,chance}).success-successes/total)<1e-12);
  }
});

test('capture formula agrees with exact fractions for every catch rate and all Ball and condition bonuses',()=>{
  for(const maxHp of [1,3,15,100,99999]) for(const currentHp of new Set([1,Math.ceil(maxHp/2),maxHp]))
    for(const captureRate of Array.from({length:256},(_,i)=>i))
      for(const status of ['', 'burn', 'sleep']) for(const [ball,entry] of Object.entries(CAPTURE_BALLS)){
        const actual=calculateCaptureChance({target:{currentHp,maxHp,status},captureRate,ball});
        const n=100*captureRate*(3*maxHp-2*currentHp)*Math.round(entry.multiplier*2)*(status==='sleep'?5:status==='burn'?3:2);
        const expected=entry.automatic?100:!captureRate?0:Math.max(1,Math.min(100,fraction(n,255*3*maxHp*4)));
        assert.equal(actual.chance,expected);
      }
});

test('fractional effects retain their exact expected HP, including Wish and the Max HP boundary',()=>{
  for(const denominator of [2,3,4,6,8,10,16,100,1000]) for(let numerator=0;numerator<=Math.min(denominator*3,100);numerator++){
    let total=0,adapted=0;
    for(let face=0;face<denominator;face++){
      const random=()=> (face+.5)/denominator;
      total+=rollIntegerRatio(numerator,denominator,random);
      adapted+=rollIntegerHpEffect(numerator/denominator,random);
    }
    assert.equal(total,numerator);
    assert.equal(adapted,numerator);
  }
  const source=token({currentHp:1,maxHp:5,volatileEffects:normalizeVolatileEffects([{id:'wish',turns:1,sourceMaxHp:5}])});
  const room={...createRoomSnapshot('Wish'),phase:'batalha',tokens:[source]};
  assert.equal(applyEndOfRoundEffects(room,()=>.1).room.tokens[0].currentHp,4);
  assert.equal(applyEndOfRoundEffects(room,()=>.9).room.tokens[0].currentHp,3);
  const protectedResult=resolveKnockoutProtection({token:token({currentHp:150000,maxHp:150000,item:'focus-sash'}),damage:500000,protectionUsed:true});
  assert.equal(protectedResult.remainingHp,1);
});

test('XP targets, progression and manual caps agree, while rewards and EV budgets stay bounded',()=>{
  for(const [mode,cap] of [['rpg',100],['free',200]])for(let level=1;level<cap;level++){
    const required=fraction(level+1,2);
    assert.equal(getGuideLevelProgress(level,mode).requiredXp,required);
    assert.equal(getNextLevelXp(level),required);
    assert.deepEqual(resolveExperienceProgress({level,xp:required-1,levelCap:cap}),{level,xp:required-1});
    assert.deepEqual(resolveExperienceProgress({level,xp:required,levelCap:cap}),{level:level+1,xp:0});
  }
  for(let baseXp=1;baseXp<=3;baseXp++)for(let winnerMaxLevel=1;winnerMaxLevel<=10;winnerMaxLevel++)for(let opponentMaxLevel=1;opponentMaxLevel<=10;opponentMaxLevel++)
    for(let winnerCount=1;winnerCount<=6;winnerCount++)for(let opponentCount=1;opponentCount<=6;opponentCount++){
      const {xp,evs}=getChallengeReward({baseXp,winnerMaxLevel,opponentMaxLevel,winnerCount,opponentCount});
      const expected=Math.max(1,baseXp*(opponentMaxLevel>=2*winnerMaxLevel?2:1)*(opponentCount>=2*winnerCount?2:1)-Number(winnerMaxLevel>=2*opponentMaxLevel)-Number(winnerCount>=2*opponentCount));
      assert.equal(xp,expected);assert.equal(evs,xp*2);
    }
  assert.equal(getAvailableEvAmount({rpg:{pendingEvs:20},evs:{attack:252,defense:252}},'speed'),6);
});

test('accuracy and damage respect independent mechanics, binary immunity, variation and caps',()=>{
  const move={name:'tackle',power:40,accuracy:90,type:{name:'normal'},damage_class:{name:'physical'}};
  const user=token({ability:'no-guard'});
  assert.equal(adjustMoveAccuracy({move,attacker:user}).automatic,true);
  const suppressed=setAbilitySuppressed(user,true);
  assert.equal(adjustMoveAccuracy({move,attacker:suppressed}).automatic,false);
  const wide=token({item:'wide-lens'});
  assert.equal(adjustMoveAccuracy({move,attacker:wide}).adjustedAccuracy,99);
  for(let base=0;base<=300;base++)for(let face=1;face<=6;face++){
    const expected=base<=1?base:base+(face===1?-1:face===6?1:0)*Math.max(1,fraction(base,10));
    assert.equal(rollDamageVariation(base,()=>die(face)).damage,expected);
  }
  const result=calculateMoveResolution({attacker:token(),defender:token({id:'b',types:['ghost'],originalTypes:['ghost']}),move,random:entropy([.8,.8,.1,.1,.1])});
  assert.equal(result.damage,0);
  assert.equal(calculateDefenses([{type:{name:'rock'}},{type:{name:'steel'}}]).fighting,4);
});

test('Knock Off power separates removable items from protected items and Sticky Hold',()=>{
  const move={name:'knock-off',power:65,reference_generation:9};
  for(const [speciesName,item,active] of [['kingambit','darkinium-z',false],['scovillain','scovillainite',false],['charizard','charizardite-x',false],['lokix','charizardite-x',true],['ogerpon','wellspring-mask',false],['lokix','heavy-duty-boots',true]]){
    const result=calculateDynamicMovePower({move,defender:token({speciesName,item})});
    assert.equal(Boolean(result),active,`${speciesName} ${item}`);
  }
  assert.equal(calculateDynamicMovePower({move,defender:token({speciesName:'gastrodon',ability:'sticky-hold',item:'leftovers'})}).power,97);
  assert.equal(calculateDynamicMovePower({move:{...move,reference_generation:5},defender:token({item:'leftovers'})}),null);
});

test('adaptive attacks choose the real staged stat and apply modifiers of the chosen damage class',()=>{
  const move={name:'tera-blast',power:80,accuracy:100,type:{name:'normal'},damage_class:{name:'special'}};
  const a=token({teraActive:true,teraType:'normal',originalStats:{attack:104,'special-attack':101},stats:{attack:10,'special-attack':10},item:'choice-band'});
  const d=token({id:'b',item:'assault-vest'});
  const result=calculateMoveResolution({attacker:a,defender:d,move,random:entropy([.7,.7,.1,.1,.1,.5])});
  assert.equal(result.attackKey,'attack');
  assert.equal(result.statProfile.damageClass,'physical');
  assert.equal(result.contestAttributes.attacker,10);
  const regular=calculateMoveResolution({attacker:{...a,item:''},defender:d,move,random:entropy([.7,.7,.1,.1,.1,.5])});
  assert.ok(result.rawDamagePerHit>regular.rawDamagePerHit);
  assert.equal(result.rawDamagePerHit,24);
  const special=calculateMoveResolution({attacker:{...a,originalStats:{attack:101,'special-attack':104}},defender:d,move,random:entropy([.7,.7,.1,.1,.1,.5])});
  assert.equal(special.statProfile.damageClass,'special');
  assert.equal(special.rawDamagePerHit,11);
});

test('stage-ignoring moves preserve the difference between earlier games and Champions',()=>{
  const move={name:'sacred-sword',power:90,accuracy:100,type:{name:'fighting'},damage_class:{name:'physical'}};
  const a=token();
  const d=token({id:'b',stages:{defense:4,evasion:3},types:['water']});
  const invoke=(attacker,defender,selected)=>calculateMoveResolution({attacker,defender,move:selected,random:entropy([.7,.7,.1,.1,.1,.5])});
  const historical=invoke(a,d,move);
  const champions=invoke(a,d,{...move,reference_ruleset:'champions'});
  assert.equal(historical.contestAttributes.defender,10);
  assert.equal(champions.contestAttributes.defender,10);
  assert.equal(historical.adjustedAccuracy,100);
  assert.equal(champions.adjustedAccuracy,50);
  const ordinary={...move,name:'tackle',type:{name:'normal'},accuracy:90};
  assert.equal(adjustMoveAccuracy({move:ordinary,attacker:token({ability:'unaware'}),defender:d}).adjustedAccuracy,90);
  assert.equal(adjustMoveAccuracy({move:ordinary,attacker:token({stages:{accuracy:3}}),defender:token({ability:'unaware'})}).adjustedAccuracy,90);
  const foul=invoke(a,token({id:'b',stages:{attack:2}}),{...ordinary,name:'foul-play'});
  assert.equal(foul.contestAttributes.attacker,20);
});

test('HP payment fails before any benefit, and an existing Substitute cannot be replaced for free',async()=>{
  const {applyMoveConsequences}=await import('../src/core/automation.js');
  const user=token({maxHp:11,currentHp:5,moves:['belly-drum'],pp:[10]});
  const move={name:'belly-drum',pp:10,accuracy:null,power:null,target:{name:'user'},damage_class:{name:'status'},stat_changes:[{stat:{name:'attack'},change:6}]};
  const attempt=attacker=>calculateMoveResolution({attacker,defender:attacker,move,random:()=>.5});
  const failed=attempt(user);
  assert.equal(failed.moveConnected,false);
  const apply=(attacker,selected,resolution)=>applyMoveConsequences({tokens:[attacker],attackerId:attacker.id,targetId:attacker.id,move:selected,resolution,random:()=>.5}).tokens[0];
  const after=apply(user,move,failed);
  assert.equal(after.currentHp,5);
  assert.equal(after.stages.attack,0);
  assert.equal(after.pp[0],9);
  const payable={...user,currentHp:6};
  const paid=apply(payable,move,attempt(payable));
  assert.equal(paid.currentHp,1);
  assert.equal(paid.stages.attack,6);
  const sub={...user,moves:['substitute'],currentHp:11,volatileEffects:[{id:'substitute',amount:1}]};
  const substitute={...move,name:'substitute',stat_changes:[]};
  const blocked=calculateMoveResolution({attacker:sub,defender:sub,move:substitute,random:()=>.5});
  assert.equal(blocked.moveConnected,false);
  const retained=apply(sub,substitute,blocked);
  assert.equal(retained.currentHp,11);
  assert.equal(retained.volatileEffects.find(e=>e.id==='substitute').amount,1);
});

test('numeric damage, automatic damage and indirect actions use only their required dice',()=>{
  const move={name:'tackle',power:40,accuracy:100,type:{name:'normal'},damage_class:{name:'physical'},target:{name:'selected-pokemon'}};
  const attacker=token({originalStats:{attack:290}}), defender=token({id:'b',originalStats:{defense:200}});
  const resolve=(m,a=attacker,d=defender)=>calculateMoveResolution({attacker:a,defender:d,move:m,random:entropy([.6,.6,.1,.1,.5,.5])});
  const matched=resolve(move);
  assert.equal(matched.attackTest.attribute,9);
  assert.equal(matched.defenseTest.attribute,0);
  assert.deepEqual(matched.accuracyTest.rolls,[]);
  assert.equal(matched.damageHit,true);
  const lower=resolve({...move,accuracy:90});
  assert.ok(lower.accuracyTest.rolls.length>0);
  assert.ok(resolve(move,attacker,{...defender,stages:{evasion:1}}).accuracyTest.rolls.length>0);
  const auto=resolve({...move,accuracy:null},attacker,{...defender,originalStats:{defense:900}});
  assert.equal(auto.attackTest,null);
  assert.equal(auto.defenseTest,null);
  assert.deepEqual(auto.accuracyTest.rolls,[]);
  assert.equal(auto.damageHit,true);
  assert.equal(resolve({...move,accuracy:null},attacker,{...defender,types:['ghost']}).damageHit,false);
  for(const accuracy of [null,100,90]){
    const status=resolve({...move,name:'growl',power:null,accuracy,damage_class:{name:'status'}});
    assert.equal(status.attackTest,null);
    assert.equal(status.defenseTest,null);
    assert.equal(status.accuracyTest.rolls.length,accuracy===90?1:0);
  }
});
