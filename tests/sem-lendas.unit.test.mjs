import assert from "node:assert/strict";
import test from "node:test";
import { applyGimmick, canUseZMove, getGimmickChoices, endGimmick, advanceGimmickRound } from "../src/core/battleGimmicks.js";
import { addTeamToSnapshot, createRoomSnapshot, normalizeRoomSnapshot, startNewRoomBattle, updateSemLendasRoomSnapshot } from "../src/core/room.js";
import { completeTierRows, semLendasRanking, findSemLendasEntry, makeSemLendasPokemon, prepareSemLendasPartner, searchSemLendas, semLendasBattleForms, semLendasData, semLendasEntry, semLendasItems, semLendasMatchup, semLendasMoveClass, semLendasMovePools, semLendasRecordEntry, validateSemLendasTeam } from "../src/core/semLendas.js";
import { getPokemonSpriteSources } from "../src/core/pokemonSpriteSources.js";
import { createDexPartner } from "../src/core/team.js";
import { applyRecordAppearance } from "../src/core/pokemonRecordForms.js";
import { semLendasFormat } from "../src/core/semLendasFormat.js";
import { resolveCombatAction } from "../server/authoritativeActions.js";
import performancePanels from "../src/data/meta-desempenho.json" with {type:"json"};

const pokemon = (name, move, extra = {}) => ({ ...makeSemLendasPokemon(semLendasEntry(name)), moves: [move], ...extra });
const team = (id) => ({ id, name: id, pokemon: [
    pokemon("gengar", "shadow-ball", { teraType: "ghost" }),
    pokemon("blissey", "ice-beam", { item: "icium-z" }),
    pokemon("palafin", "flip-turn"),
    pokemon("shuckle", "power-split"),
    pokemon("ninjask", "protect"),
    pokemon("rampardos", "earthquake"),
] });
const setup = (mode, rules = 2) => normalizeRoomSnapshot({ ...createRoomSnapshot("Sem Lendas"), phase: "intervalo", semLendas: semLendasFormat(mode, rules) });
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
    const initial = setup("with", 1);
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
    assert.match(validateSemLendasTeam(roster, "with", 1)[0], /Mega equipada/);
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
    const errors = validateSemLendasTeam(unown, "with", 1);
    assert.deepEqual(validateSemLendasTeam(unown, "with"), []);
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

test("creating a Box from Sem Lendas uses the Pokédex partner defaults and retains the exact form", async () => {
    const entry = semLendasEntry("raichualola");
    const pokemon = {
        ...makeSemLendasPokemon(entry).species,
        abilities: [{ ability: { name: "surge-surfer" }, slot: 1 }],
        moves: [{ move: { name: "thunder-shock" }, version_group_details: [
            { level_learned_at: 1, move_learn_method: { name: "level-up" }, version_group: { name: "scarlet-violet" } },
        ] }],
    };
    const appearance = { id: entry.formId, pokemon: { name: entry.pokemonName }, sprites: { front_default: "/raichu-alola.png" } };
    const fetcher = async url => {
        if (url.endsWith(`pokemon/${entry.pokemonId}/`)) return pokemon;
        if (url.endsWith(`pokemon-form/${entry.formId}/`)) return appearance;
        if (url.endsWith(`pokemon-species/${entry.dex}/`)) return { gender_rate: 8 };
        return null;
    };
    const actual = await prepareSemLendasPartner(entry, "alola", fetcher);
    assert.deepEqual(actual, createDexPartner(applyRecordAppearance(pokemon, appearance), {
        id: "alola", genderRate: 8, formKey: entry.form, formId: entry.formId,
    }));
    assert.equal(actual.level, 5);
    assert.equal(actual.moves[0], "thunder-shock");
    assert.equal(actual.gender, "F");
    assert.equal(actual.formKey, "raichu-alola");
    await assert.rejects(prepareSemLendasPartner(entry, "alola", async () => null), /preparar/);
});

