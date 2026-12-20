import { metaGalleryRows, metaGalleryCounts, buildOptions, optionLabels, optionTier } from "../../core/metaGallery.js";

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
import openOptions from "../../data/meta-opcoes-open.json";
import regularOptions from "../../data/meta-opcoes-restricted.json";
import { nativeBond } from "../../core/semLendasFormat.js";
import { optionReading } from "../../core/semLendasTierText.js";
import { SEM_LENDAS_MODES } from "../../core/semLendasFormat.js";
import {
    openProfiles, prepareSemLendasPartner, semLendasData,
    semLendasBattleForms, semLendasMatchup, semLendasMoveClass, semLendasMovePools, SEM_LENDAS_TEAM_LIMIT, semLendasRanking, completeTierRows, semLendasTypeTierCounts,
} from "../../core/semLendas.js";

const { chart, versions } = semLendasData;
function makeMetaView(isOpen, free) {
const profiles = (isOpen ? openProfiles : semLendasData.profiles).map(p=>({...p,ratings:{},nativeBond:nativeBond(p.id,5),optionKey:"base"}));
const title = isOpen ? "Todas as categorias" : "Categorias selecionadas";
const byId = new Map(profiles.map(p=>[p.id,p]));

const searchable = profiles.map(p=>({...p,speciesId:p.dex,speciesName:p.species,formKey:p.form}));
const searchSemLendas = (query,generation) => selectDexSpecies(searchable,{query,generation,variantMode:"separate"});

const TIERS = ["S", "A", "B", "C", "D", "E"];
const TIER_COLORS = { S: "#b57e0b", A: "#b52745", B: "#177b69", C: "#2676b8", D: "#8056a3", E: "#9a633d" };

const TYPE_NAMES = { normal: "Normal", fire: "Fogo", water: "Água", electric: "Elétrico", grass: "Planta", ice: "Gelo",
    fighting: "Lutador", poison: "Veneno", ground: "Terra", flying: "Voador", psychic: "Psíquico", bug: "Inseto",
    rock: "Pedra", ghost: "Fantasma", dragon: "Dragão", dark: "Sombrio", steel: "Aço", fairy: "Fada", stellar: "Stellar" };
const ATTRIBUTE_NAMES = ["HP", "Ataque", "Defesa", "Ataque Especial", "Defesa Especial", "Velocidade"];
const SPECIAL_FORMS = optionLabels;
const routeLabel = { primal:"Reversão Primitiva", ultra:"Ultra Burst", tera: "Terastalização", stellar: "Terastalização", dyna: "Dynamax", gmax: "Gigantamax", mega: "Mega Evolução", "mega-z": "Mega Evolução", z: "Movimento Z" };
const specialForms = entry => [
    ...(entry.routes.some(([kind]) => kind === "mega" || kind === "mega-z") ? ["mega"] : []),
    ...(entry.routes.some(([kind]) => kind === "gmax") ? ["gmax"] : []),
    ...entry.routes.filter(([kind])=>["primal","ultra"].includes(kind)).map(([kind])=>kind),
];
const TABS = { rules: "Regras", pokemon: "Pokémon", data: "Dados", team: "Equipe" };
const TAB_ICONS = { rules: "guide", pokemon: "dex", data: "types", team: "pc" };
const EMPTY_FILTERS = { search: "", generation: "all", type: "", combo: "", tier: "", gimmick: "" };
const displayNumber = number => number.toLocaleString("pt-BR");

const galleryCount = rows => {
    const {ranked}=metaGalleryCounts(rows);
    return displayNumber(ranked)+(ranked===1?" opção":" opções");
};
const comboKey = types => [...types].sort().join("/");
const typeStyle = type => ({ "--sl-type": TYPE_COLORS[type] });
const compareRank = mode => (a, b) => TIERS.indexOf(semLendasRanking(a, mode).tier) - TIERS.indexOf(semLendasRanking(b, mode).tier)
    || semLendasRanking(b, mode).score - semLendasRanking(a, mode).score || a.dex - b.dex || a.name.localeCompare(b.name, "pt-BR");
const battleGallery = profiles.flatMap(entry => semLendasBattleForms(entry).map(shown => ({
    ...shown, entry, speciesId: entry.dex, speciesName: entry.species, formKey: shown.form,
})));
const recordLookup = new Map(profiles.map(entry=>[entry.name,{entry}]));
for (const shown of battleGallery) recordLookup.set(shown.name,{entry:shown.entry,shown});
const scores=isOpen ? openOptions : regularOptions;
const formIndex = new Map(profiles.map(p=>[p.id,battleGallery.filter(f=>f.entry===p)]));
const choices=Object.fromEntries(["with","without"].map(mode=>[mode,buildOptions(profiles,formIndex,scores[mode],mode,free)]));
for(const mode of ["without","with"]) {
    [...choices[mode].all].sort(compareRank(mode)).forEach((p,i)=>{p.ratings[mode].place=i+1;});
}
const optionKinds=mode=>Object.entries(SPECIAL_FORMS).filter(([key])=>key==="base" || choices[mode].extra.some(p=>p.gimmick===key));
const semLendasRecordEntry = name => recordLookup.get(name);
const records = isOpen ? semLendasData.records.map(([label],index)=>[label,[0,1,2,3].map(column=>{
    let high = -1, names = [];
    for (const p of (column>=2 ? [...profiles,...battleGallery] : profiles)) {
        const stats = [...p.stats];
        if (column%2) {
            if (p.abilities.some(a=>["huge-power","pure-power"].includes(a))) stats[1]*=2;
            else if (p.abilities.includes("gorilla-tactics")) stats[1]*=1.5;
            if (p.abilities.includes("fur-coat")) stats[2]*=2;
        }
        const value = index===6 ? stats.reduce((a,b)=>a+b,0) : stats[index];
        if (value>high) {high=value; names=[];}
        if (value===high && !names.includes(p.name)) names.push(p.name);
    }
    return [names,high];
})]) : semLendasData.records;
const comboCounts = new Map();
const routeCounts = Object.fromEntries(Object.keys(SPECIAL_FORMS).map(key => [key, 0]));
const typeCounts = Object.fromEntries(Object.keys(chart).map(type => [type, 0]));
const tierCounts = mode => Object.fromEntries(TIERS.map(tier => [tier, choices[mode].all.filter(entry => semLendasRanking(entry, mode).tier === tier).length]));
const singleType = profiles.filter(entry => entry.types.length === 1).length;
for (const entry of profiles) {
    const combo = comboKey(entry.types);
    comboCounts.set(combo, (comboCounts.get(combo) || 0) + 1);
    entry.types.forEach(type => typeCounts[type]++);

}
for (const form of choices.with.extra) routeCounts[form.gimmick]++;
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
    ["Equipe", "Cada treinador leva de 1 a 6 Pokémon. A mesa combina quantos começam em campo."],
    isOpen ? ["Quem participa", "Todas as categorias e suas linhas evolutivas. Isso inclui lendários, míticos, pseudolendários, Ultra Beasts e Pokémon Paradoxo."] : ["Quem fica de fora", "Lendários, míticos, pseudolendários, Ultra Beasts, Pokémon Paradoxo e suas linhas evolutivas."],
    ["Duelo · 1 contra 1", "Cada lado usa um Pokémon, sem reservas. Importam a iniciativa, o dano e a capacidade de resistir ao adversário."],
    ["Duplas · 2 por lado", "Dois parceiros atuam juntos. Proteger o aliado, atrair ataques e controlar a ordem das ações podem decidir a rodada."],
    ["Grupo · 3 ou mais por lado", "Vários parceiros dividem o campo. A avaliação dá mais peso ao apoio coletivo e aos golpes que alcançam vários alvos."],
    ["Individual · 6 por lado", "Cada treinador tem seis Pokémon e mantém um em campo por vez. Trocas, efeitos de entrada e desgaste influenciam o resultado ao longo da batalha."],
    ["Estratégias", "Vale repetir Pokémon e itens. Golpes, habilidades e estratégias seguem as regras do RPG, sem cláusulas competitivas adicionais."],
    ["Sem gimmicks", "Habilidades, golpes, itens e formas legítimos. Mudanças naturais de habilidade e forma durante a batalha valem nos dois modos."],
    ["Com gimmicks", "Cada treinador pode usar uma Mega Evolução (incluindo Mega Z), um Z-Move, um Dynamax ou Gigantamax e uma Terastalização (incluindo Stellar) por batalha. Trocas e nocautes não renovam esses usos."],
    ["Personalizações", "O vínculo especial só vale com gimmicks, mesmo quando vem do recrutamento. No modo Livre, a mesa também pode autorizar esse vínculo no lugar da habilidade inicial."],
    ["Formas de batalha", "Cada opção tem sua própria posição. O nome do Pokémon sozinho indica que nenhuma mecânica opcional foi ativada. Mudanças que fazem parte do funcionamento natural da forma já contam na mesma ficha."],
    ["Combinações", "Tera, Dynamax e Z-Moves de dano ou de Status respeitam as condições de cada Pokémon. Mega e Gigantamax exigem forma compatível. A convivência entre gimmicks de jogos diferentes é uma adaptação do MyOwnDex; respeite os requisitos, o item e a janela de Max Moves."],
    ["Mecânicas legítimas", "Habilidades podem ser copiadas, trocadas ou herdadas quando as regras do MyOwnDex permitirem. Limites próprios dos golpes, itens e transformações continuam valendo."],
    ["Como comparar", "Duelo, duplas, grupo e individual com seis têm o mesmo peso. Vale a menor média entre três grupos de adversários. O tier S começa em 90 pontos, A em 80, B em 70, C em 54 e D em 43. Abaixo disso fica o E. Não há vagas reservadas. Em empate de nota, usamos a ordem da Pokédex."],
    ["Desempenho", "Em cada formato, comparamos o desempenho de cada Pokémon no cenário que definiu sua nota. Empates dividem a posição. A barra vai de vazia na última posição a cheia na primeira. A cor e a letra indicam o tier que a opção alcançaria só naquele formato. O cálculo compara tipos, golpes, habilidades, disputas, dano e apoio com e sem itens comuns. Cada opção é avaliada quando está disponível. O vínculo personalizado só aparece no modo Livre com gimmicks e exige autorização da mesa."],
];


