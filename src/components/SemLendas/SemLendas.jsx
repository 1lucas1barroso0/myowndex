import React, { useEffect, useMemo, useRef, useState } from "react";
import PokemonSprite from "../Shared/PokemonSprite.jsx";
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
    copySemLendasTeam, findSemLendasEntry, makeSemLendasPokemon, semLendasData,
    semLendasItems, semLendasMatchup, semLendasMoves, semLendasRoutes, validateSemLendasTeam,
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
const TABS = { rules: "Regras", pokemon: "Pokémon", data: "Dados", team: "Equipe" };
const TAB_ICONS = { rules: "guide", pokemon: "dex", data: "types", team: "pc" };
const EMPTY_FILTERS = { search: "", type: "", combo: "", tier: "" };
const displayNumber = number => number.toLocaleString("pt-BR");
const searchKey = text => text.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
const comboKey = types => [...types].sort().join("/");
const typeStyle = type => ({ "--sl-type": TYPE_COLORS[type] });
const ranked = [...profiles].sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier)
    || b.score - a.score || a.dex - b.dex || a.name.localeCompare(b.name, "pt-BR"));
const comboCounts = new Map();
const typeCounts = Object.fromEntries(Object.keys(chart).map(type => [type, 0]));
const tierCounts = Object.fromEntries(TIERS.map(tier => [tier, 0]));
const singleType = profiles.filter(entry => entry.types.length === 1).length;
const matchupCounts = new Map([0, 0.25, 0.5, 1, 2, 4].map(factor => [factor, { pairs: 0, entries: 0 }]));
for (const entry of profiles) {
    const combo = comboKey(entry.types);
    comboCounts.set(combo, (comboCounts.get(combo) || 0) + 1);
    tierCounts[entry.tier]++;
    entry.types.forEach(type => typeCounts[type]++);
    const seen = new Set();
    for (const attack of Object.keys(chart)) {
        const factor = semLendasMatchup(attack, entry.types);
        matchupCounts.get(factor).pairs++;
        seen.add(factor);
    }
    seen.forEach(factor => matchupCounts.get(factor).entries++);
}
const combinations = [...comboCounts].sort(([left], [right]) => comboLabel(left).localeCompare(comboLabel(right), "pt-BR"));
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
    ["Monte sua equipe", "Cada treinador inscreve seis Pokémon. A mesa combina quantos começam em campo e escolhe entre duelo, duplas ou batalha em grupo."],
    ["Confira a elegibilidade", "Lendários, míticos, pseudolendários, Ultra Beasts e Pokémon Paradoxo ficam fora do campeonato, junto com suas linhas evolutivas completas. Um integrante banido invalida a inscrição inteira."],
    ["Escolha a modalidade", "Em Com gimmicks, cada treinador pode ativar uma vez por batalha uma Mega Evolução, Mega Z, Movimento Z, Dynamax, Gigantamax ou Terastalização, incluindo Stellar. Em lutas sem treinadores, o limite vale por combatente. Transformações próprias da espécie podem ocorrer nas duas modalidades."],
    ["Combine as regras da luta", "Confira requisitos de item, forma e golpe de cada mecânica. Quando a mesa combinar recursos de jogos diferentes, acerte as interações antes da luta e aplique o mesmo critério para os dois lados."],
];

function Rules() {
    return <section className="game-panel sl-panel sl-rules" aria-label="Regras do campeonato">
        <ol>{RULES.map(([heading, body]) => <li key={heading}><h3>{heading}</h3><p>{body}</p></li>)}</ol>
        <details className="sl-disclosure"><summary>Como as formas e os tiers são contados</summary>
            <p>Os mesmos {profiles.length} representantes e todos os tiers são aceitos nas duas modalidades. Formas regionais e formas independentes com diferenças de batalha têm entradas próprias. Cores, habilidades alternativas e transformações em combate compartilham a vaga do Pokémon regular. Alpha, Totem, Titan, Noble, Partner, Shadow e formas de chefes ficam na narrativa.</p>
            <p>A classificação considera o repertório legal completo. Os seis tiers ajudam a comparar opções. A mesa define quantos golpes podem ser usados na partida.</p>
        </details>
    </section>;
}

