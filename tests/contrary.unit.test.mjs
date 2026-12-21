import assert from "node:assert/strict";
import test from "node:test";
import { applyMoveConsequences, getSelectableMoveTargets } from "../src/core/automation.js";
import { applyMaxMoveSecondary } from "../src/core/battleMoveEffects.js";
import { createRoomSnapshot, normalizeRoomSnapshot, swapTeamPokemonInSnapshot, startNewRoomBattle } from "../src/core/room.js";
import { setAbilitySuppressed } from "../src/core/traitMechanics.js";
import { semLendasFormat } from "../src/core/semLendasFormat.js";
import { resolveCombatAction } from "../server/authoritativeActions.js";

const move = (name, type, category, power, changes = {}, accuracy = null) => ({
    name, type: { name: type }, damage_class: { name: category }, power, pp: 5, accuracy,
    target: { name: "selected-pokemon" },
    stat_changes: Object.entries(changes).map(([key, change]) => ({ stat: { name: key }, change })),
    meta: { category: { name: power ? "damage+lower" : "net-good-stats" }, stat_chance: 0 },
});
const swap = move("skill-swap", "psychic", "status", null);
const extract = move("spicy-extract", "grass", "status", null, { attack: 2, defense: -2 });
const superpower = move("superpower", "fighting", "physical", 120, { attack: -1, defense: -1 }, 100);
const overheat = move("overheat", "fire", "special", 130, { "special-attack": -2 }, 90);
const storm = move("leaf-storm", "grass", "special", 130, { "special-attack": -2 }, 90);

const member = (id, ability, types, moves, extra = {}) => ({
    id, name: id, speciesName: id, ability, types, moves, side: "ally", teamId: "a",
    level: 100, currentHp: 100, maxHp: 100,
    originalStats: { hp: 1000, attack: 280, defense: 170, "special-attack": 280, "special-defense": 170, speed: 180 },
    ...extra,
});
const malamar = () => member("malamar", "contrary", ["dark", "psychic"], ["skill-swap", "superpower"]);
const scovillain = () => member("scovillain", "moody", ["grass", "fire"], ["overheat", "leaf-storm", "spicy-extract"]);
const kingambit = () => member("kingambit", "defiant", ["dark", "steel"], ["iron-head"], { item: "white-herb" });
const scene = (first = malamar(), second = scovillain(), reserve = kingambit()) => normalizeRoomSnapshot({
    ...createRoomSnapshot(), tokens: [first, second, member("foe", "pressure", ["normal"], [], { side:"opponent", teamId:"b" })],
    benchTokens: [reserve],
});
const get = (room, id) => room.tokens.find(t => t.id === id);
const act = (snapshot, attackerId, defenderId, action, useZMove = false) => resolveCombatAction({
    snapshot, role: "narrator", request: { attackerId, defenderId, moveName: action.name, mode: "normal", useZMove },
    move: action, random: () => 0.37,
}).nextSnapshot;

test("Skill Swap and Spicy Extract can select the partner in a battle with opponents", () => {
    const room = scene();
    for (const [id, action, partner] of [["malamar", swap, "scovillain"], ["scovillain", extract, "malamar"]]) {
        const targets = getSelectableMoveTargets(room.tokens, get(room, id), action);
        assert.deepEqual(targets.map(t => t.id), ["foe", partner]);
    }
    assert.deepEqual(getSelectableMoveTargets(room.tokens, get(room, "malamar"), { ...swap, target: { name: "random-opponent" } }).map(t => t.id), ["foe"]);
});

test("Skill Swap transfers Contrary before Overheat and Leaf Storm, and Malamar loses the inversion", () => {
    let room = act(scene(), "malamar", "scovillain", swap);
    assert.equal(get(room, "scovillain").ability, "contrary");
    assert.equal(get(room, "malamar").ability, "moody");
    for (const [action, expected] of [[overheat, 2], [storm, 4]]) {
        room = act(room, "scovillain", "foe", action);
        assert.equal(get(room, "scovillain").stages["special-attack"], expected);
    }
    room = act(room, "malamar", "foe", superpower);
    assert.equal(get(room, "malamar").stages.attack, -1);
    assert.equal(get(room, "malamar").stages.defense, -1);
});

test("switching restores only the outgoing ability, even after room serialization", () => {
    const room = act(scene(), "malamar", "scovillain", swap);
    const result = swapTeamPokemonInSnapshot(JSON.parse(JSON.stringify(room)), "malamar", "kingambit");
    assert.equal(result.swapped, true, result.reason);
    assert.equal(result.room.benchTokens[0].ability, "contrary");
    assert.equal(get(result.room, "scovillain").ability, "contrary");
    assert.equal(get(startNewRoomBattle(result.room), "scovillain").ability, "moody");
});

