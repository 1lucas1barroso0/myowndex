import test from "node:test";
import assert from "node:assert/strict";
import { normalizeTeam, compactTeam } from "../src/core/team.js";

test("Boxes no PC não carregam a modalidade do Sem Lendas e preservam as escolhas do parceiro", () => {
    for (const mode of ["with", "without"]) {
        const partner = { id: "partner", semLendasEntry: "pikachu", semLendasMode: mode,
            ability: "battle-bond", item: "light-ball", teraType: "stellar", canDynamax: true, moves: ["thunderbolt", "", "", ""] };
        const [saved] = compactTeam(normalizeTeam({ pokemon: [partner] })).pokemon;
        assert.equal(Object.hasOwn(saved, "semLendasEntry"), false);
        assert.equal(Object.hasOwn(saved, "semLendasMode"), false);
        for (const key of ["ability", "item", "teraType", "canDynamax"]) assert.equal(saved[key], partner[key]);
        assert.deepEqual(saved.moves, partner.moves);
    }
});
