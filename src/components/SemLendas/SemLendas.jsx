import React, { useEffect, useMemo, useRef, useState } from "react";
import PokemonSprite from "../Shared/PokemonSprite.jsx";
import { DexSearch, DexGenerations } from "../Pokedex/DexSearch.jsx";
import DexEntryCard from "../Pokedex/DexEntryCard.jsx";
import GameIcon from "../Shared/GameIcon.jsx";
import { TYPE_COLORS, TYPE_TEXT_COLORS } from "../../core/mechanics.js";
import "../../pokedex-record.css";
import { formatEnglishName } from "../../core/names.js";
import { formatCanonicalItemName } from "../../core/copy.js";
import { decodeTeam, encodeTeam } from "../../core/teamShare.js";
import { normalizeTeam } from "../../core/team.js";
import { revealInScrollArea } from "../../core/scroll.js";
import { SEM_LENDAS_MODES } from "../../core/semLendasFormat.js";
import {
    copySemLendasTeam, searchSemLendas, findSemLendasEntry, makeSemLendasPokemon, semLendasData,
    semLendasItems, semLendasMatchup, semLendasMoves, semLendasRoutes, validateSemLendasTeam, SEM_LENDAS_TEAM_LIMIT,
} from "../../core/semLendas.js";

const { profiles, chart, records, excluded, versions } = semLendasData;
const TIERS = ["S", "A", "B", "C", "D", "E"];
const TIER_COLORS = { S: "#b57e0b", A: "#b52745", B: "#177b69", C: "#2676b8", D: "#8056a3", E: "#9a633d" };
const TIER_PAGE = 8;
const TYPE_NAMES = { normal: "Normal", fire: "Fogo", water: "Água", electric: "Elétrico", grass: "Planta", ice: "Gelo",
    fighting: "Lutador", poison: "Veneno", ground: "Terra", flying: "Voador", psychic: "Psíquico", bug: "Inseto",
    rock: "Pedra", ghost: "Fantasma", dragon: "Dragão", dark: "Sombrio", steel: "Aço", fairy: "Fada", stellar: "Stellar" };
const ATTRIBUTE_NAMES = ["HP", "Ataque", "Defesa", "Ataque Especial", "Defesa Especial", "Velocidade inicial"];
const ROUTES = { mega: "Mega Evolução", "mega-z": "Mega Z", dyna: "Dynamax", gmax: "Gigantamax", tera: "Terastalização", stellar: "Tera Stellar", z: "Movimento Z" };
const SHORT_ROUTES = { tera: "Tera", stellar: "Tera", dyna: "Dynamax", gmax: "G-Max", mega: "Mega", "mega-z": "Mega Z", z: "Z" };
const TABS = { rules: "Regras", pokemon: "Pokémon", data: "Dados", team: "Equipe" };
const TAB_ICONS = { rules: "guide", pokemon: "dex", data: "types", team: "pc" };
const EMPTY_FILTERS = { search: "", generation: "all", type: "", combo: "", tier: "", gimmick: "" };
const displayNumber = number => number.toLocaleString("pt-BR");
const comboKey = types => [...types].sort().join("/");
const typeStyle = type => ({ "--sl-type": TYPE_COLORS[type] });
const ranked = [...profiles].sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier)
    || b.score - a.score || a.dex - b.dex || a.name.localeCompare(b.name, "pt-BR"));
const comboCounts = new Map();
const routeCounts = Object.fromEntries(Object.keys(ROUTES).map(key => [key, 0]));
const typeCounts = Object.fromEntries(Object.keys(chart).map(type => [type, 0]));
const tierCounts = Object.fromEntries(TIERS.map(tier => [tier, 0]));
const singleType = profiles.filter(entry => entry.types.length === 1).length;
for (const entry of profiles) {
    const combo = comboKey(entry.types);
    comboCounts.set(combo, (comboCounts.get(combo) || 0) + 1);
    tierCounts[entry.tier]++;
    for (const kind of new Set(entry.routes.map(([route]) => route))) routeCounts[kind]++;
    entry.types.forEach(type => typeCounts[type]++);

}
const combinations = [...comboCounts].sort(([left], [right]) => comboLabel(left).localeCompare(comboLabel(right), "pt-BR"));
const popularCombos = combinations.filter(([combo]) => combo.includes("/")).sort((left, right) => right[1] - left[1]);
const sortedTypes = Object.keys(chart).sort((left, right) => TYPE_NAMES[left].localeCompare(TYPE_NAMES[right], "pt-BR"));
const displayFactor = factor => ({ 0: "×0", 0.25: "×¼", 0.5: "×½", 1: "×1", 2: "×2", 4: "×4" })[factor];
const megaRecordOwner = { "Mega Heracross": "Heracross", "Mega Mawile": "Mawile", "Mega Steelix": "Steelix",
    "Mega Aggron": "Aggron", "Mega Alakazam": "Alakazam", "Mega Chandelure": "Chandelure", "Mega Starmie": "Starmie" };
