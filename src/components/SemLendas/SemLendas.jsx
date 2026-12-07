import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import PokemonSprite from "../Shared/PokemonSprite.jsx";
import { DexSearch, DexGenerations } from "../Pokedex/DexSearch.jsx";
import DexEntryCard from "../Pokedex/DexEntryCard.jsx";
import GameIcon from "../Shared/GameIcon.jsx";
import CatalogInput from "../Shared/CatalogInput.jsx";
import MoveAccordion from "../Pokedex/MoveAccordion.jsx";
import { formatDamageClass, TYPE_COLORS, TYPE_TEXT_COLORS, VERSION_LABELS } from "../../core/mechanics.js";
import "../../pokedex-record.css";
import { formatEnglishName } from "../../core/names.js";
import { formatCanonicalItemName } from "../../core/copy.js";
import { decodeTeam, encodeTeam } from "../../core/teamShare.js";
import { normalizeTeam } from "../../core/team.js";
import { revealInScrollArea } from "../../core/scroll.js";
import { SEM_LENDAS_MODES } from "../../core/semLendasFormat.js";
import {
    copySemLendasTeam, searchSemLendas, findSemLendasEntry, makeSemLendasPokemon, semLendasData,
    semLendasItems, semLendasMatchup, semLendasMoveClass, semLendasMovePools, semLendasMoves, semLendasRecordEntry, semLendasRoutes, validateSemLendasTeam, SEM_LENDAS_TEAM_LIMIT,
} from "../../core/semLendas.js";

const { profiles, chart, records, excluded, versions } = semLendasData;
const TIERS = ["S", "A", "B", "C", "D", "E"];
const TIER_COLORS = { S: "#b57e0b", A: "#b52745", B: "#177b69", C: "#2676b8", D: "#8056a3", E: "#9a633d" };
const TIER_PAGE = 8;
const TYPE_NAMES = { normal: "Normal", fire: "Fogo", water: "Água", electric: "Elétrico", grass: "Planta", ice: "Gelo",
    fighting: "Lutador", poison: "Veneno", ground: "Terra", flying: "Voador", psychic: "Psíquico", bug: "Inseto",
    rock: "Pedra", ghost: "Fantasma", dragon: "Dragão", dark: "Sombrio", steel: "Aço", fairy: "Fada", stellar: "Stellar" };
const ATTRIBUTE_NAMES = ["HP", "Ataque", "Defesa", "Ataque Especial", "Defesa Especial", "Velocidade"];
const SPECIAL_FORMS = { mega: "Mega Evolução", gmax: "Gigantamax" };
const routeLabel = { tera: "Terastalização", stellar: "Terastalização", dyna: "Dynamax", gmax: "Gigantamax", mega: "Mega Evolução", "mega-z": "Mega Evolução", z: "Movimento Z" };
const specialForms = entry => [
    ...(entry.routes.some(([kind]) => kind === "mega" || kind === "mega-z") ? ["mega"] : []),
    ...(entry.routes.some(([kind]) => kind === "gmax") ? ["gmax"] : []),
];
const TABS = { rules: "Regras", pokemon: "Pokémon", data: "Dados", team: "Equipe" };
const TAB_ICONS = { rules: "guide", pokemon: "dex", data: "types", team: "pc" };
const EMPTY_FILTERS = { search: "", generation: "all", type: "", combo: "", tier: "", gimmick: "" };
const displayNumber = number => number.toLocaleString("pt-BR");
const comboKey = types => [...types].sort().join("/");
const typeStyle = type => ({ "--sl-type": TYPE_COLORS[type] });
const ranked = [...profiles].sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier)
    || b.score - a.score || a.dex - b.dex || a.name.localeCompare(b.name, "pt-BR"));
