import assert from "node:assert/strict";
import test from "node:test";
import { applyGimmick, canUseZMove, getGimmickChoices } from "../src/core/battleGimmicks.js";
import { addTeamToSnapshot, createRoomSnapshot, normalizeRoomSnapshot, startNewRoomBattle, updateSemLendasRoomSnapshot } from "../src/core/room.js";
import { findSemLendasEntry, makeSemLendasPokemon, searchSemLendas, semLendasData, semLendasEntry, semLendasItems, semLendasMatchup, semLendasMoveClass, semLendasMovePools, semLendasRecordEntry, validateSemLendasTeam } from "../src/core/semLendas.js";
import { semLendasFormat } from "../src/core/semLendasFormat.js";
import { resolveCombatAction } from "../server/authoritativeActions.js";

const pokemon = (name, move, extra = {}) => ({ ...makeSemLendasPokemon(semLendasEntry(name)), moves: [move], ...extra });
const team = (id) => ({ id, name: id, pokemon: [
    pokemon("gengar", "shadow-ball", { teraType: "ghost" }),
    pokemon("blissey", "ice-beam", { item: "icium-z" }),
    pokemon("palafin", "flip-turn"),
    pokemon("shuckle", "power-split"),
    pokemon("ninjask", "protect"),
    pokemon("rampardos", "earthquake"),
] });
const setup = mode => normalizeRoomSnapshot({ ...createRoomSnapshot("Sem Lendas"), phase: "intervalo", semLendas: semLendasFormat(mode) });
const addRoster = (room, roster, ownerPlayerId = "", side = "ally") =>
    addTeamToSnapshot(room, roster, side, ownerPlayerId, { activePokemonIds: roster.pokemon.slice(0, 2).map(x => x.id), benchRemaining: true });
const iceBeam = { name: "ice-beam", type: { name: "ice" }, damage_class: { name: "special" },
    power: 90, pp: 10, accuracy: 100, target: { name: "selected-pokemon" }, meta: { category: { name: "damage" } } };
const select = (room, kind, player) => room.tokens.find(token => token.semLendasEntry === kind && token.ownerPlayerId === player);
const activateTera = (room, token) => {
    const result = applyGimmick(token, "tera", { snapshot: room });
    assert.equal(result.applied, true, result.reason);
    return updateSemLendasRoomSnapshot(room, normalizeRoomSnapshot({
        ...room, tokens: room.tokens.map(member => member.id === token.id ? result.token : member),
    }));
};
const useZ = (room, user, target) => resolveCombatAction({
    snapshot: { ...room, initiative: [user.id], turnIndex: 0, tokens: room.tokens.map(token =>
        token.id === user.id ? { ...token, declaredMove: "ice-beam" } : token) }, role: "narrator", request: { useZMove: true, attackerId: user.id, defenderId: target.id, moveName: "ice-beam", mode: "normal" },
    move: iceBeam, random: () => 0.37,
});

test("the approved edition maps every representative and preserves the printed distribution", () => {
    const { profiles, excluded, chart } = semLendasData;
    assert.equal(profiles.length, 955);
    assert.equal(excluded.excluded_dex.length, 155);
    assert.equal(new Set(profiles.map(p => p.dex)).size, 870);
    assert.equal(new Set(profiles.map(p => p.types.slice().sort().join("/"))).size, 148);
    assert.deepEqual(Object.fromEntries([... "SABCDE"].map(tier => [tier, profiles.filter(p => p.tier === tier).length])), { S:79, A:280, B:244, C:257, D:74, E:21 });
    assert.equal(profiles.reduce((sum, p) => sum + p.moves.length, 0), 47306);
    assert.equal(profiles.filter(p => p.types.length === 1).length, 470);
    assert.equal(profiles.flatMap(p => Object.keys(chart).map(type => semLendasMatchup(type, p.types))).filter(value => value === 0).length, 617);
    for (const p of profiles) assert.equal(findSemLendasEntry(makeSemLendasPokemon(p)).entry?.id, p.id, p.name);
    assert.notEqual(semLendasEntry("zoroark").pokemonId, semLendasEntry("zoroarkhisui").pokemonId);
    assert.equal(profiles.filter(p => p.dex === 964).length, 1);
    assert.deepEqual(profiles.filter(p => p.dex === 982).map(p => p.weight).sort(), [392, 474]);
});

