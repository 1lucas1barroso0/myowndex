import assert from "node:assert/strict";
import test from "node:test";
import { semLendasTierExplanation } from "../src/core/semLendasTierText.js";
import { semLendasData, semLendasBattleForms, semLendasEntry } from "../src/core/semLendas.js";

test("each of the 955 representatives has a concise distinct reading for either modality", () => {
    for (const entry of semLendasData.profiles) {
        const without = semLendasTierExplanation(entry, "without");
        const withGimmicks = semLendasTierExplanation(entry, "with");
        for (const text of [without, withGimmicks]) {
            assert.ok(text.length > 35 && text.length <= 350, entry.name + ": " + text);
            assert.ok(!/undefined|NaN|Sem registro/.test(text), entry.name);
        }
        assert.notEqual(without, withGimmicks, entry.name);
        assert.doesNotMatch(without, /Battle Bond|Dynamax|Gigantamax|Tera\b|Mega Evolução|Mega [A-Z]|Z-Move/i, entry.name);
        assert.match(withGimmicks, /Battle Bond|Dynamax|Gigantamax|Tera\b|Mega [A-Z]|Z-Move|[A-Z][a-z]+ium Z|gimmicks/i, entry.name);
        for (const shown of semLendasBattleForms(entry)) {
            assert.ok(semLendasTierExplanation(entry, "with", shown).includes(shown.name), shown.name);
        }
    }
});

test("recognizable exceptions reflect the relevant mechanic rather than generic stats", () => {
    const explain = (id, mode) => semLendasTierExplanation(semLendasEntry(id),mode);
    assert.match(explain("slaking","without"),/Truant/);
    assert.match(explain("slaking","with"),/Battle Bond/);
    assert.match(explain("shedinja","without"),/Wonder Guard/);
    assert.match(explain("palafin","without"),/Zero to Hero/);
    assert.match(explain("ceruledge","without"),/Bitter Blade/);
    assert.match(explain("chandelure","with"),/175 de Ataque Especial/);
});