const formats = ["Duelo · 1×1","Duplas · 2×2","Grupo · 3+","Individual · 6×6"];
const standings = Object.fromEntries(Object.keys(SEM_LENDAS_MODES).map(mode=>[mode,formats.map((_,i)=>{
    const values = choices[mode].all.map(p=>p.ratings[mode].formats[i]).sort((a,b)=>b-a);
    return new Map(values.map((value,index)=>[value,index+1]).reverse());
})]));
function Performance({entry,mode}) {
    return <div className="sl-performance" aria-label="Desempenho por formato">
        {formats.map((name,i)=>{
            const place=standings[mode][i].get(entry.ratings[mode].formats[i]);
            const tier=optionTier(Math.round(entry.ratings[mode].formats[i]*10)/10);
            const total=choices[mode].all.length;
            return <div key={name} style={{"--format-color":TIER_COLORS[tier]}}><span>{name}</span><strong>{displayNumber(place)}º <span className="sl-format-tier">{tier}</span></strong>
                <i><b style={{width:100*(total-place)/Math.max(1,total-1)+"%"}}/></i></div>;
        })}
    </div>;
}

function Rules() {
    return <section className="game-panel sl-panel sl-rules" aria-label="Regras do campeonato">
        <ol>{RULES.map(([heading, body]) => <li key={heading}><h3>{heading}</h3><p>{body}</p></li>)}</ol>

    </section>;
}

