# Sem Lendas — Battle Bond e leitura dos tiers (2.3.17)

## Regulamento atual

- **Sem gimmicks**: apenas as habilidades oficiais disponíveis para cada representante, sem a opção universal de Battle Bond. As formas intrínsecas, itens regulares, golpes e demais regras permanecem.
- **Com gimmicks**: Battle Bond personalizada permanece disponível no lugar de uma habilidade natural. O primeiro nocaute diretamente causado, se o Pokémon sobreviver, concede um estágio de Ataque, Ataque Especial e Velocidade, uma vez por batalha. A Mega aplica a habilidade própria da forma; os estágios já obtidos permanecem até sua remoção normal. As quatro permissões independentes continuam iguais.
- Novas salas usam o regulamento 3. Inscrições, alterações da sala e a resolução do combate respeitam a modalidade. Salas gravadas nos regulamentos 1 e 2 conservam sua regra histórica, para não alterar partidas em andamento; uma sala nova é necessária para jogar o regulamento atual. Salas Sem gimmicks do regulamento 2 exibem “Regulamento anterior”.
- A equipe Mundo Perdido aprovada continua válida em Com gimmicks, incluindo o Aerodactyl de Battle Bond e a Mega, e não foi modificada.

## Auditoria

Reproduzir com os mesmos dados congelados e o script de 2.3.16 atualizado:

    OPENBLAS_NUM_THREADS=1 python scripts/revisar-tiers-sem-lendas.py src/data/sem-lendas.json /tmp/tiers.json /caminho/audit_inputs.json both

O cálculo Sem gimmicks foi refeito sem a opção universal de Battle Bond. O de Com gimmicks foi executado independentemente outra vez e reproduziu exatamente as 955 notas e tiers anteriores. O recálculo Sem gimmicks também foi repetido com as notas e tiers históricos adulterados e as rotas de gimmicks removidas: resultado idêntico ao novo cálculo normal.

| Tier | Sem gimmicks anterior | Sem gimmicks atual | Com gimmicks |
|---|---:|---:|---:|
| S | 86 | 80 | 76 |
| A | 298 | 304 | 324 |
| B | 230 | 232 | 213 |
| C | 236 | 231 | 237 |
| D | 76 | 79 | 80 |
| E | 29 | 29 | 25 |
| Total | 955 | 955 | 955 |

931 notas e 29 tiers de Sem gimmicks mudaram. 114 representantes ocupam tiers diferentes nas duas modalidades. Slaking, por exemplo, passa de S a A no modo puro por ter Truant como única habilidade natural; continua S no modo com Battle Bond. Os cortes, pesos, quatro contextos internos e limites da estimativa permanecem os documentados em SEM-LENDAS-2.3.16.md. Nenhum representante foi incluído ou excluído.

## Fichas

As habilidades oficiais aparecem separadas da habilidade personalizada, que só é exibida em Com gimmicks antes da Mega (Gigantamax conserva a habilidade). A ficha inclui Tier e modalidade, com uma leitura curta em português. As 1.910 leituras são derivadas de atributos, repertório, habilidades, tipos, objetos permitidos e formas catalogadas, com textos específicos para casos característicos e exceções. São interpretações estratégicas editoriais, não uma decomposição causal exata da nota nem garantia de vitória. Nas formas de batalha, a ficha identifica o tier do representante de origem e descreve a forma selecionada, sem inventar ranking independente para a transformação.