function ProfileDialog({ selected, onClose, onAdd, teamFull }) {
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
    const gimmickItems = entry && section === "equipment" ? semLendasItems(entry, "with").filter(item => !heldItems.includes(item)) : [];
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
                            <details className="sl-disclosure"><summary>Dano recebido pela tipagem-base</summary>
                                <div className="sl-type-match">{Object.keys(chart).map(type => <span key={type}><Type type={type} /> <b>{displayFactor(semLendasMatchup(type, entry.types))}</b></span>)}</div>
                            </details>
                        </>}
                        {section === "moves" && <>
                            <p className="sl-muted">Golpes legais · {formatEnglishName(versions[entry.version]?.name)}</p>
                            <ul className="sl-move-list">{semLendasMoves(entry).map(move => <li key={move}>{formatEnglishName(move)}</li>)}</ul>
                        </>}
                        {section === "equipment" && <>
                            <section><h3>Itens compatíveis</h3><p>{heldItems.map(formatCanonicalItemName).join(" · ") || "Sem item segurado na referência."}</p></section>
                            <section><h3>Com gimmicks</h3>
                                {gimmickItems.length > 0 && <p className="sl-muted">{gimmickItems.map(formatCanonicalItemName).join(" · ")}</p>}
                                {entry.routes.length ? entry.routes.map(([route, version, moves]) => <details className="sl-disclosure" key={route}>
                                    <summary>{ROUTES[route]} · {moves.length} golpes</summary>
                                    <p className="sl-muted">{formatEnglishName(versions[version]?.name)}</p>
                                    <p>{moves.map(index => formatEnglishName(semLendasData.moves[index])).join(" · ")}</p>
                                </details>) : <p>Esta forma não tem gimmicks disponíveis.</p>}
                            </section>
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
            <p className="sl-muted">Valores na escala da Pokédex. Empates aparecem juntos.</p>
            <dl className="sl-records">{records.map(([measure, variants]) => {
                const [names, value] = variants[column];
                return <div key={measure} className="sl-record-card">
                    <dt><span>{measure}</span><strong>{value}</strong></dt>
                    <dd>{names.map(name => <button key={name} type="button" className="sl-record-link" onClick={() => onRecord(name, measure, value,
                        recordMechanic[name] || (megaRecordOwner[name] ? `${name} tem este valor após a Mega Evolução.` : "Valor de referência da própria forma na escala da Pokédex."))}>{name}<span aria-hidden="true">›</span></button>)}</dd>
                </div>;
            })}</dl>
        </section>
        <section className="game-panel sl-panel sl-analysis">
            <details className="sl-disclosure"><summary>Combinações de tipos <small>{comboCounts.size}</small></summary>
                <div className="sl-combo-grid">{combinations.map(([combo, count]) =>
                    <button className="room-secondary-button" key={combo} type="button" onClick={() => onFilter({ combo })}>{comboLabel(combo)} <b>{count}</b></button>)}</div>
            </details>
            <details className="sl-disclosure"><summary>Dano pela tipagem-base</summary>
                <table><thead><tr><th scope="col">Dano</th><th scope="col">Confrontos</th><th scope="col">Elegíveis</th></tr></thead>
                    <tbody>{[...matchupCounts].map(([factor, count]) => <tr key={factor}><th scope="row">{displayFactor(factor)}</th><td>{displayNumber(count.pairs)}</td><td>{displayNumber(count.entries)}</td></tr>)}</tbody></table>
                <p>×0 é imunidade, ×½ é metade do dano e ×2 é o dobro. Habilidades, itens e mudanças de tipo podem alterar o dano na partida.</p>
            </details>
        </section>
    </div>;
}

