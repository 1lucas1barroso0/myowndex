import "./spriteMotion.css";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { getPokemonDisplayHeight, getPokemonSpriteScale } from "../../core/pokemonHeights.js";
import { getPokemonSpriteSources } from "../../core/pokemonSpriteSources.js";
import { getPokemonSpriteFraming } from "../../core/pokemonSpriteFraming.js";
import { subscribeSpriteActivity } from "../../core/spriteActivity.js";

const corsFor = url => url?.startsWith("https://raw.githubusercontent.com/") ? "anonymous" : undefined;
const usable = img => img.naturalWidth > 1 && img.naturalHeight > 1;

// Keep the displayed frame until a replacement actually loads.
function monitorSprite(urls, index, node, select) {
    let stopped = false;
    let timer, rescue, retry;
    const probes = new Set();
    const probe = (next, failed, backup = false) => {
        const img = new Image();
        probes.add(img);
        img.isBackup = backup;
        if (corsFor(urls[next])) img.crossOrigin = "anonymous";
        const finish = ok => {
            if (!probes.delete(img) || stopped) return;
            clearTimeout(deadline);
            if (backup && usable(node)) return;
            if (ok) select(next);
            else failed();
        };
        const deadline = setTimeout(() => finish(false), 8000);
        img.onload = () => finish(usable(img));
        img.onerror = () => finish(false);
        img.cancel = () => { clearTimeout(deadline); img.onload = img.onerror = null; img.removeAttribute("src"); };
        img.src = urls[next];
    };
    const recover = (attempt = 0) => {
        if (stopped || attempt >= 3 || navigator.onLine === false) return;
        const tryNext = next => {
            if (stopped) return;
            if (next >= index) {
                recover(attempt + 1);
                return;
            }
            probe(next, () => tryNext(next + 1));
        };
        retry = setTimeout(() => tryNext(0), [900, 3500, 12000][attempt]);
    };
    const online = () => {
        clearTimeout(retry);
        if (index && !probes.size) recover();
        else if (!index && node && !usable(node)) select(0);
    };
    if (index) recover();
    if (node && index + 1 < urls.length && !usable(node)) {
        // A slow connection should not cancel the original request.
        const backup = next => {
            if (stopped || usable(node) || next >= urls.length) return;
            probe(next, () => backup(next + 1), true);
        };
        timer = setTimeout(() => backup(index + 1), 1600);
        rescue = () => { clearTimeout(timer); for (const img of probes) if (img.isBackup) { probes.delete(img); img.cancel(); } };
        node.addEventListener("load", rescue);
    }
    if (index || !navigator.onLine) window.addEventListener("online", online);
    return () => {
        stopped = true;
        clearTimeout(timer);
        clearTimeout(retry);
        if (rescue) node.removeEventListener("load", rescue);
        window.removeEventListener("online", online);
        for (const img of probes) img.cancel();
        probes.clear();
    };
}

const EMPTY_CANDIDATES = Object.freeze([]);

