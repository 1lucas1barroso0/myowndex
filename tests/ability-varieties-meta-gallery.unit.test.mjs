import test from "node:test";
import assert from "node:assert/strict";
import {abilityVarietyFor, recordVarieties, ordinaryVarietyFor, abilityVarietyReference} from "../src/core/abilityVarieties.js";
import {applyChampionsLearnsetPatch,applyChampionsFormAbility,getChampionsMDRoster,getChampionsMDMegaForms} from "../src/core/championsPatch.js";
import {metaGalleryRows,metaGalleryCounts} from "../src/core/metaGallery.js";
const base={is_default:true,pokemon:{name:"greninja",url:"https://pokeapi.co/api/v2/pokemon/658/"}};
const bond={pokemon:{name:"greninja-battle-bond",url:"https://pokeapi.co/api/v2/pokemon/10116/"}};
const ash={pokemon:{name:"greninja-ash",url:"https://pokeapi.co/api/v2/pokemon/10117/"}};
test("special ability is visible from the ordinary record without counting it as a form",()=>{
 assert.deepEqual(abilityVarietyFor([base,bond,ash],"battle-bond"),bond.pokemon);
 assert.deepEqual(abilityVarietyFor([base],"battle-bond"),bond.pokemon);
 assert.deepEqual(recordVarieties([base,bond,ash]),[base,ash]);
 assert.equal(ordinaryVarietyFor([base,bond]),base.pokemon);
 assert.equal(abilityVarietyFor([{pokemon:{name:"pikachu"}}],"battle-bond"),null);
 assert.equal(abilityVarietyReference(bond.pokemon.name).game,"Pokémon Champions");
 assert.equal(applyChampionsFormAbility({name:bond.pokemon.name,abilities:[]}).abilities[0].ability.name,"battle-bond");
});
test("all pinned M-D additions and mega forms have a Champions training pool",()=>{
 for(const name of [...getChampionsMDRoster(),...getChampionsMDMegaForms(),"greninja","greninja-mega"]){
   const p=applyChampionsLearnsetPatch({name,moves:[]});
   assert.ok(p.moves.length>0,name);
   assert.ok(p.moves.every(m=>m.move.url && !m.move.url.includes("undefined") && m.version_group_details.some(d=>d.version_group.name==="champions")),name);
 }
});
test("conditional builds have independent positions and filters",()=>{
 const a={id:"a",name:"A",rank:1},b={id:"b",name:"B",rank:2};
 const mega={entry:a,name:"Mega A",rank:5,gimmick:"mega"},gmax={entry:a,name:"Gmax A",rank:4,gimmick:"gmax"},ultra={entry:b,name:"Ultra B",rank:3,gimmick:"ultra"};
 const params={regular:[a,b],transformed:[mega,gmax,ultra],mode:"with",kinds:[],matches:()=>true,compare:(x,y)=>x.rank-y.rank};
 const all=metaGalleryRows(params);
 assert.deepEqual(all.map(r=>r.shown.name),["A","B","Ultra B","Gmax A","Mega A"]);
 assert.deepEqual(metaGalleryCounts(all),{ranked:5,transformed:3});
 assert.deepEqual(metaGalleryRows({...params,mode:"without"}).map(r=>r.shown),[a,b]);
 assert.deepEqual(metaGalleryRows({...params,kinds:["mega"]}).map(r=>r.shown),[mega]);
 assert.deepEqual(metaGalleryRows({...params,matches:(_e,s)=>s===ultra}).map(r=>r.shown),[ultra]);
});
