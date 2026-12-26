import {metaRecords} from "../src/core/metaRecords.js";
import test from "node:test";
import assert from "node:assert/strict";
import { buildOptions,optionTier,rankOptions } from "../src/core/metaGallery.js";
import { semLendasData,openProfiles,semLendasBattleForms } from "../src/core/semLendas.js";
import { nativeBond } from "../src/core/semLendasFormat.js";
import { formatEnglishName } from "../src/core/names.js";
import { optionReading, optionFormatBuilds } from "../src/core/semLendasTierText.js";
import open from "../src/data/meta-opcoes-open.json" with {type:"json"};
import restricted from "../src/data/meta-opcoes-restricted.json" with {type:"json"};
import { metaEvidence } from "../src/core/metaEvidence.js";
const data={open,restricted};
for(const [key,pool] of [["restricted",semLendasData.profiles],["open",openProfiles]]) {
    const profiles=pool.map(p=>({...p,ratings:{},nativeBond:nativeBond(p.id,5),optionKey:"base"}));
    const forms=new Map(profiles.map(p=>[p.id,semLendasBattleForms(p)]));
    for(const mode of ["without","with"]) test(key+" "+mode+" · option coverage and tactical readings",()=>{
        const scores=data[key][mode];
        const choices=buildOptions(profiles,forms,scores,mode,true);
        const {all,byEntry}=choices;
        rankOptions(choices,mode,(a,b)=>b.ratings[mode].score-a.ratings[mode].score||a.dex-b.dex||a.name.localeCompare(b.name,"pt-BR"));
        for(const boosted of [true,false]) {
            const records=metaRecords(choices,mode,boosted);
            assert.equal(records.length,7);
            for(const {leaders,value} of records) {
                assert.ok(leaders.length && value>0);
                for(const {entry,shown} of leaders) assert.ok(byEntry.get(entry.id).includes(shown));
            }
        }
        assert.equal(all.length,Object.keys(scores).length);
        assert.equal(byEntry.size,pool.length);
        for(const p of profiles) {
            const list=byEntry.get(p.id);
            assert.equal(new Set(list.map(entry=>entry.optionKey)).size,list.length);
            if(mode==="without") assert.equal(list.length,1);
            else for(const form of forms.get(p.id)) assert.ok(list.some(q=>q.form===form.form && q.gimmick===form.gimmick),form.name);
        }
        const positions=[];
        const readings=metaEvidence(key==="open");
        const normalize=m=>m.replaceAll("-","").replace("visegrip","vicegrip");
        for(const shown of all) {
            const {formats,tier,score,orderScore,place,places}=shown.ratings[mode];
            const entry=shown.entry||shown;
            const id=entry.id+":"+shown.optionKey;
            const [ability,,attacks,status,kind,required,byFormat]=readings[mode+"|"+id];
            const pool=new Set((/^[0-9]+$/.test(shown.optionKey)?entry.routes[Number(shown.optionKey)][2]:entry.moves)
                .map(i=>normalize(semLendasData.moves[i])));
            const moves=new Set([...attacks.map(([n])=>n),...status,...required].map(i=>normalize(semLendasData.moves[i])));
            assert.ok(moves.size<=4 && [...moves].every(m=>pool.has(m)),id+" "+[...moves]);
            assert.equal(ability==="Battle Bond",shown.optionKey==="bond",id);
            assert.ok(Number.isFinite(orderScore) && Math.abs(Math.min(100,Math.max(1,orderScore))-score)<=.050001,id);
            if(kind==="setup") assert.ok(required.length===2 && status.includes(required[0]),id);
            assert.equal(tier,optionTier(score));
            assert.ok(Math.abs(Math.min(100,Math.max(1,formats.reduce((a,b)=>a+b)/4))-score)<.056);
            const paragraphs=optionReading(entry,shown,mode);
            const text=paragraphs.join(" ");
            const custom=shown.gimmick==="bond" && !entry.nativeBond;
            assert.equal(paragraphs.length,custom ? 1 : byFormat ? 5 : 2,id);
            assert.ok(paragraphs.every(p=>p.trim()===p && p.endsWith(".")),id+" "+text);
            if(custom) {
                assert.match(text,/Battle Bond/,id);
                assert.equal(place,undefined);
                assert.equal(places,undefined);
            } else {
                const best=formats.indexOf(Math.max(...formats));
                const contexts=["No duelo,","Em duplas,","Em grupo,","No individual 6×6,"];
                const bestText=paragraphs[byFormat ? best : 0];
                assert.ok(bestText.startsWith(contexts[best]),id+" "+text);
                if(byFormat) {
                    const builds=optionFormatBuilds(entry,shown,mode);
                    assert.equal(builds.length,4,id);
                    assert.deepEqual(byFormat[best].slice(0,6),[ability,readings[mode+"|"+id][1],attacks,status,kind,required],id);
                    for(const [i,[selectedAbility,,offense,utility,,sequence,selected]] of byFormat.entries()) {
                        assert.ok(paragraphs[i].startsWith(contexts[i]),id);
                        assert.ok(paragraphs[i].includes(selectedAbility),id);
                        const cited = [...offense.map(([n])=>n),...utility,...sequence];
                        assert.ok(selected.length>=1 && selected.length<=4,id);
                        if(i===0 && !["dyna","gmax"].includes(shown.gimmick)) {
                            const entryOnly=["stealth-rock","spikes","toxic-spikes","sticky-web","roar","whirlwind"];
                            assert.ok(selected.every(move=>move===byFormat[i][7] || !entryOnly.includes(semLendasData.moves[move])),id);
                        }
                        assert.ok(cited.every(move=>selected.includes(move)),id);
                        assert.equal(builds[i].ability,selectedAbility,id);
                        assert.deepEqual(builds[i].moves,selected.map(move=>formatEnglishName(semLendasData.moves[move])),id);
                        for(const move of selected) {
                            assert.ok(pool.has(normalize(semLendasData.moves[move])),id);
                            assert.ok(paragraphs[i].includes(formatEnglishName(semLendasData.moves[move])),id);
                        }
                    }
                }
                if(shown.gimmick==="dyna" || shown.gimmick==="gmax") {
                    assert.match(text,/Max |Dynamax|Gigantamax/,id);
                    assert.doesNotMatch(text,/nocaute instantâneo|forçar a troca|use Protect/i,id);
                } else {
                    // The displayed plan must use the actual evaluated sequence, even
                    // when another utility move comes first in the compact data.
                    const letters=s=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
                    const line=letters(bestText);
                    for(const move of required) {
                        const label=formatEnglishName(semLendasData.moves[move]);
                        assert.ok(line.includes(letters(label)),id+" "+label+" · "+paragraphs[0]);
                    }
                }
                if(!best) assert.doesNotMatch(bestText,/seu parceiro|seus aliados|traga um aliado|rival precisa decidir se troca/i,id);
                positions.push({place,orderScore});
                assert.ok(places.every(n=>n>=1 && n<=all.length));
            }
            assert.doesNotMatch(text,/a a opção|alcança o corte|undefined|\bNaN\b|\bnull\b|\[object|pontos|\.\.|Sem registro|itens comuns|\d+º|aumenta a Ataque\b|\s\s/,shown.name+" "+text);
        }
        positions.sort((a,b)=>a.place-b.place);
        for(const [i,r] of positions.entries()) {
            assert.equal(r.place,i+1);
            if(i) assert.ok(positions[i-1].orderScore>=r.orderScore);
        }
        assert.equal(positions.length,all.filter(p=>p.gimmick!=="bond" || p.entry.nativeBond).length);
        const normal=buildOptions(profiles,forms,scores,mode,false);
        assert.ok(normal.extra.every(p=>p.gimmick!=="bond" || p.entry.nativeBond));
    });
}
test("no special bond in either roster without gimmicks",()=>{
    for (const pool of [open,restricted]) {
        assert.ok(Object.entries(pool.without).every(([k,v])=>k.endsWith(":base") && !v[5][0].includes("Battle Bond")));
        assert.ok(Object.keys(pool.with).some(k=>k.endsWith(":bond")));
    }
});

test("true score breaks display ties before catalogue order, with no gaps from custom Bond",()=>{
    const make=(dex,orderScore)=>({dex,ratings:{with:{score:84.9,orderScore,formats:[84,85,85,85]}}});
    const low=make(10,84.913), high=make(30,84.917), tied=make(20,84.917);
    const custom={...make(1,84.94),entry:{nativeBond:false},gimmick:"bond"};
    rankOptions({all:[low,custom,high,tied]},"with",(a,b)=>a.dex-b.dex);
    assert.deepEqual([tied,high,low,custom].map(p=>p.ratings.with.place),[1,2,3,undefined]);
});

function baseReading(id, key="restricted") {
    const pool=key==="open" ? openProfiles : semLendasData.profiles;
    const entry={...pool.find(p=>p.id===id),optionKey:"base"};
    const formats=data[key].without[id+":base"].slice(1,5);
    entry.ratings={without:{formats}};
    const paragraphs=optionReading(entry,entry,"without");
    return [paragraphs.length>=4 ? paragraphs[formats.indexOf(Math.max(...formats))] : paragraphs[0]];
}

test("the explanation names the evaluated ability and combination",()=>{
    assert.match(baseReading("morgrem")[0],/Prankster.*Fake Out.*Taunt/);
    assert.match(baseReading("grimmsnarl")[0],/Prankster.*Fake Out.*Parting Shot/);
    assert.match(baseReading("forretress")[0],/Sturdy.*Iron Defense.*Body Press/);
});

test("offensive comparisons use the recorded results",()=>{
    assert.match(baseReading("bulbasaur")[0],/Magical Leaf é o ataque principal, com Sludge Wave/);
    assert.match(baseReading("ivysaur")[0],/Magical Leaf é o ataque principal, com Sludge Wave/);
});
