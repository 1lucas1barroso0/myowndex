// Forms share the rank of the registered Pokémon. Filtering changes the
// displayed cards, never the underlying classification or its population.
export function metaGalleryRows({regular, transformed, mode, kinds, matches, compare}) {
    const rows = [];
    if (!kinds.length) for (const entry of regular) {
        if (matches(entry, entry)) rows.push({entry, shown:entry});
    }
    if (mode === "with") for (const shown of transformed) {
        if ((!kinds.length || kinds.includes(shown.gimmick)) && matches(shown.entry, shown)) rows.push({entry:shown.entry,shown});
    }
    return rows.sort((a,b)=>compare(a.entry,b.entry) ||
        Number(a.shown!==a.entry)-Number(b.shown!==b.entry) ||
        a.shown.name.localeCompare(b.shown.name,"pt-BR"));
}
export const metaGalleryCounts = rows => ({
    ranked: new Set(rows.map(row=>row.entry.id)).size,
    transformed: rows.filter(row=>row.shown!==row.entry).length,
});