test("battle galleries resolve each eligible transformation with its own 2D sprite and attributes", () => {
    const charizard = semLendasBattleForms(semLendasEntry("charizard"));
    assert.deepEqual(charizard.map(form => form.name), ["Mega Charizard X", "Mega Charizard Y", "Gigantamax Charizard"]);
    assert.deepEqual(charizard.map(form => form.generation), [6, 6, 8]);
    assert.deepEqual(charizard[0].types, ["fire", "dragon"]);
    assert.deepEqual(charizard[1].types, ["fire", "flying"]);
    assert.deepEqual(semLendasBattleForms(semLendasEntry("absol")).map(form => form.name), ["Mega Absol", "Mega Absol Z"]);
    for (const entry of semLendasData.profiles) {
        const forms = semLendasBattleForms(entry);
        for (const [kind] of entry.routes) {
            if (["mega", "mega-z", "gmax"].includes(kind)) {
                assert.ok(forms.some(form => kind === "gmax" ? form.gimmick === "gmax"
                    : form.gimmick === "mega" && form.form.endsWith("-mega-z") === (kind === "mega-z")), entry.name);
            }
        }
        for (const form of forms) {
            assert.notEqual(form.pokemonId, entry.pokemonId);
            assert.equal(form.stats.length, 6);
            assert.ok(form.abilities.length && form.types.length && form.moves.length, form.name);
            assert.ok(getPokemonSpriteSources({ pokemonId: form.pokemonId, spriteKey: form.sprite }).static.length, form.name);
        }
    }
});

test("rankings are complete and explicitly keyed by the selected modality", () => {
    const cuts = [["S",90],["A",80],["B",70],["C",54],["D",43],["E",0]];
    for (const mode of ["without","with"]) {
        const ranks = semLendasData.profiles.map(p => semLendasRanking(p, mode));
        assert.equal(ranks.length,955);
        assert.ok(ranks.every(p => Number.isFinite(p.score) && p.score > 0 && p.score <= 100
            && p.tier === cuts.find(([,min]) => p.score >= min)[0]));
    }
    assert.ok(semLendasData.profiles.some(p => semLendasRanking(p,"without").tier !== semLendasRanking(p,"with").tier));
    assert.throws(() => semLendasRanking(semLendasData.profiles[0], "invalid"), /Modalidade/);
    assert.throws(() => semLendasRanking({ id:"absent" }, "without"), /ausente/);
    assert.equal(completeTierRows(5), 10);
    assert.equal(completeTierRows(4, 10), 12);
    assert.equal(completeTierRows(3, 20), 21);
});

test("independent trainer permissions allow Tera, Max and Z without losing persistent layers", () => {
    const initial = setup("with", 3);
    const roster = team("um");
    roster.pokemon[0].canDynamax = true;
    roster.pokemon[0].dynamaxLevel = 10;
    roster.pokemon[0].ability = "battle-bond";
    assert.deepEqual(validateSemLendasTeam(roster, "with", 3), []);
    const first = addRoster(initial, roster, "a");
    const second = addRoster(first.room, team("dois"), "b", "opponent");
    const room = startNewRoomBattle(second.room);
    const user = select(room, "gengar", "a");
    const tera = activateTera(room, user);
    const transformed = select(tera, "gengar", "a");
    const max = applyGimmick(transformed, "dyna", { snapshot: tera });
    assert.equal(max.applied, true, max.reason);
    const current = updateSemLendasRoomSnapshot(tera, normalizeRoomSnapshot({ ...tera, tokens: tera.tokens.map(t => t.id === user.id ? max.token : t) }));
    assert.deepEqual(current.semLendasUsed, ["player:a|tera", "player:a|dynamax"]);
    assert.equal(select(current, "gengar", "a").teraActive, true);
    assert.equal(endGimmick(select(current, "gengar", "a")).gimmickState.active, "tera");
    const z = useZ(current, select(current, "blissey", "a"), select(current, "blissey", "b")).nextSnapshot;
    assert.deepEqual(z.semLendasUsed, ["player:a|tera", "player:a|dynamax", "player:a|z"]);
    assert.equal(canUseZMove(select(z, "blissey", "a"), iceBeam, z), false);
    assert.equal(canUseZMove(select(z, "blissey", "b"), iceBeam, z), true);
    assert.equal(advanceGimmickRound(advanceGimmickRound(advanceGimmickRound(max.token))).teraActive, true);
});

