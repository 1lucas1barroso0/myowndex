// Persistent, battle-only Commander links.
export const commanderEffect = (token, role) => token?.volatileEffects?.find(effect => effect.id === (role === "host" ? "commander-host" : "commander-guest"));
export const isCommanderGuest = token => Boolean(commanderEffect(token,"guest") && token?.currentHp > 0);
export const clearBrokenCommanderLinks = tokens => tokens.map(token => {
    const guest=commanderEffect(token,"guest"),host=commanderEffect(token,"host");
    if (!guest && !host) return token;
    const alive=token.currentHp>0&&!token.hidden&&!token.captured;
    const partner=guest && tokens.find(candidate=>candidate.id===guest.sourceTokenId && candidate.currentHp>0 && !candidate.hidden && !candidate.captured && candidate.side===token.side && commanderEffect(candidate,"host")?.sourceTokenId===token.id);
    if ((!guest || partner) && (!host || alive)) return token;
    return {...token,volatileEffects:token.volatileEffects.filter(effect=>!(effect.id==="commander-guest"&&!partner || effect.id==="commander-host"&&!alive))};
});
