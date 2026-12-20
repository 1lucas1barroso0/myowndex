import {metaRecords} from "../src/core/metaRecords.js";
import test from "node:test";
import assert from "node:assert/strict";
import { buildOptions,optionTier,rankOptions } from "../src/core/metaGallery.js";
import { semLendasData,openProfiles,semLendasBattleForms } from "../src/core/semLendas.js";
import { nativeBond } from "../src/core/semLendasFormat.js";
import { optionReading } from "../src/core/semLendasTierText.js";
import open from "../src/data/meta-opcoes-open.json" with {type:"json"};
import restricted from "../src/data/meta-opcoes-restricted.json" with {type:"json"};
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
        for(const shown of all) {
            const {formats,tier,score}=shown.ratings[mode];
            assert.equal(tier,optionTier(score));
            assert.ok(Math.abs(Math.min(100,Math.max(1,formats.reduce((a,b)=>a+b)/4))-score)<.056);
            const text=optionReading(shown.entry||shown,shown,mode).join(" ");
            assert.ok(shown.ratings[mode].places.every(n=>n>=1 && n<=all.length));
            assert.doesNotMatch(text,/a a opção|alcança o corte|undefined|NaN|null|\[object|pontos|\.\./,shown.name+" "+text);
        }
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