test("one excluded member refuses the whole team before placing any pieces", () => {
    for (const [identifier, resource, dex] of [["frigibax", 996, 996], ["sliggoo-hisui", 10241, 705], ["flutter-mane", 987, 987]]) {
        const prohibited = team(identifier);
        prohibited.pokemon[5] = { id: identifier, formKey: identifier, species: { id: resource, species: { url: `https://pokeapi.co/api/v2/pokemon-species/${dex}/` } } };
        for (const mode of ["with", "without"]) {
            const result = addRoster(setup(mode), prohibited);
            assert.match(result.reason, /banida/);
            assert.equal(result.room.tokens.length + result.room.benchTokens.length, 0);
        }
    }
});

test("competition starts with a full validated roster, retaining only chosen active Pokémon", () => {
    const initial = setup("with");
    const roster = team("um");
    assert.deepEqual(validateSemLendasTeam(roster, "with"), []);
    const first = addRoster(initial, roster, "a");
    assert.equal(first.reason, undefined);
    const checked = updateSemLendasRoomSnapshot(initial, first.room);
    assert.equal(checked.tokens.length, 2);
    assert.equal(checked.benchTokens.length, 4);
    assert.throws(() => updateSemLendasRoomSnapshot(initial, { ...first.room, benchTokens: [] }), /equipe inteira/);
    assert.equal(roster.pokemon[2].ability, "zero-to-hero");
    assert.match(addRoster(checked, team("outra"), "a").reason, /já tem/);
});

test("the gimmick ledger survives removal and serialization, with different trainers tracked independently", () => {
    const initial = setup("with");
    const first = addRoster(initial, team("um"), "a");
    const second = addRoster(first.room, team("dois"), "b", "opponent");
    const room = startNewRoomBattle(second.room);
    const user = select(room, "gengar", "a");
    const ally = select(room, "gengar", "b");
    const tera = activateTera(room, user);
    const restored = normalizeRoomSnapshot(JSON.parse(JSON.stringify({ ...tera, tokens: tera.tokens.filter(token => token.id !== user.id) })));
    assert.deepEqual(restored.semLendasUsed, ["player:a"]);
    assert.equal(canUseZMove(select(restored, "blissey", "a"), iceBeam, restored), false);
    assert.equal(canUseZMove(select(restored, "blissey", "b"), iceBeam, restored), true);
    assert.throws(() => useZ(restored, select(restored, "blissey", "a"), ally), /movimento Z/);
    const usedZ = useZ(restored, select(restored, "blissey", "b"), select(restored, "blissey", "a")).nextSnapshot;
    assert.deepEqual(usedZ.semLendasUsed, ["player:a", "player:b"]);
    assert.deepEqual(getGimmickChoices(ally, { snapshot: usedZ }), []);
    assert.deepEqual(startNewRoomBattle({ ...usedZ, initiative: [] }).semLendasUsed, []);
});

test("the no-gimmick mode blocks the action paths while ordinary rooms still allow them", () => {
    const roster = team("um");
    roster.pokemon[1].item = "";
    const initial = setup("without");
    const { room } = addRoster(initial, roster);
    const current = startNewRoomBattle(room);
    const user = select(current, "gengar", "");
    assert.equal(applyGimmick(user, "tera", { snapshot: current }).applied, false);
    const original = applyGimmick(user, "tera", { snapshot: { ...current, semLendas: null } });
    assert.equal(original.applied, true);
    assert.throws(() => updateSemLendasRoomSnapshot(current, normalizeRoomSnapshot({
        ...current, tokens: current.tokens.map(token => token.id === user.id ? original.token : token),
    })), /indisponível/);
    assert.equal(current.benchTokens.find(token => token.semLendasEntry === "palafin").ability, "zero-to-hero");
});

test("the regular Mega and the Mega Z stone each use their own repertoire", () => {
    const roster = team("Mega de Absol");
    roster.pokemon[0] = pokemon("absol", "assurance", { item: "absolite-z" });
    assert.match(validateSemLendasTeam(roster, "with")[0], /Mega equipada/);
    roster.pokemon[0].item = "absolite";
    assert.deepEqual(validateSemLendasTeam(roster, "with"), []);
});