function comboLabel(combo) {
    return combo.split("/").map(type => TYPE_NAMES[type]).sort((a, b) => a.localeCompare(b, "pt-BR")).join(" / ");
}
function Sprite({ entry }) {
    return <PokemonSprite pokemonId={entry.pokemonId} spriteKey={entry.sprite} strictAppearance className="sl-sprite" />;
}
function Type({ type }) {
    return <span className="record-type-chip sl-type" style={{ backgroundColor: TYPE_COLORS[type], color: TYPE_TEXT_COLORS[type] }}>{TYPE_NAMES[type]}</span>;
}
function Choice({ options, value, onChange, label, empty }) {
    return <label className="sl-field"><span>{label}</span><select aria-label={label} value={value} onChange={event => onChange(event.target.value)}>
        {empty != null && <option value="">{empty}</option>}
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select></label>;
}
function SectionNav({ options, icons, label, value, onChange }) {
    return <nav className="sl-nav guide-chapters" aria-label={label}>{Object.entries(options).map(([key, text]) =>
        <button className="room-secondary-button" type="button" key={key} aria-pressed={value === key} onClick={() => onChange(key)}>
            {icons && <GameIcon name={icons[key]} />}{text}
        </button>)}</nav>;
}

const RULES = [
    ["Equipe", "Inscreva de 1 a 6 Pokémon por treinador. A mesa define quantos começam em campo."],
    ["Elegibilidade", "Lendários, míticos, pseudolendários, Ultra Beasts e Pokémon Paradoxo ficam fora, incluindo suas linhas evolutivas."],
    ["Modalidades", "Com gimmicks, cada treinador tem uma ativação por batalha. Em lutas sem treinadores, o limite vale por combatente. Transformações próprias da espécie valem nas duas modalidades."],
    ["Recursos", "Mega Evolução, Mega Z, Movimento Z, Dynamax, Gigantamax e Terastalização seguem os requisitos da forma, do item e dos golpes. A mesa combina as interações entre jogos."],
];

function Rules() {
    return <section className="game-panel sl-panel sl-rules" aria-label="Regras do campeonato">
        <ol>{RULES.map(([heading, body]) => <li key={heading}><h3>{heading}</h3><p>{body}</p></li>)}</ol>
        <details className="sl-disclosure"><summary>Como as formas e os tiers são contados</summary>
            <p>As modalidades aceitam os mesmos {profiles.length} Pokémon e formas. Variantes regionais e formas independentes com diferenças de batalha têm entrada própria. Cores, habilidades alternativas e transformações em combate compartilham a entrada regular.</p>
        </details>
    </section>;
}