test("Contrary inverts Superpower, respects suppression, stage limits and White Herb", () => {
    const user = { ...malamar(), stages: { attack: 6, defense: 0 }, item: "white-herb" };
    const boosted = get(act(scene(user), "malamar", "foe", superpower), "malamar");
    assert.equal(boosted.stages.attack, 6);
    assert.equal(boosted.stages.defense, 1);
    assert.equal(boosted.item, "white-herb");
    const suppressed = get(act(scene(setAbilitySuppressed(malamar(), true)), "malamar", "foe", superpower), "malamar");
    assert.equal(suppressed.stages.attack, -1);
    assert.equal(suppressed.stages.defense, -1);
});

test("Spicy Extract checks the recipient, respects Mold Breaker and Ability Shield and does not trigger allied Defiant", () => {
    for (const [source, item, attack, defense] of [["moody", "", -2, 2], ["mold-breaker", "", 2, -2], ["mold-breaker", "ability-shield", -2, 2]]) {
        const room = scene({ ...malamar(), item }, { ...scovillain(), ability: source });
        const target = get(act(room, "scovillain", "malamar", extract), "malamar");
        assert.deepEqual([target.stages.attack, target.stages.defense], [attack, defense]);
    }
    const room = scene(kingambit(), scovillain(), malamar());
    const ally = get(act(room, "scovillain", "kingambit", extract), "kingambit");
    assert.deepEqual([ally.stages.attack, ally.stages.defense, ally.traitState.item.consumed], [2, 0, true]);
});

test("Max Move changes resolve per Pokémon, without rewriting existing stages", () => {
    const room = scene();
    const result = applyMaxMoveSecondary({ tokens: room.tokens, attackerId: "scovillain", connected: true,
        presentation: { kind: "max", label: "Max Airstream" } });
    assert.equal(get(result, "malamar").stages.speed, -1);
    assert.equal(get(result, "scovillain").stages.speed, 1);
});

test("misses, secondary targets of a spread move, and status Z bonuses do not invert twice", () => {
    const room = scene();
    for (const [hit, applySelfChanges] of [[false, true], [true, false]]) {
        const action = applyMoveConsequences({ tokens: room.tokens, attackerId: "malamar", targetId: "foe",
            move: superpower, resolution: { hit }, applySelfChanges, consumePp: false });
        assert.equal(get(action, "malamar").stages.attack, 0);
    }
    const user = { ...malamar(), moves: ["hypnosis"], item: "psychium-z",
        semLendasEntry: "malamar", semLendasRules: 5, semLendasRoutes: { z: ["hypnosis"] } };
    const hypnosis = move("hypnosis", "psychic", "status", null, {}, 60);
    const withZ = { ...scene(user), semLendas: semLendasFormat("with") };
    assert.equal(get(act(withZ, "malamar", "foe", hypnosis, true), "malamar").stages.speed, 1);
});

test("Intimidate applies exactly once and a suppressed Contrary cannot invert it", () => {
    for (const suppressed of [true, false]) {
        const reserve = member("gyarados", "intimidate", ["water", "flying"], [], { side: "opponent", teamId: "b" });
        const room = scene(setAbilitySuppressed(malamar(), suppressed), scovillain(), reserve);
        const switched = swapTeamPokemonInSnapshot(room, "foe", "gyarados");
        assert.equal(switched.swapped, true, switched.reason);
        assert.equal(get(switched.room, "malamar").stages.attack, suppressed ? -1 : 1);
        assert.equal(get(switched.room, "scovillain").stages.attack, -1);
    }
});

test("repeated swaps preserve the native ability and unrelated markers, and Ability Shield prevents the swap", () => {
    const protectedAlly = { ...scovillain(), item: "ability-shield" };
    const blocked = act(scene(malamar(), protectedAlly), "malamar", "scovillain", swap);
    assert.equal(get(blocked, "malamar").ability, "contrary");
    assert.equal(get(blocked, "scovillain").ability, "moody");
    const user = { ...malamar(), traitState: { markers: ["battle-bond-used"] } };
    let room = act(scene(user), "malamar", "scovillain", swap);
    room = act(room, "malamar", "foe", swap);
    assert.equal(get(room, "malamar").ability, "pressure");
    assert.ok(get(room, "malamar").traitState.markers.includes("battle-bond-used"));
    const switched = swapTeamPokemonInSnapshot(room, "malamar", "kingambit");
    assert.equal(switched.room.benchTokens[0].ability, "contrary");
    assert.equal(get(switched.room, "foe").ability, "moody");
});

test("basic catalog records still provide the four native stage effects", () => {
    const basic = action => ({ ...action, stat_changes: [] });
    const attacked = act(scene(), "malamar", "foe", basic(superpower));
    assert.equal(get(attacked, "malamar").stages.attack, 1);
    let room = act(scene(), "malamar", "scovillain", swap);
    for (const action of [overheat, storm]) room = act(room, "scovillain", "foe", basic(action));
    assert.equal(get(room, "scovillain").stages["special-attack"], 4);
    room = act(scene(kingambit(), scovillain(), malamar()), "scovillain", "kingambit", basic(extract));
    assert.equal(get(room, "kingambit").stages.attack, 2);
    assert.equal(get(room, "kingambit").stages.defense, 0);
});