function TeamEditor({ mode, teams, team, setTeam, active, setActive, onLaunch }) {
    const [importCode, setImportCode] = useState("");
    const [notice, setNotice] = useState("");
    const issues = validateSemLendasTeam(team, mode);
    const update = (id, patch) => setTeam(previous => ({ ...previous,
        pokemon: previous.pokemon.map(pokemon => pokemon.id === id ? { ...pokemon, ...patch } : pokemon) }));
    const importTeam = async () => {
        try {
            setTeam(copySemLendasTeam(await decodeTeam(importCode)));
            setNotice("Cópia aberta para inscrição.");
            setImportCode("");
        } catch { setNotice("Esse código de equipe não pôde ser aberto."); }
    };
    const exportTeam = async () => {
        try { setImportCode(await encodeTeam(team)); setNotice("Seu código está no campo. Selecione e copie para compartilhar."); }
        catch { setNotice("Não foi possível gerar o código da equipe."); }
    };
    return <section className="game-panel sl-panel sl-team" aria-label="Preparação da equipe">
        <div className="sl-section-head"><h3>Equipe <span className="sl-tally">{team.pokemon.length}/6</span></h3></div>
        <div className="sl-team-controls">
            <label className="sl-field"><span>Nome da equipe</span><input value={team.name} maxLength={80} onChange={event => setTeam({ ...team, name: event.target.value })} /></label>
            {teams.length > 0 && <Choice label="Copiar uma equipe do PC" value="" empty="Escolher Box" options={teams.map(box => [box.id, box.name])} onChange={id => {
                const source = teams.find(box => box.id === id);
                if (source) setTeam(copySemLendasTeam(source));
            }} />}
        </div>
        <details className="sl-disclosure"><summary>Código de equipe</summary>
            <label className="sl-field"><span>Código do MyOwnDex</span><textarea value={importCode} onChange={event => setImportCode(event.target.value)} /></label>
            <div className="sl-controls">
                <button type="button" className="room-secondary-button" onClick={importTeam} disabled={!importCode.trim()}>Abrir cópia</button>
                <button type="button" className="room-secondary-button" onClick={exportTeam} disabled={Boolean(issues.length)}>Gerar código</button>
            </div>
            {notice && <p role="status">{notice}</p>}
        </details>
        {team.pokemon.length === 0 && <p className="sl-muted">Abra uma ficha em Pokémon para adicionar um integrante ou escolha uma Box do PC.</p>}
        <div className="sl-team-grid">{team.pokemon.map(pokemon => {
            const found = findSemLendasEntry(pokemon);
            const entry = found.entry;
            const moves = entry ? semLendasMoves(entry) : [];
            return <details className="sl-roster-card sl-disclosure" name="sl-roster" key={pokemon.id}>
                <summary>{entry && <Sprite entry={entry} />}<span>{entry?.name || formatEnglishName(pokemon.formKey || pokemon.species?.name)}</span></summary>
                <div className="sl-roster-fields">{entry ? <>
                    <Choice label="Habilidade" value={pokemon.ability} empty="Escolher" options={entry.abilities.map(name => [name, formatEnglishName(name)])} onChange={ability => update(pokemon.id, { ability })} />
                    <Choice label="Item segurado" value={pokemon.item} empty="Sem item" options={semLendasItems(entry, mode).map(name => [name, formatCanonicalItemName(name)])} onChange={item => update(pokemon.id, { item })} />
                    {mode === "with" && <Choice label="Tipo Tera" value={pokemon.teraType} empty="Sem ativação Tera" options={[...sortedTypes, "stellar"].map(type => [type, TYPE_NAMES[type]])} onChange={teraType => update(pokemon.id, { teraType })} />}
                    {Array.from({ length: 4 }, (_, index) => <Choice key={index} label={`Golpe ${index + 1}`} value={pokemon.moves[index] || ""} empty="Vaga livre"
                        options={moves.filter(move => !pokemon.moves.some((current, slot) => current === move && slot !== index)).map(move => [move, formatEnglishName(move)])}
                        onChange={move => { const selected = [...pokemon.moves]; selected[index] = move; update(pokemon.id, { moves: selected }); }} />)}
                    {mode === "with" && <div className="sl-controls">
                        {semLendasRoutes(entry, pokemon).dyna && <label><input type="checkbox" checked={pokemon.canDynamax} onChange={event => update(pokemon.id, { canDynamax: event.target.checked, canGMax: false })} /> Dynamax</label>}
                        {pokemon.canDynamax && semLendasRoutes(entry, pokemon).gmax && <label><input type="checkbox" checked={pokemon.canGMax} onChange={event => update(pokemon.id, { canGMax: event.target.checked })} /> Gigantamax</label>}
                    </div>}
                    {(pokemon.customStats || pokemon.customTypes?.length > 0) && <button type="button" className="room-secondary-button" onClick={() => update(pokemon.id, { customStats: null, customTypes: [] })}>Restaurar atributos e tipos oficiais</button>}
                </> : <p>{found.error}.</p>}
                <button type="button" className="room-secondary-button" onClick={() => setTeam({ ...team, pokemon: team.pokemon.filter(member => member.id !== pokemon.id) })}>Retirar da equipe</button></div>
            </details>;
        })}</div>
        {issues.length > 0 && team.pokemon.length > 0 && <ul className="sl-issues" aria-label="Pendências para inscrição">{issues.map((issue, i) => <li key={`${i}:${issue}`}>{issue}</li>)}</ul>}
        {!issues.length && <div className="sl-team-footer">
            <Choice label="Pokémon iniciais em campo" options={Array.from({ length: 6 }, (_, i) => [i + 1, i + 1])} value={active} onChange={value => setActive(Number(value))} />
            <button type="button" className="room-primary-button"
                onClick={() => onLaunch({ mode, team: normalizeTeam(team), activeIds: team.pokemon.slice(0, active).map(pokemon => pokemon.id) })}>Seguir para a Sala</button>
            <p className="sl-muted">A ordem da equipe define quem começa. Os demais ficam no banco.</p>
        </div>}
    </section>;
}

