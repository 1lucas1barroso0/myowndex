"""Build the pinned Sem Lendas edition from audit_inputs.json and its tier guide."""
import csv
import hashlib
import io
import json
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
audit_path, tiers_path, *local_pokemon = map(Path, sys.argv[1:])
raw = audit_path.read_bytes()
audit = json.loads(raw)
tiers = tiers_path.read_text(encoding="utf-8")

def read(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))

def key(value):
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD", value.lower()))

aliases = {
    "taurospaldeaaqua": "tauros-paldea-aqua-breed",
    "taurospaldeablaze": "tauros-paldea-blaze-breed",
    "taurospaldeacombat": "tauros-paldea-combat-breed",
    "darmanitangalar": "darmanitan-galar-standard",
    "meowsticf": "meowstic-female", "indeedeef": "indeedee-female",
    "basculegionf": "basculegion-female", "oinkolognef": "oinkologne-female",
    "maushold": "maushold-family-of-three", "mausholdfour": "maushold-family-of-four",
    "squawkabillyyellow": "squawkabilly-yellow-plumage",
}
forms_file = read("src/data/forms.json")
forms = forms_file["defaults"] + forms_file["entries"]
pokemon_url = f'https://raw.githubusercontent.com/PokeAPI/pokeapi/{forms_file["sourceCommit"]}/data/v2/csv/pokemon.csv'
if local_pokemon:
    pokemon_csv = local_pokemon[0].read_bytes()
else:
    with urlopen(pokemon_url, timeout=30) as response:
        pokemon_csv = response.read()
physical = {int(row["id"]): row for row in csv.DictReader(io.StringIO(pokemon_csv.decode()))}
species = read("src/data/species.json")
move_catalogue = read("public/catalog/v1/move.json")["entries"]
move_keys = {key(name): name for name in move_catalogue}
move_keys["visegrip"] = "vice-grip" # PokeAPI identifier for the move Vise Grip.
ability_keys = {key(name): name for name in read("public/catalog/v1/ability.json")["entries"]}
routes = {"Tera": "tera", "Stellar": "stellar", "Dynamax": "dyna", "Gigantamax": "gmax",
          "Mega": "mega", "Mega Z": "mega-z", "Z-Move": "z"}

used_moves = sorted({m for p in audit["profiles"] for kit in [p["kit"], *p["routes"]] for m in kit[-1]})
move_ids = {move: i for i, move in enumerate(used_moves)}
def move_indices(moves):
    return sorted(move_ids[m] for m in set(moves))

profiles = []
for row in audit["profiles"]:
    dex, ident = row["dex"], row["id"]
    name = species[dex - 1]["name"]
    form = next((f for f in forms if f["speciesId"] == dex and
                 (f["name"] == aliases.get(ident) or ident in (key(f["name"]), key(f["pokemonName"])))), None)
    assert form or ident == key(name), (dex, ident)
    pokemon_id = form["pokemonId"] if form else dex
    form_key = form["name"] if form else name
    types, stats, _, _, version, moves = row["kit"]
    profiles.append({
        "id": ident, "dex": dex, "name": row["name"], "species": name,
        "pokemonId": pokemon_id, "pokemonName": form["pokemonName"] if form else name,
        "form": form_key, "formId": form["formId"] if form else None,
        "sprite": form["spriteKey"] if form else str(dex),
        "tier": row["tier"], "score": row["score"], "types": [t.lower() for t in types],
        "stats": stats, "weight": int(physical.get(pokemon_id, {}).get("weight") or 0),
        "height": int(physical.get(pokemon_id, {}).get("height") or 0), "abilities": [ability_keys.get(key(n), n.lower().replace(" ", "-")) for n in row["abilities"]],
        "version": version, "moves": move_indices(moves),
        "routes": [[routes[kind], version, move_indices(pool)] for kind, _, _, _, _, version, pool in row["routes"]],
        "evolves": row["evolves"], "intrinsic": bool(row["states"]),
    })
markdown_rows = re.findall(r"^\| (.+?) \| ([\d,]+) \| ([SABCDE]) \|$", tiers, re.M)
rankings = {n: (float(v.replace(",", ".")), t) for n, v, t in markdown_rows}
assert len(rankings) == len(markdown_rows) == len(profiles)
assert set(rankings) == {p["name"] for p in profiles}
for profile in profiles:
    profile["score"], profile["tier"] = rankings[profile["name"]]
assert len(profiles) == len({p["form"] for p in profiles}) == 955
assert len({p["dex"] for p in profiles}) == 870
assert sum(len(p["moves"]) for p in profiles) == 47306
records = []
for line in re.findall(r"^\| \*\*(.+?)\*\* \| (.+?) \|$", tiers, re.M):
    if " **" not in line[1] or line[1].count(" | ") != 3:
        continue
    record = []
    for cell in line[1].split(" | "):
        names, value = re.fullmatch(r"(.+?) \*\*(\d+)\*\*", cell).groups()
        record.append([re.split(r", | e ", names), int(value)])
    records.append([line[0], record])
