import React, { useEffect, useMemo, useRef, useState } from "react";
import PokemonSprite from "../Shared/PokemonSprite.jsx";
import { formatEnglishName } from "../../core/names.js";
import { formatCanonicalItemName } from "../../core/copy.js";
import { decodeTeam, encodeTeam } from "../../core/teamShare.js";
import { normalizeTeam } from "../../core/team.js";
import { SEM_LENDAS_MODES } from "../../core/semLendasFormat.js";
import {
    copySemLendasTeam, findSemLendasEntry, makeSemLendasPokemon, semLendasData,
    semLendasItems, semLendasMatchup, semLendasMoves, semLendasRoutes, validateSemLendasTeam,
} from "../../core/semLendas.js";

const { profiles, chart, records, excluded, versions } = semLendasData;
const TIERS = ["S", "A", "B", "C", "D", "E"];
const TYPE_NAMES = { normal: "Normal", fire: "Fogo", water: "Água", electric: "Elétrico", grass: "Planta", ice: "Gelo",
    fighting: "Lutador", poison: "Veneno", ground: "Terra", flying: "Voador", psychic: "Psíquico", bug: "Inseto",
    rock: "Pedra", ghost: "Fantasma", dragon: "Dragão", dark: "Sombrio", steel: "Aço", fairy: "Fada", stellar: "Stellar" };
const ATTRIBUTE_NAMES = ["HP", "Ataque", "Defesa", "Ataque Especial", "Defesa Especial", "Velocidade inicial"];
const ROUTES = { mega: "Mega Evolução", "mega-z": "Mega Z", dyna: "Dynamax", gmax: "Gigantamax", tera: "Terastalização", stellar: "Tera Stellar", z: "Movimento Z" };
const TABS = { rules: "Como funciona", pokemon: "Pokémon", data: "Dados do meta", team: "Preparar equipe" };
const displayNumber = number => number.toLocaleString("pt-BR");
const searchKey = text => text.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
const comboKey = types => [...types].sort().join("/");
const typeStyle = type => ({ "--sl-type": `var(--sl-${type})` });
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
    return <span className="sl-type" style={typeStyle(type)}>{TYPE_NAMES[type]}</span>;
}
function Choice({ options, value, onChange, label, empty }) {
    return <label className="sl-field"><span>{label}</span><select aria-label={label} value={value} onChange={event => onChange(event.target.value)}>
        {empty != null && <option value="">{empty}</option>}
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select></label>;
}
function Toggle({ options, label, value, onChange }) {
    return <div className="sl-controls" role="group" aria-label={label}>{Object.entries(options).map(([key, text]) =>
        <button className="room-secondary-button" type="button" key={key} aria-pressed={value === key} onClick={() => onChange(key)}>{text}</button>)}</div>;
}