function ProfileDialog({ selected, mode, onClose, onAdd, teamFull }) {
    const ref = useRef(null);
    const [section, setSection] = useState("overview");
    const entry = selected?.entry;
    const record = selected?.record;
    useEffect(() => {
        const dialog = ref.current;
        if (entry && !dialog.open) {
            setSection("overview");
            dialog.showModal();
        }
    }, [entry]);

    const close = () => ref.current.close();
    const heldItems = entry && section === "equipment" ? semLendasItems(entry, "without") : [];
    const gimmickItems = entry && mode === "with" && section === "equipment" ? semLendasItems(entry, "with").filter(item => !heldItems.includes(item)) : [];
    return <dialog ref={ref} className="record-shell sl-dialog" onClose={onClose} aria-labelledby="sl-profile-name">
        {entry && <>
            <header className="record-topbar sl-detail-head">
                <div className="record-header">
                    <div className="sl-profile-meta">No. {String(entry.dex).padStart(4, "0")}</div>
                    <h2 id="sl-profile-name">{entry.name}</h2>
                </div>
                <button type="button" className="record-close" onClick={close} autoFocus>Fechar</button>
            </header>
            <div className="sl-detail-inner">
                <aside className="record-overview sl-profile-identity">
                    <div className="record-sprite-stage sl-profile-sprite"><Sprite entry={entry} /></div>
                    <div className="record-types">{entry.types.map(type => <Type key={type} type={type} />)}</div>
                    <dl className="sl-profile-facts">
                        <div><dt>Habilidades</dt><dd>{entry.abilities.map(formatEnglishName).join(" · ") || "Sem habilidade na referência"}</dd></div>
                        {entry.weight > 0 && <div><dt>Peso</dt><dd>{displayNumber(entry.weight / 10)} kg</dd></div>}
                    </dl>
                    {teamFull
                        ? <p className="sl-profile-full">Equipe completa · 6/6</p>
                        : <button type="button" className="record-add-partner" onClick={() => { close(); onAdd(entry); }}>
                            <span className="record-mini-ball" aria-hidden="true" /> Adicionar à equipe</button>}
                </aside>
                <section className="record-details">
                    <SectionNav label="Seções da ficha" options={{ overview: "Atributos", moves: "Golpes", equipment: "Recursos" }}
                        icons={{ overview: "types", moves: "move", equipment: "pc" }} value={section} onChange={setSection} />
                    <div className="record-body sl-profile-body">
                        {section === "overview" && <>
                            {record && <div className="species-description sl-record-detail"><h3>{record.name} · {record.measure} {record.value}</h3><p>{record.explanation}</p></div>}
                            <section className="record-stats" aria-label="Atributos base">
                                {entry.stats.map((value, index) => <div key={ATTRIBUTE_NAMES[index]}>
                                    <div className="record-stat-heading"><span>{ATTRIBUTE_NAMES[index]}</span><strong>{value}</strong></div>
                                    <div className="record-stat-track" aria-hidden="true"><div className="record-stat-fill" style={{ width: `${value / 255 * 100}%`, backgroundColor: TYPE_COLORS[entry.types[0]] }} /></div>
                                </div>)}
                            </section>
                            <details className="sl-disclosure"><summary>Fraquezas e resistências</summary>
                                <div className="sl-match-groups">
                                    {[
                                        ["Fraquezas", value => value > 1],
                                        ["Resistências", value => value > 0 && value < 1],
                                        ["Imunidades", value => value === 0],
                                    ].map(([label, fits]) => {
                                        const types = sortedTypes.map(type => [type, semLendasMatchup(type, entry.types)]).filter(([, value]) => fits(value));
                                        return types.length > 0 && <div key={label}><strong>{label}</strong><div className="sl-type-match">{types.map(([type, value]) =>
                                            <span key={type}><Type type={type} /> {value > 0 && <b>{displayFactor(value)}</b>}</span>)}</div></div>;
                                    })}
                                </div>
                            </details>
                        </>}
                        {section === "moves" && <>
                            <p className="sl-muted">Golpes legais · {formatEnglishName(versions[entry.version]?.name)}</p>
                            <ul className="sl-move-list">{semLendasMoves(entry).map(move => <li key={move}>{formatEnglishName(move)}</li>)}</ul>
                        </>}
                        {section === "equipment" && <>
                            <section><h3>Itens compatíveis</h3><p>{heldItems.map(formatCanonicalItemName).join(" · ") || "Sem item segurado na referência."}</p></section>
                            {mode === "with" && <section><h3>Gimmicks</h3>
                                {gimmickItems.length > 0 && <p className="sl-muted">{gimmickItems.map(formatCanonicalItemName).join(" · ")}</p>}
                                {entry.routes.length ? entry.routes.map(([route, version, moves]) => <details className="sl-disclosure" key={route}>
                                    <summary>{ROUTES[route]} · {moves.length} golpes</summary>
                                    <p className="sl-muted">{formatEnglishName(versions[version]?.name)}</p>
                                    <p>{moves.map(index => formatEnglishName(semLendasData.moves[index])).join(" · ")}</p>
                                </details>) : <p>Esta forma não tem gimmicks disponíveis.</p>}
                            </section>}
                            {entry.intrinsic && <p>A transformação própria da espécie depende das condições do Pokémon em batalha.</p>}
                        </>}
                    </div>
                </section>
            </div>
        </>}
    </dialog>;
}

