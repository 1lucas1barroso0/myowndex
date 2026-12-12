import { integerInRange } from './math.js';

const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

// PokeAPI stores integral decimetres/hectograms. Change the displayed unit,
// never the underlying Pokémon measurement or a weight-based rule.
export const formatPokemonHeight = value => {
  const decimetres = integerInRange(value, 0, 999999, 0);
  return decimetres ? decimetres >= 10 ? `${decimal.format(decimetres / 10)} m` : `${decimal.format(decimetres * 10)} cm` : '—';
};
export const formatPokemonWeight = value => {
  const hectograms = integerInRange(value, 0, 999999, 0);
  return hectograms ? hectograms >= 10 ? `${decimal.format(hectograms / 10)} kg` : `${decimal.format(hectograms * 100)} g` : '—';
};
