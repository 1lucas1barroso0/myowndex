import useAppViewport from "./components/Shared/useAppViewport.js";
import useHeaderCurtain from "./components/Shared/useHeaderCurtain.js";
import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import bundledSpecies from "./data/species.json";
import fixedFormCatalogue from "./data/forms.json";
import packageJson from "../package.json";
import speciesMetadata from "./data/generator-species.json";
import { integerInRange } from "./core/math.js";
import { getNaturalLevelUpLearnset } from "./core/moveLearnMethods.js";
import { dedupeByNameLatest, fetchCached, formatName } from "./core/mechanics.js";
import { compactSpecies, createTeam, hydrateTeam, loadTeamsDurable, mergeHydratedTeams, normalizePokemon, saveTeamsDurable, touchTeam } from "./core/team.js";
import { EXPERIENCE_MODES } from "./core/rpgRules.js";
import { randomChance } from "./core/random.js";
import { readDurableStorage, writeStorage } from "./core/storage.js";
import { createScheduledSave } from "./core/scheduledSave.js";
import { rebaseLiveAccountDocument } from "./core/accountDocument.js";
import AppearanceControl from "./components/Shared/AppearanceControl.jsx";
import GameStyleControl from "./components/Shared/GameStyleControl.jsx";
import PokemonSprite from "./components/Shared/PokemonSprite.jsx";
import PokemonCompanion from "./components/Shared/PokemonCompanion.jsx";
import GameIcon from "./components/Shared/GameIcon.jsx";
import useDexWindow from "./components/Pokedex/useDexWindow.js";
import DexFilters from "./components/Pokedex/DexFilters.jsx";
import { dexEntryFavoriteKeys, dexEntryGeneration, dexEntryNumber, dexEntryRegion, selectDexSpecies, urlForView, viewFromUrl } from "./core/dexCollection.js";
import { buildDexCatalogue } from "./core/dexCatalogue.js";
import useAccountSync from "./components/Account/useAccountSync.js";
import AccountButton from "./components/Account/AccountButton.jsx";

const APP_VERSION = packageJson.version;
const VIEW_LABELS = { room: "Aventura", pokedex: "Pokédex", teambuilder: "PC do Bill", guide: "Guia do Treinador" };
const formatDexResultCount = (entryCount, variantCount, variantMode) => {
    const parts = [`${entryCount} ${entryCount === 1 ? "entrada" : "entradas"}`];
    if (variantMode === "separate" && variantCount) parts.push(`${variantCount} ${variantCount === 1 ? "variante" : "variantes"}`);
    return parts.join(" · ");
};
function OpeningScreen() {
    return <div className="account-opening" role="status" aria-label="Carregando MyOwnDex">
        <img draggable={false} className="myowndex-brand-art" src={`/icons/myowndex-dex-v105-r4-live.svg?v=${APP_VERSION}`} width="96" height="96" alt="" />
        <span className="opening-progress" aria-hidden="true"><i /><i /><i /></span>
    </div>;
}
const DestinationOpening = ({ label, error, retry }) => error
    ? <div className="view-opening"><p role="alert">Não foi possível abrir esta tela agora.</p><button type="button" className="room-secondary-button" onClick={retry}>Tentar novamente</button></div>
    : <p className="view-opening" role="status">{label}</p>;
const ToolOpening = props => <div className="tool-opening"><DestinationOpening {...props} /></div>;
const TrainerGuide = dynamic(() => import("./components/Guide/TrainerGuide.jsx"), { loading: props => <DestinationOpening {...props} label="Abrindo o Guia do Treinador…" /> });
const SemLendas = dynamic(() => import("./components/SemLendas/SemLendas.jsx"), { loading: props => <ToolOpening {...props} label="Abrindo Sem Lendas…" /> });
const PokemonModal = dynamic(() => import("./components/Pokedex/PokemonModal.jsx"), { loading: props => <ToolOpening {...props} label="Abrindo a ficha do Pokémon…" /> });
const Teambuilder = dynamic(() => import("./components/Teambuilder/Teambuilder.jsx"), { loading: props => <DestinationOpening {...props} label="Abrindo o PC do Bill…" /> });
const RpgRoom = dynamic(() => import("./components/Room/RpgRoom.jsx"), { loading: props => <DestinationOpening {...props} label="Abrindo sua aventura…" /> });
const AccountModal = dynamic(() => import("./components/Account/AccountModal.jsx"), { loading: props => <ToolOpening {...props} label="Abrindo sua conta…" /> });
const LocalDiceDialog = dynamic(() => import("./components/Shared/LocalDiceDialog.jsx"), { loading: props => <ToolOpening {...props} label="Abrindo os dados…" /> });
const GeneratorModal = dynamic(() => import("./components/Generator/GeneratorModal.jsx"), { loading: props => <ToolOpening {...props} label="Abrindo o gerador…" /> });

const PokemonCard = React.memo(function PokemonCard({ species, onSelect, favorite, onFavorite }) {
    const dexNumber = dexEntryNumber(species);
    const generation = dexEntryGeneration(species);
    const spriteId = Number(species.pokemonId || dexNumber);
    const displayName = formatName(species.speciesName || species.name);
    const region = dexEntryRegion(species);
    const formLabel = species.formIdentifier ? formatName(species.formIdentifier) : "";
    const identityName = formLabel ? `${displayName} · ${formLabel}` : displayName;
    const generationLabel = generation ? `Geração ${generation.label}` : "Nacional";
    const variantLabel = region ? `${formatName(region)} · ${generationLabel}` : formLabel ? `${formLabel} · ${generationLabel}` : generationLabel;
    return (
        <article className={`dex-entry ${favorite ? "is-favorite" : ""}`} data-generation={generation?.id} data-form={formLabel ? "named" : "base"}>
            <button type="button" onPointerEnter={() => preloadDestination("pokemon")} onFocus={() => preloadDestination("pokemon")} onClick={() => onSelect(species)} className="game-card dex-entry-main" aria-label={`Consultar ${identityName} na Pokédex`}>
                <span className="dex-number">No. {String(dexNumber).padStart(4, "0")}</span>
                <span className="pokemon-card-sprite-frame"><PokemonSprite pokemonId={spriteId} spriteKey={species.spriteKey} alt="" className="pixelated" /></span>
                <span className="pokemon-card-name">{displayName}</span>
                <span className="dex-generation-mark">{variantLabel}</span>
            </button>
            <button type="button" className="dex-favorite" aria-label={`${favorite ? "Remover" : "Adicionar"} ${identityName} ${favorite ? "dos" : "aos"} favoritos`} aria-pressed={favorite} onClick={() => onFavorite(species)}><GameIcon name="star" /></button>
        </article>
    );
});