function Rules({ mode, onMode, onPick, onPrepare }) {
    return <div className="sl-rules">
        <div className="sl-rule-start">
            <h3>Seis Pokémon por treinador</h3>
            <p>Escolha a modalidade, monte sua equipe e combine com a mesa quem começa em campo. Dá para jogar em duelo, em duplas ou em grupo.</p>
            <Toggle options={SEM_LENDAS_MODES} label="Modalidade dos exemplos" value={mode} onChange={onMode} />
            <p>{mode === "with" ? "Use uma única gimmick por treinador na batalha. Um aliado tem a própria ativação." : "Use os golpes, itens, habilidades e formas intrínsecas permitidas na configuração."}</p>
            <button type="button" className="room-primary-button" onClick={onPrepare}>Preparar equipe</button>
        </div>
        <div className="sl-examples">
            <details><summary>Como Palafin vira Hero?</summary>
                <p>Com Zero to Hero, Palafin precisa sair de campo e voltar para lutar na forma Hero. Isso vale nas duas modalidades e usa a mesma vaga da equipe.</p>
                <button type="button" className="room-secondary-button" onClick={() => onPick("palafin")}>Ver Palafin</button>
            </details>
            {mode === "with" && <details><summary>Quando Gengar pode megaevoluir?</summary>
                <p>Equipe Gengarite e escolha golpes compatíveis. Ao megaevoluir, seu treinador usa a ativação dele na partida. Outro treinador ainda pode usar a própria gimmick.</p>
                <button type="button" className="room-secondary-button" onClick={() => onPick("gengar")}>Ver Gengar</button>
            </details>}
        </div>
        <section><h3>Quem entra em campo</h3>
            <p>Lendários, míticos, pseudolendários, Ultra Beasts e Pokémon Paradoxo ficam fora da competição, junto com suas linhas evolutivas completas. Dragonite e Dratini ficam fora pela mesma regra. Uma equipe com qualquer banido tem a inscrição recusada por inteiro.</p>
            <p>As duas modalidades aceitam os mesmos {profiles.length} representantes e todos os tiers. Zoroark e Zoroark de Hisui têm vagas próprias. Floette Eterna e Ursaluna Bloodmoon também. Cores, habilidades alternativas e transformações em combate compartilham a vaga do Pokémon regular. Alpha, Totem, Titan, Noble, Partner, Shadow e formas de chefes pertencem à narrativa.</p>
        </section>
        <section><h3>Como usar as gimmicks</h3>
            <p>Com gimmicks, a mesa pode usar Mega Evolução, Mega Z, Movimento Z, Dynamax, Gigantamax e Terastalização, incluindo Stellar. Cada treinador tem uma ativação por batalha. Se a luta for entre Pokémon sem treinadores, o limite vale por combatente.</p>
            <p>Confira o item, a forma, os golpes, os custos, a duração e os requisitos do recurso escolhido. Use a referência oficial vigente para cada elemento. Em interações entre jogos que nunca combinaram as duas mecânicas, combine a regra antes da luta e aplique a mesma decisão aos dois lados.</p>
        </section>
        <section><h3>Como ler o tier</h3><p>A nota vai até 100 e compara o repertório legal completo de cada Pokémon ou forma. Os seis tiers ajudam a comparar opções. Na partida, a mesa define o sistema de combate e as regras de seleção de golpes.</p></section>
    </div>;
}

function ProfileDialog({ selected, mode, onClose, onAdd }) {
    const ref = useRef(null);
    const entry = selected?.entry;
    useEffect(() => {
        const dialog = ref.current;
        if (entry && !dialog.open) dialog.showModal();
        if (!entry && dialog.open) dialog.close();
    }, [entry]);
    const record = selected?.record;
    return <dialog ref={ref} className="sl-dialog game-panel" onClose={onClose} aria-labelledby="sl-profile-name">
        {entry && <>
            <header className="sl-detail-head">
                <div><h3 id="sl-profile-name">{entry.name}</h3><p>#{String(entry.dex).padStart(4, "0")} · Tier {entry.tier} · Nota {displayNumber(entry.score)}</p></div>
                <button type="button" className="room-secondary-button" onClick={() => ref.current.close()} autoFocus>Fechar</button>
            </header>
            <div className="sl-detail-inner">
                <div className="sl-detail-art"><Sprite entry={entry} /><div className="sl-controls">{entry.types.map(type => <Type key={type} type={type} />)}</div></div>
                {record && <p className="sl-record-detail"><strong>{record.name} · {record.measure} {record.value}</strong><br />{record.explanation}</p>}
                <h4>Atributos da Pokédex</h4>
                <dl className="sl-stat-grid">{entry.stats.map((value, index) => <div key={ATTRIBUTE_NAMES[index]}><dt>{ATTRIBUTE_NAMES[index]}</dt><dd>{value}</dd></div>)}</dl>
                <h4>Habilidades próprias</h4>
                <p>{entry.abilities.map(formatEnglishName).join(" · ") || "A referência desta forma não usa habilidades."}</p>
                {entry.weight > 0 && <p>Peso · {displayNumber(entry.weight / 10)} kg</p>}
                <h4>Dano recebido pela tipagem-base</h4>
                <div className="sl-type-match">{Object.keys(chart).map(type => <span key={type}><Type type={type} /> <b>{displayFactor(semLendasMatchup(type, entry.types))}</b></span>)}</div>
                <h4>Golpes legais</h4>
                <p>Referência · {formatEnglishName(versions[entry.version]?.name)}</p>
                <ul className="sl-move-list">{semLendasMoves(entry).map(move => <li key={move}>{formatEnglishName(move)}</li>)}</ul>
                <h4>Itens verificados nesta edição</h4>
                <p>{semLendasItems(entry, mode).map(formatCanonicalItemName).join(" · ") || "Sem item segurado na referência."}</p>
                {mode === "with" && <><h4>Gimmicks compatíveis por repertório</h4>
                    {entry.routes.length ? entry.routes.map(([route, version, moves]) => <details key={route}>
                        <summary>{ROUTES[route]} · {moves.length} golpes · {formatEnglishName(versions[version]?.name)}</summary>
                        <p>{moves.map(index => formatEnglishName(semLendasData.moves[index])).join(" · ")}</p>
                    </details>) : <p>Esta forma não tem gimmick verificada na edição.</p>}</>}
                {entry.intrinsic && <p>A forma intrínseca depende das condições do próprio Pokémon em batalha.</p>}
                <button type="button" className="room-primary-button" onClick={() => { ref.current.close(); onAdd(entry); }}>Adicionar à equipe</button>
            </div>
        </>}
    </dialog>;
}