function BarList({ rows, label, onPick, typed = false }) {
    const max = Math.max(...rows.map(([, count]) => count));
    return <ul className="sl-bars" aria-label={label}>{rows.map(([key, count]) => <li key={key}>
        <button type="button" className="room-secondary-button" onClick={() => onPick(key)}>
            <span>{typed ? TYPE_NAMES[key] : `Tier ${key}`}</span><span className="sl-bar" aria-hidden="true" style={typed ? typeStyle(key) : { "--sl-type": TIER_COLORS[key] }}><i style={{ width: `${100 * count / max}%` }} /></span><b>{count}</b>
        </button>
    </li>)}</ul>;
}

const recordMechanic = {
    "Darmanitan de Galar": "Gorilla Tactics multiplica o Ataque base de 140 por 1,5 nesta escala.",
    "Mega Mawile": "Huge Power dobra o Ataque base de 105 nesta escala.",
    "Mega Starmie": "Huge Power dobra o Ataque base de 100 e acrescenta 100 à soma de 620 nesta escala.",
    Ninjask: "Speed Boost age ao fim do turno do Pokémon. O recorde usa a Velocidade inicial.",
    Slaking: "Truant mantém os atributos-base e interfere na frequência das ações.",
};
function MetaData({ mode, onFilter, onRecord }) {
    const [ownAbility, setOwnAbility] = useState("base");
    const column = (mode === "with" ? 2 : 0) + Number(ownAbility === "ability");
    return <div className="sl-data">
        <div className="sl-data-grid">
            <section className="game-panel sl-panel"><h3>Por tipo</h3>
                <p className="sl-muted">{singleType} de tipo único e {profiles.length - singleType} de tipo duplo. Cada tipo conta separadamente.</p>
                <BarList label="Quantidade por tipo" rows={Object.entries(typeCounts).sort((a, b) => b[1] - a[1])} typed onPick={type => onFilter({ type })} />
            </section>
            <section className="game-panel sl-panel"><h3>Por tier</h3>
                <p className="sl-muted">{profiles.length} elegíveis · {excluded.excluded_dex.length + 66} banidos</p>
                <BarList label="Quantidade por tier" rows={Object.entries(tierCounts)} onPick={tier => onFilter({ tier })} />
            </section>
        </div>
        <section className="game-panel sl-panel">
            <div className="sl-section-head">
                <h3>Recordes de atributos</h3>
                <Choice label="Referência" value={ownAbility} onChange={setOwnAbility}
                    options={[["base", "Atributos base"], ["ability", "Com habilidade própria"]]} />
            </div>
            <p className="sl-muted">Valores na escala da Pokédex.</p>
            <dl className="sl-records">{records.map(([measure, variants]) => {
                const [names, value] = variants[column];
                return <div key={measure} className="sl-record-card">
                    <dt><span>{measure}</span><strong>{value}</strong></dt>
                    <dd>{names.map(name => <button key={name} type="button" className="sl-record-link" onClick={() => onRecord(name, measure, value,
                        recordMechanic[name] || (megaRecordOwner[name] ? `${name} tem este valor após a Mega Evolução.` : "Valor de referência da própria forma na escala da Pokédex."))}>{name}<span aria-hidden="true">›</span></button>)}</dd>
                </div>;
            })}</dl>
        </section>
        {mode === "with" && <section className="game-panel sl-panel"><h3>Compatibilidade por gimmick</h3>
            <div className="sl-mode-resources">{Object.entries(ROUTES).map(([kind, label]) =>
                <button key={kind} className="room-secondary-button" type="button" onClick={() => onFilter({ gimmick: kind })}>
                    {label} <strong>{routeCounts[kind]}</strong>
                </button>)}</div>
        </section>}
        <TypeCombinations onFilter={onFilter} />
    </div>;
}