const StatusNotice = ({ tone = "blue", children, onClose, actionLabel, onAction }) => {
    const tones = {
        blue: "is-info",
        amber: "is-reversible",
        red: "is-caution"
    };
    return (
        <div className={`status-notice ${tones[tone] || tones.blue}`}>
            <span role={tone === "red" ? "alert" : "status"} aria-live={tone === "red" ? "assertive" : "polite"} aria-atomic="true" className="status-notice-message">{children}</span>
            <span className="status-notice-actions">
                {actionLabel && onAction && <button type="button" onClick={onAction} className="status-notice-action">{actionLabel}</button>}
                {onClose && <button type="button" onClick={onClose} className="status-notice-close" aria-label="Dispensar aviso">×</button>}
            </span>
        </div>
    );
};

const destinationPreloads = new Map();
const preloadDestination = target => {
    if (destinationPreloads.has(target)) return;
    const load = {
        room: () => import("./components/Room/RpgRoom.jsx"),
        teambuilder: () => import("./components/Teambuilder/Teambuilder.jsx"),
        guide: () => import("./components/Guide/TrainerGuide.jsx"),
        generator: () => import("./components/Generator/GeneratorModal.jsx"),
        dice: () => import("./components/Shared/LocalDiceDialog.jsx"),
        account: () => import("./components/Account/AccountModal.jsx"),
        pokemon: () => import("./components/Pokedex/PokemonModal.jsx"),
    }[target];
    if (load) destinationPreloads.set(target, load().catch(() => { destinationPreloads.delete(target); }));
};

// Keep pointer previews local: dragging the header must not render the game.
const AppHeader = React.memo(function AppHeader({ view, setView, client, onAccountOpen, experienceMode, setExperienceMode, diceOpen, setDiceOpen, generatorOpen, setGeneratorOpen }) {
    const curtain = useHeaderCurtain();
    return (
            <header className={`app-header app-header-curtain${curtain.dragging ? " is-dragging" : ""}`} data-curtain-level={curtain.level} style={curtain.mobile && curtain.height !== undefined ? { height: `${curtain.height}px` } : undefined}>
                <div className="game-shell app-header-shell">
                    <div className="app-header-row">
                        <div className="app-header-primary">
                            <div className="app-brand-cluster" inert={curtain.mobile && curtain.level < 1} aria-hidden={curtain.mobile && curtain.level < 1 ? true : undefined}>
                                <img draggable={false} className="app-brand-icon myowndex-brand-art" src={`/icons/myowndex-dex-v105-r4-live.svg?v=${APP_VERSION}`} width="96" height="96" alt="" />
                                <div className="app-brand">
                                    <h1>MyOwnDex</h1>
                                </div>
                            </div>
                            <nav aria-label="Navegação principal" className="app-nav" inert={curtain.mobile && curtain.level < 2} aria-hidden={curtain.mobile && curtain.level < 2 ? true : undefined}>
                                <button type="button" title="Abrir a Central da Aventura para criar, entrar ou continuar uma jornada" aria-label="Abrir a Central da Aventura" aria-current={view === "room" ? "page" : undefined} onPointerEnter={() => preloadDestination("room")} onFocus={() => preloadDestination("room")} onClick={() => setView("room")} className={`nav-capsule nav-adventure ${view === "room" ? "is-active" : ""}`}><span className="nav-emblem"><GameIcon name="adventure" /></span><span>Aventura</span></button>
                                <button type="button" title="Consultar espécies, formas, habilidades e movimentos" aria-label="Abrir a Pokédex" aria-current={view === "pokedex" ? "page" : undefined} onClick={() => setView("pokedex")} className={`nav-capsule nav-dex ${view === "pokedex" ? "is-active" : ""}`}><span className="nav-emblem"><GameIcon name="dex" /></span><span>Pokédex</span></button>
                                <button type="button" title="Organizar Boxes, equipes e fichas de Pokémon" aria-label="Abrir o PC do Bill" aria-current={view === "teambuilder" ? "page" : undefined} onPointerEnter={() => preloadDestination("teambuilder")} onFocus={() => preloadDestination("teambuilder")} onClick={() => setView("teambuilder")} className={`nav-capsule nav-pc ${view === "teambuilder" ? "is-active" : ""}`}><span className="nav-emblem"><GameIcon name="pc" /></span><span>PC</span></button>
                                <button type="button" title="Consultar todas as regras usadas pelo MyOwnDex" aria-label="Abrir o Guia do Treinador" aria-current={view === "guide" ? "page" : undefined} onPointerEnter={() => preloadDestination("guide")} onFocus={() => preloadDestination("guide")} onClick={() => setView("guide")} className={`nav-capsule nav-guide ${view === "guide" ? "is-active" : ""}`}><span className="nav-emblem"><GameIcon name="guide" /></span><span>Guia</span></button>
                            </nav>
                        </div>

                        <div className="app-actions">
                            <div className="app-tool-actions" role="group" aria-label="Ferramentas da jornada" inert={curtain.mobile && curtain.level < 3} aria-hidden={curtain.mobile && curtain.level < 3 ? true : undefined}>
                                <button type="button" className="global-generator-button" aria-label="Gerar Pokémon" aria-haspopup="dialog" aria-expanded={generatorOpen} onPointerEnter={() => preloadDestination("generator")} onFocus={() => preloadDestination("generator")} onClick={() => setGeneratorOpen(true)}><PokemonCompanion place="generator" eager /><span>Gerar</span></button>
                                <button type="button" className="global-dice-button" aria-label="Abrir Dados" aria-haspopup="dialog" aria-expanded={diceOpen} onPointerEnter={() => preloadDestination("dice")} onFocus={() => preloadDestination("dice")} onClick={() => setDiceOpen(true)}><PokemonCompanion place="dice" eager /><span>Dados</span></button>
                                <AccountButton client={client} onClick={onAccountOpen} onIntent={() => preloadDestination("account")} />
                            </div>
                            <div className="app-preferences" role="group" aria-label="Preferências da jornada" inert={curtain.mobile && curtain.level < 4} aria-hidden={curtain.mobile && curtain.level < 4 ? true : undefined}>
                                <GameStyleControl value={experienceMode} onChange={setExperienceMode} />
                                <AppearanceControl />
                            </div>
                        </div>
                    </div>
                </div>
                <button type="button" className="app-curtain-grip" aria-label={curtain.label} title="Arraste para ajustar o topo" onPointerDown={curtain.down} onPointerMove={curtain.move} onPointerUp={e => curtain.finish(e)} onPointerCancel={e => curtain.finish(e, true)} onLostPointerCapture={e => curtain.finish(e, true)} onDragStart={e => e.preventDefault()} onClick={curtain.click} onKeyDown={curtain.keyDown}><span aria-hidden="true" /></button>
            </header>
    );
});

