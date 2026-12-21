import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const here = new URL("./", import.meta.url);
const read = name => readFile(new URL(name, here), "utf8");
const [generator, forms, catalog, pokedex, evolution] = await Promise.all([
  read("atualizar-indice-gerador.py"),
  read("atualizar-indice-formas.py"),
  read("atualizar-catalogo-bilingue.py"),
  read("atualizar-descricoes-pokedex.py"),
  read("atualizar-caminhos-formas.py"),
]);

const pin = (source, name) => {
  const match = source.match(new RegExp(`^\\s*${name}\\s*=\\s*['"]([0-9a-f]{40})['"]`, "m"));
  if (!match) throw new Error(`Não foi possível localizar ${name}.`);
  return match[1];
};

const pokePins = new Set([pin(generator, "PIN"), pin(forms, "PIN"), pin(catalog, "PIN"), pin(pokedex, "API_SHA"), pin(evolution, "PIN")]);
if (pokePins.size !== 1) throw new Error("Os scripts usam commits PokeAPI diferentes.");
const POKEAPI_PIN = [...pokePins][0];
const POKEMINERS_PIN = pin(pokedex, "GO_SHA");
const SHOWDOWN_PIN = pin(catalog, "SHOWDOWN_PIN");

// The source revision must match the actual catalogue used by the rankings.
const [proofText, refreshText, itemBytes] = await Promise.all([
  read("../docs/catalog-text-provenance.json"),
  read("../docs/data-refresh-sources.json"),
  readFile(new URL("../public/catalog/v1/item.json", here)),
]);
const proof = JSON.parse(proofText);
const items = proof.outputs.find(output => output.file === "catalog/v1/item.json");
if (JSON.parse(refreshText).sources.showdown.commit !== SHOWDOWN_PIN ||
    proof.mechanicsSources.item.commit !== SHOWDOWN_PIN ||
    items?.sha256 !== createHash("sha256").update(itemBytes).digest("hex")) {
  throw new Error("O catálogo de itens e as fontes registradas estão fora de sincronia. Regenere o catálogo antes de recalcular os metas.");
}

const sources = [
  {
    repository: "PokeAPI/pokeapi",
    branch: "master",
    pin: POKEAPI_PIN,
    paths: [
      "data/v2/csv/pokemon_species.csv",
      "data/v2/csv/pokemon.csv",
      "data/v2/csv/pokemon_forms.csv",
      "data/v2/csv/pokemon_evolution.csv",
      "data/v2/csv/pokemon_stats.csv",
      "data/v2/csv/pokemon_abilities.csv",
      "data/v2/csv/pokemon_moves.csv",
      "data/v2/csv/pokemon_move_methods.csv",
      "data/v2/csv/pokemon_move_method_prose.csv",
      "data/v2/csv/types.csv",
      "data/v2/csv/pokemon_types.csv",
      "data/v2/csv/pokemon_types_past.csv",
      "data/v2/csv/versions.csv",
      "data/v2/csv/version_groups.csv",
      "data/v2/csv/pokemon_species_names.csv",
      "data/v2/csv/pokemon_species_flavor_text.csv",
      "data/v2/csv/ability_names.csv",
      "data/v2/csv/ability_prose.csv",
      "data/v2/csv/abilities.csv",
      "data/v2/csv/ability_flavor_text.csv",
      "data/v2/csv/move_names.csv",
      "data/v2/csv/move_effect_prose.csv",
      "data/v2/csv/moves.csv",
      "data/v2/csv/move_flavor_text.csv",
      "data/v2/csv/item_names.csv",
      "data/v2/csv/item_prose.csv",
      "data/v2/csv/items.csv",
      "data/v2/csv/item_flavor_text.csv",
      "data/v2/csv/type_names.csv",
    ],
  },
  {
    repository: "PokeMiners/pogo_assets",
    branch: "master",
    pin: POKEMINERS_PIN,
    paths: [
      "Texts/Latest APK/English.txt",
      "Texts/Latest APK/BrazilianPortuguese.txt",
      "Texts/Latest Remote/English.txt",
      "Texts/Latest Remote/BrazilianPortuguese.txt",
    ],
  },
  {
    repository: "smogon/pokemon-showdown",
    branch: "master",
    pin: SHOWDOWN_PIN,
    paths: [
      "data/text/abilities.ts",
      "data/text/moves.ts",
      "data/text/items.ts",
      "data/items.ts",
      "data/moves.ts",
      "data/mods/gen1/moves.ts",
      "data/mods/gen2/moves.ts",
      "data/mods/gen3/moves.ts",
      "data/mods/gen4/moves.ts",
      "data/mods/gen5/moves.ts",
      "data/mods/gen6/moves.ts",
      "data/mods/gen7/moves.ts",
      "data/mods/gen8/moves.ts",
      "data/mods/champions/moves.ts",
      "data/mods/champions/abilities.ts",
      "data/mods/champions/scripts.ts",
      "data/mods/gen7letsgo/moves.ts",
      "data/mods/gen8bdsp/moves.ts",
      "data/mods/gen3/scripts.ts",
    ],
  },
];

