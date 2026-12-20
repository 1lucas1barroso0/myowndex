export const optionLabels = {
    base: "Regular", mega: "Mega Evolução", gmax: "Gigantamax", dyna: "Dynamax",
    primal: "Reversão Primitiva", ultra: "Ultra Burst", z: "Movimento Z",
    tera: "Terastalização", stellar: "Tera Stellar", bond: "Battle Bond",
};

export const optionTier = score => score >= 90 ? "S" : score >= 80 ? "A" :
    score >= 70 ? "B" : score >= 54 ? "C" : score >= 43 ? "D" : "E";

export function buildOptions(profiles, forms, scores, mode, free) {
    const byEntry = new Map();
    for (const entry of profiles) {
        const list = [entry];
        const add = (key, shown) => {
            const values = scores[entry.id+":"+key];
            if (!values) return;
            const score=values[0], formats=values.slice(1,5), facts=values[5];
            const rating = {score, tier:optionTier(score), formats, facts};
            if (shown === entry) {
                entry.ratings[mode] = rating;
                return;
            }
            list.push({...shown,entry,optionKey:key,ratings:{[mode]:rating},speciesId:entry.dex,
                speciesName:entry.species,formKey:shown.form});
        };
        add("base",entry);
        if (entry.nativeBond || (free && mode==="with")) {
            add("bond",{...entry,abilities:["battle-bond"],gimmick:"bond",name:entry.name+" · Battle Bond"});
        }
        if (mode==="with") {
            const available = [...(forms.get(entry.id) || [])];
            entry.routes.forEach(([kind,version,moves],index)=>{
                const gimmick = kind==="mega-z" ? "mega" : kind;
                const pos = available.findIndex(f=>f.gimmick===gimmick);
                if (pos>=0) {
                    const form=available.splice(pos,1)[0];
                    return add(String(index),gimmick==="ultra" ? {...form,name:form.name+" · "+entry.name} : form);
                }
                if (!["dyna","z","tera","stellar"].includes(kind)) return;
                const special = kind==="stellar" && entry.routes.findIndex(r=>r[0]===kind)!==index;
                add(String(index),{...entry,version,moves,gimmick,routes:[],
                    ...(special ? {sprite:"10277",pokemonId:10277,stats:[160,105,110,130,110,85],abilities:["teraform-zero"],weight:770} : {}),
                    name:entry.name+" · "+(special ? "Forma Stellar" : optionLabels[kind])});
            });
        }
        byEntry.set(entry.id,list);
    }
    const all=Array.from(byEntry.values()).flat();
    return {byEntry,all,extra:all.filter(p=>p.entry)};
}

export function metaGalleryRows({regular, transformed, mode, kinds, matches, compare}) {
    const rows = [];
    if (!kinds.length || kinds.includes("base")) for (const entry of regular) {
        if (matches(entry, entry)) rows.push({entry, shown:entry});
    }
    for (const shown of transformed) {
        if (mode!=="with" && shown.gimmick!=="bond") continue;
        if ((!kinds.length || kinds.includes(shown.gimmick)) && matches(shown.entry, shown)) rows.push({entry:shown.entry,shown});
    }
    return rows.sort((a,b)=>compare(a.shown,b.shown) || a.entry.id.localeCompare(b.entry.id));
}
export const metaGalleryCounts = rows => ({
    ranked: rows.length,
    transformed: rows.filter(row=>row.shown!==row.entry).length,
});