export default function App() {
    useAppViewport();
    const [accountOpen, setAccountOpen] = useState(false);
    const [receivedDocument, setReceivedDocument] = useState(null);
    const flushRef = useRef(null);
    const [navigation, setNavigation] = useState({ scope: null, view: null });
    const beforeSwitch = useCallback(async () => {
        if (flushRef.current && await flushRef.current() === false) {
            throw new Error("Não foi possível salvar a última edição neste dispositivo. Exporte sua Box antes de trocar de conta.");
        }
    }, []);
    const receiveDocument = useCallback((document, { scope, reason, previousDocument }) => {
        setNavigation(current => current.scope === scope ? current : { scope, view: null });
        setReceivedDocument({ scope, document, reason, previousDocument });
        window.dispatchEvent(new CustomEvent("myowndex:account-document", { detail: { scope, document, previousDocument } }));
    }, []);
    const client = useAccountSync({ onBeforeSwitch: beforeSwitch, onDocument: receiveDocument });
    const registerFlush = useCallback(callback => {
        flushRef.current = callback;
        return () => { if (flushRef.current === callback) flushRef.current = null; };
    }, []);
    const rememberNavigation = useCallback((scope, view) => {
        setNavigation(current => current.scope === scope && current.view === view ? current : { scope, view });
    }, []);

    return <>
        {client.ready ? <AppExperience
            key={client.scope || "guest"}
            client={client}
            onAccountOpen={() => setAccountOpen(true)}
            onFlushReady={registerFlush}
            initialView={navigation.scope === client.scope ? navigation.view : null}
            onNavigation={rememberNavigation}
            receivedDocument={receivedDocument}
        /> : <OpeningScreen />}
        {accountOpen && <AccountModal open={accountOpen} onClose={() => setAccountOpen(false)} client={client} />}
    </>;
}

const attachFixedForms = catalogue => buildDexCatalogue(catalogue, fixedFormCatalogue, speciesMetadata);