const comboCounts = new Map();
const routeCounts = Object.fromEntries(Object.keys(SPECIAL_FORMS).map(key => [key, 0]));
const typeCounts = Object.fromEntries(Object.keys(chart).map(type => [type, 0]));
const tierCounts = Object.fromEntries(TIERS.map(tier => [tier, 0]));
const singleType = profiles.filter(entry => entry.types.length === 1).length;
for (const entry of profiles) {
    const combo = comboKey(entry.types);
    comboCounts.set(combo, (comboCounts.get(combo) || 0) + 1);
    tierCounts[entry.tier]++;
    for (const kind of specialForms(entry)) routeCounts[kind]++;
    entry.types.forEach(type => typeCounts[type]++);

}
const combinations = [...comboCounts].sort(([left], [right]) => comboLabel(left).localeCompare(comboLabel(right), "pt-BR"));
const popularCombos = combinations.filter(([combo]) => combo.includes("/")).sort((left, right) => right[1] - left[1]);
const sortedTypes = Object.keys(chart).sort((left, right) => TYPE_NAMES[left].localeCompare(TYPE_NAMES[right], "pt-BR"));
const displayFactor = factor => ({ 0: "×0", 0.25: "×¼", 0.5: "×½", 1: "×1", 2: "×2", 4: "×4" })[factor];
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
    ["Equipe", "Cada treinador leva de 1 a 6 Pokémon. Combinem quantos vão começar em campo."],
    ["Elegibilidade", "Lendários, míticos, pseudolendários, Ultra Beasts e Pokémon Paradoxo ficam fora, incluindo suas linhas evolutivas."],
    ["Modalidades", "Com gimmicks, cada treinador pode ativar uma por batalha. Sem treinadores, o limite é de uma por combatente. As transformações naturais continuam valendo nas duas modalidades."],
    ["Gimmicks", "Mega Evolução e Gigantamax dependem da forma. Terastalização, Dynamax e movimentos Z seguem os requisitos de seus jogos de origem. Quando as mecânicas de jogos diferentes se encontram, a mesa decide como interagem."],
];

function Rules() {
    return <section className="game-panel sl-panel sl-rules" aria-label="Regras do campeonato">
        <ol>{RULES.map(([heading, body]) => <li key={heading}><h3>{heading}</h3><p>{body}</p></li>)}</ol>
        <details className="sl-disclosure"><summary>Quais formas têm ficha própria?</summary>
            <p>As modalidades aceitam os mesmos {profiles.length} Pokémon e formas. Variantes regionais e formas independentes com diferenças de batalha têm entrada própria. Cores, habilidades alternativas e transformações em combate compartilham a entrada regular.</p>
        </details>
    </section>;
}

const gameLabel = version => VERSION_LABELS[versions[version]?.name] || formatEnglishName(versions[version]?.name);

function ProfileMoves({ entry, mode }) {
    const [version, setVersion] = useState(entry.version);
    const [query, setQuery] = useState("");
    const pools = semLendasMovePools(entry, mode);
    const pool = pools.get(version) || pools.values().next().value;
    const moves = pool.moves.filter(move => formatEnglishName(move).toLocaleLowerCase("pt-BR").includes(query.trim().toLocaleLowerCase("pt-BR")))
        .sort((a, b) => formatEnglishName(a).localeCompare(formatEnglishName(b), "pt-BR"));
    const mechanics = [...new Set(pool.kinds.map(kind => routeLabel[kind]).filter(Boolean))];
    const game = { id: pool.version, value: versions[pool.version].name };
    return <>
        {pools.size > 1 && <Choice label="Jogo" value={pool.version} onChange={value => setVersion(Number(value))}
            options={[...pools.keys()].map(id => [id, gameLabel(id)])} />}
        <div className="sl-move-header">
            <strong>{pools.size === 1 ? gameLabel(pool.version) : mechanics.join(" · ") || "Repertório regular"}</strong>
            <span role="status">{displayNumber(moves.length)} {moves.length === 1 ? "golpe" : "golpes"}</span>
        </div>
        <label className="sl-field"><span>Buscar golpe</span>
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <div className="sl-move-catalog">{moves.map(move => {
            const [type, category] = semLendasMoveClass(move, pool.version) || [];
            return <MoveAccordion key={`${pool.version}:${move}`} moveData={{ move: { name: move, url: `https://pokeapi.co/api/v2/move/${move}/` } }}
                versionGroup={game} preview={type && <><Type type={type} /><span>{formatDamageClass(category)}</span></>}
                verifiedOnly />;
        })}</div>
        {!moves.length && <p className="sl-muted">Nenhum golpe com esse nome.</p>}
    </>;
}