test("Mundo Perdido remains legal without altering the confirmed configuration", () => {
    const roster = { pokemon: [
        pokemon("aerodactyl", "rock-slide", { ability: "battle-bond", item: "aerodactylite", teraType: "flying", moves: ["rock-slide","dual-wingbeat","earthquake","stealth-rock"] }),
        pokemon("ursalunabloodmoon", "blood-moon", { ability: "minds-eye", item: "silk-scarf", teraType: "normal", moves: ["blood-moon","earth-power","hyper-voice","vacuum-wave"] }),
        pokemon("basculegion", "last-respects", { ability: "adaptability", item: "choice-scarf", teraType: "ghost", moves: ["last-respects","wave-crash","aqua-jet","flip-turn"] }),
        pokemon("sneasler", "close-combat", { ability: "unburden", item: "focus-sash", teraType: "flying", moves: ["close-combat","dire-claw","fire-punch","acrobatics"] }),
        pokemon("dracovish", "fishious-rend", { ability: "strong-jaw", item: "choice-band", teraType: "grass", moves: ["fishious-rend","crunch","psychic-fangs","ice-fang"] }),
        pokemon("samurotthisui", "ceaseless-edge", { ability: "sharpness", item: "assault-vest", teraType: "poison", shiny: true, moves: ["ceaseless-edge","razor-shell","sacred-sword","sucker-punch"] }),
    ].map(p => ({ ...p, canDynamax: true, dynamaxLevel: 10 })) };
    assert.deepEqual(validateSemLendasTeam(roster, "with", 3), []);
    roster.pokemon[1].item = "normalium-z";
    assert.deepEqual(validateSemLendasTeam(roster, "with", 3), []);
    const initial = setup("with", 3);
    const first = addRoster(initial, roster, "a");
    assert.equal(first.reason, undefined);
    const room = startNewRoomBattle(first.room);
    const aero = select(room, "aerodactyl", "a");
    const formData = { id:10042, name:"aerodactyl-mega", types:[{type:{name:"rock"}},{type:{name:"flying"}}], abilities:[{ability:{name:"tough-claws"}}], stats: ["hp","attack","defense","special-attack","special-defense","speed"].map((name,i)=>({stat:{name},base_stat:[80,135,85,70,95,150][i]})) };
    const activate = (current,id) => {
        const user = select(current,"aerodactyl","a");
        const result = applyGimmick(user,id,{snapshot:current,...(id==="mega"?{formData}:{})});
        assert.equal(result.applied,true,result.reason);
        return updateSemLendasRoomSnapshot(current,normalizeRoomSnapshot({...current,tokens:current.tokens.map(t=>t.id===aero.id?result.token:t)}));
    };
    const mega = activate(room,"mega");
    assert.equal(select(mega,"aerodactyl","a").ability,"tough-claws");
    const max = activate(mega,"dyna");
    const tera = activate(max,"tera");
    const layered = select(tera,"aerodactyl","a");
    assert.deepEqual(tera.semLendasUsed,["player:a|mega","player:a|dynamax","player:a|tera"]);
    assert.equal(layered.teraActive,true);
    const restored=endGimmick(layered);
    assert.equal(restored.ability,"tough-claws");
    assert.equal(restored.speciesName,"aerodactyl-mega");
    assert.equal(restored.teraActive,true);
    assert.equal(endGimmick(restored,{reset:true}).ability,"battle-bond");
    assert.equal(tera.benchTokens.find(t=>t.semLendasEntry==="samurotthisui").shiny,true);
});

