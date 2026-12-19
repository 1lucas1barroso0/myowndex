# Sem Lendas — meta sem clauses (2.4.9)

## Regulamento v4

O elenco regular do campeonato mantém a edição de referência de 6 de dezembro de 2026: 955 representantes, 221 representantes inelegíveis pelas cinco categorias e linhas definidas anteriormente, 148 tipagens. A elegibilidade é idêntica nas duas modalidades. Não há banimentos individuais, proibições de golpes, habilidades, itens ou tiers por força competitiva, nem Species, Item, Sleep, Evasion, Moody, Baton Pass ou OHKO Clause. Os limites mecânicos dos jogos continuam válidos; por exemplo, os estágios vão de −6 a +6, um Pokémon tem uma habilidade ativa e quatro golpes distintos, e não é possível passar a habilidade por Baton Pass.

A configuração inicial deve ser legítima para a forma. Skill Swap, Entrainment, Receiver e demais efeitos que realmente mudam habilidades seguem suas condições, alvos, falhas e duração. Nenhuma equipe do campeonato é obrigada a usar Moody ou qualquer outra estratégia. A modalidade com gimmicks conserva o acordo de mesa de quatro permissões independentes (Mega, Z, Dynamax/Gigantamax, Tera), uma de cada por treinador, com compatibilidades do MyOwnDex explícitas. Essa coexistência entre gerações é uma adaptação de RPG, não um único formato oficial de videogame. A modalidade sem gimmicks conserva as transformações intrínsecas legítimas.

A escolha antiga de Battle Bond universal não é uma habilidade oficial das demais espécies. A v4 não a oferece como opção inicial personalizada, mesmo com gimmicks. Salas históricas v1–v3 retêm as suas regras e fichas/Boxes antigas não são reescritas. A inscrição nova informa a incompatibilidade e permite ao jogador editar a configuração. Sem Lendas não altera as regras do jogo Livre.

## Revisão das classificações

O script de auditoria anterior avalia cada um dos 955 representantes frente aos 954 demais em quatro contextos (duelo, dupla, grupo e equipe), com escalas fixas, sem usar as notas publicadas como entrada nem ajustar cotas de espécies ou tipos. Mantém tipagens, atributos, repertório, habilidades próprias, cobertura, prioridade, itens, ritmo, preparação, papéis de suporte e as configurações legais de gimmicks. Agora adiciona uma comparação tática limitada entre rotas de jogo sem clauses: sono, KO instantâneo, evasão, controle do campo, remoção e cópia de estágios, transferência de habilidades, preparação e contra-ataques, recuperação, pivôs, pressão e efeitos de equipe. A melhor rota tem mais peso; alternativas concorrentes contribuem menos e não são somadas como se todos os recursos estivessem ativos ou coubessem no mesmo moveset. A chance de permanência em campo e a disponibilidade de aliados afetam o peso. Respostas defensivas reduzem o benefício esperado da rota oponente; não garantem neutralização.

Referências para interpretação competitiva (não são importadas como tiers): [Smogon, Baton Pass em Anything Goes](https://www.smogon.com/articles/ag-baton-pass), [preparação ofensiva em AG](https://www.smogon.com/articles/setup-sweepers-ag), [Incineroar em National Dex Doubles](https://www.smogon.com/dex/sv/pokemon/incineroar/national-dex-doubles/), [Moody](https://bulbapedia.bulbagarden.net/wiki/Moody_(Ability)), [dados dos golpes e habilidades](https://github.com/smogon/pokemon-showdown/tree/master/data).

Não existe amostra de partidas do campeonato específico com todas as regras de MyOwnDex, nem se deve copiar a frequência de uso de outros formatos, que têm elencos e restrições diferentes. Os pesos são hipóteses táticas reproduzíveis, não medidas de probabilidade de vitória. O repertório é o catálogo versionado já auditado do projeto: a revisão não certifica a união integral de golpes históricos ou automação integral de todas as interações no motor. Recursos indisponíveis na versão atual de uma forma não são presumidos disponíveis juntos. Nenhum Pokémon foi promovido manualmente, inclusive os associados a times particulares.

| Tier | Sem gimmicks | Com gimmicks |
|---|---:|---:|
| S | 82 | 82 |
| A | 279 | 270 |
| B | 262 | 259 |
| C | 247 | 260 |
| D | 66 | 65 |
| E | 19 | 19 |
| Total | 955 | 955 |

262 classificações mudam sem gimmicks; 293 com gimmicks, comparadas à publicação anterior. Os 40 contrastes entre tiers adjacentes nos quatro contextos continuam acima de 0,10, com margem mínima 0,1907 sem gimmicks e 0,1911 com gimmicks. A classificação específica de cada modalidade é a mesma usada pela galeria, filtros, gráficos e fichas. Os recordes de atributos-base não mudam porque não representam força competitiva.

Reprodução com NumPy e audit_inputs.json congelado de Meta_Pokemon_Auditoria.zip:
```sh
OPENBLAS_NUM_THREADS=1 AUDIT_WORKERS=4 python scripts/revisar-tiers-sem-lendas.py src/data/sem-lendas.json /tmp/tiers.json /caminho/audit_inputs.json both
```
O resultado publicado é src/data/sem-lendas-tiers-mode.json. A revisão é verificável por comparação integral do JSON, pelo cálculo de separação e pelos testes do formato; não é uma simulação exaustiva de todas as partidas, todas as equipes ou todos os turnos possíveis.