function TypeCombinations({ onFilter }) {
    const [type, setType] = useState("");
    const [limit, setLimit] = useState(8);
    const entries = popularCombos.filter(([combo]) => !type || combo.split("/").includes(type));
    return <section className="game-panel sl-panel">
        <div className="sl-section-head"><h3>Combinações de tipos</h3>
            <Choice label="Tipo na combinação" value={type} empty="Todos" options={sortedTypes.map(key => [key, TYPE_NAMES[key]])}
                onChange={value => { setType(value); setLimit(8); }} /></div>
        <div className="sl-combo-grid">{entries.slice(0, limit).map(([combo, count]) => <button className="sl-combo" key={combo}
            aria-label={`${comboLabel(combo)}, ${count} entradas`} type="button" onClick={() => onFilter({ combo })}>
            <span>{combo.split("/").map(key => <Type key={key} type={key} />)}</span><strong>{count}</strong>
        </button>)}</div>
        {entries.length > limit && <button className="room-secondary-button sl-more-combos" type="button" onClick={() => setLimit(current => current + 12)}>Mostrar mais combinações</button>}
    </section>;
}

function TeamRecruitment({ onMember }) {
    const [query, setQuery] = useState("");
    const [limit, setLimit] = useState(8);
    const entries = useMemo(() => searchSemLendas(query), [query]);
    return <div className="sl-recruit-panel">
        <DexSearch value={query} onChange={value => { setQuery(value); setLimit(8); }} />
        <div className="sl-pick-list">{entries.slice(0, limit).map(entry => <button type="button" className="sl-pick" key={entry.id}
            aria-label={`Adicionar ${entry.name}`} onClick={() => onMember(makeSemLendasPokemon(entry))}>
            <Sprite entry={entry} /><span><strong>{entry.name}</strong><small>No. {String(entry.dex).padStart(4, "0")}</small></span><b aria-hidden="true">+</b>
        </button>)}</div>
        {!entries.length && <p className="sl-muted" role="status">Nenhum Pokémon elegível corresponde à busca.</p>}
        {entries.length > limit && <button className="room-secondary-button" type="button" onClick={() => setLimit(current => current + 8)}>Mostrar mais Pokémon</button>}
    </div>;
}

function GimmickSettings({ entry, pokemon, onChange }) {
    const routes = semLendasRoutes(entry, pokemon);
    const teraTypes = [...(routes.tera ? sortedTypes : []), ...(routes.stellar ? ["stellar"] : [])];
    const dynamax = pokemon.canGMax ? "gmax" : pokemon.canDynamax ? "dyna" : "";
    if (!teraTypes.length && !pokemon.teraType && !routes.dyna && !routes.gmax && !dynamax) return null;
    if (pokemon.teraType && !teraTypes.includes(pokemon.teraType)) teraTypes.unshift(pokemon.teraType);
    const maxOptions = [
        ...(routes.dyna || dynamax === "dyna" ? [["dyna", "Dynamax"]] : []),
        ...(routes.gmax || dynamax === "gmax" ? [["gmax", "Gigantamax"]] : []),
    ];
    return <fieldset className="sl-gimmick-fields"><legend>Gimmicks</legend>
        {teraTypes.length > 0 && <Choice label="Tipo Tera" value={pokemon.teraType} empty="Sem Terastalização"
            options={teraTypes.map(type => [type, TYPE_NAMES[type] || type])} onChange={teraType => onChange({ teraType })} />}
        {maxOptions.length > 0 && <Choice label="Dynamax" value={dynamax} empty="Nenhum" options={maxOptions}
            onChange={value => onChange({ canDynamax: Boolean(value), canGMax: value === "gmax" })} />}
    </fieldset>;
}