test("the historical v3 competition allows the custom Battle Bond only with gimmicks", () => {
    const roster = { id: "bond", name: "Bond", pokemon: [pokemon("aerodactyl", "rock-slide", { ability: "battle-bond" })] };
    assert.equal(semLendasFormat("without", 3).rules, 3);
    assert.match(validateSemLendasTeam(roster, "without", 3)[0], /Battle Bond.*Com gimmicks/);
    assert.deepEqual(validateSemLendasTeam(roster, "with", 3), []);
    const without = addRoster(setup("without", 3), roster, "a");
    assert.match(without.reason, /Battle Bond/);
    assert.equal(without.room.tokens.length + without.room.benchTokens.length, 0);
    const withBond = addRoster(setup("with", 3), roster, "a");
    assert.equal(withBond.reason, undefined);
    const joined = updateSemLendasRoomSnapshot(setup("with", 3), withBond.room);
    assert.equal(joined.tokens[0].ability, "battle-bond");
    assert.equal(joined.tokens[0].semLendasRules, 3);
    assert.equal(joined.tokens[0].semLendasMode, "with");
    assert.deepEqual(normalizeRoomSnapshot(JSON.parse(JSON.stringify(joined))).semLendas, semLendasFormat("with", 3));
    // Existing rules-2 rooms retain their historical choice, not silently rewritten.
    assert.deepEqual(validateSemLendasTeam(roster, "without", 2), []);
    const historical = addRoster(setup("without", 2), roster, "a");
    assert.equal(historical.room.tokens[0].ability, "battle-bond");
});

test("pure competition rejects a later injected Battle Bond or forged modality", () => {
    const roster = { id: "pure", name: "Pure", pokemon: [pokemon("aerodactyl", "rock-slide")] };
    const empty = setup("without", 3);
    const joined = updateSemLendasRoomSnapshot(empty, addRoster(empty, roster, "a").room);
    assert.equal(joined.tokens[0].semLendasMode, "without");
    for (const edits of [{ ability: "battle-bond" }, { semLendasMode: "with" }, { semLendasRules: 2 }]) {
        const forged = { ...joined, tokens: joined.tokens.map(token => ({ ...token, ...edits })) };
        assert.throws(() => updateSemLendasRoomSnapshot(joined, normalizeRoomSnapshot(forged)), /Battle Bond|Inscreva|configuração/);
    }
    assert.deepEqual(getGimmickChoices(joined.tokens[0], { snapshot: joined }), []);
});