export default function SemLendas({ teams, draft, setDraft, onLaunch }) {
    const [tab, setTab] = useState(draft?.tab || "rules");
    const [mode, setMode] = useState(draft?.mode || "without");
    const [team, setTeam] = useState(() => draft?.team || normalizeTeam({ name: "Minha equipe" }));
    const [filters, setFilters] = useState(draft?.filters || EMPTY_FILTERS);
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
    const gallery = useMemo(() => ranked.filter(entry => (!filters.type || entry.types.includes(filters.type))
        && (!filters.tier || entry.tier === filters.tier) && (!filters.combo || comboKey(entry.types) === filters.combo)
        && (!filters.search || searchKey(`${entry.name} ${entry.form} ${entry.dex}`).includes(searchKey(filters.search.trim())))), [filters]);
    const setFilter = patch => { setVisibleByTier({}); setFilters(current => ({ ...current, ...patch })); };
    const jumpToGallery = patch => { setFilter({ ...EMPTY_FILTERS, ...patch }); setTab("pokemon"); };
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
                icons={TAB_ICONS} label="Campeonato Sem Lendas" value={tab} onChange={setTab} />
            {(tab === "data" || tab === "team") && <Choice label="Modalidade" value={mode} options={Object.entries(SEM_LENDAS_MODES)} onChange={setMode} />}
        </div>
        <p aria-live="polite" className="sr-only">{added}</p>
        {tab === "rules" && <Rules />}
        {tab === "pokemon" && <section aria-label="Pokémon elegíveis" className="sl-dex">
            <div className="game-panel sl-panel sl-filter-panel">
                <label className="sl-field"><span>Buscar Pokémon ou forma</span><input type="search" value={filters.search} onChange={event => setFilter({ search: event.target.value })} /></label>
                <details className="sl-disclosure sl-filter-more">
                    <summary>Filtros <small role="status">{gallery.length} {gallery.length === 1 ? "representante" : "representantes"}</small></summary>
                    <div className="sl-filters">
                        <Choice label="Tipo" value={filters.type} empty="Todos" options={sortedTypes.map(type => [type, TYPE_NAMES[type]])} onChange={type => setFilter({ type })} />
                        <Choice label="Combinação" value={filters.combo} empty="Todas" options={combinations.map(([key]) => [key, comboLabel(key)])} onChange={combo => setFilter({ combo })} />
                        <Choice label="Tier" value={filters.tier} empty="Todos" options={TIERS.map(tier => [tier, tier])} onChange={tier => setFilter({ tier })} />
                        {Object.values(filters).some(Boolean) && <button className="room-secondary-button" type="button" onClick={() => jumpToGallery({})}>Limpar filtros</button>}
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
        <ProfileDialog selected={selected} onClose={() => setSelected(null)} onAdd={addEntry} teamFull={team.pokemon.length >= 6} />
    </article>;
}
