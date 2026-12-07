import React, { useEffect, useMemo, useRef, useState } from "react";
import PokemonSprite from "../Shared/PokemonSprite.jsx";
import { DexSearch, DexGenerations } from "../Pokedex/DexSearch.jsx";
import DexEntryCard from "../Pokedex/DexEntryCard.jsx";
import GameIcon from "../Shared/GameIcon.jsx";
import MoveAccordion from "../Pokedex/MoveAccordion.jsx";
import { formatDamageClass, TYPE_COLORS, TYPE_TEXT_COLORS, VERSION_LABELS } from "../../core/mechanics.js";
import "../../pokedex-record.css";
import { formatEnglishName } from "../../core/names.js";
import { createId } from "../../core/team.js";
import { revealInScrollArea } from "../../core/scroll.js";
import { selectDexSpecies } from "../../core/dexCollection.js";
import { SEM_LENDAS_MODES } from "../../core/semLendasFormat.js";
import {
    searchSemLendas, prepareSemLendasPartner, semLendasData, semLendasEntry,
    semLendasBattleForms, semLendasMatchup, semLendasMoveClass, semLendasMovePools, semLendasRecordEntry, SEM_LENDAS_TEAM_LIMIT,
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
const battleGallery = ranked.flatMap(entry => semLendasBattleForms(entry).map(shown => ({
    ...shown, entry, speciesId: entry.dex, speciesName: entry.species, formKey: shown.form,
})));
const comboCounts = new Map();
const routeCounts = Object.fromEntries(Object.keys(SPECIAL_FORMS).map(key => [key, 0]));
const typeCounts = Object.fromEntries(Object.keys(chart).map(type => [type, 0]));
const tierCounts = Object.fromEntries(TIERS.map(tier => [tier, 0]));
const singleType = profiles.filter(entry => entry.types.length === 1).length;
for (const entry of profiles) {
    const combo = comboKey(entry.types);
    comboCounts.set(combo, (comboCounts.get(combo) || 0) + 1);
    tierCounts[entry.tier]++;
    entry.types.forEach(type => typeCounts[type]++);

}
for (const form of battleGallery) routeCounts[form.gimmick]++;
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

function Rules({ onLaunch }) {
    return <section className="game-panel sl-panel sl-rules" aria-label="Regras do campeonato">
        <ol>{RULES.map(([heading, body]) => <li key={heading}><h3>{heading}</h3><p>{body}</p></li>)}</ol>
        <details className="sl-disclosure"><summary>Quais formas têm ficha própria?</summary>
            <p>As modalidades aceitam os mesmos {profiles.length} Pokémon e formas. Variantes regionais e formas independentes com diferenças de batalha têm entrada própria. Cores, habilidades alternativas e transformações em combate compartilham a entrada regular.</p>
        </details>
        <details className="sl-disclosure"><summary>Jogar na Sala</summary>
            <div className="sl-room-modes">
                {Object.entries(SEM_LENDAS_MODES).map(([id, label]) =>
                    <button type="button" className="room-secondary-button" key={id} onClick={() => onLaunch(id)}>{label}</button>)}
            </div>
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
        {entry.signature && <div className="sl-move-header sl-signature"><strong>{entry.signature[1]}</strong><Type type={entry.signature[0]} /></div>}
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
    const [appearance, setAppearance] = useState("");
    const entry = selected?.entry;
    const forms = entry && mode === "with" ? [entry, ...semLendasBattleForms(entry)] : [];
    const initial = selected?.shown || entry;
    const shown = forms.find(form => form.pokemonId === Number(appearance)) || initial;
    const record = shown?.pokemonId === initial?.pokemonId ? selected?.record : null;
    useEffect(() => {
        const dialog = ref.current;
        if (entry && !dialog.open) {
            setSection("overview");
            setAppearance("");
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
                        {forms.length > 1 && <Choice label="Forma" value={shown.pokemonId} onChange={setAppearance}
                            options={forms.map(form => [form.pokemonId, form.name])} />}
                        {section === "overview" && <>
                            {record && <div className="species-description sl-record-detail"><h3>{record.measure} <strong>{displayNumber(record.value)}</strong></h3>{record.explanation && <p>{record.explanation}</p>}</div>}
                            <section className="record-stats sl-profile-stats" aria-label="Atributos base">
                                {shown.stats.map((value, index) => <div key={ATTRIBUTE_NAMES[index]} className={ATTRIBUTE_NAMES[index] === record?.measure || (index === 5 && record?.measure === "Velocidade inicial") ? "sl-stat-highlight" : undefined}>
                                    <div className="record-stat-heading"><span>{ATTRIBUTE_NAMES[index]}</span><strong>{value}</strong></div>
                                    <div className="record-stat-track" aria-hidden="true"><div className="record-stat-fill" style={{ width: `${value / 255 * 100}%`, backgroundColor: TYPE_COLORS[shown.types[0]] }} /></div>
                                </div>)}
                            <div className="sl-stat-total"><span>Total dos atributos base</span><strong>{displayNumber(shown.stats.reduce((sum, value) => sum + value, 0))}</strong></div>
                            </section>
                            {shown.gimmick === "gmax" && <p className="sl-muted">O HP máximo aumenta durante o Gigantamax.</p>}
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
                    options={[["base", "Atributos base"], ["ability", "Com efeito de habilidade"]]} />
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
    const entries = popularCombos.filter(([combo]) => !type || combo.split("/").includes(type));
    return <section className="game-panel sl-panel">
        <div className="sl-section-head"><h3>Combinações de tipos</h3>
            <Choice label="Tipo na combinação" value={type} empty="Todos" options={sortedTypes.map(key => [key, TYPE_NAMES[key]])}
                onChange={setType} /></div>
        <div className="sl-combo-grid">{entries.map(([combo, count]) => <button className="sl-combo" key={combo}
            aria-label={`${comboLabel(combo)}, ${count} entradas`} type="button" onClick={() => onFilter({ combo })}>
            <span>{combo.split("/").map(key => <Type key={key} type={key} />)}</span><strong>{count}</strong>
        </button>)}</div>
    </section>;
}

function TeamPreview({ name, onName, members, onPick, onRemove, onSave, saving, error }) {
    const count = members.length;
    return <section className="game-panel sl-panel sl-team" aria-label="Sua equipe">
        <div className="sl-section-head sl-team-heading">
            <h3>Sua equipe <span className="sl-tally">{count}/{SEM_LENDAS_TEAM_LIMIT}</span></h3>
            {count < SEM_LENDAS_TEAM_LIMIT && <button type="button" className="room-secondary-button" onClick={onPick} disabled={saving}>Adicionar Pokémon</button>}
        </div>
        {count ? <ul className="sl-team-roster" aria-label="Pokémon escolhidos">
            {members.map(({ id, entry }) => <li key={id} className="sl-team-partner" style={typeStyle(entry.types[0])}>
                <div className="sl-team-portrait"><Sprite entry={entry} /></div>
                <strong>{entry.name}</strong>
                <div className="sl-team-types">{entry.types.map(type => <Type key={type} type={type} />)}</div>
                <button type="button" className="sl-remove-member" onClick={() => onRemove(id)} disabled={saving}
                    aria-label={`Retirar ${entry.name} da equipe`}>×</button>
            </li>)}
        </ul> : <p className="sl-muted">Escolha até seis parceiros para sua equipe.</p>}
        <form className="sl-team-footer" onSubmit={event => { event.preventDefault(); onSave(); }}>
            <label className="sl-field"><span>Nome da equipe</span><input value={name} maxLength={80} onChange={event => onName(event.target.value)} disabled={saving} /></label>
            <button type="submit" className="room-primary-button" disabled={!count || saving}>{saving ? "Criando a Box…" : "Criar Box no PC"}</button>
            {error && <p className="sl-muted" role="alert">{error}</p>}
        </form>
    </section>;
}

export default function SemLendas({ draft, setDraft, onCreateBox, onLaunch }) {
    const [tab, setTab] = useState(draft?.tab || "rules");
    const [mode, setMode] = useState(draft?.mode || "without");
    const [name, setName] = useState(draft?.name ?? "Minha equipe");
    const [members, setMembers] = useState(draft?.members || []);
    const [filters, setFilters] = useState({ ...EMPTY_FILTERS, ...draft?.filters });
    const [visibleByTier, setVisibleByTier] = useState({});
    const [selected, setSelected] = useState(null);
    const [added, setAdded] = useState("");
    const [picking, setPicking] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const operation = useRef(null);
    const roster = members.map(member => ({ ...member, entry: semLendasEntry(member.entryId) })).filter(member => member.entry);
    const teamFull = roster.length >= SEM_LENDAS_TEAM_LIMIT;
    const workspace = useRef(null);
    useEffect(() => {
        setDraft({ tab, mode, name, members, filters });
    }, [tab, mode, name, members, filters, setDraft]);
    useEffect(() => {
        workspace.current?.querySelector(".sl-nav button[aria-pressed=true]")?.focus({ preventScroll: true });
        return () => operation.current?.abort();
    }, []);
    const gallery = useMemo(() => {
        const kinds = mode === "with" ? filters.gimmick.split("+").filter(Boolean) : [];
        if (kinds.length) {
            const matched = new Set(selectDexSpecies(battleGallery, {
                query: filters.search, generation: filters.generation, variantMode: "separate",
            }));
            return battleGallery.filter(shown => matched.has(shown) && kinds.includes(shown.gimmick)
                && (!filters.type || shown.types.includes(filters.type))
                && (!filters.tier || shown.entry.tier === filters.tier)
                && (!filters.combo || comboKey(shown.types) === filters.combo))
                .map(shown => ({ entry: shown.entry, shown }));
        }
        const matched = new Set(searchSemLendas(filters.search, filters.generation).map(entry => entry.id));
        return ranked.filter(entry => matched.has(entry.id) && (!filters.type || entry.types.includes(filters.type))
            && (!filters.tier || entry.tier === filters.tier) && (!filters.combo || comboKey(entry.types) === filters.combo))
            .map(entry => ({ entry, shown: entry }));
    }, [filters, mode]);
    const activeForms = mode === "with" ? filters.gimmick.split("+").filter(Boolean) : [];
    const availableCombos = activeForms.length
        ? [...new Set([...battleGallery.filter(form => activeForms.includes(form.gimmick)).map(form => comboKey(form.types)), filters.combo].filter(Boolean))]
            .sort((a, b) => comboLabel(a).localeCompare(comboLabel(b), "pt-BR"))
        : combinations.map(([key]) => key);
    const setFilter = patch => { setVisibleByTier({}); setFilters(current => ({ ...current, ...patch })); };
    const changeTab = next => {
        if (next === tab) return;
        setTab(next);
        if (next !== "pokemon") setPicking(false);
        requestAnimationFrame(() => {
            revealInScrollArea(workspace.current?.querySelector(".sl-toolbar"), { block: "start", behavior: "instant" });
            workspace.current?.querySelector(".sl-nav button[aria-pressed=true]")?.focus({ preventScroll: true });
        });
    };
    const jumpToGallery = patch => { setFilter({ ...EMPTY_FILTERS, ...patch }); changeTab("pokemon"); };
    const showRecord = (name, measure, value, explanation) => {
        const selected = semLendasRecordEntry(name);
        if (selected) setSelected({ ...selected, record: { measure, value, explanation } });
    };
    const addEntry = entry => {
        if (teamFull || saving) return;
        const member = { id: createId("partner"), entryId: entry.id };
        setMembers(current => current.length < SEM_LENDAS_TEAM_LIMIT ? [...current, member] : current);
        setError("");
        setAdded(`${entry.name} entrou na equipe.`);
        if (picking && roster.length + 1 === SEM_LENDAS_TEAM_LIMIT) changeTab("team");
    };
    const saveBox = async () => {
        if (!roster.length || operation.current) return;
        const controller = new AbortController();
        operation.current = controller;
        setSaving(true);
        setError("");
        try {
            const pokemon = await Promise.all(roster.map(({ entry, id }) => prepareSemLendasPartner(entry, id)));
            if (controller.signal.aborted) return;
            if (!await onCreateBox({ name: name.trim() || "Minha equipe", pokemon })) throw new Error("Não foi possível criar a Box agora.");
            setDraft({ tab: "team", mode, name: "Minha equipe", members: [], filters });
        } catch (cause) {
            if (!controller.signal.aborted) setError(cause.message);
        } finally {
            operation.current = null;
            if (!controller.signal.aborted) setSaving(false);
        }
    };
    return <article ref={workspace} className="sl-area" aria-label="Campeonato Sem Lendas">
        <div className="sl-toolbar">
            <SectionNav options={{ ...TABS, team: tab !== "team" && roster.length ? `Equipe · ${roster.length}/6` : "Equipe" }}
                icons={TAB_ICONS} label="Campeonato Sem Lendas" value={tab} onChange={changeTab} />
            {(tab === "pokemon" || tab === "data") && <div className="dex-segmented sl-mode-switch" role="group" aria-label="Modalidade">
                {Object.entries(SEM_LENDAS_MODES).map(([id, label]) => <button key={id} type="button" aria-pressed={mode === id}
                    onClick={() => { setMode(id); setVisibleByTier({}); }}>{label}</button>)}
            </div>}
        </div>
        <p aria-live="polite" className="sr-only">{added}</p>
        {tab === "rules" && <Rules onLaunch={onLaunch} />}
        {tab === "pokemon" && <section aria-label="Pokémon elegíveis" className="sl-dex">
            {picking && <div className="sl-picking-banner">
                <span role="status"><strong>Escolha seus Pokémon</strong> · {roster.length}/{SEM_LENDAS_TEAM_LIMIT}</span>
                <button type="button" className="room-secondary-button" onClick={() => changeTab("team")}>Ver equipe</button>
            </div>}
            <div className="sl-filter-panel">
                <DexSearch value={filters.search} onChange={search => setFilter({ search })} />
                <DexGenerations value={filters.generation} onChange={generation => setFilter({ generation })} />
                {mode === "with" && <div className="sl-form-filters" role="group" aria-label="Formas de batalha">
                    {Object.entries(SPECIAL_FORMS).map(([kind, label]) => {
                        const active = activeForms.includes(kind);
                        return <button type="button" className="room-secondary-button" key={kind} aria-pressed={active}
                            onClick={() => setFilter({ gimmick: (active ? activeForms.filter(value => value !== kind) : [...activeForms, kind]).join("+") })}>{label}</button>;
                    })}
                </div>}
                <details className="dex-more-filters sl-filter-more">
                    <summary>Mais filtros <small role="status">{gallery.length} {activeForms.length
                        ? (gallery.length === 1 ? "forma de batalha" : "formas de batalha")
                        : (gallery.length === 1 ? "representante" : "representantes")}</small></summary>
                    <div className="sl-filters">
                        <Choice label="Tipo" value={filters.type} empty="Todos" options={sortedTypes.map(type => [type, TYPE_NAMES[type]])} onChange={type => setFilter({ type })} />
                        <Choice label="Combinação" value={filters.combo} empty="Todas" options={availableCombos.map(key => [key, comboLabel(key)])} onChange={combo => setFilter({ combo })} />
                        <Choice label="Tier" value={filters.tier} empty="Todos" options={TIERS.map(tier => [tier, tier])} onChange={tier => setFilter({ tier })} />
                        {Object.keys(EMPTY_FILTERS).some(key => filters[key] !== EMPTY_FILTERS[key]) && <button className="room-secondary-button" type="button" onClick={() => jumpToGallery({})}>Limpar filtros</button>}
                    </div>
                </details>
            </div>
            {gallery.length === 0 && <p className="sl-muted">Nenhum Pokémon encontrado. Ajuste a busca ou os filtros.</p>}
            {TIERS.map(tier => {
                const entries = gallery.filter(({ entry }) => entry.tier === tier);
                if (!entries.length) return null;
                const visible = visibleByTier[tier] || TIER_PAGE;
                return <section className="sl-tier" key={tier} aria-labelledby={`sl-tier-${tier}`} style={{ "--sl-tier-accent": TIER_COLORS[tier] }}>
                    <header className="sl-tier-head"><h3 id={`sl-tier-${tier}`}>Tier {tier}</h3>
                        <span>{entries.length} {entries.length === 1 ? "Pokémon" : "Pokémon e formas"}</span></header>
                    <div className="dex-grid sl-gallery">{entries.slice(0, visible).map(({ entry, shown }) => <DexEntryCard key={shown.id || shown.form} className="sl-card"
                        number={shown.dex} name={shown.name} pokemonId={shown.pokemonId} spriteKey={shown.sprite}
                        label={picking && !teamFull && shown === entry ? `Adicionar ${entry.name}` : `Consultar ${shown.name}`}
                        onOpen={() => picking && !teamFull && shown === entry ? addEntry(entry) : setSelected({ entry, shown })}>
                        <span className="sl-card-types">{shown.types.map(type => <Type key={type} type={type} />)}</span>
                        {shown === entry && mode === "with" && specialForms(entry).length > 0 && <span className="sl-card-gimmicks">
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
        {tab === "team" && <TeamPreview name={name} onName={setName} members={roster} saving={saving} error={error} onSave={saveBox}
            onPick={() => { setPicking(true); changeTab("pokemon"); }}
            onRemove={id => { setError(""); setMembers(current => current.filter(member => member.id !== id)); }} />}
        <ProfileDialog selected={selected} mode={mode} onClose={() => setSelected(null)} onAdd={addEntry} teamFull={teamFull || saving} />
    </article>;
}