const token = process.env.GITHUB_TOKEN?.trim();
const headers = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "myowndex-source-freshness",
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
};

const encodePath = path => path.split("/").map(encodeURIComponent).join("/");
const blobSha = async ({ repository, path, ref }) => {
  if (!token) {
    const response = await fetch(`https://raw.githubusercontent.com/${repository}/${ref}/${encodePath(path)}`, { signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw new Error(`${repository}/${path} @ ${ref}: HTTP ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    return createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
  }
  const url = `https://api.github.com/repos/${repository}/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`;
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${repository}/${path} @ ${ref}: HTTP ${response.status}`);
  const value = await response.json();
  if (Array.isArray(value) || typeof value?.sha !== "string") throw new Error(`${repository}/${path}: resposta sem blob SHA.`);
  return value.sha;
};

// Auditado em 2026-10-23: smogon/pokemon-showdown alterou apenas a
// indentação de iceballData.contactHitCount em data/moves.ts. A instrução,
// metadados e comportamento não foram alterados. A exceção vincula os DOIS
// hashes: qualquer alteração posterior volta a bloquear a publicação.
const reviewedFormattingOnly = new Set([
  "smogon/pokemon-showdown/data/moves.ts:2808538db34d43f99338ee6ad380f74cee3655ce:a3b7cd8943a95a45e8775370a02130e66d788614",
]);

const tasks = sources.flatMap(source => source.paths.map(path => ({ ...source, path })));
const stale = [];
const reviewed = [];
let cursor = 0;

const worker = async () => {
  while (cursor < tasks.length) {
    const task = tasks[cursor++];
    const [pinnedSha, currentSha] = await Promise.all([
      blobSha({ ...task, ref: task.pin }),
      blobSha({ ...task, ref: task.branch }),
    ]);
    if (pinnedSha !== currentSha) {
      const reviewKey = `${task.repository}/${task.path}:${pinnedSha}:${currentSha}`;
      if (reviewedFormattingOnly.has(reviewKey)) reviewed.push(task);
      else stale.push({
        repository: task.repository,
        path: task.path,
        pin: task.pin,
        pinnedSha,
        currentSha,
      });
    }
  }
};

await Promise.all(Array.from({ length: Math.min(6, tasks.length) }, worker));

if (stale.length) {
  console.error("Fontes versionadas mudaram no upstream. Atualize, regenere e valide antes de continuar chamando esses dados de atuais:");
  for (const item of stale) console.error(`- ${item.repository}/${item.path} (${item.pinnedSha} -> ${item.currentSha})`);
  process.exitCode = 1;
} else {
  console.log(`Fontes revisadas: ${tasks.length - reviewed.length} arquivos idênticos aos pins; ${reviewed.length} alteração estritamente visual e de hash conhecido, revisada sem mudança semântica.`);
}
