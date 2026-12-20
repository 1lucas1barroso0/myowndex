import test from "node:test";
import assert from "node:assert/strict";
import { buildOptions,optionTier } from "../src/core/metaGallery.js";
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
        const {all,byEntry}=buildOptions(profiles,forms,scores,mode,true);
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
            assert.doesNotMatch(text,/undefined|NaN|null|\[object|pontos|\.\./,shown.name+" "+text);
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