function ProfileDialog({ selected, mode, onClose, onAdd, teamFull }) {
    const ref = useRef(null);
    const [section, setSection] = useState("overview");
    const entry = selected?.entry;
    const record = selected?.record;
    const shown = selected?.shown || entry;
    useEffect(() => {
        const dialog = ref.current;
        if (entry && !dialog.open) {
            setSection("overview");
            dialog.showModal();
        }
    }, [entry]);

    const close = () => ref.current.close();
    return <dialog ref={ref} className="record-shell sl-dialog" onClose={onClose} aria-labelledby="sl-profile-name">
        {entry && <>
            <header className="record-topbar sl-detail-head">
                <div className="record-header">
                    <div className="sl-profile-meta">No. {String(entry.dex).padStart(4, "0")}</div>
                    <h2 id="sl-profile-name">{shown.name}</h2>
                </div>
                <button type="button" className="record-close" onClick={close} autoFocus>Fechar</button>
            </header>
            <div className="sl-detail-inner">
                <aside className="record-overview sl-profile-identity">
                    <div className="record-sprite-stage sl-profile-sprite"><Sprite entry={shown} /></div>
                    <div className="record-types">{shown.types.map(type => <Type key={type} type={type} />)}</div>
                    <dl className="sl-profile-facts">
                        <div><dt>Habilidades</dt><dd>{shown.abilities.map(formatEnglishName).join(" · ") || "Sem habilidade neste jogo"}</dd></div>
                        {shown.weight > 0 && <div><dt>Peso</dt><dd>{displayNumber(shown.weight / 10)} kg</dd></div>}
                    </dl>
                    {teamFull
                        ? <p className="sl-profile-full">Equipe completa</p>
                        : <button type="button" className="record-add-partner" onClick={() => { close(); onAdd(entry); }}>
                            <span className="record-mini-ball" aria-hidden="true" /> {shown === entry ? "Adicionar à equipe" : `Adicionar ${entry.name}`}</button>}
                </aside>
                <section className="record-details">
                    <SectionNav label="Seções da ficha" options={{ overview: "Atributos", moves: "Golpes" }}
                        icons={{ overview: "types", moves: "move" }} value={section} onChange={setSection} />
                    <div className="record-body sl-profile-body">
                        {section === "overview" && <>
                            {record && <div className="species-description sl-record-detail"><h3>{record.measure} <strong>{displayNumber(record.value)}</strong></h3>{record.explanation && <p>{record.explanation}</p>}</div>}
                            <section className="record-stats sl-profile-stats" aria-label="Atributos base">
                                {shown.stats.map((value, index) => <div key={ATTRIBUTE_NAMES[index]} className={ATTRIBUTE_NAMES[index] === record?.measure || (index === 5 && record?.measure === "Velocidade inicial") ? "sl-stat-highlight" : undefined}>
                                    <div className="record-stat-heading"><span>{ATTRIBUTE_NAMES[index]}</span><strong>{value}</strong></div>
                                    <div className="record-stat-track" aria-hidden="true"><div className="record-stat-fill" style={{ width: `${value / 255 * 100}%`, backgroundColor: TYPE_COLORS[shown.types[0]] }} /></div>
                                </div>)}
                            <div className="sl-stat-total"><span>Total dos atributos base</span><strong>{displayNumber(shown.stats.reduce((sum, value) => sum + value, 0))}</strong></div>
                            </section>
                            <details className="sl-disclosure"><summary>Defesa por tipo</summary>
                                <div className="sl-match-groups">
                                    {[
                                        ["Fraquezas", value => value > 1],
                                        ["Resistências", value => value > 0 && value < 1],
                                        ["Imunidades", value => value === 0],
                                    ].map(([label, fits]) => {
                                        const types = sortedTypes.map(type => [type, semLendasMatchup(type, shown.types)]).filter(([, value]) => fits(value));
                                        return types.length > 0 && <div key={label}><strong>{label}</strong><div className="sl-type-match">{types.map(([type, value]) =>
                                            <span key={type}><Type type={type} /> {value > 0 && <b>{displayFactor(value)}</b>}</span>)}</div></div>;
                                    })}
                                </div>
                            </details>
                        </>}
                        {section === "moves" && <ProfileMoves key={shown.name} entry={shown} mode={mode} />}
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
    "Darmanitan de Galar": "Gorilla Tactics eleva o Ataque de 140 para 210.",
    "Mega Mawile": "Huge Power eleva o Ataque de 105 para 210.",
    "Mega Starmie": "Huge Power dobra o Ataque de 100 para 200, elevando o total de 620 para 720.",
    Ninjask: "O valor é o do início da batalha, antes do primeiro aumento de Speed Boost.",
    Slaking: "Truant limita a frequência das ações.",
};
function MetaData({ mode, onFilter, onRecord }) {
    const [ownAbility, setOwnAbility] = useState("base");
    const column = (mode === "with" ? 2 : 0) + Number(ownAbility === "ability");
    return <div className="sl-data">
        <div className="sl-data-grid">
            <section className="game-panel sl-panel"><h3>Por tipo</h3>
                <p className="sl-muted">{singleType} com um tipo · {profiles.length - singleType} com dois</p>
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
                <Choice label="Cálculo do recorde" value={ownAbility} onChange={setOwnAbility}
                    options={[["base", "Só atributos base"], ["ability", "Com efeito da habilidade"]]} />
            </div>
            {ownAbility === "ability" && <p className="sl-muted">Conta o efeito imediato da habilidade. Bônus que dependem de turnos ficam de fora.</p>}
            <dl className="sl-records">{records.map(([measure, variants]) => {
                const [names, value] = variants[column];
                return <div key={measure} className="sl-record-card">
                    <dt><span>{measure}</span><strong>{value}</strong></dt>
                    <dd>{names.map(name => <button key={name} type="button" className="sl-record-link" onClick={() => onRecord(name, measure, value,
                        (ownAbility === "ability" || name === "Ninjask") ? recordMechanic[name] : undefined)}>{name}<span aria-hidden="true">›</span></button>)}</dd>
                </div>;
            })}</dl>
        </section>
        {mode === "with" && <section className="game-panel sl-panel"><h3>Formas de batalha</h3>
            <div className="sl-special-forms">{Object.entries(SPECIAL_FORMS).map(([kind, label]) =>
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
        {!entries.length && <p className="sl-muted" role="status">Nenhum Pokémon disponível com esse nome ou número.</p>}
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
        {maxOptions.length > 0 && <Choice label="Transformação Max" value={dynamax} empty="Nenhuma" options={maxOptions}
            onChange={value => onChange({ canDynamax: Boolean(value), canGMax: value === "gmax" })} />}
    </fieldset>;
}

function HeldItemField({ entry, mode, item, onChange }) {
    const id = useId();
    const options = useMemo(() => semLendasItems(entry, mode)
        .map(value => ({ value, label: formatCanonicalItemName(value) }))
        .sort((a, b) => a.label.localeCompare(b.label)), [entry, mode]);
    const catalogItem = value => {
        const slug = value.trim().toLowerCase().replace(/\s+/g, "-");
        return options.find(option => option.value.replaceAll("-", "") === slug.replaceAll("-", ""))?.value;
    };
    if (!options.length && !item) return <div className="sl-static-field"><strong>Item segurado</strong><span>Sem itens segurados em {gameLabel(entry.version)}.</span></div>;
    return <div className="sl-field">
        <label htmlFor={id}>Item segurado</label>
        <div className="sl-item-input">
            <CatalogInput id={id} value={options.find(option => option.value === item)?.label || item}
                options={options} suggestionsLabel="Itens segurados" onChange={value => onChange(catalogItem(value) ?? value)} />
            {item && <button type="button" className="room-secondary-button" aria-label="Retirar item segurado" onClick={() => onChange("")}>×</button>}
        </div>
    </div>;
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
        try { setImportCode(await encodeTeam(team)); setNotice("Copie o código para compartilhar a equipe."); }
        catch { setNotice("Não foi possível gerar o código da equipe."); }
    };
    return <section className="game-panel sl-panel sl-team" aria-label="Preparação da equipe">
        <div className="sl-section-head sl-team-heading">
            <h3>Equipe <span className="sl-tally">{size}/6</span></h3>
            {size < SEM_LENDAS_TEAM_LIMIT && <button className={picking || !issues.length ? "room-secondary-button" : "room-primary-button"}
                type="button" aria-expanded={picking} onClick={() => setPicking(current => !current)}>
                {picking ? "Fechar busca" : "Adicionar Pokémon"}
            </button>}
        </div>
        {picking && size < SEM_LENDAS_TEAM_LIMIT && <TeamRecruitment onMember={addMember} />}
        <details className="sl-disclosure sl-team-options"><summary>Opções da equipe</summary>
            <div className="sl-team-controls">
                <label className="sl-field"><span>Nome da equipe</span><input value={team.name} maxLength={80}
                    onChange={event => setTeam({ ...team, name: event.target.value })} /></label>
                {teams.length > 0 && <Choice label="Copiar uma Box do PC" value="" empty="Escolher Box" options={teams.map(box => [box.id, box.name])}
                    onChange={id => {
                        const source = teams.find(box => box.id === id);
                        if (source) { setTeam(copySemLendasTeam(source)); setNotice(`Box ${source.name} copiada.`); }
                    }} />}
            </div>
            <details className="sl-disclosure"><summary>Importar ou compartilhar</summary>
                <label className="sl-field"><span>Código da equipe</span><textarea rows={2} value={importCode} onChange={event => setImportCode(event.target.value)} /></label>
                <div className="sl-controls">
                    <button type="button" className="room-secondary-button" onClick={importTeam} disabled={!importCode.trim()}>Importar</button>
                    <button type="button" className="room-secondary-button" onClick={exportTeam} disabled={!size}>Gerar código</button>
                </div>
            </details>
        </details>
        {notice && <p className="sl-muted" role="status">{notice}</p>}
        {!size && !picking && <p className="sl-muted">Monte sua equipe com 1 a 6 Pokémon.{teams.length > 0 && " Você também pode copiar uma Box do PC."}</p>}
        <div className="sl-team-grid">{team.pokemon.map(pokemon => {
            const found = findSemLendasEntry(pokemon);
            const entry = found.entry;
            const moves = entry ? semLendasMoves(entry).sort() : [];
            return <details className="sl-roster-card sl-disclosure" id={pokemon.id} name="sl-roster" key={pokemon.id}>
                <summary>{entry && <Sprite entry={entry} />}<span>{entry?.name || formatEnglishName(pokemon.formKey || pokemon.species?.name)}</span>
                    {entry && <span className="sl-roster-types">{entry.types.map(type => <Type key={type} type={type} />)}</span>}
                </summary>
                <div className="sl-roster-fields">{entry ? <>
                    {entry.abilities.length > 0
                        ? <Choice label="Habilidade" value={pokemon.ability} empty="Escolher habilidade" options={entry.abilities.map(name => [name, formatEnglishName(name)])} onChange={ability => update(pokemon.id, { ability })} />
                        : <div className="sl-static-field"><strong>Habilidade</strong><span>Sem habilidade em {gameLabel(entry.version)}.</span></div>}
                    <HeldItemField entry={entry} mode={mode} item={pokemon.item} onChange={item => update(pokemon.id, { item })} />
                    <fieldset className="sl-gimmick-fields"><legend>Golpes <span className="sl-tally">{pokemon.moves.filter(Boolean).length}/4</span></legend>
                        {Array.from({ length: 4 }, (_, index) => {
                            const chosen = pokemon.moves[index] || "";
                            const options = moves.filter(move => !pokemon.moves.some((current, slot) => current === move && slot !== index))
                                .map(move => [move, formatEnglishName(move)]);
                            if (chosen && !moves.includes(chosen)) options.unshift([chosen, `${formatEnglishName(chosen)} · indisponível`]);
                            return <Choice key={index} label={`Golpe ${index + 1}`} value={chosen} empty="Escolher golpe" options={options}
                                onChange={move => { const selected = [...pokemon.moves]; selected[index] = move; update(pokemon.id, { moves: selected }); }} />;
                        })}
                    </fieldset>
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
    const [filters, setFilters] = useState({ ...EMPTY_FILTERS, ...draft?.filters, gimmick: draft?.filters?.gimmick === "mega-z" ? "mega" : Object.hasOwn(SPECIAL_FORMS, draft?.filters?.gimmick) ? draft.filters.gimmick : "" });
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
            && (mode !== "with" || !filters.gimmick || specialForms(entry).includes(filters.gimmick)));
    }, [filters, mode]);
    const setFilter = patch => { setVisibleByTier({}); setFilters(current => ({ ...current, ...patch })); };
    const changeTab = next => {
        if (next === tab) return;
        setTab(next);
        requestAnimationFrame(() => revealInScrollArea(workspace.current?.querySelector(".sl-toolbar"), { block: "start", behavior: "instant" }));
    };
    const jumpToGallery = patch => { setFilter({ ...EMPTY_FILTERS, ...patch }); changeTab("pokemon"); };
    const showRecord = (name, measure, value, explanation) => {
        const selected = semLendasRecordEntry(name);
        if (selected) setSelected({ ...selected, record: { measure, value, explanation } });
    };
    const addEntry = entry => {
        if (team.pokemon.length === 6) { setAdded("A equipe já tem seis. Retire um Pokémon para abrir uma vaga."); return; }
        setTeam(current => ({ ...current, pokemon: [...current.pokemon, makeSemLendasPokemon(entry)] }));
        setAdded(`${entry.name} entrou na equipe.`);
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
                {mode === "with" && <Choice label="Forma de batalha" value={filters.gimmick} empty="Todas" options={Object.entries(SPECIAL_FORMS)}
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
                        {mode === "with" && specialForms(entry).length > 0 && <span className="sl-card-gimmicks">
                            {specialForms(entry).map(kind => SPECIAL_FORMS[kind]).join(" · ")}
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
