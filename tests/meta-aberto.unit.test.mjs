import test from "node:test";
import assert from "node:assert/strict";
import open from "../src/data/meta-aberto.json" with {type:"json"};
import {semLendasData,semLendasRanking} from "../src/core/semLendas.js";
test("elenco completo only removes category exclusions, with independent rankings",()=>{
 const entries=open.profiles, regular=semLendasData.profiles;
 assert.equal(new Set(entries.map(p=>p.dex)).size,1025);
 assert.equal(new Set(entries.map(p=>p.id)).size,entries.length);
 const byId=new Map(entries.map(p=>[p.id,p]));
 for (const p of regular) assert.ok(byId.has(p.id));
 for (const p of entries) if (!regular.some(r=>r.id===p.id)) assert.ok(semLendasData.excluded.excluded_dex.includes(p.dex));
 const cuts=[["S",90],["A",80],["B",70],["C",54],["D",43],["E",0]];
 for (const mode of ["without","with"]) {
   for(const p of entries) assert.equal(p[mode][1],cuts.find(([,min])=>p[mode][0]>=min)[0]);
   assert.ok(regular.some(p=>semLendasRanking(p,mode).score!==byId.get(p.id)[mode][0]));
 }
 assert.ok(entries.some(p=>p.dex===493));
 assert.ok(entries.some(p=>p.dex===1025));
 assert.ok(!entries.some(p=>/totem|eternamax/.test(p.id)));
});
import panels from "../src/data/meta-desempenho.json" with {type:"json"};
import {openProfiles,semLendasMoves,semLendasBattleForms} from "../src/core/semLendas.js";
import {semLendasBattleReading} from "../src/core/semLendasTierText.js";
test("all four rankings reconcile with their format scores and display usable profiles",()=>{
 for(const [key,group] of [["open",openProfiles],["restricted",semLendasData.profiles]]){
  assert.equal(group.length,key==="open"?1174:955);
  for(const entry of group){
   assert.ok(semLendasMoves(entry).every(Boolean),entry.id);
   for(const mode of ["without","with"]){
    const [pool,...v]=panels[key][entry.id][mode];
    assert.ok([0,1,2].includes(pool)&&v[4]>=1&&v[5]<=group.length&&v[4]<=v[5]);
    const mean=v.slice(0,4).reduce((a,b)=>a+b,0)/4;
    assert.ok(Math.abs(semLendasRanking(entry,mode).score-Math.max(1,Math.min(100,mean)))<.056,entry.id);
    for(const shown of [entry,...(mode==="with"?semLendasBattleForms(entry):[])])
     assert.ok(semLendasBattleReading(entry,mode,shown),entry.id);
   }
  }
 }
});
test("readings use the selected mode and available tactics",()=>{
 for(const p of openProfiles){
  const plain=semLendasBattleReading(p,"without");
  const special=semLendasBattleReading(p,"with");
  assert.doesNotMatch(plain,/Battle Bond|Dynamax|Gigantamax|Tera\b|Mega Evolução|Mega [A-Z]|Z-Move|Reversão Primitiva/i,p.id);
  assert.doesNotMatch(plain+special,/undefined|NaN|pontos|porcentagem/,p.id);
  assert.notEqual(plain,special,p.id);
  if(p.id==="calyrexice") assert.match(plain,/Trick Room.*Glacial Lance.*As One/);
 }
});
