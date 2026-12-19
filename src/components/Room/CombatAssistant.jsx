import { formatGameFactor } from "../../core/integerRules.js";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    fetchCached,
    formatDamageClass,
    formatName,
    formatNumberPtBr,
    formatType,
} from "../../core/mechanics.js";
import {
    getAffectedMoveTargets,
    getMoveAutomationTags,
    getMovePpState,
    getMoveResolutionProfile,
    getSelectableMoveTargets,
    STAGE_LABELS,
} from "../../core/automation.js";
import { formatCount, formatRemainingPp } from "../../core/copy.js";
import { integerInRange, MAX_SAFE_GAME_INTEGER } from "../../core/math.js";
import { getEffectiveMovePriority, getRoundMoveBlockReason, STATUS_LABELS } from "../../core/room.js";
import { resolveCombatAction } from "../../../server/authoritativeActions.js";
import {
    getMoveSpecialProfile,
    getGuidedSequenceReason,
    getSpecialMoveBlockReason,
    SPECIAL_AUTOMATION_LABELS,
} from "../../core/specialMechanics.js";
import { getTraitMoveBlock } from "../../core/traitMechanics.js";
import RoomSelect from "../Shared/RoomSelect.jsx";
import { getCurrentMoveReference } from "../../core/championsMoves.js";
import { canUseZMove } from "../../core/battleGimmicks.js";
import { battleMovePresentation, moveVariantForResolution } from "../../core/battleMovePresentation.js";

const modifierLabel = value => {
    if (value === 0) return "Imune";
    if (value > 1) return `Superefetivo (${formatGameFactor(value)}×)`;
    if (value < 1) return `Pouco efetivo (${formatGameFactor(value)}×)`;
    return "Efetividade normal";
};

const stageSummary = changes => changes
    ?.filter(change => change.change)
    .map(change => {
        const direction = change.change > 0 ? `+${change.change}` : change.change;
        return `${STAGE_LABELS[change.stat] || formatName(change.stat)} ${direction}`;
    }).join(", ") || "";

const outcomeLabel = entry => {
    const { resolution, consequences, previewHitKill } = entry;
    if (resolution.typeBlocked) return "Imune";
    if (resolution.abilityBlock || resolution.traitBlock) return "Movimento bloqueado";
    if (resolution.specialBlockReason) return "Movimento impedido";
    if (!resolution.accuracyTest.success) return "Não acertou";
    if (resolution.profile.requiresDamageContest && !resolution.damageHit) return "Defesa impediu o dano";
    if (resolution.manualDamage) return "Dano depende da jogada anterior";
    if (consequences?.scheduledDamage > 0) return "Impacto preparado";
    if (consequences?.substituteDamage > 0 && !consequences.damage) return "Substitute absorveu o dano";
    if (consequences?.fainted || previewHitKill?.remainingHp === 0) return "Fora de combate";
    return resolution.profile.effectOnly ? "Movimento usado" : "Acertou";
};

const withFieldHealth = (result, tokens) => ({
    ...result,
    fieldHealth: Object.fromEntries(tokens.map(token => [token.id, {
        currentHp: token.currentHp,
        maxHp: token.maxHp,
    }])),
});


