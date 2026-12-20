import "./spriteMotion.css";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { getPokemonDisplayHeight, getPokemonSpriteScale } from "../../core/pokemonHeights.js";
import { getPokemonSpriteSources } from "../../core/pokemonSpriteSources.js";
import { getPokemonSpriteFraming } from "../../core/pokemonSpriteFraming.js";
import { subscribeSpriteActivity } from "../../core/spriteActivity.js";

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
    const sourceKey = sources.join("\n");
    const [recovery, setRecovery] = useState({ key: "", index: 0 });
    const [unmeasuredSource, setUnmeasuredSource] = useState("");
    const sourceIndex = recovery.key === sourceKey ? recovery.index : 0;
    const source = sources[sourceIndex];
    const hasSources = Boolean(choices.animated.length || choices.static.length);
    const available = !activity.ready || Boolean(source);
    useEffect(() => hasSources ? subscribeSpriteActivity(frameRef.current, setActivity) : undefined, [hasSources, available]);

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
                crossOrigin={source?.startsWith("https://raw.githubusercontent.com/") ? "anonymous" : undefined}
                src={activity.visible ? source : undefined}
                alt={alt}
                className="pokemon-sprite-image"
                style={idle ? {animation:"dex-sprite-idle 2.4s ease-in-out infinite",transformOrigin:"50% 85%"} : undefined}
                data-pokemon-motion={idle ? "idle" : motion}
                loading={activity.visible ? "eager" : loading}
                decoding="async"
                draggable={false}
                onLoad={event => {
                    if (bounds.known && (event.currentTarget.naturalWidth !== bounds.width || event.currentTarget.naturalHeight !== bounds.height)) setUnmeasuredSource(source);
                }}
                onError={() => activity.visible && setRecovery({ key: sourceKey, index: sourceIndex + 1 })}
            />
            {children}
        </span>
    );
});

export default PokemonSprite;
