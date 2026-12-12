import React, { useEffect, useId, useRef, useState } from "react";
import { getCatalogText, getFallbackMoveText, loadCatalogText } from "../../core/catalogText.js";
import { describeMove } from "../../core/descriptions.js";
import { convertToTTRPG, fetchCached, formatDamageClass, formatName, formatType, TYPE_COLORS, TYPE_TEXT_COLORS } from "../../core/mechanics.js";
import { getMoveReferenceForMode, getMovePreviewType } from "../../core/referenceGames.js";
import ReferenceText from "../Shared/ReferenceText.jsx";
import { moveLearnMethodLabel } from "../../core/moveLearnMethods.js";

export default function MoveAccordion({ moveData, isTTRPG, versionGroup, preview, previewType, verifiedOnly = false }) {
    const [isOpen, setIsOpen] = useState(false);
    const [data, setData] = useState(null);
    const [loadError, setLoadError] = useState(false);
    const [retryAttempt, setRetryAttempt] = useState(0);
    const [catalogReady, setCatalogReady] = useState(false);
    const [reference, setReference] = useState(null);
    const panelId = useId();
    const referenceGame = versionGroup?.value || 'champions';
    const referenceKey = `${referenceGame}:${isTTRPG ? 'rpg' : 'game'}:${data?.name || ''}`;
    const panelRef = useRef(null);

    useEffect(() => {
        if (!isOpen) return;
        let active = true;
        loadCatalogText('move').then(() => {
            if (!active) return;
            const referenceVersion = referenceGame;
            const move = data || (verifiedOnly ? { name: moveData?.move?.name } : null);
            const versionData = getMoveReferenceForMode(move, { id: versionGroup?.id, value: referenceGame }, isTTRPG ? 'rpg' : 'game');
            setReference({ ...getCatalogText('move', data?.name || moveData?.move?.name,
                versionData, { versionGroup: referenceVersion }), versionData, key: referenceKey });
            setCatalogReady(true);
        }).catch(() => { if (active) setCatalogReady(true); });
        return () => { active = false; };
    }, [isOpen, data, isTTRPG, moveData?.move?.name, versionGroup?.id, referenceGame, referenceKey, verifiedOnly]);

    useEffect(() => {
        if (!isOpen || data || !moveData?.move?.url) return;
        let active = true;
        setLoadError(false);
        fetchCached(moveData.move.url, { forceRefresh: retryAttempt > 0 }).then(result => {
            if (!active) return;
            if (result) setData(result);
            else setLoadError(true);
        }).catch(() => { if (active) setLoadError(true); });
        return () => { active = false; };
    }, [data, isOpen, moveData?.move?.url, retryAttempt]);

    if (!moveData?.move) return null;

    const handleOpen = () => setIsOpen(value => !value);
    const retry = () => {
        panelRef.current?.focus({ preventScroll: true });
        setLoadError(false);
        setRetryAttempt(attempt => attempt + 1);
    };

    const details = moveData.latest_detail || moveData.latest_details?.[0];
    // Retain the verified snapshot with the visible description. Public cache
    // eviction must never turn an already-open old-game move into modern data.
    const retainedReference = reference?.key === referenceKey ? reference : null;
    const versionData = retainedReference?.versionData || (data ? getMoveReferenceForMode(data, versionGroup, isTTRPG ? 'rpg' : 'game') : null);
    const historical = versionData?.reference_generation < 9 || versionData?.reference_metadata_verified === false;
    const battleValues = versionData && (!verifiedOnly || versionData.reference_metadata_verified);
    const explanation = battleValues ? describeMove(versionData, { isTTRPG, historical }) : null;
    const fallbackText = getFallbackMoveText(!verifiedOnly || battleValues ? versionData : null, { historical });
    const shownReference = retainedReference?.original || retainedReference?.portuguese ? retainedReference
        : fallbackText.original ? fallbackText : null;
    const moveColor = TYPE_COLORS[versionData?.type?.name || previewType || getMovePreviewType(moveData.move.name, referenceGame)] || 'var(--ui-line)';

    return (
        <article className={`record-move-card ${isOpen ? "is-open" : ""}`} style={{ "--move-type": moveColor }}>
            <button id={`${panelId}-toggle`} type="button" onClick={handleOpen} aria-expanded={isOpen} aria-controls={panelId} className="record-move-toggle">
                <span className="record-move-name">{formatName(moveData.move.name)}</span>
                {preview ? <span className="record-move-method sl-move-preview">{preview}</span>
                    : <span className="record-move-method">{moveLearnMethodLabel(details)}</span>}
                <span aria-hidden="true" className="record-move-chevron">{isOpen ? "−" : "+"}</span>
            </button>

            <div ref={panelRef} id={panelId} hidden={!isOpen} role="region" tabIndex={-1} aria-labelledby={`${panelId}-toggle`} aria-busy={isOpen && !data && !loadError} className="record-move-panel">
                {isOpen && (<>
                    {!data && !loadError && !shownReference && !battleValues ? <p role="status" className={verifiedOnly ? "record-section-note" : "sr-only"}>Consultando movimento…</p> : loadError && !shownReference && !battleValues ? (
                        <div className="record-load-retry">
                            <p role="alert">Não foi possível abrir este movimento.</p>
                            <button type="button" onClick={retry}>Tentar novamente</button>
                        </div>
                    ) : (
                        <div className="move-description animate-fade-in">
                            {battleValues && <>{!preview && <div className="record-move-classification">
                                <span className="record-type-chip" style={{ backgroundColor: TYPE_COLORS[versionData.type?.name] || TYPE_COLORS.normal, color: TYPE_TEXT_COLORS[versionData.type?.name] || TYPE_TEXT_COLORS.normal }}>{formatType(versionData.type?.name)}</span>
                                <span className="record-move-category">{formatDamageClass(versionData.damage_class?.name)}</span>
                            </div>}
                            <dl className="record-move-facts" aria-label="Valores do movimento">
                                {versionData.damage_class?.name !== 'status' && <div><dt>Poder</dt><dd>{versionData.power ? (isTTRPG ? convertToTTRPG(versionData.power) : versionData.power) : "Variável"}</dd></div>}
                                <div><dt>Precisão</dt><dd>{versionData.accuracy == null || versionData.accuracy === true ? "Sem teste" : `${versionData.accuracy}%`}</dd></div>
                                <div><dt><abbr title="Usos disponíveis do movimento">PP</abbr></dt><dd>{versionData.pp ?? "—"}</dd></div>
                            </dl>
                            </>}
                            {shownReference ? <ReferenceText {...shownReference} label="Efeito do movimento" defaultLanguage="pt-BR" className="record-move-description" /> : <p className={catalogReady || verifiedOnly ? "record-section-note" : "sr-only"} role="status">{catalogReady ? 'Efeito sem registro para este jogo.' : 'Consultando descrição…'}</p>}
                            {loadError && (!verifiedOnly || !battleValues) && <div className="record-load-retry"><button type="button" onClick={retry}>Recarregar valores</button></div>}
                            {moveData.latest_details?.length > 1 && <div className="record-move-methods" role="group" aria-label="Formas de aprender este movimento">
                                {[...new Set(moveData.latest_details.map(moveLearnMethodLabel))].map(method => <span key={method}>{method}</span>)}
                            </div>}
                            {explanation?.facts.length > 0 && (
                                <details className="catalog-description record-move-rules">
                                    <summary>Na batalha</summary>
                                    <ul className="move-human-facts" aria-label={`Dados de ${formatName(data?.name || moveData.move.name)}`}>
                                        {explanation.facts.map((fact, index) => <li key={`${data?.name || moveData.move.name}-fact-${index}`}>{fact}</li>)}
                                    </ul>
                                </details>
                            )}
                        </div>
                    )}
                </>)}
            </div>
        </article>
    );
}
