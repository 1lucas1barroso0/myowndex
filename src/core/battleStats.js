import { RPG_SCALE_DIVISOR, convertToTTRPG } from "./mechanics.js";
import { applyDirectionalIntegerModifier, finiteNumberOrNull, integerInRange } from "./math.js";
import { ordinaryWeather } from "./exceptionalWeather.js";
import { getInitiativeTraitState } from "./traitMechanics.js";

export const stageMultiplier = stage => {
    const normalized = integerInRange(stage, -6, 6, 0);
    return normalized >= 0 ? (2 + normalized) / 2 : 2 / (2 - normalized);
};

/** Visible RPG stats are already staged, not a second set of base stats.
 * Original stats remain necessary for reference moves that compare them. */
const getStagedBattleAttribute = (token, key, ignoreStages = false) => {
    const original = finiteNumberOrNull(token?.originalStats?.[key]);
    const stage = integerInRange(token?.stages?.[key], -6, 6, 0);
    const adjustedStage = ignoreStages ? 0 : stage;
    const numerator = adjustedStage >= 0 ? 2 + adjustedStage : 2;
    const denominator = adjustedStage >= 0 ? 2 : 2 - adjustedStage;
    const stored = integerInRange(token?.stats?.[key], 0, 99999, 0) * RPG_SCALE_DIVISOR;
    const effective = original != null
        ? Math.floor(original * numerator / denominator)
        : ignoreStages
            ? Math.floor(stored * (stage >= 0 ? 2 : 2 - stage) / (stage >= 0 ? 2 + stage : 2))
            : stored;
    return Math.max(1, effective);
};

export const getBattleContestAttribute = (token, key, ignoreStages = false) =>
    integerInRange(getStagedBattleAttribute(token, key, ignoreStages), 1, 99999, 1);

/** Original adjusted Speed for reference formulas; RPG contests use its converted value.
 * Priority is deliberately not a Speed modifier. */
export const getBattleSpeed = (token, context) => {
    const traitState = getInitiativeTraitState(token, context);
    const speed = integerInRange(applyDirectionalIntegerModifier(getStagedBattleAttribute(token, "speed"), traitState.multiplier, { minimum: 1 }), 1, 99999, 1);
    return { speed, traitState };
};

// Contests use the displayed RPG scale, including the already-applied stages.
export const getBattleRpgAttribute = (token, key, ignoreStages = false, context = {}) => {
    const original = finiteNumberOrNull(token?.originalStats?.[key]);
    const types = token?.teraActive && token.teraType && token.teraType !== "stellar" ? [token.teraType] : (token?.types || []);
    const weather = ordinaryWeather(context.weather);
    const weatherFactor = (weather === "neve" && key === "defense" && types.includes("ice")) || (weather === "areia" && key === "special-defense" && types.includes("rock")) ? 1.5 : 1;
    if (weatherFactor === 1 && original == null && !ignoreStages && Number.isFinite(token?.stats?.[key])) return integerInRange(token.stats[key], 0, 99999, 0);
    const stage = ignoreStages ? 0 : integerInRange(token?.stages?.[key], -6, 6, 0);
    const base = convertToTTRPG((original ?? getBattleContestAttribute(token, key, true)) * weatherFactor);
    const scaled = convertToTTRPG((original != null ? original * stageMultiplier(stage) : getBattleContestAttribute(token, key, ignoreStages)) * weatherFactor);
    return stage > 0 && scaled <= base ? base + 1 : stage < 0 && scaled >= base ? Math.max(0, base - 1) : scaled;
};

export const getBattleRpgSpeed = (token, context) => {
    const { speed, traitState } = getBattleSpeed(token, context);
    const scaled = traitState.multiplier === 1 ? getBattleRpgAttribute(token, "speed") : convertToTTRPG(speed);
    return { speed: scaled, traitState };
};