const PokemonSprite = React.memo(function PokemonSprite({
    src = "",
    children = null,
    pokemonId = 0,
    spriteKey = "",
    shiny = false,
    height,
    framing = "portrait",
    scaleReferenceHeight = 10,
    sceneScale = 1,
    candidates = EMPTY_CANDIDATES,
    alt = "",
    className = "",
    fallbackClassName = "pokemon-sprite-fallback",
    loading = "lazy",
    strictAppearance = false,
}) {
    const frameRef = useRef(null);
    const [activity, setActivity] = useState({ ready: false, visible: false, reducedMotion: true });
    const choices = useMemo(() => {
        const preferred = getPokemonSpriteSources({ src, pokemonId, spriteKey, shiny, candidates, strictAppearance });
        // An old Box can contain no sprite path or a now-broken custom path.
        // Keep its chosen artwork first, but recover from the catalogued,
        // verified 2D appearance of the *same Pokémon* if loading fails.
        if (strictAppearance || !(Number(pokemonId) > 0)) return preferred;
        const safe = getPokemonSpriteSources({ pokemonId, spriteKey, shiny });
        return {
            // A working custom PNG outranks a catalog GIF. Only add animated
            // alternatives when no preferred still image was supplied.
            animated: preferred.static.length ? preferred.animated : [...new Set([...preferred.animated, ...safe.animated])],
            static: [...new Set([...preferred.static, ...safe.static])],
        };
    }, [src, pokemonId, spriteKey, shiny, candidates, strictAppearance]);
    const sources = activity.reducedMotion ? choices.static : [...choices.animated, ...choices.static];
    const sourceKey = JSON.stringify([pokemonId, spriteKey, shiny, sources]);
    const imageRef = useRef(null);
    const [recovery, setRecovery] = useState({ key: "", index: 0 });
    const [unmeasuredSource, setUnmeasuredSource] = useState("");
    const sourceIndex = recovery.key === sourceKey ? recovery.index : 0;
    const source = sources[sourceIndex];
    const hasSources = Boolean(choices.animated.length || choices.static.length);
    const available = !activity.ready || Boolean(source);
    useEffect(() => hasSources ? subscribeSpriteActivity(frameRef.current, setActivity) : undefined, [hasSources, available]);

    const revision = recovery.key === sourceKey ? recovery.revision || 0 : 0;
    const failed = node => {
        if (node === imageRef.current && activity.visible) setRecovery({ key: sourceKey, index: sourceIndex + 1 });
    };
    useEffect(() => {
        if (!activity.visible || !hasSources || !sources.length) return;
        return monitorSprite(sources, sourceIndex, imageRef.current, index =>
            setRecovery(current => {
                const active = current.key === sourceKey ? current.index : 0;
                return active === sourceIndex ? { key: sourceKey, index, revision: revision + 1 } : current;
            }));
    }, [activity.visible, hasSources, sourceKey, sourceIndex, revision]);

    if (!hasSources || !available) {
        return (
            <span ref={frameRef} className={fallbackClassName} role={alt ? "img" : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true}>
                <span aria-hidden="true">◇</span>
            </span>
        );
    }

    const bounds = getPokemonSpriteFraming(source);
    const physicalHeight = getPokemonDisplayHeight({ src: source || src, pokemonId, height, spriteKey });
    const motion = !activity.ready ? "pending" : !activity.visible ? "paused" : /\.(?:gif|apng)(?:[?#].*)?$/i.test(source) ? "animated" : "static";
    const idle = motion==="static" && !activity.reducedMotion;
    const scale = framing === "scene" ? getPokemonSpriteScale(pokemonId, physicalHeight, scaleReferenceHeight) * (Number.isFinite(Number(sceneScale)) ? Math.max(.25, Math.min(4, Number(sceneScale))) : 1) : 1;
    return (
        <span
            ref={frameRef}
            className={`pokemon-sized-sprite ${className}`}
            data-pokemon-motion={idle ? "idle" : motion}
            data-pokemon-framing={framing}
            data-pokemon-crop={bounds.known && unmeasuredSource !== source ? "authored-frames" : "full-image"}
            data-pokemon-height-dm={physicalHeight ?? undefined}
            data-pokemon-scale={scale}
            style={{
                "--pokemon-scale": scale,
                "--pokemon-aspect-ratio": bounds.bodyWidth / bounds.bodyHeight,
                "--sprite-canvas-width": bounds.width,
                "--sprite-canvas-height": bounds.height,
                "--sprite-body-x": bounds.x,
                "--sprite-body-y": bounds.y,
                "--sprite-body-width": bounds.bodyWidth,
                "--sprite-body-height": bounds.bodyHeight,
            }}
        >
            <img
                key={JSON.stringify([sourceKey, sourceIndex, revision])}
                ref={imageRef}
                crossOrigin={corsFor(source)}
                src={activity.visible ? source : undefined}
                alt={alt}
                className="pokemon-sprite-image"
                style={idle ? {animation:"dex-sprite-idle 2.4s ease-in-out infinite",transformOrigin:"50% 85%"} : undefined}
                data-pokemon-motion={idle ? "idle" : motion}
                loading={activity.visible ? "eager" : loading}
                decoding="async"
                draggable={false}
                onLoad={event => {
                    if (event.currentTarget !== imageRef.current) return;
                    if (!usable(event.currentTarget)) return failed(event.currentTarget);
                    if (bounds.known && (event.currentTarget.naturalWidth !== bounds.width || event.currentTarget.naturalHeight !== bounds.height)) setUnmeasuredSource(source);
                }}
                onError={event => failed(event.currentTarget)}
            />
            {children}
        </span>
    );
});

export default PokemonSprite;
