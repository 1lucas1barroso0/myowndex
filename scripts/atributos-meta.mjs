// Ask the battle core which stats participate. Unsupported new rules abort the audit.
import { readFileSync } from "node:fs";
import { getMoveStatProfile, getSpecialMoveBlockReason } from "../src/core/specialMechanics.js";

const inputs = JSON.parse(readFileSync(0, "utf8"));
const result = {}, blocked = [];
const token = (a, s, d, r) => ({
    originalStats: {attack:a, "special-attack":s, defense:d, "special-defense":r}
});
for (const [id, name, category] of inputs) {
    const move = {name, damage_class:{name:category.toLowerCase()}};
    // A setup has already consumed the opening action. No previous sleep or
    // move history is assumed. The target can declare an attacking move.
    const failure=getSpecialMoveBlockReason({
        move:{...move,reference_ruleset:"champions"},round:2,
        attacker:{id:"a",enteredRound:1,activeMoveActions:1,currentHp:80,maxHp:100},
        defender:{id:"b",declaredMove:"quick-attack",declaredDamageClass:"physical",priority:1}
    });
    if (failure) blocked.push(id);
    result[id] = [false, true].map(teraActive => {
        const stats = (a,s,d,r) => {
            const {attackSource,attackKey,defenseKey} = getMoveStatProfile({
                move,attacker:{...token(a,s,100,100),teraActive},defender:token(100,100,d,r),
            });
            const source = attackSource==="defender" && attackKey==="attack" ? "target" :
                attackSource==="attacker" && ({attack:"atk","special-attack":"spa",defense:"def"})[attackKey];
            const dest = ({defense:0,"special-defense":1})[defenseKey];
            if (!source || dest===undefined) throw Error("Atributo sem suporte em "+name);
            return [source,dest];
        };
        const trials = [[150,100,100,100],[100,150,100,100],[150,100,200,100],[100,150,100,200],[100,100,100,100]];
        const cases = trials.map(args=>stats(...args));
        if (cases.every(([a,b])=>a===cases[0][0] && b===cases[0][1])) return cases[0];
        for (const key of ["higher","ratio"]) {
            if (trials.every(([a,s,d,r],i)=>{
                const physical = key==="higher" ? a>s : a*r>s*d;
                return cases[i][0]===(physical?"atk":"spa") && cases[i][1]===Number(!physical);
            })) return [key,-1];
        }
        throw Error("Disputa dinâmica sem suporte em "+name);
    });
}
process.stdout.write(JSON.stringify({result,blocked}));