function BarList({ rows, label, onPick, typed = false }) {
    const max = Math.max(...rows.map(([, count]) => count));
    return <ul className="sl-bars" aria-label={label}>{rows.map(([key, count]) => <li key={key}>
        <button type="button" className="room-secondary-button" onClick={() => onPick(key)}>
            <span>{typed ? TYPE_NAMES[key] : `Tier ${key}`}</span><span className="sl-bar" aria-hidden="true" style={typed ? typeStyle(key) : undefined}><i style={{ width: `${100 * count / max}%` }} /></span><b>{count}</b>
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
function MetaData({ mode, onMode, onFilter, onRecord }) {
    const [ownAbility, setOwnAbility] = useState("base");
    const column = (mode === "with" ? 2 : 0) + Number(ownAbility === "ability");
    return <div className="sl-data">
        <p><strong>{profiles.length} elegíveis</strong> · {excluded.excluded_dex.length + 66} banidos · {comboCounts.size} tipagens</p>
        <p>{singleType} de tipo único e {profiles.length - singleType} de tipo duplo.</p>
        <div className="sl-data-grid">
            <section><h3>Por tipo</h3><p>Dupla tipagem entra nas duas contagens.</p>
                <BarList label="Quantidade por tipo" rows={Object.entries(typeCounts).sort((a, b) => b[1] - a[1])} typed onPick={type => onFilter({ type })} />
            </section>
            <div>
                <section><h3>Por tier</h3><BarList label="Quantidade por tier" rows={Object.entries(tierCounts)} onPick={tier => onFilter({ tier })} /></section>
                <section><h3>Dano pela tipagem-base</h3>
                    <table><thead><tr><th scope="col">Dano</th><th scope="col">Confrontos</th><th scope="col">Elegíveis</th></tr></thead>
                        <tbody>{[...matchupCounts].map(([factor, count]) => <tr key={factor}><th scope="row">{displayFactor(factor)}</th><td>{displayNumber(count.pairs)}</td><td>{displayNumber(count.entries)}</td></tr>)}</tbody></table>
                    <p>×0 é imunidade, ×½ é metade do dano e ×2 é o dobro. Habilidades, itens e mudanças de tipo podem alterar o dano na partida.</p>
                </section>
            </div>
        </div>
        <details><summary>Combinações de tipo · {comboCounts.size}</summary>
            <div className="sl-combo-grid">{combinations.map(([combo, count]) =>
                <button className="room-secondary-button" key={combo} type="button" onClick={() => onFilter({ combo })}>{comboLabel(combo)} <b>{count}</b></button>)}</div>
        </details>
        <section><h3>Recordes de atributos</h3>
            <Toggle options={SEM_LENDAS_MODES} label="Modalidade dos recordes" value={mode} onChange={onMode} />
            <Toggle options={{ base: "Só base", ability: "Com habilidade própria" }} label="Referência dos recordes" value={ownAbility} onChange={setOwnAbility} />
            <p>Valores na escala da Pokédex. O quadro com habilidade usa aumentos imediatos da própria forma. Empates aparecem juntos.</p>
            <dl className="sl-records">{records.map(([measure, variants]) => {
                const [names, value] = variants[column];
                return <div key={measure}><dt>{measure} <b>{value}</b></dt><dd>{names.map(name => <button key={name} type="button" className="room-secondary-button" onClick={() => onRecord(name, measure, value,
                    recordMechanic[name] || (megaRecordOwner[name] ? `${name} tem este valor após a Mega Evolução.` : "Valor de referência da própria forma na escala da Pokédex."))}>{name}</button>)}</dd></div>;
            })}</dl>
        </section>
    </div>;
}

function TeamEditor({ mode, onMode, teams, team, setTeam, onBrowse, onLaunch }) {
    const [importCode, setImportCode] = useState("");
    const [notice, setNotice] = useState("");
    const [active, setActive] = useState(1);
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
    return <div className="sl-team">
        <Toggle options={SEM_LENDAS_MODES} label="Modalidade da equipe" value={mode} onChange={onMode} />
        <div className="sl-team-controls">
            <label className="sl-field"><span>Nome da equipe</span><input value={team.name} maxLength={80} onChange={event => setTeam({ ...team, name: event.target.value })} /></label>
            {teams.length > 0 && <Choice label="Copiar uma equipe do PC" value="" empty="Escolher Box" options={teams.map(box => [box.id, box.name])} onChange={id => {
                const source = teams.find(box => box.id === id);
                if (source) setTeam(copySemLendasTeam(source));
            }} />}
            <button className="room-secondary-button" type="button" onClick={onBrowse}>Escolher Pokémon</button>
        </div>
        <details><summary>Compartilhar ou abrir código de equipe</summary>
            <label className="sl-field"><span>Código do MyOwnDex</span><textarea value={importCode} onChange={event => setImportCode(event.target.value)} /></label>
            <div className="sl-controls">
                <button type="button" className="room-secondary-button" onClick={importTeam} disabled={!importCode.trim()}>Abrir cópia</button>
                <button type="button" className="room-secondary-button" onClick={exportTeam} disabled={Boolean(issues.length)}>Gerar código</button>
            </div>
            {notice && <p role="status">{notice}</p>}
        </details>
        <h3>Equipe · {team.pokemon.length}/6</h3>
        <div className="sl-team-grid">{team.pokemon.map(pokemon => {
            const found = findSemLendasEntry(pokemon);
            const entry = found.entry;
            const moves = entry ? semLendasMoves(entry) : [];
            return <details key={pokemon.id} open={!entry || undefined}>
                <summary>{entry?.name || formatEnglishName(pokemon.formKey || pokemon.species?.name)}</summary>
                {entry ? <>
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
                <button type="button" className="room-secondary-button" onClick={() => setTeam({ ...team, pokemon: team.pokemon.filter(member => member.id !== pokemon.id) })}>Retirar da cópia</button>
            </details>;
        })}</div>
        {issues.length > 0 && <ul className="sl-issues" aria-label="Pendências para inscrição">{issues.map((issue, i) => <li key={`${i}:${issue}`}>{issue}</li>)}</ul>}
        <Choice label="Quantos começam em campo?" options={Array.from({ length: 6 }, (_, i) => [i + 1, i + 1])} value={active} onChange={value => setActive(Number(value))} />
        <p>Os primeiros {active} da equipe entram em campo. Os demais ficam no banco.</p>
        <button type="button" className="room-primary-button" disabled={Boolean(issues.length)}
            onClick={() => onLaunch({ mode, team: normalizeTeam(team), activeIds: team.pokemon.slice(0, active).map(pokemon => pokemon.id) })}>Seguir para a Sala</button>
    </div>;
}

export default function SemLendas({ onBack, teams, draft, setDraft, onLaunch }) {
    const [tab, setTab] = useState(draft?.tab || "rules");
    const [mode, setMode] = useState(draft?.mode || "without");
    const [team, setTeam] = useState(() => draft?.team || normalizeTeam({ name: "Minha equipe" }));
    const [filters, setFilters] = useState({ search: "", type: "", combo: "", tier: "" });
    const [visible, setVisible] = useState(36);
    const [selected, setSelected] = useState(null);
    const [added, setAdded] = useState("");
    const gallery = useMemo(() => ranked.filter(entry => (!filters.type || entry.types.includes(filters.type))
        && (!filters.tier || entry.tier === filters.tier) && (!filters.combo || comboKey(entry.types) === filters.combo)
        && (!filters.search || searchKey(`${entry.name} ${entry.form} ${entry.dex}`).includes(searchKey(filters.search.trim())))), [filters]);
    const setFilter = patch => { setVisible(36); setFilters(current => ({ ...current, ...patch })); };
    const jumpToGallery = patch => { setFilter({ search: "", type: "", combo: "", tier: "", ...patch }); setTab("pokemon"); };
    const showEntry = id => setSelected({ entry: profiles.find(entry => entry.id === id) });
    const showRecord = (name, measure, value, explanation) => {
        const entry = profiles.find(profile => profile.name === (megaRecordOwner[name] || name));
        if (entry) setSelected({ entry, record: { name, measure, value, explanation } });
    };
    const addEntry = entry => {
        if (team.pokemon.length === 6) { setAdded("A equipe já tem seis. Retire um Pokémon para abrir uma vaga."); return; }
        setTeam(current => ({ ...current, pokemon: [...current.pokemon, makeSemLendasPokemon(entry)] }));
        setAdded(`${entry.name} entrou na cópia da equipe.`);
    };
    return <article className="game-panel sl-area">
        <header className="sl-banner">
            <div><h2>Sem Lendas</h2><p>Edição de 6 de dezembro de 2026</p></div>
            <button className="room-secondary-button" type="button" onClick={() => { setDraft({ tab, mode, team }); onBack(); }}>Voltar ao Guia</button>
        </header>
        <Toggle options={TABS} label="Área do Sem Lendas" value={tab} onChange={setTab} />
        <p aria-live="polite" className="sl-added">{added}</p>
        {tab === "rules" && <Rules mode={mode} onMode={setMode} onPick={showEntry} onPrepare={() => setTab("team")} />}
        {tab === "pokemon" && <section aria-label="Galeria do Sem Lendas">
            <div className="sl-filters">
                <label className="sl-field"><span>Buscar Pokémon ou forma</span><input type="search" value={filters.search} onChange={event => setFilter({ search: event.target.value })} /></label>
                <Choice label="Tipo" value={filters.type} empty="Todos" options={sortedTypes.map(type => [type, TYPE_NAMES[type]])} onChange={type => setFilter({ type })} />
                <Choice label="Combinação" value={filters.combo} empty="Todas" options={combinations.map(([key]) => [key, comboLabel(key)])} onChange={combo => setFilter({ combo })} />
                <Choice label="Tier" value={filters.tier} empty="Todos" options={TIERS.map(tier => [tier, tier])} onChange={tier => setFilter({ tier })} />
            </div>
            <p role="status">{gallery.length} {gallery.length === 1 ? "representante" : "representantes"}</p>
            {gallery.length === 0 && <button className="room-secondary-button" type="button" onClick={() => jumpToGallery({})}>Limpar filtros</button>}
            <div className="sl-gallery">{gallery.slice(0, visible).map(entry => <button className="sl-card" type="button" key={entry.id} onClick={() => setSelected({ entry })}>
                <Sprite entry={entry} /><strong>{entry.name}</strong><span>Tier {entry.tier} · {displayNumber(entry.score)}</span>
                <span className="sl-card-types">{entry.types.map(type => <Type key={type} type={type} />)}</span>
            </button>)}</div>
            {visible < gallery.length && <button className="room-secondary-button" type="button" onClick={() => setVisible(current => current + 36)}>Mostrar mais</button>}
        </section>}
        {tab === "data" && <MetaData mode={mode} onMode={setMode} onFilter={jumpToGallery} onRecord={showRecord} />}
        {tab === "team" && <TeamEditor mode={mode} onMode={setMode} teams={teams} team={team} setTeam={setTeam} onBrowse={() => setTab("pokemon")} onLaunch={setup => {
            setDraft({ tab: "team", mode, team });
            onLaunch(setup);
        }} />}
        <ProfileDialog selected={selected} mode={mode} onClose={() => setSelected(null)} onAdd={addEntry} />
    </article>;
}