test("each tier follows the four measured formats without a preset population", () => {
    const panels=performancePanels.restricted;
    assert.deepEqual(Object.keys(panels).sort(),semLendasData.profiles.map(p=>p.id).sort());
    for(const mode of ["without","with"]) {
        const counts=Object.fromEntries([..."SABCDE"].map(tier=>[tier,0]));
        for (const p of semLendasData.profiles) {
            const observed=panels[p.id][mode].slice(1,5);
            const mean=Math.min(100,Math.max(1,observed.reduce((a,b)=>a+b,0)/4));
            const {score,tier}=semLendasRanking(p,mode);
            assert.ok(Math.abs(score-mean)<=.055001,p.id);
            assert.equal(tier,"SABCDE"[[90,80,70,54,43].filter(x=>score<x).length],p.id);
            counts[tier]++;
        }
        assert.equal(Object.values(counts).reduce((a,b)=>a+b),semLendasData.profiles.length);
    }
});
test("v4 has no extra species, item, sleep, evasion, Baton Pass or Moody restrictions and requires legal starting abilities", () => {
    const roster = { pokemon: [
        pokemon("smeargle", "spore", { ability:"moody", item:"focus-sash", moves:["spore","baton-pass","minimize","entrainment"] }),
        pokemon("smeargle", "spore", { ability:"moody", item:"focus-sash", moves:["spore","baton-pass","minimize","entrainment"] }),
        pokemon("glalie", "sheer-cold", { ability:"moody", moves:["sheer-cold","protect","substitute"] }),
    ] };
    assert.equal(semLendasFormat("without").rules, 5);
    for (const mode of ["without", "with"]) {
        assert.deepEqual(validateSemLendasTeam(roster, mode), []);
        const init = setup(mode, 4);
        const result = addRoster(init, { ...roster, id:"legal" }, "a");
        assert.equal(result.reason, undefined);
        const joined = updateSemLendasRoomSnapshot(init, result.room);
        assert.equal(joined.semLendas.rules, 4);
        assert.deepEqual(normalizeRoomSnapshot(JSON.parse(JSON.stringify(joined))).semLendas, semLendasFormat(mode,4));
        const fake = { pokemon: [pokemon("aerodactyl", "rock-slide", {ability:"battle-bond"})] };
        assert.match(validateSemLendasTeam(fake, mode,4)[0], /habilidade oficial/);
        assert.equal(validateSemLendasTeam(fake,mode).length,mode==="with"?0:1);
    }
});
for (const [species, mode, move, type] of [
    ["gengar", "with", "shadow-ball", "ghost"],
    ["greninja", "with", "dark-pulse", "dark"],
]) test(`Battle Bond after a direct KO · ${species} · ${mode}`, () => {
    const me = { id: "me", name: "Me", pokemon: [pokemon(species, move, { ability: "battle-bond" })] };
    const them = { id: "them", name: "Them", pokemon: [pokemon("magikarp", "tackle")] };
    const first = addRoster(setup(mode, 5), me, "a");
    assert.equal(first.reason, undefined);
    updateSemLendasRoomSnapshot(setup(mode, 5), first.room);
    const second = addRoster(first.room, them, "b", "opponent");
    const battle = startNewRoomBattle(second.room);
    const attacker = select(battle, species, "a");
    const defender = select(battle, "magikarp", "b");
    const attack = { name: move, type: { name: type }, damage_class: { name: "special" },
        power: 80, pp: 15, accuracy: 100, target: { name: "selected-pokemon" }, meta: { category: { name: "damage" } } };
    const result = resolveCombatAction({
        snapshot: { ...battle, initiative: [attacker.id], turnIndex: 0,
            tokens: battle.tokens.map(t=>t.id===attacker.id ? {...t, declaredMove:move} : {...t,currentHp:1}) },
        role: "narrator", request: { attackerId: attacker.id, defenderId: defender.id, moveName:move, mode:"normal" },
        move: attack, random: () => 0.37,
    }).nextSnapshot;
    const boosted = select(result,species,"a");
    assert.equal(select(result,"magikarp","b").currentHp,0);
    for (const key of ["attack","special-attack","speed"]) assert.equal(boosted.stages[key],1);
    assert.ok(boosted.specialState.markers.includes("battle-bond-used"));
});

test("special recruitment requires gimmicks for enrollment", () => {
    const partner = makeSemLendasPokemon({...semLendasEntry("greninja"), pokemonId:10116,
        pokemonName:"greninja-battle-bond", form:"greninja-battle-bond", formId:10218, abilities:["battle-bond"]});
    partner.moves = ["dark-pulse"];
    const roster = { id:"special", name:"Special", pokemon:[partner] };
    assert.match(validateSemLendasTeam(roster, "without", 5)[0], /Com gimmicks/);
    assert.ok(addRoster(setup("without", 5),roster,"a").reason);
    const room = setup("with", 5);
    const added = addRoster(room, roster, "a");
    assert.equal(added.reason, undefined);
    const joined = updateSemLendasRoomSnapshot(room, added.room);
    assert.equal(joined.tokens[0].semLendasEntry,"greninja");
    assert.equal(joined.tokens[0].ability,"battle-bond");
});