assert len(records) == 7
data = {
    "edition": "2026-12-06", "auditSha256": hashlib.sha256(raw).hexdigest(),
    "physicalSource": pokemon_url, "physicalSha256": hashlib.sha256(pokemon_csv).hexdigest(),
    "formsSource": forms_file["sourceCommit"], "excluded": audit["eligibility"],
    "versions": audit["versions"], "championsUnavailableItems": audit["unavailable_champions_items"],
    "moves": [move_keys[m] for m in used_moves],
    "moveTypes": {move_keys[m]: [entry.get("type", "").lower(), entry.get("category", "").lower()]
                  for m in used_moves
                  if (entry := move_catalogue.get(move_keys[m], {}).get("battleData", {}).get("base"))},
    "chart": {t.lower(): [[v.lower() for v in group] for group in groups] for t, groups in audit["chart"].items()},
    "profiles": profiles, "records": records,
}
with (ROOT / "src/data/sem-lendas.json").open("w", encoding="utf-8") as out:
    json.dump(data, out, ensure_ascii=False, separators=(",", ":"))

audit_profiles = {p["id"]: p for p in audit["profiles"]}
by_name = {p["name"]: p for p in profiles}
physical_forms = {row["identifier"]: row for row in physical.values()}
record_forms = {}
for names, _ in (cell for _, columns in records for cell in columns):
    for name in names:
        if not name.startswith("Mega ") or name in record_forms:
            continue
        owner = by_name[name.removeprefix("Mega ")]
        _, types, stats, ability, _, version, moves = next(
            route for route in audit_profiles[owner["id"]]["routes"] if route[0] == "Mega"
        )
        form = physical_forms[f'{owner["species"]}-mega']
        record_forms[name] = {
            "owner": owner["id"], "pokemonId": int(form["id"]), "name": name, "sprite": form["id"],
            "types": [t.lower() for t in types], "stats": stats, "version": version, "moves": move_indices(moves),
            "abilities": [ability_keys[key(ability)]], "weight": int(form["weight"] or 0),
        }

move_classes = {}
for card, (category, move_type, *_) in audit["cards"].items():
    version, move = card.split(":")
    slug = move_keys.get(move)
    if not slug:
        continue
    pair = [move_type.lower(), category.lower()]
    if pair != data["moveTypes"].get(slug):
        move_classes.setdefault(version, {})[slug] = pair

with (ROOT / "src/data/sem-lendas-references.json").open("w", encoding="utf-8") as out:
    json.dump({"recordForms": record_forms, "moveClasses": move_classes}, out, ensure_ascii=False, separators=(",", ":"))

def reference_csv(name):
    if local_pokemon:
        content = local_pokemon[0].with_name(name).read_bytes()
    else:
        with urlopen(pokemon_url.rsplit("/", 1)[0] + "/" + name, timeout=30) as response:
            content = response.read()
    return csv.DictReader(io.StringIO(content.decode()))

type_names = "normal fighting flying poison ground rock bug ghost steel fire water grass electric psychic ice dragon dark fairy".split()
special_ids = {profile["dex"] for profile in profiles if any(route[0] in ("mega", "mega-z", "gmax") for route in profile["routes"])}
transformations = {}
for resource, row in physical.items():
    slug = row["identifier"]
    dex = int(row["species_id"])
    if dex in special_ids and re.search(r"-(?:gmax|mega(?:-[xyz])?)$", slug):
        transformations[resource] = {
            "form": slug, "pokemonId": resource, "generation": 8 if slug.endswith("-gmax") else 6 if resource < 10278 else 9,
            "weight": 0 if slug.endswith("-gmax") else int(row["weight"] or 0),
        }

stats, types, abilities = defaultdict(dict), defaultdict(dict), defaultdict(dict)
ability_names = {int(row["id"]): row["identifier"] for row in reference_csv("abilities.csv")}
for filename, field, values, parse in [
    ("pokemon_stats.csv", "stat_id", stats, lambda row: int(row["base_stat"])),
    ("pokemon_types.csv", "slot", types, lambda row: type_names[int(row["type_id"]) - 1]),
    ("pokemon_abilities.csv", "slot", abilities, lambda row: ability_names[int(row["ability_id"])]),
]:
    for row in reference_csv(filename):
        resource = int(row["pokemon_id"])
        if resource in transformations:
            values[resource][int(row[field])] = parse(row)

for resource, row in transformations.items():
    for field, catalogue in [("stats", stats), ("types", types), ("abilities", abilities)]:
        row[field] = [value for _, value in sorted(catalogue[resource].items())]

with (ROOT / "src/data/sem-lendas-battle-forms.json").open("w", encoding="utf-8") as out:
    json.dump({row["form"]: row for row in transformations.values()}, out, ensure_ascii=False, separators=(",", ":"))
    out.write("\n")
