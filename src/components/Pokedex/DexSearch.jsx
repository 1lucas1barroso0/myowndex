import React from "react";
import { DEX_GENERATIONS } from "../../core/dexCollection.js";
import GameIcon from "../Shared/GameIcon.jsx";

export function DexSearch({ id, value, onChange }) {
    return <label className="dex-search">
        <span className="dex-search-label">Buscar por nome, número ou intervalo</span>
        <GameIcon name="dex" /><input id={id} type="search" value={value} inputMode="search" onChange={event => onChange(event.target.value)} />
    </label>;
}

export function DexGenerations({ value, onChange }) {
    return <div className="dex-generations" role="group" aria-label="Filtrar por geração de estreia">
        <span>Geração</span>
        {DEX_GENERATIONS.map(gen => <button key={gen.id} type="button" aria-pressed={value === gen.id}
            aria-label={gen.id === "all" ? "Todas as gerações" : `Geração ${gen.label}`} onClick={() => onChange(gen.id)}>{gen.label}</button>)}
    </div>;
}
