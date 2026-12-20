// Some Pokémon resources represent a special ability rather than a separate
// appearance. Keep their IDs for existing saves and historical battle data.
export const isAbilityVariety = name => name === "greninja-battle-bond";
export const abilityVarietyFor = (varieties, ability) => ability === "battle-bond"
    ? ((varieties || []).find(v => isAbilityVariety(v.pokemon?.name))?.pokemon
      || ((varieties || []).some(v => v.pokemon?.name === "greninja") ? { name:"greninja-battle-bond", url:"https://pokeapi.co/api/v2/pokemon/10116/" } : null)) : null;
export const ordinaryVarietyFor = varieties => (varieties || []).find(v => v.is_default)?.pokemon;
export const recordVarieties = varieties => (varieties || []).filter(v => !isAbilityVariety(v.pokemon?.name));
export const abilityVarietyReference = name => isAbilityVariety(name) ? {
    name: "battle-bond",
    url: "https://pokeapi.co/api/v2/ability/battle-bond/",
    game: "Pokémon Champions",
    source: "https://champions-news.pokemon-home.com/en/page/878.html",
    description: "Disponível em recrutamento especial. A habilidade não pode ser trocada por treinamento. Após um nocaute direto, aumenta Ataque, Ataque Especial e Velocidade em um estágio, uma vez por batalha. Na referência atual, não muda a aparência.",
} : null;