function TeamEditor({ mode, teams, team, setTeam, active, setActive, onLaunch }) {
    const [importCode, setImportCode] = useState("");
    const [picking, setPicking] = useState(false);
    const [notice, setNotice] = useState("");
    const issues = validateSemLendasTeam(team, mode);
    const size = team.pokemon.length;
    const activeCount = Math.min(active, size);
    const addMember = member => {
        setTeam(current => current.pokemon.length < SEM_LENDAS_TEAM_LIMIT
            ? { ...current, pokemon: [...current.pokemon, member] } : current);
        setPicking(false);
        setNotice("");
        requestAnimationFrame(() => {
            const slot = document.getElementById(member.id);
            if (!slot) return;
            slot.open = true;
            const summary = slot.querySelector("summary");
            summary.focus({ preventScroll: true });
            revealInScrollArea(summary);
        });
    };
    const update = (id, patch) => setTeam(previous => ({ ...previous,
        pokemon: previous.pokemon.map(pokemon => pokemon.id === id ? { ...pokemon, ...patch } : pokemon) }));
    const importTeam = async () => {
        try {
            setTeam(copySemLendasTeam(await decodeTeam(importCode)));
            setNotice("Equipe importada.");
            setImportCode("");
        } catch { setNotice("Esse código de equipe não pôde ser aberto."); }
    };
    const exportTeam = async () => {
        try { setImportCode(await encodeTeam(team)); setNotice("Código gerado."); }
        catch { setNotice("Não foi possível gerar o código da equipe."); }
    };
    return <section className="game-panel sl-panel sl-team" aria-label="Preparação da equipe">
        <div className="sl-section-head sl-team-heading">
            <h3>Equipe <span className="sl-tally">{size}/6</span></h3>
            {size < SEM_LENDAS_TEAM_LIMIT && <button className={picking || !issues.length ? "room-secondary-button" : "room-primary-button"}
                type="button" aria-expanded={picking} onClick={() => setPicking(current => !current)}>
                {picking ? "Fechar seleção" : "Adicionar Pokémon"}
            </button>}
        </div>
        {picking && size < SEM_LENDAS_TEAM_LIMIT && <TeamRecruitment onMember={addMember} />}
        <details className="sl-disclosure sl-team-options"><summary>Opções da equipe</summary>
            <div className="sl-team-controls">
                <label className="sl-field"><span>Nome da equipe</span><input value={team.name} maxLength={80}
                    onChange={event => setTeam({ ...team, name: event.target.value })} /></label>
                {teams.length > 0 && <Choice label="Copiar do PC" value="" empty="Escolher Box" options={teams.map(box => [box.id, box.name])}
                    onChange={id => {
                        const source = teams.find(box => box.id === id);
                        if (source) setTeam(copySemLendasTeam(source));
                    }} />}
            </div>
            <details className="sl-disclosure"><summary>Código de equipe</summary>
                <label className="sl-field"><span>Código do MyOwnDex</span><textarea value={importCode} onChange={event => setImportCode(event.target.value)} /></label>
                <div className="sl-controls">
                    <button type="button" className="room-secondary-button" onClick={importTeam} disabled={!importCode.trim()}>Importar</button>
                    <button type="button" className="room-secondary-button" onClick={exportTeam} disabled={Boolean(issues.length)}>Gerar código</button>
                </div>
            </details>
        </details>
        {notice && <p role="status">{notice}</p>}
        <div className="sl-team-grid">{team.pokemon.map(pokemon => {
            const found = findSemLendasEntry(pokemon);
            const entry = found.entry;
            const moves = entry ? semLendasMoves(entry) : [];
            const items = entry ? semLendasItems(entry, mode).map(item => [item, formatCanonicalItemName(item)]) : [];
            if (pokemon.item && !items.some(([item]) => item === pokemon.item)) items.unshift([pokemon.item, `${formatCanonicalItemName(pokemon.item)} · indisponível`]);
            return <details className="sl-roster-card sl-disclosure" id={pokemon.id} name="sl-roster" key={pokemon.id}>
                <summary>{entry && <Sprite entry={entry} />}<span>{entry?.name || formatEnglishName(pokemon.formKey || pokemon.species?.name)}</span></summary>
                <div className="sl-roster-fields">{entry ? <>
                    <Choice label="Habilidade" value={pokemon.ability} empty="Escolher" options={entry.abilities.map(name => [name, formatEnglishName(name)])} onChange={ability => update(pokemon.id, { ability })} />
                    <Choice label="Item segurado" value={pokemon.item} empty="Sem item" options={items} onChange={item => update(pokemon.id, { item })} />
                    {Array.from({ length: 4 }, (_, index) => <Choice key={index} label={`Golpe ${index + 1}`} value={pokemon.moves[index] || ""} empty="Vaga livre"
                        options={moves.filter(move => !pokemon.moves.some((current, slot) => current === move && slot !== index)).map(move => [move, formatEnglishName(move)])}
                        onChange={move => { const selected = [...pokemon.moves]; selected[index] = move; update(pokemon.id, { moves: selected }); }} />)}
                    {mode === "with" && <GimmickSettings entry={entry} pokemon={pokemon} onChange={patch => update(pokemon.id, patch)} />}
                    {(pokemon.customStats || pokemon.customTypes?.length > 0) && <button type="button" className="room-secondary-button" onClick={() => update(pokemon.id, { customStats: null, customTypes: [] })}>Restaurar atributos e tipos oficiais</button>}
                </> : <p>{found.error}.</p>}
                <button type="button" className="sl-remove-member" onClick={() => setTeam({ ...team, pokemon: team.pokemon.filter(member => member.id !== pokemon.id) })}>Retirar da equipe</button></div>
            </details>;
        })}</div>
        {issues.length > 0 && team.pokemon.length > 0 && <ul className="sl-issues" aria-label="Pendências para inscrição">{issues.map((issue, i) => <li key={`${i}:${issue}`}>{issue}</li>)}</ul>}
        {!issues.length && <div className="sl-team-footer">
            {size > 1 && <Choice label="Começam em campo" options={Array.from({ length: size }, (_, i) => [i + 1, i + 1])} value={activeCount} onChange={value => setActive(Number(value))} />}
            <button type="button" className="room-primary-button"
                onClick={() => onLaunch({ mode, team: normalizeTeam(team), activeIds: team.pokemon.slice(0, activeCount).map(pokemon => pokemon.id) })}>Seguir para a Sala</button>

        </div>}
    </section>;
}