function AppExperience({ client, onAccountOpen, onFlushReady, initialView, onNavigation, receivedDocument }) {
    const scope = client.scope;
    const initialViewRef = useRef(initialView);
    const [species, setSpecies] = useState(() => attachFixedForms(bundledSpecies));
    const [dexError, setDexError] = useState("");
    const [dexAttempt, setDexAttempt] = useState(0);
    const [searchInput, setSearchInput] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [experienceMode, setExperienceMode] = useState("rpg");
    const [modeBooted, setModeBooted] = useState(false);
    const [limit, setLimit] = useState(12);
    const [selectedEntry, setSelectedEntry] = useState(null);
    const [diceOpen, setDiceOpen] = useState(false);
    const [diceRoomContext, setDiceRoomContext] = useState(null);
    const receiveDiceContext = useCallback(context => setDiceRoomContext(current => current?.snapshot === context?.snapshot && current?.role === context?.role && current?.playerId === context?.playerId && current?.remote === context?.remote ? current : context), []);
    const [generatorOpen, setGeneratorOpen] = useState(false);
    const [view, setViewState] = useState("pokedex");
    const [favorites, setFavorites] = useState([]);
    const [onlyFavorites, setOnlyFavorites] = useState(false);
    const [dexOrder, setDexOrder] = useState("number");
    const [dexGeneration, setDexGeneration] = useState("all");
    const [dexTypes, setDexTypes] = useState([]);
    const [dexRegions, setDexRegions] = useState([]);
    const [dexVariantMode, setDexVariantMode] = useState("grouped");
    const [dexMinNumber, setDexMinNumber] = useState("");
    const [dexMaxNumber, setDexMaxNumber] = useState("");
    useEffect(() => {
        const previous = window.history.scrollRestoration;
        window.history.scrollRestoration = "manual";
        return () => { window.history.scrollRestoration = previous; };
    }, []);
    const screenScroll = useRef({});
    const currentView = useRef(view);
    useEffect(() => { currentView.current = view; }, [view]);
    const setView = useCallback(next => {
        if (currentView.current === next) return;
        const area = document.getElementById("main-content");
        screenScroll.current[currentView.current] = area?.scrollTop || 0;
        currentView.current = next;
        setViewState(next);
        if (viewFromUrl(window.location.href) !== next) window.history.pushState({}, "", urlForView(window.location.href, next));
        window.requestAnimationFrame(() => document.getElementById("main-content")?.scrollTo({ top: screenScroll.current[next] || 0, behavior: "instant" }));
    }, []);
    const [online, setOnline] = useState(true);
    const [notice, setNotice] = useState(null);
    const [showSemLendas, setShowSemLendas] = useState(false);
    const [semLendasDraft, setSemLendasDraft] = useState(null);
    const [competition, setCompetition] = useState(null);
    const deferredSearchTerm = useDeferredValue(searchTerm);

    const [teams, setTeams] = useState([]);
    const resourceEpoch = useRef(0);
    const teamsRef = useRef([]);
    useEffect(() => { teamsRef.current = teams; }, [teams]);
    const [teamsBooted, setTeamsBooted] = useState(false);
    const [activeTeamId, setActiveTeamId] = useState(null);
    const [storageError, setStorageError] = useState(false);
    const teamSave = useMemo(() => createScheduledSave({
        save: value => saveTeamsDurable(value, { scope }),
        onResult: saved => setStorageError(!saved),
        delayMs: 300,
        maxWaitMs: 900,
    }), [scope]);
    const [env, setEnv] = useState({ items: [], moves: [], abilities: [] });
    const [envLoading, setEnvLoading] = useState(false);
    const [envLoaded, setEnvLoaded] = useState(false);
    const [envError, setEnvError] = useState("");
    const currentMode = EXPERIENCE_MODES[experienceMode] || EXPERIENCE_MODES.rpg;
    const isTTRPG = currentMode.isTTRPG;
    const isHackmon = currentMode.isFreeform;

    useEffect(() => {
        let active = true;
        const epoch = resourceEpoch.current;
        loadTeamsDurable({ scope }).then(stored => {
            if (!active || epoch !== resourceEpoch.current) return;
            setTeams(stored);
            setActiveTeamId(stored[0]?.id || null);
            setTeamsBooted(true);
        });
        return () => { active = false; };
    }, [scope]);

    const activeTeam = teams.find(team => team.id === activeTeamId);
    const hydrationIdentity = activeTeam ? `${activeTeam.id}:${activeTeam.versionGroup}:${activeTeam.pokemon.map(partner => `${partner.id}:${partner.species?.name}`).join("|")}` : "";
    const activeTeamRef = useRef(activeTeam);
    useEffect(() => { activeTeamRef.current = activeTeam; }, [activeTeam]);
    useEffect(() => {
        if (!teamsBooted || !activeTeamRef.current || view !== "teambuilder") return;
        let active = true;
        const controller = new AbortController();
        const selected = activeTeamRef.current;
        // Only the open Box needs full learnsets and artwork metadata in memory.
        setTeams(current => current.map(team => team.id === selected.id || !team.pokemon.some(partner => Array.isArray(partner.species?.moves)) ? team : {
            ...team, pokemon: team.pokemon.map(partner => ({ ...partner, species: compactSpecies(partner.species) })),
        }));
        hydrateTeam(selected, { signal: controller.signal, experienceMode }).then(hydrated => {
            if (active) setTeams(current => mergeHydratedTeams(current, [hydrated]));
        }).catch(() => {});
        return () => { active = false; controller.abort(); };
    }, [experienceMode, hydrationIdentity, receivedDocument, teamsBooted, view]);

    useEffect(() => {
        let active = true;
        const epoch = resourceEpoch.current;
        Promise.all([
            readDurableStorage("myowndex_preferences_v1", {}, { scope }),
            readDurableStorage("myowndex_dex_favorites_v1", [], { scope }),
        ]).then(([preferences, storedFavorites]) => {
            if (!active || epoch !== resourceEpoch.current) return;
            const savedMode = preferences?.experienceMode;
            if (EXPERIENCE_MODES[savedMode]) setExperienceMode(savedMode);
            const nextView = initialViewRef.current || viewFromUrl(window.location.href) || (new URL(window.location.href).searchParams.has("room") ? "room" : (["room", "pokedex", "teambuilder", "guide"].includes(preferences?.view) ? preferences.view : "pokedex"));
            setViewState(nextView);
            window.history.replaceState({}, "", urlForView(window.location.href, nextView));
            setFavorites(Array.isArray(storedFavorites) ? storedFavorites.filter(id => typeof id === "string" && (/^\d+$/.test(id) || /^form:[a-z0-9-]{1,120}$/.test(id))) : []);
            setModeBooted(true);
        });
        const onPop = () => setView(viewFromUrl(window.location.href) || "pokedex");
        window.addEventListener("popstate", onPop);
        return () => { active = false; window.removeEventListener("popstate", onPop); };
    }, [scope, setView]);

    useEffect(() => {
        const incoming = receivedDocument?.document;
        if (!incoming || receivedDocument.scope !== scope) return;
        // Keep the current screen, open dialogs and selections while replacing
        // only the data that the account merge has durably confirmed.
        if (resourceEpoch.current === 0 && receivedDocument.reason === "account") {
            const nextView = initialViewRef.current || viewFromUrl(window.location.href) || incoming.preferences.view;
            setViewState(nextView);
            window.history.replaceState({}, "", urlForView(window.location.href, nextView));
        }
        resourceEpoch.current += 1;
        setTeams(current => rebaseLiveAccountDocument({ boxes: current }, incoming, receivedDocument.previousDocument).boxes);
        setActiveTeamId(current => incoming.boxes.some(team => team.id === current) ? current : incoming.boxes[0]?.id || null);
        setFavorites(current => rebaseLiveAccountDocument({ dex: { favorites: current } }, incoming, receivedDocument.previousDocument).dex.favorites);
        setExperienceMode(current => rebaseLiveAccountDocument({ preferences: { experienceMode: current } }, incoming, receivedDocument.previousDocument).preferences.experienceMode);
        setTeamsBooted(true);
        setModeBooted(true);
    }, [receivedDocument, scope]);

    useEffect(() => onFlushReady(() => teamSave.flush()), [onFlushReady, teamSave]);

    useEffect(() => {
        if (modeBooted) onNavigation(scope, view);
    }, [modeBooted, onNavigation, scope, view]);

    useEffect(() => {
        document.title = `${VIEW_LABELS[view]} · MyOwnDex`;
    }, [view]);

    const favoritesRef = useRef(favorites);
    useEffect(() => { favoritesRef.current = favorites; }, [favorites]);
    const toggleFavorite = useCallback(entry => {
        const favorites = favoritesRef.current;
        const keys = dexEntryFavoriteKeys(entry);
        const next = keys.some(key => favorites.includes(key))
            ? favorites.filter(value => !keys.includes(value)) : [...favorites, keys[0]];
        favoritesRef.current = next;
        setFavorites(next);
        if (!writeStorage("myowndex_dex_favorites_v1", next, { scope })) setNotice({ tone: "amber", text: "Seus favoritos continuam nesta sessão. A cópia persistente será tentada novamente." });
    }, [scope]);

    useEffect(() => {
        if (!modeBooted) return;
        writeStorage("myowndex_preferences_v1", { experienceMode, view }, { scope });
    }, [experienceMode, modeBooted, scope, view]);

    useEffect(() => {
        if (modeBooted) writeStorage("myowndex_dex_favorites_v1", favorites, { scope });
    }, [favorites, modeBooted, scope]);

    useEffect(() => {
        if (!teamsBooted) return;
        teamSave.schedule(teams);
    }, [teamSave, teams, teamsBooted]);

    useEffect(() => {
        const flush = () => teamSave.flush();
        const onVisibilityChange = () => {
            if (document.visibilityState === "hidden") flush();
        };
        window.addEventListener("pagehide", flush);
        document.addEventListener("visibilitychange", onVisibilityChange);
        return () => {
            flush();
            teamSave.cancel();
            window.removeEventListener("pagehide", flush);
            document.removeEventListener("visibilitychange", onVisibilityChange);
        };
    }, [teamSave]);

    useEffect(() => {
        setOnline(navigator.onLine);
        const onOnline = () => setOnline(true);
        const onOffline = () => setOnline(false);
        window.addEventListener("online", onOnline);
        window.addEventListener("offline", onOffline);
        return () => {
            window.removeEventListener("online", onOnline);
            window.removeEventListener("offline", onOffline);
        };
    }, []);

    useEffect(() => {
        if (process.env.NODE_ENV !== "production") return undefined;
        let disposed = false;
        let checking = false;
        let refreshing = false;
        let registration = null;
        let updateTimer = null;
        let retryTimer = null;
        const serviceWorker = navigator.serviceWorker;
        const startedControlled = Boolean(serviceWorker?.controller);
        let hadController = startedControlled;

        // A browser can be editing a Box or saving a remote adventure when
        // an update finishes. Never replace that document mid-transaction.
        const reloadAfterSaving = async () => {
            if (disposed || refreshing || !navigator.onLine) return;
            refreshing = true;
            const tasks = [];
            try {
                window.dispatchEvent(new CustomEvent("myowndex:prepare-update", { detail: { tasks } }));
                const saved = await teamSave.flush();
                const others = await Promise.all(tasks);
                if (saved === false || teamSave.hasPending() || others.some(result => result === false)) {
                    setNotice({ tone: "amber", text: "Uma atualização está pronta, mas há alterações ainda não salvas. O MyOwnDex tentará novamente após salvar." });
                    refreshing = false;
                    window.clearTimeout(retryTimer);
                    retryTimer = window.setTimeout(reloadAfterSaving, 20000);
                    return;
                }
                if (!disposed) window.location.reload();
            } catch {
                refreshing = false;
                window.clearTimeout(retryTimer);
                retryTimer = window.setTimeout(reloadAfterSaving, 20000);
            }
        };

        const promote = worker => {
            if (worker && worker.state !== "redundant") worker.postMessage({ type: "SKIP_WAITING" });
        };
        const checkRelease = async () => {
            if (disposed || checking || refreshing || !navigator.onLine) return;
            checking = true;
            try {
                const response = await fetch("/api/version", {
                    cache: "no-store",
                    headers: { Accept: "application/json", "Cache-Control": "no-cache" },
                });
                if (!response.ok) return;
                const release = await response.json();
                if (typeof release.version !== "string" || !/^\d+\.\d+\.\d+$/.test(release.version)) return;
                const loadedRevision = document.documentElement.dataset.release || APP_VERSION;
                if (release.version !== APP_VERSION ||
                    (typeof release.revision === "string" && release.revision !== loadedRevision)) {
                    try { await registration?.update(); } catch { /* Browser update may be unavailable. */ }
                    promote(registration?.waiting || registration?.installing);
                    // Network-first navigation is still able to fetch the new
                    // release if a browser refuses background SW promotion.
                    window.clearTimeout(retryTimer);
                    retryTimer = window.setTimeout(reloadAfterSaving, 2200);
                }
            } catch { /* While offline the last downloaded app remains usable. */ }
            finally { checking = false; }
        };
        const watch = current => {
            if (disposed) return;
            registration = current;
            promote(current.waiting);
            current.addEventListener("updatefound", () => {
                const next = current.installing;
                if (!next) return;
                next.addEventListener("statechange", () => {
                    if (next.state === "installed") promote(next);
                });
            });
            void current.update().catch(() => {});
            void checkRelease();
        };
        const register = () => {
            if (!serviceWorker) { void checkRelease(); return; }
            void serviceWorker.register("/sw.js", { updateViaCache: "none" })
                .then(watch).catch(() => { void checkRelease(); });
        };
        const onControllerChange = () => {
            const shouldReload = hadController;
            hadController = true;
            // First-time SW takeover has not changed the JavaScript version.
            if (shouldReload) void reloadAfterSaving();
        };
        const onReturn = () => {
            if (document.visibilityState === "visible") {
                void registration?.update().catch(() => {});
                void checkRelease();
            }
        };
        serviceWorker?.addEventListener("controllerchange", onControllerChange);
        updateTimer = window.setInterval(() => {
            void registration?.update().catch(() => {});
            void checkRelease();
        }, 2 * 60 * 1000);
        document.addEventListener("visibilitychange", onReturn);
        window.addEventListener("focus", onReturn);
        window.addEventListener("online", onReturn);
        if (document.readyState === "complete") register();
        else window.addEventListener("load", register, { once: true });
        return () => {
            disposed = true;
            window.removeEventListener("load", register);
            window.removeEventListener("focus", onReturn);
            window.removeEventListener("online", onReturn);
            document.removeEventListener("visibilitychange", onReturn);
            serviceWorker?.removeEventListener("controllerchange", onControllerChange);
            window.clearInterval(updateTimer);
            window.clearTimeout(retryTimer);
        };
    }, [teamSave]);

    useEffect(() => {
        const timer = window.setTimeout(() => setSearchTerm(searchInput.trim()), 140);
        return () => window.clearTimeout(timer);
    }, [searchInput]);

    useEffect(() => {
        let mounted = true;
        setDexError("");
        fetchCached("https://pokeapi.co/api/v2/pokemon-species?limit=1500", {
            maxAgeMs: 24 * 60 * 60 * 1000,
            forceRefresh: dexAttempt > 0
        }).then(result => {
            if (!mounted) return;
            if (!result?.results?.length) {
                setDexError("O catálogo incluído no MyOwnDex está disponível. Os detalhes serão consultados quando a conexão voltar.");
                return;
            }
            setSpecies(attachFixedForms(result.results));
        });
        return () => { mounted = false; };
    }, [dexAttempt]);

    useEffect(() => {
        if (view !== "teambuilder" || envLoaded) return;
        let mounted = true;
        setEnvLoading(true);
        setEnvError("");
        Promise.all([
            fetchCached("https://pokeapi.co/api/v2/item?limit=2500", { maxAgeMs: 24 * 60 * 60 * 1000 }),
            fetchCached("https://pokeapi.co/api/v2/move?limit=2000", { maxAgeMs: 24 * 60 * 60 * 1000 }),
            fetchCached("https://pokeapi.co/api/v2/ability?limit=1000", { maxAgeMs: 24 * 60 * 60 * 1000 })
        ]).then(([items, moves, abilities]) => {
            if (!mounted) return;
            setEnv({
                items: dedupeByNameLatest(items?.results),
                moves: dedupeByNameLatest(moves?.results),
                abilities: dedupeByNameLatest(abilities?.results)
            });
            if (!items?.results || !moves?.results || !abilities?.results) {
                setEnvError("Algumas opções não carregaram. Sua Box continua salva neste dispositivo.");
            }
            setEnvLoaded(true);
        }).finally(() => {
            if (mounted) setEnvLoading(false);
        });
        return () => { mounted = false; };
    }, [view, envLoaded]);

    const filteredSpecies = useMemo(() => selectDexSpecies(species, {
        query: deferredSearchTerm,
        favorites,
        onlyFavorites,
        order: dexOrder,
        generation: dexGeneration,
        types: dexTypes,
        regions: dexRegions,
        variantMode: dexVariantMode,
        minNumber: dexMinNumber,
        maxNumber: dexMaxNumber,
    }), [species, deferredSearchTerm, favorites, onlyFavorites, dexOrder, dexGeneration, dexTypes, dexRegions, dexVariantMode, dexMinNumber, dexMaxNumber]);
    const filteredEntryCount = useMemo(() => new Set(filteredSpecies.map(dexEntryNumber)).size, [filteredSpecies]);
    const filteredVariantCount = useMemo(() => filteredSpecies.filter(entry => entry.isPrimarySpecies === false).length, [filteredSpecies]);

    const { gridRef, moreRef, loadMore } = useDexWindow({ active: teamsBooted && modeBooted && view === "pokedex", total: filteredSpecies.length, limit, setLimit });

    const visible = useMemo(() => filteredSpecies.slice(0, limit), [filteredSpecies, limit]);

    const handleOpenPokedex = useCallback(() => setView("pokedex"), [setView]);
    const handleOpenTeambuilder = useCallback(() => setView("teambuilder"), [setView]);
    const handleOpenGuide = useCallback(() => setView("guide"), [setView]);
    const handleSearchInputChange = useCallback(event => {
        setSearchInput(event.target.value);
        setLimit(12);
    }, []);

    const integrateTeam = useCallback((formData, genderRate, formIdentity = null) => {
        const resolvedRate = integerInRange(genderRate, -1, 8, -1);
        const targetTeam = teams.find(team => team.id === activeTeamId) || teams[0] || null;
        // Use the same species, game, method and level policy as the generator.
        // A newer training-only repertoire must not erase natural moves in auto.
        const learnset = getNaturalLevelUpLearnset(formData, targetTeam?.versionGroup || "auto", 5);
        const initialMoves = learnset.moves.map(move => move.name);
        let gender = "N";
        if (resolvedRate === 0) gender = "M";
        else if (resolvedRate === 8) gender = "F";
        else if (resolvedRate > 0) gender = randomChance(resolvedRate, 8) ? "F" : "M";

        const partner = normalizePokemon({
            species: { ...formData, gender_rate: resolvedRate },
            level: 5,
            friendship: 70,
            ability: formData.abilities?.[0]?.ability?.name || "",
            teraType: formData.types?.[0]?.type?.name || "",
            nature: "hardy",
            moves: initialMoves,
            gender,
            genderRate: resolvedRate,
            genderLocked: false,
            formKey: formIdentity?.formKey || "",
            formId: formIdentity?.formId || null
        });

        let targetId = activeTeamId;
        if (!teams.length) {
            const first = createTeam("Box 1");
            targetId = first.id;
            setTeams([{ ...first, pokemon: [partner] }]);
            setActiveTeamId(first.id);
            setNotice({ tone: "blue", text: `${formatName(formIdentity?.formKey || formData.name)} foi para a Box 1.` });
        } else {
            const target = targetTeam;
            targetId = target.id;
            if ((target.pokemon?.length || 0) >= 6) {
                setNotice({ tone: "amber", text: `${target.name} já tem seis parceiros. Escolha outra Box ou crie uma nova.` });
                setView("teambuilder");
                return;
            }
            setTeams(current => current.map(team => team.id === targetId
                ? touchTeam({ ...team, pokemon: [...(team.pokemon || []), partner] })
                : team
            ));
            setActiveTeamId(targetId);
            setNotice({ tone: "blue", text: `${formatName(formIdentity?.formKey || formData.name)} agora faz parte de ${target.name}.` });
        }
        setView("teambuilder");
    }, [activeTeamId, teams, setView]);

    const teamBuilderProps = useMemo(() => ({
        teams,
        setTeams,
        allItems: env.items,
        allMoves: env.moves,
        allAbilities: env.abilities,
        activeTeamId,
        setActiveTeamId,
        isTTRPG,
        isHackmon,
        experienceMode,
        envLoading,
        envError,
        setNotice,
        onSearchClick: handleOpenPokedex
    }), [teams, env, activeTeamId, isTTRPG, isHackmon, experienceMode, envLoading, envError, handleOpenPokedex]);

    const commitGeneratedTeams = useCallback(async (next, teamId) => {
        teamsRef.current = next;
        setTeams(next);
        setActiveTeamId(teamId);
        teamSave.schedule(next);
        if (await teamSave.flush() === false) throw new Error("Os parceiros continuam no PC nesta sessão. Exporte uma cópia antes de fechar e tente salvar novamente.");
        return true;
    }, [teamSave]);
    const addGeneratedPokemon = useCallback(async (pokemon, teamId) => {
        const current = teamsRef.current;
        const target = current.find(team => team.id === teamId);
        if (!target || (target.pokemon.length >= 6 && !target.pokemon.some(partner => partner.id === pokemon.id))) return false;
        const next = current.map(team => team.id !== teamId || team.pokemon.some(partner => partner.id === pokemon.id) ? team : touchTeam({ ...team, pokemon: [...team.pokemon, normalizePokemon(pokemon)] }));
        return commitGeneratedTeams(next, teamId);
    }, [commitGeneratedTeams]);
    const addGeneratedBox = useCallback(async ({ name, versionGroup, pokemon }) => {
        if (!Array.isArray(pokemon) || !pokemon.length || pokemon.length > 6) return false;
        const current = teamsRef.current;
        const existing = current.find(team => pokemon.every(partner => team.pokemon.some(saved => saved.id === partner.id)));
        if (existing) return commitGeneratedTeams(current, existing.id);
        const box = touchTeam({ ...createTeam(name), versionGroup, pokemon: pokemon.map(normalizePokemon) });
        return commitGeneratedTeams([...current, box], box.id);
    }, [commitGeneratedTeams]);

    if (!teamsBooted || !modeBooted) return <OpeningScreen />;

    return (
        <div className={`app-root game-edition handheld-edition view-${view}`} data-version={APP_VERSION} data-game-screen={view} onDragStartCapture={event => event.preventDefault()}>
            <a className="skip-to-content" href="#main-content">Ir para o conteúdo</a>
            <AppHeader view={view} setView={setView} client={client} onAccountOpen={onAccountOpen}
                experienceMode={experienceMode} setExperienceMode={setExperienceMode}
                diceOpen={diceOpen} setDiceOpen={setDiceOpen} generatorOpen={generatorOpen} setGeneratorOpen={setGeneratorOpen} />

            <main id="main-content" aria-label={VIEW_LABELS[view]} tabIndex={-1} className="app-scroll-area">
                <span className="sr-only" role="status" aria-atomic="true">{VIEW_LABELS[view]}</span>
                <div className="game-shell app-main-shell">
                    {!online && <StatusNotice tone="amber">Você está sem internet, mas tudo o que já consultou na Pokédex continua disponível.</StatusNotice>}
                    {storageError && <StatusNotice tone="red">Não foi possível salvar esta Box neste dispositivo. Libere espaço ou permita o salvamento no navegador e tente novamente.</StatusNotice>}
                    {notice && <StatusNotice tone={notice.tone} actionLabel={notice.actionLabel} onAction={notice.onAction} onClose={() => setNotice(null)}>{notice.text}</StatusNotice>}

                    {view === "room" ? (
                        <RpgRoom
                            teams={teams}
                            setTeams={setTeams}
                            onOpenGuide={handleOpenGuide}
                            onOpenPc={handleOpenTeambuilder}
                            setNotice={setNotice}
                            account={client.account}
                            onDiceContext={receiveDiceContext}
                            competition={competition}
                            onCancelCompetition={() => { setCompetition(null); setShowSemLendas(true); setView("guide"); }}
                            onCompetitionCreated={() => setCompetition(null)}
                        />
                    ) : view === "pokedex" ? (
                            <>
                                <header className="dex-heading">
                                    <div className="dex-title"><h2>Pokédex Nacional</h2><p>Escolha um Pokémon para conhecer seus tipos, movimentos e evoluções.</p></div>
                                    <PokemonCompanion place="pokedex" className="dex-companion" eager />
                                    <span className="dex-count" role="status">{formatDexResultCount(filteredEntryCount, filteredVariantCount, dexVariantMode)}</span>
                                </header>
                                <details className="dex-discovery">
                                    <summary>Ideias para explorar</summary>
                                    <p>Abra uma ficha e escolha o que quer descobrir. Seus filtros continuam guardados.</p>
                                    <div>{[["pikachu", "Conhecer Pikachu"], ["eevee", "Explorar as evoluções de Eevee"], ["bulbasaur", "Conhecer Bulbasaur"]].map(([name, label]) => {
                                        const entry = species.find(candidate => candidate.name === name);
                                        return entry && <button key={name} type="button" className="room-secondary-button" onClick={() => setSelectedEntry(entry)}>{label}</button>;
                                    })}</div>
                                </details>
                                <div className="dex-toolbar">
                                    <label className="dex-search"><span className="dex-search-label">Buscar por nome, número ou intervalo</span><GameIcon name="dex" /><input id="pokemon-search" type="search" value={searchInput} onChange={handleSearchInputChange} inputMode="search" /></label>
                                    <button type="button" className={`dex-filter ${onlyFavorites ? "is-active" : ""}`} aria-pressed={onlyFavorites} onClick={() => { setOnlyFavorites(value => !value); setLimit(12); }}><GameIcon name="star" />Favoritos <span>{favorites.length}</span></button>
                                    <label className="dex-sort"><span className="sr-only">Ordenar Pokémon</span><select value={dexOrder} onChange={event => { setDexOrder(event.target.value); setLimit(12); }}><option value="number" aria-label="Número crescente">Número ↑</option><option value="reverse" aria-label="Número decrescente">Número ↓</option><option value="name" aria-label="Nome de A a Z">Nome A–Z</option></select></label>
                                </div>
                                <DexFilters
                                    generation={dexGeneration}
                                    onGenerationChange={value => { setDexGeneration(value); setLimit(12); }}
                                    types={dexTypes}
                                    onTypesChange={value => { setDexTypes(value); setLimit(12); }}
                                    regions={dexRegions}
                                    onRegionsChange={value => { setDexRegions(value); setLimit(12); }}
                                    variantMode={dexVariantMode}
                                    onVariantModeChange={value => { setDexVariantMode(value); setLimit(12); }}
                                    minNumber={dexMinNumber}
                                    onMinNumberChange={value => { setDexMinNumber(value); setLimit(12); }}
                                    maxNumber={dexMaxNumber}
                                    onMaxNumberChange={value => { setDexMaxNumber(value); setLimit(12); }}
                                    onReset={() => {
                                        setDexGeneration("all");
                                        setDexTypes([]);
                                        setDexRegions([]);
                                        setDexVariantMode("grouped");
                                        setDexMinNumber("");
                                        setDexMaxNumber("");
                                        setLimit(12);
                                    }}
                                />
                                {dexError && <StatusNotice tone="amber" actionLabel="Tentar novamente" onAction={() => setDexAttempt(value => value + 1)}>{dexError}</StatusNotice>}
                                {visible.length ? (
                                    <div className="dex-grid" ref={gridRef}>
                                        {visible.map(entry => {
                                            const favorite = dexEntryFavoriteKeys(entry).some(key => favorites.includes(key));
                                            return <PokemonCard key={entry.formKey || entry.name} species={entry} onSelect={setSelectedEntry} favorite={favorite} onFavorite={toggleFavorite} />;
                                        })}
                                    </div>
                                ) : (
                                    <div className="dex-empty"><PokemonCompanion place="pokedex-empty" /><p>{onlyFavorites && !favorites.length ? "Você ainda não tem favoritos. Toque na estrela de um Pokémon para adicioná-lo." : "Nenhum Pokémon foi encontrado. Tente mudar os filtros."}</p><button type="button" className="room-secondary-button" onClick={() => {
                                        setSearchInput("");
                                        setSearchTerm("");
                                        setOnlyFavorites(false);
                                        setDexGeneration("all");
                                        setDexTypes([]);
                                        setDexRegions([]);
                                        setDexVariantMode("grouped");
                                        setDexMinNumber("");
                                        setDexMaxNumber("");
                                        setLimit(12);
                                    }}>Limpar filtros</button></div>
                                )}
                                {limit < filteredSpecies.length && (
                                    <button type="button" ref={moreRef} onClick={loadMore} className="dex-load-more room-secondary-button">
                                        Mostrar mais Pokémon
                                    </button>
                                )}
                            </>
                    ) : view === "teambuilder" ? <Teambuilder envProps={teamBuilderProps} /> : <><div hidden={showSemLendas}><TrainerGuide experienceMode={experienceMode} onOpenSemLendas={() => setShowSemLendas(true)} /></div>
                        {showSemLendas && <SemLendas teams={teams} draft={semLendasDraft} setDraft={setSemLendasDraft}
                            onBack={() => {
                                setShowSemLendas(false);
                                requestAnimationFrame(() => document.getElementById("sem-lendas-paper")?.focus());
                            }}
                            onLaunch={setup => { setCompetition(setup); setView("room"); }} />}</>}
                </div>
            </main>
            <footer className="device-footer"><span className="game-release">MyOwnDex <b>{APP_VERSION}</b></span><details className="game-credits" onKeyDown={event => { if (event.key === "Escape") { event.currentTarget.open = false; event.currentTarget.querySelector("summary")?.focus({ preventScroll: true }); } }}><summary>Créditos</summary><div className="game-credits-content"><p>Projeto de fãs · <a href="https://pokeapi.co/about" target="_blank" rel="noreferrer">PokéAPI</a> · <a href="/sprites/native/credits.txt" target="_blank" rel="noreferrer">Arte dos Pokémon</a></p><p>Marca: <a href="https://commons.wikimedia.org/wiki/File:Toicon-icon-fandom-identify.svg" target="_blank" rel="noreferrer">Carol Liao / toicon</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Cores, contornos, enquadramento e luzes adaptados.</p></div></details></footer>
            {selectedEntry && <PokemonModal
                speciesUrl={selectedEntry.url}
                initialForm={selectedEntry.formKey ? {
                    formKey: selectedEntry.formKey,
                    formId: selectedEntry.formId,
                    pokemonName: selectedEntry.pokemonName,
                    pokemonId: selectedEntry.pokemonId,
                } : null}
                onClose={() => setSelectedEntry(null)}
                isTTRPG={isTTRPG}
                onAddToTeam={integrateTeam}
            />}
            {diceOpen && <LocalDiceDialog open onClose={() => setDiceOpen(false)} context={diceRoomContext ? "aventura" : "central"} teams={teams} setTeams={setTeams} experienceMode={experienceMode} {...(diceRoomContext || {})} />}
            {generatorOpen && <GeneratorModal onClose={() => setGeneratorOpen(false)} teams={teams} experienceMode={experienceMode} onAddPokemon={addGeneratedPokemon} onAddBox={addGeneratedBox} />}
        </div>
    );
}