export default function CombatAssistant({
    role,
    playerId,
    snapshot,
    selectedTokenId,
    remote,
    onAuthoritativeAction,
    onSnapshotChange,
    onEvent,
    onError,
    onAttackerChange,
    compact = false,
}) {
    const activeId = (compact
        ? selectedTokenId || snapshot.initiative[snapshot.turnIndex]
        : snapshot.initiative[snapshot.turnIndex] || selectedTokenId) || snapshot.tokens[0]?.id || "";
    const [attackerId, setAttackerId] = useState(activeId);
    const [defenderId, setDefenderId] = useState(snapshot.tokens.find(token => token.id !== activeId)?.id || "");
    const [moveName, setMoveName] = useState("");
    const [moveData, setMoveData] = useState(null);
    const [moveDetails,setMoveDetails]=useState({});
    const [loadingMove, setLoadingMove] = useState(false);
    const [moveLoadError, setMoveLoadError] = useState(false);
    const [moveRefresh, setMoveRefresh] = useState(0);
    const [mode, setMode] = useState("normal");
    const [useZMove,setUseZMove] = useState(false);
    const [result, setResult] = useState(null);
    const [running, setRunning] = useState(false);
    const [calledMoveName, setCalledMoveName] = useState("");
    const [calledMoveData, setCalledMoveData] = useState(null);
    const [loadingCalledMove, setLoadingCalledMove] = useState(false);
    const resolveInFlight = useRef(false);
    const retryMoveRequested = useRef(false);
    const tokens = snapshot.tokens;
    const attacker = tokens.find(token => token.id === attackerId);
    const defender = tokens.find(token => token.id === defenderId);
    const activeTokenExists = Boolean(activeId && tokens.some(token => token.id === activeId));

    useEffect(() => {
        if (activeTokenExists) setAttackerId(activeId);
    }, [activeId, activeTokenExists]);

    useEffect(() => {
        setUseZMove(false);
        setCalledMoveName("");
        setCalledMoveData(null);
        setResult(null);
    }, [attackerId, moveName]);

    useEffect(() => {
        if (!attacker?.moves?.includes(moveName) || (snapshot.initiative.length && attacker?.declaredMove && moveName !== attacker.declaredMove)) {
            setMoveName(attacker?.declaredMove || attacker?.moves?.find(Boolean) || "");
            setResult(null);
        }
    }, [attacker, moveName, snapshot.initiative.length]);

    useEffect(() => {
        let active = true;
        const forceRefresh = retryMoveRequested.current;
        retryMoveRequested.current = false;
        setMoveLoadError(false);
        setMoveData(null);
        if (!moveName) {
            setLoadingMove(false);
            return () => { active = false; };
        }
        setLoadingMove(true);
        fetchCached(`https://pokeapi.co/api/v2/move/${encodeURIComponent(moveName)}`, { forceRefresh })
            .then(data => {
                if (active) {
                    const reference = getCurrentMoveReference(data || null);
                    setMoveData(reference);
                    setMoveLoadError(!reference);
                }
            })
            .catch(() => {
                if (active) setMoveLoadError(true);
            })
            .finally(() => { if (active) setLoadingMove(false); });
        return () => { active = false; };
    }, [moveName, moveRefresh]);

    const moves = useMemo(() => attacker?.moves?.filter(Boolean) || [], [attacker]);
    const gimmickActive=attacker?.gimmickState?.active||"";
    const moveListKey=moves.join("|");
    useEffect(()=>{
        let live=true;
        if(!["dyna","gmax"].includes(gimmickActive)){setMoveDetails({});return;}
        Promise.all(moveListKey.split("|").filter(Boolean).map(async id=>{
            try{return [id,getCurrentMoveReference(await fetchCached(`https://pokeapi.co/api/v2/move/${encodeURIComponent(id)}`))];}
            catch{return [id,null];}
        })).then(rows=>{if(live)setMoveDetails(Object.fromEntries(rows));});
        return ()=>{live=false;};
    },[attackerId,gimmickActive,moveListKey]);
    const zAvailable=canUseZMove(attacker,moveData,snapshot) && getMoveSpecialProfile(moveData)?.id!=="called-move" && snapshot.phase==="batalha";
    const specialProfile = useMemo(() => getMoveSpecialProfile(moveData), [moveData]);
    const needsCalledMove = specialProfile?.id === "called-move" && !["dyna","gmax"].includes(attacker?.gimmickState?.active);
    const resolvedMoveData = needsCalledMove ? calledMoveData : moveData;
    const presentedMove=resolvedMoveData?battleMovePresentation(attacker,resolvedMoveData,{useZMove:useZMove&&zAvailable}):null;
    const previewMove=resolvedMoveData?moveVariantForResolution(resolvedMoveData,presentedMove):null;
    const resolutionProfile = useMemo(
        () => previewMove ? getMoveResolutionProfile(previewMove) : null,
        [previewMove],
    );
    const selectableTargets = useMemo(
        () => previewMove ? getSelectableMoveTargets(tokens, attacker, previewMove) : [],
        [tokens, attacker, previewMove],
    );
    const affectedTargets = useMemo(
        () => previewMove ? getAffectedMoveTargets(tokens, attacker, defender, previewMove) : [],
        [tokens, attacker, defender, previewMove],
    );

    useEffect(() => {
        if (!resolutionProfile?.target.requiresSelection) return;
        if (!selectableTargets.some(token => token.id === defenderId)) {
            setDefenderId(selectableTargets[0]?.id || "");
        }
    }, [defenderId, resolutionProfile, selectableTargets]);

    const ppState = useMemo(
        () => getMovePpState(attacker, moveData, moveName),
        [attacker, moveData, moveName],
    );
    const canControlAttacker = role === "narrator"
        || Boolean(playerId && attacker?.ownerPlayerId === playerId);
    const outOfPp = ppState.remaining != null && ppState.remaining <= 0;
    const hasRequiredTarget = !resolutionProfile?.target.requiresSelection || Boolean(defender);
    const originalSpecialBlock = moveData
        ? getSpecialMoveBlockReason({ move: previewMove || moveData, attacker, defender, round: snapshot.round })
        : "";
    const guidedSequence = previewMove ? getGuidedSequenceReason({ move: previewMove, attacker, defender }) : "";
    const originalTraitBlock = moveData ? getTraitMoveBlock({ move: moveData, attacker, defender }) : null;
    const roundBlock = moveData ? getRoundMoveBlockReason({ snapshot, token: attacker, move: moveData }) : "";
    const effectivePriority = moveData ? snapshot.initiative.length && attacker?.declaredMove === moveData.name ? attacker.priority : getEffectiveMovePriority({ token: attacker, move: moveData, terrain: snapshot.terrain }) : 0;
    const canResolve = Boolean(
        attacker
        && moveName
        && moveData
        && resolvedMoveData
        && resolutionProfile
        && hasRequiredTarget
        && !outOfPp
        && !originalTraitBlock?.attackerBlocked
        && !roundBlock
        && !guidedSequence
    );
    const automationTags = getMoveAutomationTags(resolvedMoveData);

    const selectMove = async name => {
        setUseZMove(false);
        setMoveName(name);
        setMoveData(null);
        setResult(null);
        setCalledMoveName("");
        setCalledMoveData(null);
    };

    const loadCalledMove = async () => {
        const name = calledMoveName.trim().toLowerCase().replace(/\s+/g, "-");
        if (!name) return;
        setLoadingCalledMove(true);
        setCalledMoveData(null);
        setResult(null);
        try {
            const detail = getCurrentMoveReference(await fetchCached(`https://pokeapi.co/api/v2/move/${encodeURIComponent(name)}`));
            if (!detail) throw new Error("Esse movimento resultante não foi encontrado.");
            setCalledMoveData(detail);
            setCalledMoveName(detail.name);
        } catch (error) {
            onError?.(error);
        } finally {
            setLoadingCalledMove(false);
        }
    };

    const resolve = async () => {
        if (!canResolve || resolveInFlight.current) return;
        resolveInFlight.current = true;
        setRunning(true);
        try {
            const move = resolvedMoveData || getCurrentMoveReference(await fetchCached(`https://pokeapi.co/api/v2/move/${encodeURIComponent(moveName)}`));
            if (!move) throw new Error("A Pokédex não conseguiu abrir este movimento agora.");
            if (remote) {
                const authoritative = await onAuthoritativeAction({
                    action: "combat",
                    attackerId: attacker.id,
                    defenderId: defender?.id || "",
                    moveName: moveData.name,
                    calledMoveName: needsCalledMove ? move.name : "",
                    mode,
                    useZMove: Boolean(useZMove&&zAvailable),
                });
                setResult(compact
                    ? withFieldHealth(authoritative.result, authoritative.nextSnapshot?.tokens || tokens)
                    : authoritative.result);
                return;
            }
            const resolved = resolveCombatAction({
                snapshot, role,
                request: { attackerId: attacker.id, defenderId: defender?.id || "", moveName: moveData.name, calledMoveName: needsCalledMove ? move.name : "", mode, useZMove: Boolean(useZMove&&zAvailable) },
                move: moveData, calledMove: needsCalledMove ? move : null,
            });
            setResult(compact
                ? withFieldHealth(resolved.result, resolved.nextSnapshot?.tokens || tokens)
                : resolved.result);
            if (resolved.nextSnapshot) onSnapshotChange(resolved.nextSnapshot);
            await onEvent(resolved.eventType, resolved.eventPayload);
        } catch (error) {
            onError?.(error);
        } finally {
            resolveInFlight.current = false;
            setRunning(false);
        }
    };

    const targetDescription = !attacker
        ? "Leve um Pokémon para o campo para escolher seu movimento."
        : !moveName
            ? "Escolha um movimento para conferir seus alvos."
            : !moveData && loadingMove
                ? `Abrindo ${formatName(moveName)}…`
                : !moveData && moveLoadError
                    ? `Não foi possível abrir ${formatName(moveName)}.`
            : needsCalledMove && !calledMoveData
        ? "Confirme qual movimento foi chamado para revelar alvo, precisão e forma de resolução."
        : resolutionProfile
        ? resolutionProfile.target.requiresSelection
            ? defender
                ? `${defender.name || "O Pokémon escolhido"} receberá o movimento.`
                : "Escolha quem recebe o movimento."
            : resolutionProfile.target.recipient === "group"
                ? `${resolutionProfile.target.label}: ${formatCount(affectedTargets.length, "alvo")} em cena.`
                : `${resolutionProfile.target.label}; não exige selecionar um adversário.`
        : "Abra um movimento para conferir seus alvos.";
    const resultCeilings = result
        ? [...new Set(result.targetResults
            .filter(entry => entry.resolution.profile.requiresDamageContest)
            .map(entry => formatNumberPtBr(entry.resolution.ceiling)))]
        : [];
    const resultCalculatedDamage = result
        ? result.consequences?.calculatedDamage
            ?? result.targetResults.reduce(
                (sum, entry) => sum + integerInRange(entry.previewHitKill?.calculatedDamage ?? entry.resolution.damage, 0, MAX_SAFE_GAME_INTEGER, 0),
                0,
            )
        : 0;
    const resultAppliedDamage = result
        ? result.consequences?.damage ?? result.previewDamage ?? 0
        : 0;
    const ResultBody = compact ? "details" : React.Fragment;
    const SpecialBody = compact ? "details" : React.Fragment;
    const ResultDetailsBody = compact ? "div" : React.Fragment;

    return (
        <details className={`room-tool${compact ? " combat-is-compact" : ""}`}>
            <summary>
                <span>
                    <strong>{compact ? "Usar um movimento" : "Resolver um movimento"}</strong>
                </span>
            </summary>
            <div className="room-tool-body">
                {zAvailable && <label className="combat-z-trigger">
                    <input type="checkbox" checked={useZMove} disabled={!canControlAttacker || running} onChange={event=>setUseZMove(event.target.checked)} />
                    <span><strong>Usar Movimento Z</strong><small>Consumirá a energia do Z-Crystal em um único golpe nesta batalha.</small></span>
                </label>}
                <div className="combat-grid">
                    <label>
                        <span>Usuário</span>
                            <RoomSelect aria-label="Usuário" value={attackerId} disabled={!tokens.length} onChange={event => { setAttackerId(event.target.value); setResult(null); onAttackerChange?.(event.target.value); }}>
                                <option value="">{tokens.length ? "Escolha um Pokémon" : "Sem Pokémon em campo"}</option>
                                {tokens.map(token => <option key={token.id} value={token.id}>{token.name}</option>)}
                            </RoomSelect>
                    </label>
                    {resolutionProfile?.target.requiresSelection && (
                        <label>
                            <span>Alvo</span>
                            <RoomSelect aria-label="Alvo" value={defenderId} disabled={!selectableTargets.length} onChange={event => { setDefenderId(event.target.value); setResult(null); }}>
                                {!selectableTargets.length && <option value="">Nenhum alvo válido</option>}
                                {selectableTargets.map(token => <option key={token.id} value={token.id}>{token.name}</option>)}
                            </RoomSelect>
                        </label>
                    )}
                    <label>
                        <span>Movimento</span>
                        <RoomSelect aria-label="Movimento" value={moveName} disabled={!moves.length || Boolean(snapshot.initiative.length && attacker?.declaredMove)} onChange={event => void selectMove(event.target.value)}>
                            <option value="">{moves.length ? "Escolha um movimento" : "Sem movimentos na ficha"}</option>
                            {moves.map(move => { const view=battleMovePresentation(attacker,moveDetails[move]|| (move===moveName?moveData:null));return <option key={move} value={move}>{view && view.kind!=="normal" ? `${view.label} · ${formatName(move)}` : formatName(move)}</option>; })}
                        </RoomSelect>
                    </label>
                    {(!compact || !resolutionProfile || resolutionProfile.requiresDamageContest) && <label>
                        <span>{compact ? "Modo" : "Situação da disputa"}</span>
                        <RoomSelect
                            aria-label={compact ? "Modo da disputa" : "Situação da disputa"}
                            value={resolutionProfile?.requiresDamageContest ? mode : "normal"}
                            disabled={Boolean(resolutionProfile && !resolutionProfile.requiresDamageContest)}
                            onChange={event => setMode(event.target.value)}
                        >
                            {resolutionProfile && !resolutionProfile.requiresDamageContest
                                ? <option value="normal">Não usa disputa</option>
                                : <>
                                    <option value="normal">Normal</option>
                                    <option value="advantage">Vantagem</option>
                                    <option value="disadvantage">Desvantagem</option>
                                </>}
                        </RoomSelect>
                    </label>}
                </div>

                {specialProfile && (
                    <section className={`${compact ? "combat-field-special" : "combat-special-card"} is-${specialProfile.automation}`} aria-live="polite">
                        <SpecialBody {...(compact ? { className: "combat-field-special-details" } : {})}>
                        {compact && <summary>{specialProfile.title}</summary>}
                        <header>
                            <span>Mecânica excepcional</span>
                            <b>{SPECIAL_AUTOMATION_LABELS[specialProfile.automation]}</b>
                        </header>
                        {!compact && <strong>{specialProfile.title}</strong>}
                        <p>{specialProfile.summary}</p>
                        {specialProfile.rules?.length > 0 && (
                            <ul>
                                {specialProfile.rules.map(rule => <li key={rule}>{rule}</li>)}
                            </ul>
                        )}
                        </SpecialBody>
                        {needsCalledMove && (
                            <div className="combat-called-move">
                                <label>
                                    <span>Movimento resultante</span>
                                    <input
                                        value={calledMoveName}
                                        onChange={event => { setCalledMoveName(event.target.value); setCalledMoveData(null); setResult(null); }}
                                        onKeyDown={event => {
                                            if (event.key !== "Enter") return;
                                            event.preventDefault();
                                            void loadCalledMove();
                                        }}
                                        autoCapitalize="none"
                                        autoCorrect="off"
                                    />
                                </label>
                                <button type="button" disabled={!calledMoveName.trim() || loadingCalledMove} onClick={() => void loadCalledMove()}>
                                    {loadingCalledMove ? "Consultando…" : calledMoveData ? "Movimento confirmado" : "Confirmar resultado"}
                                </button>
                            </div>
                        )}
                    </section>
                )}

                {resolvedMoveData && (
                    <div className={`combat-automation${compact ? " combat-field-preview" : ""}`} aria-live="polite">
                        <span>{formatType(presentedMove?.type||resolvedMoveData.type?.name)}</span>
                        {presentedMove?.kind!=="normal" && presentedMove?.label && <span className={`combat-special-move is-${presentedMove.kind}`}>{presentedMove.label} · Poder {presentedMove.power}</span>}
                        <span>{formatDamageClass(resolvedMoveData.damage_class?.name)}</span>
                        <span>PP {formatNumberPtBr(ppState.remaining ?? moveData.pp ?? 0)} de {formatNumberPtBr(ppState.maximum ?? moveData.pp ?? 0)}</span>
                        {needsCalledMove && calledMoveData && <span>Chamado por {formatName(moveData.name)}</span>}
                        {compact
                            ? Boolean(effectivePriority) && <span>Prioridade {effectivePriority > 0 ? "+" : ""}{effectivePriority}</span>
                            : automationTags.map(tag => <span key={tag}>{tag}</span>)}
                    </div>
                )}
                {(!compact || !resolutionProfile || (resolutionProfile.target.requiresSelection && !defender) || (needsCalledMove && !calledMoveData)) && <p className={loadingMove && !moveData && !moveLoadError ? "sr-only" : "combat-target-note"} role={moveLoadError && !moveData ? "alert" : loadingMove && !moveData ? "status" : undefined}>{targetDescription}</p>}
                {moveName && moveLoadError && !moveData && <button type="button" onClick={() => { retryMoveRequested.current = true; setMoveRefresh(current => current + 1); }}>Tentar novamente</button>}
                {originalSpecialBlock && <p className="combat-special-block">Falhará: {originalSpecialBlock}. A tentativa usa PP e a ação.</p>}
                {originalTraitBlock?.attackerBlocked && <p className="combat-special-block">Item ativo: {originalTraitBlock.reason}.</p>}
                {guidedSequence && <p className="combat-special-block" role="status">{guidedSequence} Preparar este painel não gasta recursos.</p>}
                {roundBlock && <p className="combat-special-block" role="status">{roundBlock}</p>}
                {!canControlAttacker && role === "player" && (
                    <p className="combat-permission-note">As escolhas da rodada ficam em Ordem da rodada. Você declara os Pokémon sob seu controle.</p>
                )}
                <button type="button" className="room-primary-button" disabled={!canResolve || running} onClick={resolve}>
                    {outOfPp
                        ? "Sem PP para este movimento"
                        : running
                            ? "Calculando a jogada…"
                            : compact
                                ? `${role === "narrator" ? "Usar" : "Simular"} ${moveName ? formatName(moveName) : "movimento"}`
                            : role === "narrator"
                                ? `Resolver: ${resolutionProfile?.resolutionLabel || "movimento"}`
                                : "Simular e compartilhar"}
                </button>
                {result && (
                    <div className={`combat-result ${result.moveConnected ? "is-hit" : "is-miss"}${compact && role !== "narrator" ? " is-simulation" : ""}`} aria-live="polite">
                        {result.usedMove?.kind && result.usedMove.kind!=="normal" && <div className={`combat-move-reveal is-${result.usedMove.kind}`} role="status">
                            <strong>{result.usedMove.name}</strong>
                            <small>{formatType(result.usedMove.type)} · {result.usedMove.power>0 ? `Poder ${result.usedMove.power}` : "Movimento de estado"} · Original: {formatName(result.usedMove.baseMove)}</small>
                        </div>}
                        {compact && (
                            <div className="combat-result-summary">
                                {result.blockedByCondition && <strong className="combat-result-outcome">Não conseguiu agir</strong>}
                                {result.conditionNotes?.map(note => <p key={note}>{note}</p>)}
                                {result.targetResults.map((entry, index) => {
                                    const targetToken = tokens.find(token => token.id === entry.target?.id);
                                    const health = result.fieldHealth?.[entry.target?.id];
                                    const damage = entry.consequences?.damage ?? entry.previewHitKill?.appliedDamage ?? 0;
                                    const hp = role === "narrator" ? health?.currentHp : entry.previewHitKill?.remainingHp;
                                    return (
                                        <article className="combat-result-target" key={entry.target?.id || `field-summary-${index}`}>
                                            <header>
                                                <strong>{entry.target?.name || entry.resolution.profile.target.label}</strong>
                                                <span className="combat-result-outcome">{role !== "narrator" && outcomeLabel(entry) === "Fora de combate" ? "Ficaria fora de combate" : outcomeLabel(entry)}</span>
                                            </header>
                                            {(entry.resolution.abilityBlock || entry.resolution.traitBlock) && <span className="combat-result-block">{entry.resolution.abilityBlock?.reason || entry.resolution.traitBlock?.reason}.</span>}
                                            {entry.resolution.specialBlockReason && <span className="combat-result-block">{entry.resolution.specialBlockReason}.</span>}
                                            {entry.resolution.profile.requiresDamageContest && <b className="combat-result-damage">{entry.resolution.manualDamage && entry.resolution.damageHit ? "Dano a registrar" : `${formatNumberPtBr(damage)} de dano${role !== "narrator" ? " simulado" : ""}`}</b>}
                                            {hp != null && targetToken && <span className="combat-result-hp">HP{role !== "narrator" ? " simulado" : ""} {formatNumberPtBr(hp)} de {formatNumberPtBr(health?.maxHp ?? targetToken.maxHp)}</span>}
                                            {entry.resolution.criticalHit && <span className="combat-result-highlight">Acerto crítico!</span>}
                                            {(entry.consequences?.hitKillProtected || entry.previewHitKill?.protectedFromKnockout) && <span className="combat-result-highlight">{role === "narrator" ? "Proteção contra Hit Kill ativada" : "Proteção contra Hit Kill agiria"}</span>}
                                            {(entry.consequences?.traitProtected || entry.previewHitKill?.traitProtected) && <span className="combat-result-highlight">{role === "narrator" ? "Protegido por habilidade ou item" : "Habilidade ou item protegeria"}</span>}
                                        </article>
                                    );
                                })}
                                {result.consequences && <ul className="combat-result-effects">
                                    {result.consequences.ppAfter != null && <li>{formatRemainingPp(result.consequences.ppAfter)}</li>}
                                    {result.consequences.healed > 0 && <li>Recuperou {formatNumberPtBr(result.consequences.healed)} HP.</li>}
                                    {result.consequences.recoil > 0 && <li>Recuo ou custo: {formatNumberPtBr(result.consequences.recoil)} HP.</li>}
                                    {result.consequences.abilityDamage > 0 && <li>Habilidade: perdeu {formatNumberPtBr(result.consequences.abilityDamage)} HP.</li>}
                                    {result.consequences.itemDamage > 0 && <li>Item: perdeu {formatNumberPtBr(result.consequences.itemDamage)} HP.</li>}
                                    {result.consequences.traitHealing > 0 && <li>Item ou habilidade: recuperou {formatNumberPtBr(result.consequences.traitHealing)} HP.</li>}
                                    {result.consequences.appliedStatuses.map((status, index) => <li key={`${status}-${index}`}>{STATUS_LABELS[status] || formatName(status)} aplicado.</li>)}
                                    {result.consequences.traitStatuses.map((entry, index) => <li key={`trait-status-${entry.tokenId}-${index}`}>{formatName(entry.sourceId)}: {STATUS_LABELS[entry.status] || formatName(entry.status)}.</li>)}
                                    {result.consequences.blockedStatuses.length > 0 && <li>Condição impedida.</li>}
                                    {result.consequences.trackedEffects.map(effect => <li key={effect}>{effect === "yawn" ? "Yawn: sono na próxima rodada." : `${formatName(effect)} registrado.`}</li>)}
                                    {stageSummary(result.consequences.stageChanges) && <li>{stageSummary(result.consequences.stageChanges)}.</li>}
                                    {result.consequences.fieldChange?.weather && <li>Clima: {formatName(result.consequences.fieldChange.weather)}.</li>}
                                    {result.consequences.fieldChange?.terrain && <li>Terreno: {formatName(result.consequences.fieldChange.terrain)}.</li>}
                                    {result.consequences.consumedItems.length > 0 && <li>{[...new Set(result.consequences.consumedItems)].map(formatName).join(", ")}: {new Set(result.consequences.consumedItems).size === 1 ? "consumido ou removido" : "consumidos ou removidos"}.</li>}
                                </ul>}
                            </div>
                        )}
                        <ResultBody {...(compact ? { className: "combat-result-details" } : {})}>
                        {compact && <summary>Detalhes da jogada</summary>}
                        <ResultDetailsBody {...(compact ? { className: "combat-result-detail-body" } : {})}>
                        {result.conditionNotes?.map(note => <p key={note}>{note}</p>)}
                        
                        {result.specialMoveNotes?.map((note,index)=><p key={`gimmick-note-${index}`} className="combat-special-explanation">{note}</p>)}
                        <div className="combat-result-metric is-resolution">
                            <small>Forma de resolução</small>
                            <strong>{result.resolutionLabel}</strong>
                        </div>
                        <div className="combat-result-metric is-ceiling">
                            <small>Limite comum</small>
                            <strong className="combat-damage-limit">{resultCeilings.length ? resultCeilings.join(" · ") : "Não se aplica"}</strong>
                        </div>
                        <div className="combat-result-metric is-calculated">
                            <small>Dano calculado</small>
                            <strong>{formatNumberPtBr(resultCalculatedDamage)}</strong>
                        </div>
                        <div className="combat-result-metric is-applied">
                            <small>Dano {role === "narrator" ? "aplicado" : "simulado"}</small>
                            <strong>{formatNumberPtBr(resultAppliedDamage)}</strong>
                        </div>

                        <div className="combat-target-results">
                            {result.targetResults.map((entry, index) => {
                                const resolution = entry.resolution;
                                const targetName = entry.target?.name || resolution.profile.target.label;
                                return (
                                    <article key={entry.target?.id || `field-${index}`}>
                                        <strong>{targetName}</strong>
                                        {resolution.profile.damaging && !resolution.profile.requiresOpposedTest && <span>Dano sem disputa de 2d6. Respeita imunidades e bloqueios.</span>}
                                        {resolution.attackTest && resolution.defenseTest && (
                                            <span>
                                                {resolution.contestSuccess ? "Ataque venceu a disputa." : "Defesa venceu a disputa."}
                                                {" "}Ataque: {resolution.attackTest.diceTotal}{resolution.attackTest.attribute > 0 ? ` + ${resolution.attackTest.attribute}` : ""} = {resolution.attackTest.total} · Defesa: {resolution.defenseTest.diceTotal}{resolution.defenseTest.attribute > 0 ? ` + ${resolution.defenseTest.attribute}` : ""} = {resolution.defenseTest.total}.
                                            </span>
                                        )}
                                        <span>
                                            {resolution.accuracyTest.automatic
                                                ? (resolution.accuracyState.baseAccuracy == null ? "Sem teste de precisão." : "Precisão garantida: sem d100.")
                                                : `Precisão ${resolution.accuracyTest.result} · chance ${resolution.accuracyTest.chance}%${resolution.accuracyTest.rolls.length > 1 ? " com dois d100" : ""}.`}
                                            {resolution.accuracyState.baseAccuracy != null && resolution.accuracyState.baseAccuracy !== resolution.adjustedAccuracy
                                                ? ` Base ${resolution.accuracyState.baseAccuracy}%, ajustada por Precisão/Evasão.`
                                                : ""}
                                        </span>
                                        {resolution.profile.requiresDamageContest && (
                                            <span className="combat-damage-math">
                                                <span>{modifierLabel(resolution.effectiveness)}; STAB {formatGameFactor(resolution.stab)}×.</span>
                                                <strong className="combat-damage-limit">Limite comum: {formatNumberPtBr(resolution.ceiling)} por acerto.</strong>
                                                {resolution.damageVariations?.some(hit => hit.die) && <span>Variação de dano: {resolution.damageVariations.map((hit, index) => `${index + 1}º: d6 ${hit.die ?? "—"} → ${resolution.hitDamages[index]} HP`).join("; ")}</span>}
                                                {resolution.rawDamagePerHit > resolution.damagePerHit && (
                                                    <span>O cálculo chegou a {formatNumberPtBr(resolution.rawDamagePerHit)} por acerto antes do limite.</span>
                                                )}
                                            </span>
                                        )}
                                        {resolution.criticalState?.roll != null && <span>Crítico: d{resolution.criticalState.denominator} = {resolution.criticalState.roll} (1 vira crítico).</span>}
                                        {resolution.criticalHit && <span className="combat-damage-exception">Acerto crítico: o limite comum não se aplica; a proteção contra Hit Kill ainda pode agir conforme seus requisitos.</span>}
                                        {resolution.criticalTotals && <span>{resolution.criticalTotals.blocked ? "Dois 6 bloqueados: a oposição tem pelo menos o dobro do total completo." : "Dois 6: sucesso automático na disputa."} Totais completos: {resolution.criticalTotals.attack} × {resolution.criticalTotals.defense}.</span>}
                                        {resolution.attackTest?.critical && resolution.contestSuccess && !resolution.criticalHit && <span>O crítico venceu a disputa, mas precisão, imunidades, bloqueios e proteção contra crítico ainda valem.</span>}
                                        {resolution.damageHit && resolution.defenseTest?.fumble && <span>Erro crítico do defensor: resolva também uma consequência coerente com a cena; isso não remove a proteção contra Hit Kill por si só.</span>}
                                        {resolution.directKnockout && <span className="combat-damage-exception">Nocaute direto: ignora o limite comum e a proteção geral contra Hit Kill; efeitos próprios, como Sturdy ou Focus Sash, são resolvidos separadamente.</span>}
                                        {resolution.fixedDamage != null && <span className="combat-damage-exception">Dano fixo: usa o valor próprio do movimento em vez do limite comum.</span>}
                                        {resolution.dynamicPower && <span>Poder situacional {formatNumberPtBr(resolution.power)}: {resolution.dynamicPower.explanation}.</span>}
                                        {resolution.statProfile?.explanation && <span>{resolution.statProfile.explanation}.</span>}
                                        {resolution.flashFireMultiplier > 1 && <span>Flash Fire fortaleceu o dano em {formatGameFactor(resolution.flashFireMultiplier)}×.</span>}
                                        {resolution.traitModifiers?.entries.map((modifier, modifierIndex) => (
                                            <span key={`${modifier.kind}-${modifier.sourceId}-${modifierIndex}`} className="combat-trait-line">
                                                {formatName(modifier.sourceId)}: {modifier.detail} ({formatGameFactor(modifier.multiplier)}×).
                                            </span>
                                        ))}
                                        {resolution.accuracyState.traitModifiers?.entries.map((modifier, modifierIndex) => (
                                            <span key={`accuracy-${modifier.sourceId}-${modifierIndex}`} className="combat-trait-line">
                                                {formatName(modifier.sourceId)}: {modifier.detail} na precisão ({formatGameFactor(modifier.multiplier)}×).
                                            </span>
                                        ))}
                                        {resolution.multiHitTraits?.source && <span className="combat-trait-line">{formatName(resolution.multiHitTraits.source)} definiu {resolution.hitCount} acertos.</span>}
                                        {resolution.weatherSuppressed && <span className="combat-trait-line">Cloud Nine ou Air Lock manteve o clima visível, mas neutralizou seus efeitos.</span>}
                                        {resolution.typeBlocked && <span>Imunidade de tipo impediu o movimento.</span>}
                                        {resolution.abilityBlock && <span>{resolution.abilityBlock.reason}.</span>}
                                        {resolution.traitBlock && <span>{resolution.traitBlock.reason}.</span>}
                                        {resolution.specialBlockReason && <span>Condição especial não atendida: {resolution.specialBlockReason}.</span>}
                                        {resolution.accuracyState.noGuard && <span>No Guard dispensou o teste de precisão.</span>}
                                        {resolution.accuracyState.accuracyStageIgnored && <span>Unaware ignorou os estágios de Precisão do atacante.</span>}
                                        {resolution.accuracyState.evasionStageIgnored && <span>Os estágios de Evasão do alvo não entraram no teste de precisão.</span>}
                                        {resolution.moveConnected && !resolution.damageHit && resolution.profile.requiresDamageContest && (
                                            <span>O movimento alcançou o alvo, mas a defesa impediu o dano; efeitos secundários ainda são resolvidos.</span>
                                        )}
                                        {resolution.manualDamage && <span>Este dano depende da ação anterior; registre manualmente o valor devolvido.</span>}
                                        {resolution.attackerStagesIgnored && <span>Unaware ignorou os estágios ofensivos do usuário.</span>}
                                        {resolution.defenderStagesIgnored && <span>Os estágios defensivos do alvo não entraram na disputa.</span>}
                                    </article>
                                );
                            })}
                        </div>

                        {result.consequences && (
                            <ul className="combat-consequences">
                                {result.consequences.ppAfter != null && <li>{formatRemainingPp(result.consequences.ppAfter)}</li>}
                                {result.consequences.healed > 0 && <li>Recuperou {formatNumberPtBr(result.consequences.healed)} HP.</li>}
                                {result.consequences.recoil > 0 && <li>Perdeu {formatNumberPtBr(result.consequences.recoil)} HP com recuo ou custo próprio.</li>}
                                {result.consequences.abilityDamage > 0 && <li>Perdeu {formatNumberPtBr(result.consequences.abilityDamage)} HP ao ativar a própria habilidade.</li>}
                                {result.consequences.itemDamage > 0 && <li>Perdeu {formatNumberPtBr(result.consequences.itemDamage)} HP por um item reativo.</li>}
                                {result.consequences.traitHealing > 0 && <li>Itens ou habilidades recuperaram {formatNumberPtBr(result.consequences.traitHealing)} HP.</li>}
                                {result.consequences.appliedStatuses.map((status, index) => <li key={`${status}-${index}`}>Condição: {STATUS_LABELS[status] || formatName(status)}.</li>)}
                                {result.consequences.traitStatuses.map((entry, index) => <li key={`trait-status-${entry.tokenId}-${index}`}>{formatName(entry.sourceId)} aplicou {STATUS_LABELS[entry.status] || formatName(entry.status)}.</li>)}
                                {result.consequences.blockedStatuses.map((reason, index) => <li key={`${reason}-${index}`}>Condição impedida: {reason}.</li>)}
                                {result.consequences.trackedEffects.includes("yawn") && <li>Yawn marcado: o sono será verificado no encerramento da próxima rodada.</li>}
                                {result.consequences.trackedEffects.filter(effect => effect !== "yawn").map(effect => (
                                    <li key={effect}>{formatName(effect)} registrado até o fim da rodada.</li>
                                ))}
                                {stageSummary(result.consequences.stageChanges) && <li>Mudanças de atributo: {stageSummary(result.consequences.stageChanges)}.</li>}
                                {result.consequences.fieldChange?.weather && <li>Clima alterado para {formatName(result.consequences.fieldChange.weather)}.</li>}
                                {result.consequences.fieldChange?.terrain && <li>Terreno alterado para {formatName(result.consequences.fieldChange.terrain)}.</li>}
                                {result.consequences.scheduledDamage > 0 && <li>Impacto adiado: {formatNumberPtBr(result.consequences.scheduledDamage)} de dano preparado.</li>}
                                {result.consequences.specialNarratives.map((narrative, index) => <li key={`special-${index}`}>{narrative}</li>)}
                                {result.consequences.consumedItems.length > 0 && (() => {
                                    const items = [...new Set(result.consequences.consumedItems)];
                                    return <li>{formatCount(items.length, "item")} {items.length === 1 ? "consumido ou removido" : "consumidos ou removidos"}: {items.map(formatName).join(", ")}.</li>;
                                })()}
                                {result.consequences.traitProtected && <li className="combat-consequence-trait">Habilidade ou item de sobrevivência protegeu no {result.consequences.traitProtectedHits.map(hit => `${hit}º hit`).join(", ") || "dano seguinte"}. É uma proteção própria do efeito.</li>}
                                {result.consequences.hitKillProtected && (
                                    <li className="combat-consequence-hit-kill">
                                        Proteção contra Hit Kill consumida no {result.consequences.hitKillProtectedHits.map(hit => `${hit}º hit`).join(", ") || "impacto fatal"}: calculado {formatNumberPtBr(result.consequences.calculatedDamage)}, aplicado {formatNumberPtBr(result.consequences.damage)}. {result.consequences.fainted ? `Outro hit derrotou o alvo${result.consequences.faintedOnHit ? ` no ${result.consequences.faintedOnHit}º hit` : " depois"}.` : "O alvo terminou a sequência em combate."}
                                    </li>
                                )}
                                {result.consequences.survivalGraceRemaining && <li className="combat-consequence-trait">Sturdy, Focus Sash ou efeito equivalente segue disponível como proteção adicional; somente o próximo dano positivo encerrará essa elegibilidade.</li>}
                                {result.consequences.survivalGraceUsed && !result.consequences.survivalGraceRemaining && <li className="combat-consequence-trait">O dano seguinte encerrou a elegibilidade adicional preservada; quando o efeito era aplicável, ele protegeu antes de se encerrar.</li>}
                                {result.consequences.protectionDisabledThisAction.map(entry => <li className="combat-consequence-hit-kill" key={`hit-kill-disabled-${entry.key}`}>{entry.tokenName} perdeu a proteção geral nesta batalha porque reduziu o próprio HP. Cura e troca não a restauram.</li>)}
                                {result.targetResults.some(entry => entry.resolution.attackTest?.fumble) && <li>Erro crítico: escolha uma consequência coerente com a cena; o MyOwnDex não toma essa decisão pelo grupo.</li>}
                                {result.consequences.fainted && <li>Um alvo não pode mais batalhar.</li>}
                            </ul>
                        )}
                        {!result.consequences && result.targetResults.some(entry => entry.previewHitKill?.protectedFromKnockout) && (
                            <ul className="combat-consequences">
                                <li className="combat-consequence-hit-kill">Prévia da proteção contra Hit Kill: calculado {formatNumberPtBr(resultCalculatedDamage)}, simulado {formatNumberPtBr(resultAppliedDamage)}. A proteção considera a ação inteira; {result.targetResults.some(entry => entry.previewHitKill?.faintedOnHit) ? "o alvo seria derrotado." : "o alvo terminaria a sequência em combate."}</li>
                            </ul>
                        )}
                        </ResultDetailsBody>
                        </ResultBody>
                    </div>
                )}
            </div>
        </details>
    );
}