export default function SemLendas({ teams, draft, setDraft, onLaunch }) {
    const [tab, setTab] = useState(draft?.tab || "rules");
    const [mode, setMode] = useState(draft?.mode || "without");
    const [team, setTeam] = useState(() => draft?.team || normalizeTeam({ name: "Minha equipe" }));
    const [filters, setFilters] = useState({ ...EMPTY_FILTERS, ...draft?.filters });
    const [active, setActive] = useState(draft?.active || 1);
    const [visibleByTier, setVisibleByTier] = useState({});
    const [selected, setSelected] = useState(null);
    const [added, setAdded] = useState("");
    const workspace = useRef(null);
    useEffect(() => {
        setDraft({ tab, mode, team, filters, active });
    }, [tab, mode, team, filters, active, setDraft]);
    useEffect(() => {
        workspace.current?.querySelector(".sl-nav button[aria-pressed=true]")?.focus({ preventScroll: true });
    }, []);
    const gallery = useMemo(() => {
        const matched = new Set(searchSemLendas(filters.search, filters.generation).map(entry => entry.id));
        return ranked.filter(entry => matched.has(entry.id) && (!filters.type || entry.types.includes(filters.type))
            && (!filters.tier || entry.tier === filters.tier) && (!filters.combo || comboKey(entry.types) === filters.combo)
            && (mode !== "with" || !filters.gimmick || entry.routes.some(([kind]) => kind === filters.gimmick)));
    }, [filters, mode]);
    const setFilter = patch => { setVisibleByTier({}); setFilters(current => ({ ...current, ...patch })); };
    const changeTab = next => {
        if (next === tab) return;
        setTab(next);
        requestAnimationFrame(() => revealInScrollArea(workspace.current?.querySelector(".sl-toolbar"), { block: "start", behavior: "instant" }));
    };
    const jumpToGallery = patch => { setFilter({ ...EMPTY_FILTERS, ...patch }); changeTab("pokemon"); };
    const showRecord = (name, measure, value, explanation) => {
        const entry = profiles.find(profile => profile.name === (megaRecordOwner[name] || name));
        if (entry) setSelected({ entry, record: { name, measure, value, explanation } });
    };
    const addEntry = entry => {
        if (team.pokemon.length === 6) { setAdded("A equipe já tem seis. Retire um Pokémon para abrir uma vaga."); return; }
        setTeam(current => ({ ...current, pokemon: [...current.pokemon, makeSemLendasPokemon(entry)] }));
        setAdded(`${entry.name} entrou na cópia da equipe.`);
    };
    return <article ref={workspace} className="sl-area" aria-label="Campeonato Sem Lendas">
        <div className="sl-toolbar">
            <SectionNav options={{ ...TABS, team: tab !== "team" && team.pokemon.length ? `Equipe · ${team.pokemon.length}/6` : "Equipe" }}
                icons={TAB_ICONS} label="Campeonato Sem Lendas" value={tab} onChange={changeTab} />
            {tab !== "rules" && <div className="dex-segmented sl-mode-switch" role="group" aria-label="Modalidade">
                {Object.entries(SEM_LENDAS_MODES).map(([id, label]) => <button key={id} type="button" aria-pressed={mode === id}
                    onClick={() => { setMode(id); setVisibleByTier({}); }}>{label}</button>)}
            </div>}
        </div>
        <p aria-live="polite" className="sr-only">{added}</p>
        {tab === "rules" && <Rules />}
        {tab === "pokemon" && <section aria-label="Pokémon elegíveis" className="sl-dex">
            <div className="sl-filter-panel">
                <DexSearch value={filters.search} onChange={search => setFilter({ search })} />
                <DexGenerations value={filters.generation} onChange={generation => setFilter({ generation })} />
                {mode === "with" && <Choice label="Gimmick" value={filters.gimmick} empty="Todas" options={Object.entries(ROUTES)}
                    onChange={gimmick => setFilter({ gimmick })} />}
                <details className="dex-more-filters sl-filter-more">
                    <summary>Mais filtros <small role="status">{gallery.length} {gallery.length === 1 ? "representante" : "representantes"}</small></summary>
                    <div className="sl-filters">
                        <Choice label="Tipo" value={filters.type} empty="Todos" options={sortedTypes.map(type => [type, TYPE_NAMES[type]])} onChange={type => setFilter({ type })} />
                        <Choice label="Combinação" value={filters.combo} empty="Todas" options={combinations.map(([key]) => [key, comboLabel(key)])} onChange={combo => setFilter({ combo })} />
                        <Choice label="Tier" value={filters.tier} empty="Todos" options={TIERS.map(tier => [tier, tier])} onChange={tier => setFilter({ tier })} />
                        {Object.keys(EMPTY_FILTERS).some(key => filters[key] !== EMPTY_FILTERS[key]) && <button className="room-secondary-button" type="button" onClick={() => jumpToGallery({})}>Limpar filtros</button>}
                    </div>
                </details>
            </div>
            {gallery.length === 0 && <p className="sl-muted">Nenhum Pokémon encontrado. Ajuste a busca ou os filtros.</p>}
            {TIERS.map(tier => {
                const entries = gallery.filter(entry => entry.tier === tier);
                if (!entries.length) return null;
                const visible = visibleByTier[tier] || TIER_PAGE;
                return <section className="sl-tier" key={tier} aria-labelledby={`sl-tier-${tier}`} style={{ "--sl-tier-accent": TIER_COLORS[tier] }}>
                    <header className="sl-tier-head"><h3 id={`sl-tier-${tier}`}>Tier {tier}</h3>
                        <span>{entries.length} {entries.length === 1 ? "Pokémon" : "Pokémon e formas"}</span></header>
                    <div className="dex-grid sl-gallery">{entries.slice(0, visible).map(entry => <DexEntryCard key={entry.id} className="sl-card"
                        number={entry.dex} name={entry.name} pokemonId={entry.pokemonId} spriteKey={entry.sprite} label={`Consultar ${entry.name}`}
                        onOpen={() => setSelected({ entry })}>
                        <span className="sl-card-types">{entry.types.map(type => <Type key={type} type={type} />)}</span>
                        {mode === "with" && entry.routes.length > 0 && <span className="sl-card-gimmicks">
                            {[...new Set(entry.routes.map(([kind]) => SHORT_ROUTES[kind]))].join(" · ")}
                        </span>}
                    </DexEntryCard>)}</div>
                    {visible < entries.length && <button className="dex-load-more room-secondary-button" type="button"
                        onClick={event => {
                            const list = event.currentTarget.closest(".sl-tier");
                            setVisibleByTier(current => ({ ...current, [tier]: visible + TIER_PAGE }));
                            requestAnimationFrame(() => {
                                const firstNewCard = list.querySelectorAll(".dex-entry-main")[visible];
                                if (!firstNewCard) return;
                                firstNewCard.focus({ preventScroll: true });
                                revealInScrollArea(firstNewCard, { block: "nearest", behavior: "instant" });
                            });
                        }}>Mostrar mais do tier {tier}</button>}
                </section>;
            })}
        </section>}
        {tab === "data" && <MetaData mode={mode} onFilter={jumpToGallery} onRecord={showRecord} />}
        {tab === "team" && <TeamEditor mode={mode} teams={teams} team={team} setTeam={setTeam} active={active} setActive={setActive} onLaunch={onLaunch} />}
        <ProfileDialog selected={selected} mode={mode} onClose={() => setSelected(null)} onAdd={addEntry} teamFull={team.pokemon.length >= 6} />
    </article>;
}