const gameLabel = version => VERSION_LABELS[versions[version]?.name] || formatEnglishName(versions[version]?.name);

function ProfileMoves({ entry, mode }) {
    const [version, setVersion] = useState(entry.version);
    const [query, setQuery] = useState("");
    const pools = semLendasMovePools(entry, entry.ratings ? "without" : mode);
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
            <strong>{pools.size === 1 ? gameLabel(pool.version) : mechanics.join(" · ") || "Golpes disponíveis"}</strong>
            <span role="status">{displayNumber(moves.length)} {moves.length === 1 ? "golpe" : "golpes"}</span>
        </div>
        <label className="sl-field"><span>Buscar golpe</span>
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <div className="sl-move-catalog">{moves.map(move => {
            const [type, category] = semLendasMoveClass(move, pool.version) || [];
            return <MoveAccordion key={`${pool.version}:${move}`} moveData={{ move: { name: move, url: `https://pokeapi.co/api/v2/move/${move}/` } }}
                versionGroup={game} preview={type && <><Type type={type} /><span className="sl-move-category">{formatDamageClass(category)}</span></>}
                previewType={type} verifiedOnly />;
        })}</div>
        {!moves.length && <p className="sl-muted">Nenhum golpe com esse nome.</p>}
    </>;
}

function ProfileDialog({ selected, mode, onClose, onAdd, teamFull }) {
    const ref = useRef(null);
    const [section, setSection] = useState("overview");
    const [appearance, setAppearance] = useState("");
    const entry = selected?.entry;
    const forms = entry ? choices[mode].byEntry.get(entry.id) : [];
    const initial = forms.find(f=>selected?.shown && (selected.shown.optionKey ? f.optionKey===selected.shown.optionKey : f.form===selected.shown.form)) || entry;
    const shown = forms.find(form => form.optionKey === appearance) || initial;
    const record = shown===initial ? selected?.record : null;
    const ranking = shown && semLendasRanking(shown, mode);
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
                    <div className={"record-sprite-stage sl-profile-sprite sl-kind-"+(shown.gimmick||"base")}><Sprite entry={shown} /></div>
                    <div className="record-types">{shown.types.map(type => <Type key={type} type={type} />)}</div>
                    <dl className="sl-profile-facts">
                        <div><dt>Habilidades</dt><dd>{shown.abilities.map(formatEnglishName).join(" · ") || "Sem habilidade"}</dd></div>
                        {shown.weight > 0 && <div><dt>Peso</dt><dd>{displayNumber(shown.weight / 10)} kg</dd></div>}
                    </dl>
                    {teamFull
                        ? <p className="sl-profile-full">Equipe completa</p>
                        : <button type="button" className="record-add-partner" onClick={() => { close(); onAdd(entry, shown); }}>
                            <span className="record-mini-ball" aria-hidden="true" /> {shown === entry ? "Adicionar à equipe" : `Adicionar ${entry.name}`}</button>}
                </aside>
                <section className="record-details">
                    <SectionNav label="Seções da ficha" options={{ overview: "Atributos", moves: "Golpes" }}
                        icons={{ overview: "types", moves: "move" }} value={section} onChange={setSection} />
                    <div className="record-body sl-profile-body">
                        {forms.length > 1 && <Choice label="Opção de batalha" value={shown.optionKey} onChange={setAppearance}
                            options={forms.map(form => [form.optionKey, form.name])} />}
                        {section === "overview" && <>
                            <section className="sl-tier-reading" style={{ "--sl-tier-accent": TIER_COLORS[ranking.tier] }} aria-label="Classificação competitiva">
                                <div className="sl-tier-reading-head"><h3>{displayNumber(ranking.place)}º · Tier {ranking.tier}</h3><span>{SEM_LENDAS_MODES[mode]}</span></div>
                                {optionReading(entry, shown, mode).map((line,i)=><p key={i} className={i?"sl-outcome":undefined}>{line}</p>)}
                                <Performance entry={shown} mode={mode}/>
                            </section>
                            {record && <div className="species-description sl-record-detail"><h3>{record.measure} <strong>{displayNumber(record.value)}</strong></h3>{record.explanation && <p>{record.explanation}</p>}</div>}
                            <section className="record-stats sl-profile-stats" aria-label="Atributos base">
                                {shown.stats.map((value, index) => <div key={ATTRIBUTE_NAMES[index]} className={ATTRIBUTE_NAMES[index] === record?.measure || (index === 5 && record?.measure === "Velocidade inicial") ? "sl-stat-highlight" : undefined}>
                                    <div className="record-stat-heading"><span>{ATTRIBUTE_NAMES[index]}</span><strong>{value}</strong></div>
                                    <div className="record-stat-track" aria-hidden="true"><div className="record-stat-fill" style={{ width: `${value / 255 * 100}%`, backgroundColor: TYPE_COLORS[shown.types[0]] }} /></div>
                                </div>)}
                            <div className="sl-stat-total"><span>Total dos atributos base</span><strong>{displayNumber(shown.stats.reduce((sum, value) => sum + value, 0))}</strong></div>
                            </section>
                            {shown.gimmick === "gmax" && <p className="sl-muted">O HP máximo aumenta durante o Gigantamax.</p>}
                            <details className="sl-disclosure"><summary>Características da tipagem</summary>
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

function TypeTierTable({ mode, onFilter }) {
    const counts = useMemo(() => semLendasTypeTierCounts(mode,choices[mode].all), [mode]);
    return <section className="game-panel sl-panel sl-type-tier-panel">
        <div className="sl-data-heading">
            <h3>Tipos por tier</h3>
            <p className="sl-muted">Pokémon de dois tipos contam nos dois. Toque em uma quantidade para ver os Pokémon.</p>
        </div>
        <div className="sl-type-tier-scroll" role="region" aria-label={`Tipos por tier · ${SEM_LENDAS_MODES[mode]}`} tabIndex={0}>
            <table className="sl-type-tier-table">
                <thead><tr><th scope="col">Tipo</th>{TIERS.map(tier =>
                    <th key={tier} scope="col" style={{ "--sl-tier-accent": TIER_COLORS[tier] }}><span>Tier {tier}</span></th>)}</tr></thead>
                <tbody>{sortedTypes.map(type => <tr key={type}>
                    <th scope="row"><Type type={type} /></th>
                    {TIERS.map(tier => <td key={tier} style={{ "--sl-tier-accent": TIER_COLORS[tier] }}>
                        {counts[type][tier] ? <button type="button" className="sl-type-tier-value" onClick={() => onFilter({ type, tier })}
                            aria-label={`${TYPE_NAMES[type]}, tier ${tier}: ${counts[type][tier]} Pokémon`}>{counts[type][tier]}</button>
                            : <span className="sl-type-tier-zero">0</span>}
                    </td>)}
                </tr>)}</tbody>
            </table>
        </div>
    </section>;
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
                <p className="sl-muted">{SEM_LENDAS_MODES[mode]}</p>
                <p className="sl-muted">{displayNumber(choices[mode].all.length)} opções · {isOpen ? "todas as categorias" : `${openProfiles.length - profiles.length} fora do formato`}</p>
                <BarList label="Quantidade por tier" rows={Object.entries(tierCounts(mode))} onPick={tier => onFilter({ tier })} />
            </section>
        </div>
        <TypeTierTable mode={mode} onFilter={onFilter} />
        <section className="game-panel sl-panel sl-record-panel">
            <div className="sl-section-head sl-record-heading">
                <div className="sl-data-heading"><h3>Recordes de atributos</h3>
                    {ownAbility === "ability" && <p className="sl-muted">Conta o efeito imediato da habilidade. Bônus que dependem de turnos ficam de fora.</p>}
                </div>
                <Choice label="Cálculo do recorde" value={ownAbility} onChange={setOwnAbility}
                    options={[["base", "Atributos base"], ["ability", "Com efeito de habilidade"]]} />
            </div>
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
            <div className="sl-special-forms">{optionKinds(mode).filter(([k])=>k!=="base" && k!=="bond").map(([kind, label]) =>
                <button key={kind} className="room-secondary-button" type="button" onClick={() => onFilter({ gimmick: kind })}>
                    {label} <strong>{kind==="base"?profiles.length:routeCounts[kind]}</strong>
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

function TeamPreview({ allowBond, onBond, mode, name, onName, members, onPick, onRemove, onSave, saving, error }) {
    const count = members.length;
    return <section className="game-panel sl-panel sl-team" aria-label="Sua equipe">
        <div className="sl-section-head sl-team-heading">
            <div className="sl-team-title"><h3>Sua equipe <span className="sl-tally">{count}/{SEM_LENDAS_TEAM_LIMIT}</span></h3><span className="sl-team-mode">{SEM_LENDAS_MODES[mode]}</span></div>
            {count < SEM_LENDAS_TEAM_LIMIT && <button type="button" className="room-secondary-button" onClick={onPick} disabled={saving}>Adicionar Pokémon</button>}
        </div>
        {count ? <ul className="sl-team-roster" aria-label="Pokémon escolhidos">
            {members.map(({ id, entry: base, shown: entry, bond }) => <li key={id} className="sl-team-partner" style={typeStyle(entry.types[0])}>
                <div className="sl-team-portrait"><Sprite entry={entry} /></div>
                <strong>{entry.name}</strong>
                <div className="sl-team-types">{entry.types.map(type => <Type key={type} type={type} />)}</div>
                {mode==="with" && (allowBond || (base.nativeBond && (entry===base || entry.gimmick==="bond"))) && <label className="sl-bond"><input type="checkbox" checked={Boolean(bond)} onChange={()=>onBond(id)} disabled={saving}/> {base.nativeBond && (entry===base || entry.gimmick==="bond") ? "Battle Bond · exemplar especial" : "Battle Bond · personalizado"}</label>}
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

return function MetaView({ experienceMode, draft, setDraft, onCreateBox, switchWorld }) {
    const [revealed,setRevealed] = useState(false);
    const [tab, setTab] = useState(draft?.tab || "rules");
    const [mode, setMode] = useState(draft?.mode || "without");
    const [variants,setVariants] = useState(draft?.variants || {});
    const changeMode = next => {
        if (mode===next || saving) return;
        setVariants({...variants,[mode]:{name,members,filters}});
        const saved=variants[next];
        setName(saved?.name ?? "Minha equipe");
        setMembers(saved?.members || []);
        setFilters({...EMPTY_FILTERS,...saved?.filters});
        setVisibleByTier({});
        setSelected(null);
        setPicking(false);
        setError("");
        setAdded("");
        setMode(next);
    };
    const [name, setName] = useState(draft?.name ?? "Minha equipe");
    const [members, setMembers] = useState(draft?.members || []);
    const [filters, setFilters] = useState({ ...EMPTY_FILTERS, ...draft?.filters });
    const [visibleByTier, setVisibleByTier] = useState({});
    const [columns, setColumns] = useState(4);
    const [selected, setSelected] = useState(null);
    const [added, setAdded] = useState("");
    const [picking, setPicking] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const operation = useRef(null);
    const roster = members.flatMap(member=>{
        const entry=byId.get(member.entryId);
        if (!entry) return [];
        const shown=choices[mode].byEntry.get(entry.id).find(f=>member.option ? f.optionKey===member.option : member.form && f.form===member.form) || entry;
        return [{...member,entry,shown,bond:mode==="with" && !!member.bond && (entry.nativeBond || free)}];
    });
    const teamFull = roster.length >= SEM_LENDAS_TEAM_LIMIT;
    const workspace = useRef(null);
    useEffect(() => {
        setDraft({ tab, mode, name, members, filters, variants });
    }, [tab, mode, name, members, filters, variants, setDraft]);
    useEffect(() => {
        workspace.current?.querySelector(".sl-nav button[aria-pressed=true]")?.focus({ preventScroll: true });
        return () => operation.current?.abort();
    }, []);
    const gallery = useMemo(() => {
        const kinds = mode==="with" ? filters.gimmick.split("+").filter(Boolean) : [];
        const matched = new Set(searchSemLendas(filters.search, filters.generation).map(entry => entry.id));
        const matchedForms = new Set(selectDexSpecies(choices[mode].extra, {
            query: filters.search, generation: filters.generation, variantMode: "separate",
        }));
        return metaGalleryRows({regular:profiles, transformed:choices[mode].extra, mode, kinds, compare:compareRank(mode),
            matches:(entry,shown)=>(matched.has(entry.id) || matchedForms.has(shown))
                && (!filters.type || shown.types.includes(filters.type))
                && (!filters.tier || semLendasRanking(shown,mode).tier===filters.tier)
                && (!filters.combo || comboKey(shown.types)===filters.combo)
        });
    }, [filters, mode]);
    useEffect(() => {
        if (tab !== "pokemon") return;
        const grid = workspace.current?.querySelector(".sl-gallery");
        if (!grid) return;
        const measure = () => {
            const count = getComputedStyle(grid).gridTemplateColumns.split(/\s+/).filter(Boolean).length;
            if (!count) return;
            setColumns(count);
            setVisibleByTier(current => {
                const next = Object.fromEntries(TIERS.map(tier => [tier, completeTierRows(count, current[tier])]));
                return TIERS.every(tier => next[tier] === current[tier]) ? current : next;
            });
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(grid);
        return () => observer.disconnect();
    }, [tab, gallery]);
    const activeForms = mode==="with" ? filters.gimmick.split("+").filter(Boolean) : [];
    const availableCombos = [...new Set(choices[mode].all.filter(p=>!activeForms.length || activeForms.includes(p.gimmick || "base")).map(p=>comboKey(p.types)))]
        .sort((a,b)=>comboLabel(a).localeCompare(comboLabel(b),"pt-BR"));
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
    const addEntry = (entry, shown = entry) => {
        if (teamFull || saving) return;
        const member = { id: createId("partner"), entryId: entry.id, option:shown.optionKey, bond:shown.gimmick==="bond" };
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
            const pokemon = await Promise.all(roster.map(({ entry, id, shown, bond }) => prepareSemLendasPartner(bond && entry.nativeBond && (shown===entry || shown.gimmick==="bond") ? {...entry,pokemonId:10116,pokemonName:"greninja-battle-bond",form:"greninja-battle-bond",formId:10218} : entry, id).then(pokemon => ({ ...pokemon, ...(experienceMode==="free" && mode==="with" && bond ? {ability:"battle-bond"} : {}), ...(shown.stone ? { item: shown.stone } : shown.gimmick==="primal" ? {item: entry.dex===382?"blue-orb":"red-orb"} : shown.gimmick==="ultra" ? {item:"ultranecrozium-z"} : {}), ...(shown.gimmick === "gmax" ? { canDynamax: true, canGMax: true } : shown.gimmick==="dyna" ? {canDynamax:true} : shown.gimmick==="stellar" ? {teraType:"stellar"} : {}) }))));
            if (controller.signal.aborted) return;
            if (!await onCreateBox({ name: name.trim() || "Minha equipe", pokemon })) throw new Error("Não foi possível criar a Box agora.");
            setDraft({ tab: "team", mode, name: "Minha equipe", members: [], filters, variants });
        } catch (cause) {
            if (!controller.signal.aborted) setError(cause.message);
        } finally {
            operation.current = null;
            if (!controller.signal.aborted) setSaving(false);
        }
    };

    return <article ref={workspace} data-world={isOpen?"open":"restricted"} className="sl-area" aria-label={title}>
        <div className="sl-world-head">
            <span className="sl-count"><strong>{displayNumber(profiles.length)}</strong> Pokémon e formas</span>
            {isOpen ? <button type="button" className="room-secondary-button" onClick={switchWorld}>← Voltar</button> :
                <button type="button" className={`sl-ogerpon${revealed ? " is-revealed" : ""}`} aria-label={revealed ? "Atravessar a máscara de Ogerpon" : "Ogerpon"} onClick={()=>revealed ? switchWorld() : setRevealed(true)}>
                    <PokemonSprite pokemonId={1017} spriteKey="1017" shiny={revealed} strictAppearance loading="eager" />
                    {revealed && <span aria-hidden="true" className="sl-mask-gem">✦</span>}
                </button>}
        </div>
        <div className="sl-toolbar">
            <SectionNav options={{ ...TABS, team: tab !== "team" && roster.length ? `Equipe · ${roster.length}/6` : "Equipe" }}
                icons={TAB_ICONS} label={title} value={tab} onChange={changeTab} />
            {tab!=="rules" && <div className="dex-segmented sl-mode-switch" role="group" aria-label="Modalidade">
                {Object.entries(SEM_LENDAS_MODES).map(([id, label]) => <button key={id} type="button" aria-pressed={mode === id}
                    disabled={saving} onClick={() => changeMode(id)}>{label}</button>)}
            </div>}
        </div>
        <p aria-live="polite" className="sr-only">{added}</p>
        {tab === "rules" && <Rules />}
        {tab === "pokemon" && <section aria-label="Pokémon elegíveis" className="sl-dex">
            {picking && <div className="sl-picking-banner">
                <span role="status"><strong>Escolha seus Pokémon</strong> · {roster.length}/{SEM_LENDAS_TEAM_LIMIT}</span>
                <button type="button" className="room-secondary-button" onClick={() => changeTab("team")}>Ver equipe</button>
            </div>}
            <div className="sl-filter-panel">
                <DexSearch value={filters.search} onChange={search => setFilter({ search })} />
                <DexGenerations value={filters.generation} onChange={generation => setFilter({ generation })} />
                {mode==="with" && <div className="dex-segmented sl-mode-switch sl-options" role="group" aria-label="Opções de batalha">
                    {optionKinds(mode).filter(([k])=>k!=="base" && k!=="bond").map(([kind, label]) => {
                        const active = activeForms.includes(kind);
                        return <button type="button" key={kind} aria-pressed={active}
                            onClick={() => setFilter({ combo:"", gimmick: (active ? activeForms.filter(value => value !== kind) : [...activeForms.filter(k=>k!=="base" && k!=="bond"), kind]).join("+") })}>{label}</button>;
                    })}
                </div>}
                <details className="dex-more-filters sl-filter-more" key={mode}>
                    <summary>Mais filtros <small role="status">{galleryCount(gallery)}</small></summary>
                    <div className="sl-filters">
                        <Choice label="Tipo" value={filters.type} empty="Todos" options={sortedTypes.map(type => [type, TYPE_NAMES[type]])} onChange={type => setFilter({ type })} />
                        <Choice label="Combinação" value={filters.combo} empty="Todas" options={availableCombos.map(key => [key, comboLabel(key)])} onChange={combo => setFilter({ combo })} />
                        {mode==="with" && <Choice label="Opção de batalha" value={filters.gimmick} empty="Todas"
                            options={[...optionKinds(mode),...(activeForms.length>1?[[filters.gimmick,activeForms.map(k=>SPECIAL_FORMS[k]).join(" + ")]]:[])]}
                            onChange={gimmick=>setFilter({gimmick,combo:""})} />}
                        <Choice label="Tier" value={filters.tier} empty="Todos" options={TIERS.map(tier => [tier, tier])} onChange={tier => setFilter({ tier })} />
                        {Object.keys(EMPTY_FILTERS).some(key => filters[key] !== EMPTY_FILTERS[key]) && <button className="room-secondary-button" type="button" onClick={() => jumpToGallery({})}>Limpar filtros</button>}
                    </div>
                </details>
            </div>
            {gallery.length === 0 && <p className="sl-muted">Nenhum resultado para estes filtros.</p>}
            {TIERS.map(tier => {
                const entries = gallery.filter(({ shown }) => semLendasRanking(shown, mode).tier === tier);
                if (!entries.length) return null;
                const visible = visibleByTier[tier] || completeTierRows(columns);
                return <section className="sl-tier" key={tier} aria-labelledby={`sl-tier-${tier}`} style={{ "--sl-tier-accent": TIER_COLORS[tier] }}>
                    <header className="sl-tier-head"><h3 id={`sl-tier-${tier}`}>Tier {tier}</h3>
                        <span>{galleryCount(entries)}</span></header>
                    <div className="dex-grid sl-gallery">{entries.slice(0, visible).map(({ entry, shown }) => <DexEntryCard key={entry.id + ":" + (shown === entry ? "regular" : shown.optionKey)} className={"sl-card sl-kind-"+(shown.gimmick||"base")}
                        number={shown.dex} name={shown.name} pokemonId={shown.pokemonId} spriteKey={shown.sprite}
                        label={picking && !teamFull && shown === entry ? `Adicionar ${entry.name}` : `Consultar ${shown.name}`}
                        onOpen={() => picking && !teamFull && shown === entry ? addEntry(entry) : setSelected({ entry, shown })}>
                        <span className="sl-option-rank">{displayNumber(shown.ratings[mode].place)}º</span><span className="sl-card-types">{shown.types.map(type => <Type key={type} type={type} />)}</span>
                        {shown !== entry && <span className="sl-card-gimmicks sl-linked-form">{SPECIAL_FORMS[shown.gimmick]}</span>}
                        {shown === entry && mode === "with" && specialForms(entry).length > 0 && <span className="sl-card-gimmicks">
                            {specialForms(entry).map(kind => SPECIAL_FORMS[kind]).join(" · ")}
                        </span>}
                    </DexEntryCard>)}</div>
                    {visible < entries.length && <button className="dex-load-more room-secondary-button" type="button"
                        onClick={event => {
                            const list = event.currentTarget.closest(".sl-tier");
                            setVisibleByTier(current => ({ ...current, [tier]: visible + 2 * columns }));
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
        {tab === "data" && <MetaData key={mode} mode={mode} onFilter={jumpToGallery} onRecord={showRecord} />}
        {tab === "team" && <TeamPreview allowBond={experienceMode==="free" && mode==="with"} onBond={id=>setMembers(list=>list.map(p=>p.id===id ? {...p,bond:!p.bond,option:p.option==="bond"?"base":p.option} : p))} mode={mode} name={name} onName={setName} members={roster} saving={saving} error={error} onSave={saveBox}
            onPick={() => { setPicking(true); changeTab("pokemon"); }}
            onRemove={id => { setError(""); setMembers(current => current.filter(member => member.id !== id)); }} />}
        <ProfileDialog selected={selected} mode={mode} onClose={() => setSelected(null)} onAdd={addEntry} teamFull={teamFull || saving} />
    </article>;
};
}

export default function SemLendas({ experienceMode, draft, setDraft, onCreateBox }) {
    const [open,setOpen] = useState(Boolean(draft?.world));
    const save = React.useCallback(value=>{
        setDraft(prev=>({...value,world:open,worlds:{...(prev?.worlds || {restricted:prev}),[open?"open":"restricted"]:value}}));
    },[open,setDraft]);
    const free=experienceMode==="free";
    const View=useMemo(()=>makeMetaView(open,free),[open,free]);
    return <View experienceMode={experienceMode} draft={draft?.worlds ? draft.worlds[open?"open":"restricted"] : draft} setDraft={save} onCreateBox={onCreateBox} switchWorld={()=>setOpen(v=>!v)} />;
}
