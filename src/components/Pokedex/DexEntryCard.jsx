import React from "react";
import PokemonSprite from "../Shared/PokemonSprite.jsx";

export default function DexEntryCard({ number, heading, name, pokemonId, spriteKey, label, onOpen, onPreview, generation, form, action, children, className = "" }) {
    return <article className={`dex-entry ${className}`} data-generation={generation} data-form={form ? "named" : "base"}>
        <button type="button" onPointerEnter={onPreview} onFocus={onPreview} onClick={onOpen} className="game-card dex-entry-main" aria-label={label}>
            {heading ?? <span className="dex-number">No. {String(number).padStart(4, "0")}</span>}
            <span className="pokemon-card-sprite-frame"><PokemonSprite pokemonId={pokemonId} spriteKey={spriteKey} alt="" className="pixelated" /></span>
            <span className="pokemon-card-name">{name}</span>
            {children}
        </button>
        {action}
    </article>;
}
