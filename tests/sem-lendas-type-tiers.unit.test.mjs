import assert from "node:assert/strict";
import test from "node:test";
import { semLendasData, semLendasRanking, semLendasTypeTierCounts } from "../src/core/semLendas.js";
test("type-by-tier counts are independently calculated for both modes and include dual types once per type", () => {
    for (const mode of ["without", "with"]) {
        const counts = semLendasTypeTierCounts(mode);
        assert.equal(Object.keys(counts).length,18);
        for (const [type, tiers] of Object.entries(counts)) {
            const eligible = semLendasData.profiles.filter(p=>p.types.includes(type));
            assert.equal(Object.values(tiers).reduce((a,b)=>a+b,0),eligible.length);
            for (const [tier, count] of Object.entries(tiers)) assert.equal(count,eligible.filter(p=>semLendasRanking(p,mode).tier===tier).length);
        }
        assert.equal(Object.values(counts).flatMap(Object.values).reduce((a,b)=>a+b,0),semLendasData.profiles.reduce((n,e)=>n+e.types.length,0));
    }
    assert.notDeepEqual(semLendasTypeTierCounts("without"),semLendasTypeTierCounts("with"));
});
