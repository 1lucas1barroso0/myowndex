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
