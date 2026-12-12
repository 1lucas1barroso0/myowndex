import zaForms from "../data/mega-za-forms.json" with { type: "json" };
import { traitSlug } from "./traitMechanics.js";

const stones = [
["abomasnow","abomasite"],["absol","absolite"],["aerodactyl","aerodactylite"],["aggron","aggronite"],
["alakazam","alakazite"],["altaria","altarianite"],["ampharos","ampharosite"],["audino","audinite"],
["banette","banettite"],["beedrill","beedrillite"],["blastoise","blastoisinite"],["blaziken","blazikenite"],
["camerupt","cameruptite"],["charizard","charizardite-x"],["charizard","charizardite-y"],
["diancie","diancite"],["gallade","galladite"],["garchomp","garchompite"],
["gardevoir","gardevoirite"],["gengar","gengarite"],["glalie","glalitite"],
["gyarados","gyaradosite"],["heracross","heracronite"],["houndoom","houndoominite"],
["kangaskhan","kangaskhanite"],["latias","latiasite"],["latios","latiosite"],
["lopunny","lopunnite"],["lucario","lucarionite"],["manectric","manectite"],
["mawile","mawilite"],["medicham","medichamite"],["metagross","metagrossite"],
["mewtwo","mewtwonite-x"],["mewtwo","mewtwonite-y"],["pidgeot","pidgeotite"],
["pinsir","pinsirite"],["sableye","sablenite"],["salamence","salamencite"],
["sceptile","sceptilite"],["scizor","scizorite"],["sharpedo","sharpedonite"],
["slowbro","slowbronite"],["steelix","steelixite"],["swampert","swampertite"],
["tyranitar","tyranitarite"],["venusaur","venusaurite"]
];
export const STONE_TO_SPECIES = new Map(stones.map(([species,item])=>[item,species]));

const newMegaStones = new Map(zaForms.entries.map(form => [form.item, form.name.split("-mega")[0]]));
const paradox = new Set(["great-tusk","scream-tail","brute-bonnet","flutter-mane","slither-wing","sandy-shocks","roaring-moon","walking-wake","gouging-fire","raging-bolt","iron-treads","iron-bundle","iron-hands","iron-jugulis","iron-moth","iron-thorns","iron-valiant","iron-leaves","iron-boulder","iron-crown"]);
const baseSpecies = token => traitSlug(token?.specialState?.transform?.base?.speciesName || token?.gimmickState?.persistentBase?.speciesName || token?.gimmickState?.base?.speciesName || token?.speciesName);
const speciesMatches = (actual, species) => actual === species || actual.startsWith(species + "-");

/** Intrinsic protection is separate from Sticky Hold and Substitute. Those
 * prevent the removal, but do not suppress the current Knock Off power bonus. */
export const hasProtectedHeldItem = token => {
    const item = traitSlug(token?.item);
    if (!item) return false;
    const species = baseSpecies(token);
    const megaSpecies = STONE_TO_SPECIES.get(item) || newMegaStones.get(item);
    if (megaSpecies && speciesMatches(species, megaSpecies)) return true;
    if (item.endsWith("-z")) return true;
    if (item === "blue-orb" && speciesMatches(species, "kyogre")) return true;
    if (item === "red-orb" && speciesMatches(species, "groudon")) return true;
    if (["griseous-orb","griseous-core"].includes(item) && speciesMatches(species,"giratina")) return true;
    if (item.endsWith("-plate") && speciesMatches(species,"arceus")) return true;
    if (item.endsWith("-drive") && speciesMatches(species,"genesect")) return true;
    if (item.endsWith("-memory") && speciesMatches(species,"silvally")) return true;
    if (item === "rusted-sword" && speciesMatches(species,"zacian")) return true;
    if (item === "rusted-shield" && speciesMatches(species,"zamazenta")) return true;
    if (["hearthflame-mask","wellspring-mask","cornerstone-mask"].includes(item) && speciesMatches(species,"ogerpon")) return true;
    if (item === "booster-energy" && paradox.has(species)) return true;
    return false;
};
