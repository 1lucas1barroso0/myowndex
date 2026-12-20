import StatHelp from "../Shared/StatHelp.jsx";
import { formatGameFactor } from "../../core/integerRules.js";
import { formatPokemonHeight, formatPokemonWeight } from "../../core/measurements.js";
import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { describeSpecies } from '../../core/descriptions.js';
import { formatReferenceText, getPokedexRecord } from '../../core/pokedexRecord.js';
import { getCatalogMoveMetadata, getSpeciesRecordHistory, loadCatalogText } from '../../core/catalogText.js';
import { getLearnsetGames, resolveLearnsetGame } from '../../core/referenceGames.js';
import pokedexEntries from '../../data/pokedex-entries.json';
import { fetchCached, extractId, calculateDefenses, TYPE_COLORS, TYPE_TEXT_COLORS, convertToTTRPG, STAT_MAP, filterMovesByLatestVersion, VERSION_LABELS, formatName, formatType } from '../../core/mechanics.js';
import { formatCount } from '../../core/copy.js';
import { getEvolutionRecordTarget, resolveFormEvolutionPaths } from '../../core/formEvolution.js';
import { loadPokemonFormLearnset } from '../../core/moveLearnMethods.js';
import { applyRecordAppearance, getPokemonRecordForms } from '../../core/pokemonRecordForms.js';
import AbilityCard from './AbilityCard.jsx';
import { isAbilityVariety, abilityVarietyFor, ordinaryVarietyFor, recordVarieties, abilityVarietyReference } from '../../core/abilityVarieties.js';
import MoveAccordion from './MoveAccordion.jsx';
import PokemonSprite from '../Shared/PokemonSprite.jsx';
import GameIcon from '../Shared/GameIcon.jsx';
import RoomSelect from '../Shared/RoomSelect.jsx';
import '../../pokedex-record.css';

const RECORD_TABS = [
    { id: 'stats', label: 'Perfil', icon: 'dex' },
    { id: 'defenses', label: 'Tipos', icon: 'types' },
    { id: 'moves', label: 'Movimentos', icon: 'move' },
];
const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

// Keep the catalog's facts intact, with measurements shown only once below.
const organizeSpeciesFacts = facts => facts
    .filter(fact => !fact.startsWith('A forma consultada mede '))
    .map(fact => {
        const labels = [
            ['Habitat associado: ', 'Habitat'],
            ['Ritmo de crescimento: ', 'Crescimento'],
            ['Taxa de captura dos jogos: ', 'Captura'],
            ['Amizade inicial de referência: ', 'Amizade inicial'],
        ];
        const match = labels.find(([prefix]) => fact.startsWith(prefix));
        if (!match) return { label: 'Categoria', value: fact };
        const [value, note] = fact.slice(match[0].length).replace(/\.$/, '').split('; ');
        const catalogScale = value.match(/^(\d+) em (\d+)$/);
        return catalogScale
            ? { label: match[1], value: catalogScale[1], scale: catalogScale[2], note: note ? note.charAt(0).toUpperCase() + note.slice(1) : '' }
            : { label: match[1], value, note };
    });

