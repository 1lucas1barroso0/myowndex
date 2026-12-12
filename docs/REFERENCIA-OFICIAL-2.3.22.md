# Referência de batalha atual — 12/12/2026

O catálogo foi atualizado para as revisões upstream de PokeAPI e Pokémon Showdown de dezembro de 2026, preservando o histórico e a atualização oficial de Pokémon Champions 1.3.0 (2 de dezembro). As revisões e hashes do catálogo estão em `catalog-text-provenance.json`. Pokémon Champions usa PP fixos, não os PP base que o simulador converte internamente.

- No modo automático, o jogo mais recente em que o Pokémon aprende golpes não escolhe os valores deles. A Pokédex, a ficha, o gerador e o combate usam a referência atual; a escolha explícita de um título preserva seus valores históricos.
- A tabela de referência compartilhada foi construída a partir de 883 movimentos do catálogo. Tem 844 valores fixos de PP conforme a regra documentada do Champions (inclusive registros de movimentos indisponíveis para o formato), características de contato, soco, mordida, som, corte etc., e alterações de poder, precisão, tipo, alvo e prioridade. Z-Moves/Max Moves e registros sem PP comum não recebem conversão.
- First Impression: poder 100, precisão 100%, PP 12, prioridade +2; funciona se for a primeira ação de movimento após entrar. Protect: 8 PP. Iron Head e Rock Slide: flinch 20%, Moonblast: 10% de redução de Ataque Especial. Freeze-Dry não congela e é super efetivo contra Water. Dire Claw: 30% de condição aleatória. Toxic Thread: −2 Velocidade.
- Movimentos com efeito próprio ainda não inteiramente automatizado entram no acompanhamento do Narrador: Salt Cure, Rage Fist, No Retreat e Unseen Fist contra proteção. Não são simulados como golpes comuns sem seus efeitos próprios.
- A escala de HP, dano, estágios e proteções do RPG não foi substituída pela fórmula dos jogos. O catálogo distingue descrições atuais, seleção de jogo e adaptações do Guia. Os PP acima do novo máximo são limitados no combate; PP já gastos não são restaurados pela atualização.

## Fontes
- https://www.nintendo.com/en-gb/Support/Purchases-Subscriptions/Games/How-to-Update-Pokemon-Champions-3079895.html
- https://www.serebii.net/attackdex-champions/firstimpression.shtml
- https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9mon_Champions
- https://bulbapedia.bulbagarden.net/wiki/List_of_moves_by_availability_in_Pok%C3%A9mon_Champions
- https://github.com/smogon/pokemon-showdown/tree/24c80eefdadc02bbcac1d3a3e69c9f89dad244f7/data/mods/champions
- https://github.com/PokeAPI/pokeapi/tree/5787c890a4d0650e4c624bf1d17e5e7286b4500c/data/v2/csv

A cobertura do catálogo é diferente da cobertura da automação. Efeitos que dependem de decisões, reações ou interações não reproduzidas pelo aplicativo seguem o Guia e são resolvidos com o Narrador.