test("search follows National numbers and team creation accepts 1–6 eligible Pokémon", () => {
    assert.equal(searchSemLendas("#0025")[0].id, "pikachu");
    assert.ok(searchSemLendas("001-009", "1").some(entry => entry.id === "bulbasaur"));
    assert.equal(searchSemLendas("Flutter Mane").length, 0);
    assert.equal(searchSemLendas("Zoroark").length, 2);
    const solo = { id: "solo", pokemon: [pokemon("gengar", "shadow-ball")] };
    assert.deepEqual(validateSemLendasTeam(solo, "without"), []);
    assert.equal(addRoster(setup("without"), solo).room.tokens.length, 1);
    assert.match(validateSemLendasTeam({ pokemon: [] }, "without")[0], /1 a 6/);
    assert.match(validateSemLendasTeam({ pokemon: Array(7).fill(solo.pokemon[0]) }, "without")[0], /1 a 6/);
    for (const mode of ["without", "with"]) {
        const six = team("Equipe de seis");
        if (mode === "without") six.pokemon[1].item = "";
        assert.deepEqual(validateSemLendasTeam(six, mode), []);
    }
    const [, attackRecord] = semLendasData.records.find(([name]) => name === "Ataque Especial");
    assert.deepEqual(attackRecord[0][0], ["Chandelure", "Vikavolt", "Cursola"]);
});


test("main and competitive Dex classify forms by debut, independently of National number", () => {
    for (const [number, base, variant, baseGen, formGen] of [
        ["0026", "raichu", "raichualola", "1", "7"],
        ["0194", "wooper", "wooperpaldea", "2", "9"],
        ["0571", "zoroark", "zoroarkhisui", "5", "8"],
        ["0901", "ursaluna", "ursalunabloodmoon", "8", "9"],
    ]) {
        assert.deepEqual(searchSemLendas(number, baseGen).map(entry => entry.id), [base]);
        assert.deepEqual(searchSemLendas(number, formGen).map(entry => entry.id), [variant]);
    }
    assert.ok(searchSemLendas("Floette", "6").some(entry => entry.id === "floetteeternal"));
    assert.equal(searchSemLendas("Ursaluna", "1").length, 0);
});

test("a gimmick configuration must have a legal route for the chosen moves", () => {
    const unown = team("sem rota");
    unown.pokemon[0] = pokemon("unown", "hidden-power", { canDynamax: true, teraType: "psychic" });
    const errors = validateSemLendasTeam(unown, "with");
    assert.ok(errors.some(error => /Dynamax/.test(error)));
    assert.ok(errors.some(error => /Terastalização/.test(error)));
    unown.pokemon[1].item = "";
    assert.deepEqual(validateSemLendasTeam(unown, "without"), []);
});

test("competitive profiles include every audited repertoire and open actual record forms", () => {
    for (const entry of semLendasData.profiles) {
        const pools = semLendasMovePools(entry, "with");
        assert.ok([...pools.values()].every(pool => pool.moves.every(move => semLendasMoveClass(move, pool.version))), entry.name);
        for (const [, version, moves] of entry.routes) {
            assert.ok(moves.every(index => pools.get(version).moves.includes(semLendasData.moves[index])), entry.name);
        }
    }
    for (const [, variants] of semLendasData.records) {
        for (const [names] of variants) {
            assert.ok(names.every(name => semLendasRecordEntry(name)?.entry), names.join(", "));
        }
    }
    const { entry, shown } = semLendasRecordEntry("Mega Starmie");
    assert.equal(entry.name, "Starmie");
    assert.equal(shown.stats.reduce((sum, value) => sum + value, 0), 620);
    assert.deepEqual(shown.abilities, ["huge-power"]);
    assert.notEqual(entry.pokemonId, shown.pokemonId);
});

test("team inscription uses verified held items beyond the former shortlist", () => {
    const bulbasaur = semLendasEntry("bulbasaur");
    assert.ok(semLendasItems(bulbasaur, "without").includes("black-belt"));
    assert.ok(semLendasItems(bulbasaur, "without").includes("sitrus-berry"));
    assert.ok(!semLendasItems(bulbasaur, "without").includes("black-sludge"));
    assert.deepEqual(semLendasItems(semLendasEntry("unown"), "without"), []);
    const member = pokemon("bulbasaur", "vine-whip", { item: "sitrus-berry" });
    assert.deepEqual(validateSemLendasTeam({ pokemon: [member] }, "without"), []);
    member.item = "black-sludge";
    assert.match(validateSemLendasTeam({ pokemon: [member] }, "without")[0], /troque o item/);
});
