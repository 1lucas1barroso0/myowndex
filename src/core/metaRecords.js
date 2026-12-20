import {formatEnglishName} from "./names.js";

// One ability at a time. Only direct stat modifiers on entry at full HP,
// neutral field before entry, no partner or opposing effects.
const effects = {
    "huge-power":[1,2], "pure-power":[1,2], "gorilla-tactics":[1,1.5],
    "intrepid-sword":[1,1.5], "dauntless-shield":[2,1.5], "fur-coat":[2,2],
    "orichalcum-pulse":[1,4/3], "hadron-engine":[3,4/3], hustle:[1,1.5],
    "slow-start":[1,.5,5,.5],
};
const labels=["HP","Ataque","Defesa","Ataque Especial","Defesa Especial","Velocidade inicial","Soma dos seis atributos"];
export function metaRecords(choices,mode,ability) {
    const rows=labels.map(label=>({label,value:-1,leaders:[]}));
    for(const shown of choices.all) {
        // Tera, Z, Max HP and a post-KO boost do not change base stats.
        if(shown.entry && shown.stats.every((s,i)=>s===shown.entry.stats[i]) &&
            !["mega","primal","ultra"].includes(shown.gimmick)) continue;
        const candidates=(ability && shown.abilities.length ? shown.abilities : [""]).map(a=>{
            const stats=[...shown.stats], mods=effects[a]||[];
            for(let i=0;i<mods.length;i+=2) stats[mods[i]]=Math.floor(stats[mods[i]]*mods[i+1]);
            return {a,stats:[...stats,stats.reduce((sum,x)=>sum+x,0)]};
        });
        rows.forEach((r,i)=>{
            const winner=candidates.reduce((x,y)=>y.stats[i]>x.stats[i]?y:x);
            const value=winner.stats[i];
            if(value<r.value)return;
            if(value>r.value){r.value=value;r.leaders=[];}
            const original=i===6?shown.stats.reduce((a,b)=>a+b):shown.stats[i];
            const explanation=value===original ? undefined : formatEnglishName(winner.a)+" altera "+r.label.toLowerCase()+" de "+original+" para "+value+".";
            r.leaders.push({shown,entry:shown.entry||shown,explanation});
        });
    }
    return rows;
}
