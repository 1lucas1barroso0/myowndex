import test from "node:test";
import assert from "node:assert/strict";
import { semLendasTeamModeLabel } from "../src/core/semLendasFormat.js";
import { normalizeTeam, compactTeam } from "../src/core/team.js";
test("Box label reports the saved modality without inferring from gimmick readiness", () => {
    const pokemon = mode => ({ semLendasEntry: "pikachu", semLendasMode: mode, canDynamax: true });
    const label = (...partners) => semLendasTeamModeLabel(compactTeam(normalizeTeam({ pokemon: partners })));
    assert.equal(label(pokemon("with"), pokemon("with")), "Com gimmicks");
    assert.equal(label(pokemon("without")), "Sem gimmicks");
    assert.equal(label(pokemon("with"), pokemon("without")), "Modalidades mistas");
    assert.equal(label(pokemon("with"), {}), "Modalidade não definida");
    assert.equal(label(pokemon()), "Modalidade não definida");
    assert.equal(label({}), "");
});