export default function PokemonModal({ speciesUrl, initialForm = null, onClose, isTTRPG, onAddToTeam }) {
    const [baseInfo, setBaseInfo] = useState(null);
    const [activeForm, setActiveForm] = useState(null);
    const [formData, setFormData] = useState(null);
    const [formIdentity, setFormIdentity] = useState(initialForm);
    const [formAppearance, setFormAppearance] = useState(null);
    const [appearanceError, setAppearanceError] = useState(false);
    const [appearanceAttempt, setAppearanceAttempt] = useState(0);
    const [evoChain, setEvoChain] = useState([]);
    const [tab, setTab] = useState("stats");
    const [recordLanguage, setRecordLanguage] = useState('pt-BR');
    const [recordVersion, setRecordVersion] = useState('auto');
    const [learnsetVersion, setLearnsetVersion] = useState('auto');
    const [movePreviewTypes, setMovePreviewTypes] = useState({});
    const [recordHistory, setRecordHistory] = useState([]);
    const [loadError, setLoadError] = useState("");
    const [retryAttempt, setRetryAttempt] = useState(0);
    const [evolutionStatus, setEvolutionStatus] = useState("loading");
    const [evolutionPending, setEvolutionPending] = useState("");
    const [evolutionError, setEvolutionError] = useState("");
    const evolutionRequestRef = useRef(0);
    const dialogRef = useRef(null);
    const evolutionListRef = useRef(null);
    const evolutionViewportRef = useRef(null);
    const closeRef = useRef(null);
    const onCloseRef = useRef(onClose);
    const recordId = useId();
    const titleId = `${recordId}-title`;
    const panelId = `${recordId}-panel`;
    const phase = loadError ? "error" : !baseInfo || !formData ? "loading" : "ready";

    useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

    useEffect(() => {
        let mounted = true;
        evolutionRequestRef.current += 1;
        setEvolutionPending("");
        setEvolutionError("");
        setBaseInfo(null);
        setActiveForm(null);
        setFormIdentity(initialForm);
        setFormAppearance(null);
        setAppearanceError(false);
        setEvoChain([]);
        setFormData(null);
        setLoadError("");
        setEvolutionStatus("loading");
        setTab("stats");
        setRecordLanguage('pt-BR');
        setRecordVersion('auto');
        setLearnsetVersion('auto');
        setRecordHistory([]);
        fetchCached(speciesUrl, { forceRefresh: retryAttempt > 0 }).then(async data => {
            if (!mounted) return;
            if (!data) {
                setLoadError("Não foi possível abrir este Pokémon. Tente novamente.");
                return;
            }
            setBaseInfo(data);
            const requestedVariety = initialForm?.pokemonName
                ? data.varieties?.find(v => v.pokemon?.name === initialForm.pokemonName)?.pokemon
                : null;
            const defVar = requestedVariety || data.varieties?.find(v => v.is_default)?.pokemon || data.varieties?.[0]?.pokemon;
            if (defVar?.url) setActiveForm(defVar);
            else setLoadError("Não foi possível abrir as formas deste Pokémon. Tente novamente.");

            if (data.evolution_chain?.url) {
                const evo = await fetchCached(data.evolution_chain.url).catch(() => null);
                if (mounted && evo) {
                    const paths = [];
                    const traverse = (node, path) => {
                        if(!node) return;
                        const nP = [...path, { name: node.species?.name, id: extractId(node.species?.url) }];
                        if (!node.evolves_to?.length) paths.push(nP);
                        else node.evolves_to.forEach(c => traverse(c, nP));
                    };
                    traverse(evo.chain, []);
                    setEvoChain(paths);
                }
                if (mounted) setEvolutionStatus(evo ? "ready" : "unavailable");
            } else {
                setEvolutionStatus("ready");
            }
        }).catch(() => mounted && setLoadError("Não foi possível abrir este Pokémon. Tente novamente."));
        return () => { mounted = false; evolutionRequestRef.current += 1; };
    }, [speciesUrl, initialForm, retryAttempt]);

    useEffect(() => {
        let mounted = true;
        setFormAppearance(current => current?.id === formIdentity?.formId ? current : null);
        setAppearanceError(false);
        if (!formIdentity?.formId) return () => { mounted = false; };
        fetchCached(`https://pokeapi.co/api/v2/pokemon-form/${formIdentity.formId}/`, { forceRefresh: retryAttempt > 0 || appearanceAttempt > 0 })
            .then(data => {
                if (!mounted) return;
                if (data?.id === formIdentity.formId && data.pokemon?.name === formIdentity.pokemonName) setFormAppearance(data);
                else setAppearanceError(true);
            })
            .catch(() => { if (mounted) setAppearanceError(true); });
        return () => { mounted = false; };
    }, [formIdentity?.formId, formIdentity?.pokemonName, retryAttempt, appearanceAttempt]);

    useEffect(() => {
        let mounted = true;
        if (activeForm?.url) {
            setLearnsetVersion('auto');
            setRecordVersion('auto');
            setLoadError("");
            loadPokemonFormLearnset(activeForm, baseInfo, { forceRefresh: retryAttempt > 0 }).then(data => {
                if (!mounted) return;
                if (!data) {
                    setLoadError("A Pokédex não conseguiu abrir esta forma agora. Tente novamente em instantes.");
                    return;
                }
                setFormData(data);
            }).catch(() => mounted && setLoadError("A Pokédex não conseguiu abrir esta forma agora. Tente novamente em instantes."));
        }
        return () => mounted = false;
    }, [activeForm, baseInfo, retryAttempt]);

    const appearanceChoices = useMemo(() => getPokemonRecordForms(formData), [formData]);
    useEffect(() => {
        if (!formData) return;
        setFormIdentity(current => {
            if (current?.pokemonName === formData.name) return current;
            return appearanceChoices.length > 1 ? appearanceChoices[0] : null;
        });
    }, [formData, appearanceChoices]);

    useEffect(() => {
        if (!baseInfo?.id) return;
        let active = true;
        loadCatalogText('species', baseInfo.id).then(() => {
            if (active) setRecordHistory(getSpeciesRecordHistory(baseInfo.id, activeForm?.name));
        }).catch(() => { if (active) setRecordHistory([]); });
        return () => { active = false; };
    }, [baseInfo?.id, activeForm?.name]);

    // Keep keyboard and assistive-technology navigation inside the open record.
    useEffect(() => {
        const dialog = dialogRef.current;
        const previousFocus = document.activeElement;
        const previousOverflow = document.body.style.overflow;
        const inertElements = [];
        const getFocusable = () => [...dialog.querySelectorAll(FOCUSABLE)]
            .filter(element => element.tabIndex >= 0 && element.getClientRects().length && !element.closest('[hidden], [inert]'));
        const focusFirst = () => (closeRef.current || getFocusable()[0] || dialog).focus({ preventScroll: true });
        focusFirst();
        document.body.style.overflow = "hidden";

        // The record lives inside the app, so hide siblings at each ancestor level.
        let branch = dialog;
        while (branch.parentElement && branch.parentElement !== document.documentElement) {
            for (const sibling of branch.parentElement.children) {
                if (sibling === branch || !(sibling instanceof HTMLElement) || ["SCRIPT", "STYLE", "LINK"].includes(sibling.tagName)) continue;
                inertElements.push([sibling, sibling.inert]);
                sibling.inert = true;
            }
            branch = branch.parentElement;
        }

        const handleKeyDown = event => {
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                onCloseRef.current();
            }
            if (event.key !== "Tab") return;
            const items = getFocusable();
            const first = items[0];
            const last = items[items.length - 1];
            if (!first) {
                event.preventDefault();
                dialog.focus();
            } else if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        const handleFocus = event => {
            if (!dialog.contains(event.target)) focusFirst();
        };
        document.addEventListener("keydown", handleKeyDown, true);
        document.addEventListener("focusin", handleFocus);
        return () => {
            document.removeEventListener("keydown", handleKeyDown, true);
            document.removeEventListener("focusin", handleFocus);
            document.body.style.overflow = previousOverflow;
            inertElements.forEach(([element, previous]) => { element.inert = previous; });
            if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
        };
    }, []);

    useEffect(() => {
        // A loading screen or form switch can remove the previously focused control.
        if (!dialogRef.current?.contains(document.activeElement)) closeRef.current?.focus({ preventScroll: true });
    }, [phase]);

    const learnsetGames = useMemo(() => getLearnsetGames(formData?.moves || []), [formData?.moves]);
    const moveVersion = resolveLearnsetGame(formData?.moves || [], learnsetVersion);
    const legalMoves = useMemo(() => filterMovesByLatestVersion(formData?.moves || [], learnsetVersion), [formData?.moves, learnsetVersion]);
    useEffect(() => {
        if (tab !== 'moves' || learnsetVersion === 'auto') return;
        let active = true;
        loadCatalogText('move').then(() => {
            if (!active) return;
            // A single shared catalogue resolves type changes for the whole list.
            const types = Object.fromEntries(legalMoves.map(({ move }) =>
                [move.name, getCatalogMoveMetadata(move.name, moveVersion)?.type?.toLowerCase()]));
            setMovePreviewTypes({ version: moveVersion, types });
        }).catch(() => {});
        return () => { active = false; };
    }, [tab, learnsetVersion, moveVersion, legalMoves]);
    const evolutionPaths = useMemo(() => resolveFormEvolutionPaths(evoChain, {
        name: activeForm?.name, formKey: formIdentity?.formKey, speciesId: baseInfo?.id,
    }), [evoChain, activeForm?.name, formIdentity?.formKey, baseInfo?.id]);
    // Preserve the family's viewport position, rather than accumulating scroll deltas.
    // A deliberate scroll or another control immediately gives navigation back to the player.
    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        const family = evolutionListRef.current;
        const anchor = evolutionViewportRef.current;
        if (!dialog || !family || anchor == null) return;
        const restoreViewport = () => {
            const currentAnchor = evolutionViewportRef.current;
            if (!currentAnchor || !family.isConnected) return;
            const familyOffset = family.getBoundingClientRect().top - dialog.getBoundingClientRect().top + dialog.scrollTop;
            const target = Math.max(0, Math.min(familyOffset - currentAnchor.top, dialog.scrollHeight - dialog.clientHeight));
            if (Math.abs(dialog.scrollTop - target) > .5) dialog.scrollTop = target;
            currentAnchor.scroll = dialog.scrollTop;
        };
        restoreViewport();
        // Async record text and art can resize either column after React commits.
        // Keep the original anchor even when the intermediate scroll range is smaller.
        if (typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(restoreViewport);
        observer.observe(dialog);
        observer.observe(family);
        Array.from(dialog.children).forEach(child => observer.observe(child));
        return () => observer.disconnect();
    });
    const releaseEvolutionViewport = () => { evolutionViewportRef.current = null; };
    const openEvolutionMember = async node => {
        const target = getEvolutionRecordTarget(node);
        if (!target || evolutionPending) return;
        if (evolutionListRef.current && dialogRef.current) {
            const current = evolutionViewportRef.current;
            const scroll = dialogRef.current.scrollTop;
            if (!current || Math.abs(scroll - current.scroll) > 1) {
                evolutionViewportRef.current = {top:evolutionListRef.current.getBoundingClientRect().top - dialogRef.current.getBoundingClientRect().top,scroll};
            }
        }
        const request = ++evolutionRequestRef.current;
        setEvolutionPending(node.name);
        setEvolutionError("");
        try {
            const refresh = { forceRefresh: Boolean(evolutionError) };
            const species = await fetchCached(target.speciesUrl, refresh);
            const variety = species?.varieties?.find(entry => entry.pokemon?.name === target.pokemonName)?.pokemon;
            if (!variety?.url || String(species.id) !== extractId(target.speciesUrl)) throw new Error("Missing exact evolution member");
            const [pokemon, appearance] = await Promise.all([
                fetchCached(variety.url, refresh),
                target.initialForm?.formId
                    ? fetchCached(`https://pokeapi.co/api/v2/pokemon-form/${target.initialForm.formId}/`, refresh)
                    : Promise.resolve(null),
                loadCatalogText('species', species.id).catch(() => null),
            ]);
            if (!pokemon || pokemon.name !== target.pokemonName
                || (target.initialForm?.formId && (appearance?.id !== target.initialForm.formId || appearance?.pokemon?.name !== pokemon.name))) {
                throw new Error("Evolution identity mismatch");
            }
            if (request !== evolutionRequestRef.current) return;
            // Change this record atomically: keep the dialog, family and background list mounted.
            setBaseInfo(species);
            setActiveForm(variety);
            setFormData(pokemon);
            setFormIdentity(target.initialForm);
            setFormAppearance(appearance);
            setAppearanceError(false);
            setRecordHistory(getSpeciesRecordHistory(species.id, variety.name));
        } catch {
            if (request === evolutionRequestRef.current) setEvolutionError("Este Pokémon não abriu. Tente novamente.");
        } finally {
            if (request === evolutionRequestRef.current) setEvolutionPending("");
        }
    };
    const selectedMoveGame = learnsetGames.find(game => game.value === moveVersion);
    const handleTabKeyDown = event => {
        const index = RECORD_TABS.findIndex(item => item.id === tab);
        let nextIndex;
        if (event.key === "ArrowRight") nextIndex = (index + 1) % RECORD_TABS.length;
        if (event.key === "ArrowLeft") nextIndex = (index + RECORD_TABS.length - 1) % RECORD_TABS.length;
        if (event.key === "Home") nextIndex = 0;
        if (event.key === "End") nextIndex = RECORD_TABS.length - 1;
        if (nextIndex == null) return;
        event.preventDefault();
        setTab(RECORD_TABS[nextIndex].id);
        document.getElementById(`${recordId}-tab-${RECORD_TABS[nextIndex].id}`)?.focus();
    };

    const specialAbilityVariety = activeForm?.name === "greninja" || isAbilityVariety(activeForm?.name)
        ? abilityVarietyFor(baseInfo?.varieties, "battle-bond") : null;
    const specialAbility = abilityVarietyReference(specialAbilityVariety?.name);
    const selectedAbilityVariety = isAbilityVariety(activeForm?.name);
    const visibleVarieties = recordVarieties(baseInfo?.varieties);
    const selectVariety = pokemon => {
        if (!pokemon || activeForm?.name === pokemon.name) return;
        setFormIdentity(null); setFormAppearance(null); setFormData(null); setActiveForm(pokemon);
    };
    const selectedAppearance = formAppearance?.id === formIdentity?.formId ? formAppearance : null;
    const appearanceReady = !formIdentity?.formId || Boolean(selectedAppearance && selectedAppearance.pokemon?.name === formData?.name);
    const profileData = applyRecordAppearance(formData, selectedAppearance);
    const selectedAppearanceChoice = appearanceChoices.find(choice => choice.formId === formIdentity?.formId) || appearanceChoices[0];
    const defenses = calculateDefenses(profileData?.types || []);
    const bst = formData?.stats?.reduce((acc, s) => acc + (isTTRPG ? convertToTTRPG(s.base_stat, s.stat?.name === "hp") : (s.base_stat || 0)), 0) || 0;
    const primaryColor = TYPE_COLORS[profileData?.types?.[0]?.type?.name] || "#0EA5E9";
    const sprite = selectedAppearance?.sprites?.front_default || formData?.sprites?.other?.["official-artwork"]?.front_default || formData?.sprites?.front_default;
    const speciesDescription = phase === "ready" ? describeSpecies(baseInfo, profileData) : null;
    const speciesFacts = speciesDescription ? organizeSpeciesFacts(speciesDescription.facts) : [];
    const profileFacts = speciesFacts.filter(fact => !fact.scale);
    const referenceFacts = speciesFacts.filter(fact => fact.scale);
    const record = (recordVersion === 'auto' ? recordHistory[0] : recordHistory.find(entry => entry.id === recordVersion))
        || recordHistory[0] || getPokedexRecord(baseInfo?.id, pokedexEntries, speciesDescription?.flavor, activeForm?.name);
    const recordTextLanguage = recordLanguage === 'pt-BR' && record.portuguese ? 'pt-BR' : record.originalLanguage;
    const recordText = formatReferenceText(recordTextLanguage === 'pt-BR' && record.portuguese ? record.portuguese : record.original, recordTextLanguage);
    const recordLanguageLabel = recordLanguage === 'pt-BR' ? 'Ver registro original em inglês' : 'Ver tradução do registro em português';

    return (
        <div className="pokemon-modal-backdrop record-backdrop" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
            <div ref={dialogRef}
                onWheel={releaseEvolutionViewport} onTouchMove={releaseEvolutionViewport}
                onPointerDown={event => { if (!event.target.closest('.record-evolution-member')) releaseEvolutionViewport(); }}
                onKeyDown={event => { if (['Tab', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(event.key)) releaseEvolutionViewport(); }}
                role="dialog" aria-modal="true" aria-labelledby={titleId} aria-busy={phase === "loading"} tabIndex={-1} className={`pokemon-modal-shell record-shell ${phase !== "ready" ? "record-state-shell" : ""}`} style={{ "--record-type": primaryColor }}>
                <header className="record-topbar"><button ref={closeRef} type="button" aria-label="Fechar registro da Pokédex" onClick={onClose} className="record-close">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path strokeWidth="3" d="M6 18L18 6M6 6l12 12" /></svg> Fechar
                </button></header>
                {phase !== "ready" ? (
                    <div className="record-state">
                        <span className={`record-pokeball ${phase === "loading" ? "is-reading" : ""}`} aria-hidden="true" />
                        <small>Pokédex</small>
                        <h2 id={titleId}>{phase === "loading" ? "Consultando Pokémon…" : "Registro indisponível"}</h2>
                        <p role={phase === "loading" ? "status" : "alert"}>{phase === "loading" ? "Carregando a ficha." : loadError}</p>
                        {phase === "error" && <button type="button" className="record-state-button" onClick={() => { closeRef.current?.focus({ preventScroll: true }); setLoadError(""); setRetryAttempt(attempt => attempt + 1); }}>Tentar novamente</button>}
                        <button type="button" className="record-state-button" onClick={onClose}>{phase === "loading" ? "Cancelar consulta" : "Voltar à Pokédex"}</button>
                    </div>
                ) : (<>
                {/* === TELA 1: APRESENTAÇÃO === */}
                <div className="pokemon-modal-overview record-overview">
                    
                    <header className="record-header">
                        <div className="record-cartridge-label"><span aria-hidden="true" /><small>Pokédex nacional</small><b>No. {String(baseInfo.id).padStart(4, "0")}</b></div>
                        <h2 id={titleId}>{formatName(baseInfo.name)}</h2>
                        {selectedAbilityVariety ? <p className="record-form-label">Habilidade especial · Battle Bond</p> : (formIdentity?.formKey || activeForm?.name !== baseInfo.name) && <p className="record-form-label">{appearanceChoices.length > 1 ? selectedAppearanceChoice?.label : `Forma ${formatName((formIdentity?.formKey || activeForm.name).replace(`${baseInfo.name}-`, ""))}`}</p>}
                    </header>
                    <div className="record-sprite-stage">
                        <span className="record-sprite-ground" aria-hidden="true" />
                        {sprite ? (
                            <PokemonSprite
                                src={sprite} 
                                pokemonId={formData.id}
                                spriteKey={selectedAppearance ? selectedAppearanceChoice?.spriteKey || formIdentity?.spriteKey || '' : ''}
                                strictAppearance={Boolean(selectedAppearance)}
                                alt={formatName(activeForm?.name || baseInfo.name)}
                                loading="eager"
                                className="record-partner-sprite"
                            />
                        ) : (
                            <span className="text-sm font-black text-slate-400">Este registro ainda não tem imagem.</span>
                        )}
                    </div>
                    
                    {formIdentity?.formId && !appearanceReady && <div className={appearanceError ? "record-section-note" : "sr-only"} role={appearanceError ? 'alert' : 'status'}>
                        {appearanceError ? <>Esta aparência não abriu. <button type="button" className="record-state-button" onClick={() => setAppearanceAttempt(attempt => attempt + 1)}>Tentar novamente</button></> : 'Consultando aparência…'}
                    </div>}
                    <button type="button" disabled={!appearanceReady} onClick={() => {
                        if (!appearanceReady) return;
                        onAddToTeam(profileData, baseInfo?.gender_rate ?? -1, formIdentity);
                        onClose();
                    }} className="record-add-partner">
                        <span className="record-mini-ball" aria-hidden="true" /> Adicionar à equipe <span aria-hidden="true">＋</span>
                    </button>

                    <div className="record-attributes">
                        <div className="record-types" role="group" aria-label="Tipos deste Pokémon">
                            {profileData.types?.map(t => (
                                <span key={t.type?.name} className="record-type-chip" style={{ backgroundColor: TYPE_COLORS[t.type?.name] || TYPE_COLORS.normal, color: TYPE_TEXT_COLORS[t.type?.name] || TYPE_TEXT_COLORS.normal }}>
                                    {formatType(t.type?.name)}
                                </span>
                            ))}
                        </div>
                        
                        <section className="record-stats" aria-labelledby={`${recordId}-stats-title`}>
                            <h3 id={`${recordId}-stats-title`}>{isTTRPG ? "Atributos base no RPG" : "Atributos base"}<span aria-hidden="true">▰ ▰ ▰</span></h3>
                            {formData.stats?.map(s => {
                                if (!s.stat?.name) return null;
                                const val = isTTRPG ? convertToTTRPG(s.base_stat, s.stat.name === "hp") : (s.base_stat || 0);
                                const pct = Math.min((val / (isTTRPG ? 13 : 255)) * 100, 100);
                                return (
                                    <div key={s.stat.name} className="record-stat-row">
                                        <div className="record-stat-heading">
                                            <span>{STAT_MAP[s.stat.name] || s.stat.name}</span>
                                            <strong>{val}</strong>
                                        </div>
                                        <div className="record-stat-track" role="meter" aria-label={STAT_MAP[s.stat.name] || s.stat.name} aria-valuemin={0} aria-valuemax={Math.max(isTTRPG ? 13 : 255, val)} aria-valuenow={val}>
                                            <div className="record-stat-fill" style={{ width: pct + "%", backgroundColor: primaryColor }} />
                                        </div>
                                    </div>
                                );
                            })}
                            <div className="record-stat-total">
                                <span>{isTTRPG ? "Total base no RPG" : "Total de atributos base"}</span>
                                <strong>{bst}</strong>
                            </div>
                            <StatHelp className="record-reference-help" />
                        </section>
                    </div>
                </div>

                <div className="pokemon-modal-details record-details">
                    <div className="pokemon-modal-tabs record-tabs" role="tablist" aria-label="Páginas da ficha" onKeyDown={handleTabKeyDown}>
                        {RECORD_TABS.map(item => (
                            <button key={item.id} type="button" role="tab" id={`${recordId}-tab-${item.id}`} aria-selected={tab === item.id} aria-controls={panelId} tabIndex={tab === item.id ? 0 : -1} onClick={() => setTab(item.id)}>
                                <GameIcon name={item.icon} />{item.label}
                            </button>
                        ))}
                    </div>
                    <div id={panelId} role="tabpanel" aria-labelledby={`${recordId}-tab-${tab}`} tabIndex={0} className="pokemon-modal-body record-body">
                        {tab === "stats" && (
                            <div className="animate-fade-in record-profile">
                                <section className="species-description" aria-labelledby={`${recordId}-description-title`}>
                                    <header className="record-entry-heading">
                                        <h3 id={`${recordId}-description-title`}>Registro da Pokédex</h3>
                                        {record.portuguese && <button type="button" className="record-language-toggle" aria-pressed={recordLanguage === 'pt-BR'} aria-label={recordLanguageLabel} title={recordLanguageLabel} aria-controls={`${recordId}-description-text`} onClick={() => setRecordLanguage(language => language === 'en' ? 'pt-BR' : 'en')}>
                                            {recordLanguage === 'pt-BR' ? 'PT' : 'EN'}
                                        </button>}
                                    </header>
                                    {recordHistory.length > 1 && <div className="record-game-picker">
                                        <label htmlFor={`${recordId}-record-game`}>Registro de</label>
                                        <RoomSelect id={`${recordId}-record-game`} value={recordHistory.some(entry => entry.id === recordVersion) ? recordVersion : 'auto'} onChange={event => setRecordVersion(event.target.value)}>
                                            <option value="auto">Mais recente · {recordHistory[0].label}</option>
                                            {recordHistory.map(entry => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
                                        </RoomSelect>
                                    </div>}
                                    <p id={`${recordId}-description-text`} lang={recordTextLanguage} aria-live="polite" aria-atomic="true">{recordText || speciesDescription.summary}</p>
                                    {record.source && <small className="record-entry-source">{record.label || (record.source === 'pokemon-go' ? 'Pokémon GO' : record.source === 'pokemon-scarlet' ? 'Pokémon Scarlet' : record.source)}{recordTextLanguage === 'pt-BR' && record.sourceKind === 'editorial' ? ' · Tradução MyOwnDex' : ''}</small>}
                                </section>
                                <div className="record-profile-facts">
                                <dl className="record-species-facts">
                                    {profileFacts.map((fact, index) => <div key={`species-fact-${index}`} className={fact.label === 'Categoria' ? 'record-species-category' : undefined}>
                                        <dt>{fact.label}</dt>
                                        <dd>{fact.value}{fact.note && <small>{fact.note}</small>}</dd>
                                    </div>)}
                                </dl>
                                <dl className="record-measurements" aria-label="Medidas desta forma">
                                    <div><dt>Altura</dt><dd>{formatPokemonHeight(formData.height)}</dd></div>
                                    <div><dt>Peso</dt><dd>{formatPokemonWeight(formData.weight)}</dd></div>
                                </dl>
                                </div>
                                {referenceFacts.length > 0 && <section className="record-references" aria-labelledby={`${recordId}-references-title`}>
                                    <h3 id={`${recordId}-references-title`}>Referências dos jogos</h3>
                                    <dl className="record-reference-values">
                                        {referenceFacts.map(fact => <div key={fact.label}>
                                            <dt>{fact.label}</dt>
                                            <dd>{fact.value}</dd>
                                        </div>)}
                                    </dl>
                                    <details className="record-reference-help">
                                        <summary>Como interpretar esses valores</summary>
                                        <p>Escala de 0 a {referenceFacts[0].scale}.</p>
                                        {referenceFacts.filter(fact => fact.note).map(fact => <p key={fact.label}><strong>{fact.label}.</strong> {fact.note}</p>)}
                                    </details>
                                </section>}
                                
                                <div>
                                    <h3 className="record-section-title">Habilidades</h3>{learnsetGames.some(game => game.value === "champions") && <p className="record-section-note">Dados de batalha disponíveis em Pokémon Champions. Consulte os movimentos por edição na aba Movimentos.</p>}
                                    <div className="record-abilities-list">{formData.abilities?.map((a, i) => <AbilityCard key={a.ability?.name || i} name={a.ability?.name} url={a.ability?.url} isHidden={a.is_hidden} />)}</div>
                                    {specialAbility && <div className="record-section-note record-special-ability">
                                        {!selectedAbilityVariety && <AbilityCard name={specialAbility.name} url={specialAbility.url} isHidden={false} />}
                                        <p><strong>{specialAbility.game}</strong> · {specialAbility.description} <a href={specialAbility.source} target="_blank" rel="noreferrer">Referência oficial</a></p>
                                        <button type="button" className="record-state-button" onClick={() => selectVariety(selectedAbilityVariety ? ordinaryVarietyFor(baseInfo.varieties) : specialAbilityVariety)}>
                                            {selectedAbilityVariety ? "Consultar habilidades regulares" : "Consultar Greninja com Battle Bond"}
                                        </button>
                                    </div>}

                                </div>
                                
                                {(visibleVarieties.length > 1 || appearanceChoices.length > 1) && (
                                    <div>
                                        <h3 className="record-section-title">Formas</h3>
                                        {visibleVarieties.length > 1 && <div className="record-game-picker">
                                            <label htmlFor={`${recordId}-form`}>Forma</label>
                                            <RoomSelect id={`${recordId}-form`} className="record-variety-picker" value={selectedAbilityVariety ? ordinaryVarietyFor(baseInfo.varieties)?.name || '' : activeForm?.name || ''} onChange={event => {
                                                const variety = visibleVarieties.find(entry => entry.pokemon?.name === event.target.value);
                                                if (!variety) return;
                                                selectVariety(variety.pokemon);
                                            }}>
                                                {visibleVarieties.map(variety => <option key={variety.pokemon?.name} value={variety.pokemon?.name}>{variety.pokemon?.name === baseInfo.name ? 'Forma base' : formatName(variety.pokemon?.name)}</option>)}
                                            </RoomSelect>
                                        </div>}
                                        {appearanceChoices.length > 1 && <div className="record-game-picker">
                                            <label htmlFor={`${recordId}-appearance`}>Aparência</label>
                                            <RoomSelect id={`${recordId}-appearance`} className="record-appearance-picker" value={selectedAppearanceChoice?.formId || ''} onChange={event => {
                                                const choice = appearanceChoices.find(entry => entry.formId === Number(event.target.value));
                                                if (!choice) return;
                                                setFormAppearance(null); setAppearanceError(false); setFormIdentity(choice);
                                            }}>
                                                {appearanceChoices.map(choice => <option key={choice.formId} value={choice.formId}>{choice.label}</option>)}
                                            </RoomSelect>
                                        </div>}
                                    </div>
                                )}
                                
                                <div>
                                    <h3 className="record-section-title">Linha evolutiva</h3>
                                    <div ref={evolutionListRef} className="record-evolution-list" aria-busy={Boolean(evolutionPending)}>
                                        {evolutionPending && <span className="sr-only" role="status">Consultando {formatName(evolutionPending)}…</span>}
                                        {evolutionError && <p className="record-section-note" role="alert">{evolutionError}</p>}
                                        {evolutionStatus === "loading" ? <p role="status" className="sr-only">Consultando a linha evolutiva…</p> : evolutionStatus === "unavailable" ? <p className="record-section-note">Não foi possível abrir a linha evolutiva agora.</p> : evolutionPaths.length > 0 ? evolutionPaths.map((path, idx) => (
                                            <ol key={idx} className="record-evolution-path" aria-label={evolutionPaths.length > 1 ? `Caminho evolutivo ${idx + 1}` : "Caminho evolutivo"} style={{ "--evolution-stages": path.length }}>
                                                {path.map((node, i) => (
                                                        <li key={node.name + i} className={`record-evolution-node ${String(node.speciesId) === String(baseInfo.id) ? "is-current" : ""}`} aria-current={String(node.speciesId) === String(baseInfo.id) ? "step" : undefined}>
                                                            <button type="button" className="record-evolution-member"
                                                                aria-label={`Ver ${formatName(node.name)} na ficha`}
                                                                aria-disabled={Boolean(evolutionPending)}
                                                                onClick={() => openEvolutionMember(node)}>
                                                            <div className="record-evolution-stage">
                                                                <PokemonSprite
                                                                    pokemonId={node.id}
                                                                    spriteKey={node.spriteKey}
                                                                    className="record-evolution-sprite"
                                                                    alt={formatName(node.name)}
                                                                />
                                                            </div>
                                                            <span className="record-evolution-name">{formatName(node.name)}</span>
                                                            </button>
                                                        </li>
                                                ))}
                                            </ol>
                                        )) : <p className="record-section-note">Nenhuma evolução conhecida foi registrada para este Pokémon.</p>}
                                    </div>
                                </div>
                            </div>
                        )}
                        {tab === "defenses" && (
                            <div className="animate-fade-in">
                                <h3 className="record-section-title">Afinidades de tipo</h3>
                                <p className="record-section-note">Os multiplicadores consideram os tipos. Habilidades e outros efeitos podem mudar o dano.</p>
                                <div className="record-matchups">
                                    {[
                                        { label: "Fraquezas", kind: "weak", match: value => value > 1, empty: "Nenhuma fraqueza por tipo." },
                                        { label: "Resistências", kind: "resist", match: value => value > 0 && value < 1, empty: "Nenhuma resistência por tipo." },
                                        { label: "Imunidades", kind: "immune", match: value => value === 0, empty: "Nenhuma imunidade por tipo." },
                                        { label: "Dano normal", kind: "neutral", match: value => value === 1 },
                                    ].map(group => {
                                        const matchups = Object.entries(defenses).filter(([, multiplier]) => group.match(multiplier));
                                        return <section key={group.kind} className={`record-matchup-group is-${group.kind}`}>
                                            <h4>{group.label}<span>{matchups.length}</span></h4>
                                            <div>{matchups.map(([type, multiplier]) => <span key={type} className="record-matchup-chip"><i aria-hidden="true" style={{ backgroundColor: TYPE_COLORS[type] || TYPE_COLORS.normal }} />{formatType(type)}<b>{formatGameFactor(multiplier)}×</b></span>)}</div>
                                            {!matchups.length && <p>{group.empty || "Nenhum tipo nesta faixa."}</p>}
                                        </section>;
                                    })}
                                </div>
                            </div>
                        )}
                        {tab === "moves" && (
                            <div className="animate-fade-in">
                                <div className="record-moves-heading">
                                    <h3 className="record-section-title">Movimentos</h3>
                                    {learnsetGames.length > 0 && <div className="record-game-picker">
                                        <label htmlFor={`${recordId}-move-game`}>Jogo</label>
                                        <RoomSelect id={`${recordId}-move-game`} value={learnsetVersion === 'auto' || learnsetGames.some(game => game.value === learnsetVersion) ? learnsetVersion : 'auto'} onChange={event => setLearnsetVersion(event.target.value)}>
                                            <option value="auto">Mais recente · {VERSION_LABELS[resolveLearnsetGame(formData.moves)] || selectedMoveGame?.label}</option>
                                            {learnsetGames.map(game => <option key={game.value} value={game.value}>{game.label}</option>)}
                                        </RoomSelect>
                                    </div>}
                                    <span className="record-move-version" aria-live="polite">{formatCount(legalMoves.length, "movimento")} · {VERSION_LABELS[moveVersion] || selectedMoveGame?.label || "Sem registro"}{learnsetVersion === "auto" && " · Dados de batalha atuais"}</span>
                                </div>
                                <div className="record-moves-list">
                                    {legalMoves.map(move => <MoveAccordion key={`${moveVersion}-${move.move?.name}`} moveData={move} versionGroup={learnsetVersion === 'auto' ? undefined : selectedMoveGame} isTTRPG={isTTRPG} previewType={learnsetVersion !== 'auto' && movePreviewTypes.version === moveVersion ? movePreviewTypes.types?.[move.move?.name] : undefined} />)}
                                    {!legalMoves.length && <p className="record-section-note">A Pokédex ainda não tem movimentos registrados para esta forma.</p>}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
                </>)}
            </div>
        </div>
    );
}
