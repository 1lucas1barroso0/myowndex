import assert from "node:assert/strict";
import test from "node:test";
import { semLendasTierExplanation, semLendasStrategicOptions } from "../src/core/semLendasTierText.js";
import { semLendasData, semLendasBattleForms, semLendasEntry } from "../src/core/semLendas.js";

test("each of the 955 representatives has a concise distinct reading for either modality", () => {
    for (const entry of semLendasData.profiles) {
        const without = semLendasTierExplanation(entry, "without");
        const withGimmicks = semLendasTierExplanation(entry, "with");
        for (const text of [without, withGimmicks]) {
            assert.ok(text.length >= 24 && text.length <= 165, entry.name + ": " + text);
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
    assert.match(explain("slaking","with"),/Skill Swap/);
    assert.match(explain("shedinja","without"),/Wonder Guard/);
    assert.match(explain("palafin","without"),/Zero to Hero/);
    assert.match(explain("ceruledge","without"),/Bitter Blade/);
    assert.match(explain("chandelure","with"),/175 de Ataque Especial/);
});

test("the examples describe the strong interaction rather than isolated attributes", () => {
    const explain = id => semLendasTierExplanation(semLendasEntry(id), "without");
    assert.match(explain("armarouge"), /Armor Cannon.*Wide Guard/);
    assert.match(explain("gallade"), /Sharpness.*Sacred Sword/);
    assert.match(explain("toucannon"), /Skill Link.*Bullet Seed.*Rock Blast/);
    assert.match(explain("porygon2"), /Eviolite.*Recover/);
    assert.match(explain("medicham"), /Pure Power/);
});

test("strategic options report actual repertoire and are available across the entire roster", () => {
    for (const entry of semLendasData.profiles) {
        const options = semLendasStrategicOptions(entry);
        assert.equal(new Set(options).size, options.length);
        assert.ok(options.every(option => typeof option === "string" && option.length > 0));
    }
    assert.ok(semLendasStrategicOptions(semLendasEntry("smeargle")).includes("evasão"));
    assert.ok(semLendasStrategicOptions(semLendasEntry("incineroar")).includes("proteção de aliados"));
    assert.ok(semLendasStrategicOptions(semLendasEntry("gholdengo")).includes("controle de ameaças"));
    assert.ok(!semLendasStrategicOptions(semLendasEntry("magikarp")).includes("KO instantâneo"));
});
