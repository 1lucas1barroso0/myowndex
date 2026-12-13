# Auditoria dos cálculos — 2.3.24

Esta revisão confronta as regras do Guia com os resultados usados pela Pokédex, PC, Dados e Aventura (local e servidor). Não altera a escala do RPG nem substitui o Narrador nos efeitos guiados.

## O que foi conferido

| Cálculo | Referência e verificações |
| --- | --- |
| Atributos e HP, IV/EV/natureza, Shedinja | Fórmula inteira de `calculateStat` comparada com uma implementação independente usando divisão de inteiros grandes, níveis 1–200 e combinações de limites e valores intermediários. Conversão HP ÷ 8 e demais atributos/Poder ÷ 10, incluindo todos os empates de arredondamento no intervalo testado. |
| Disputas, estágios e velocidade | O núcleo de batalha, a iniciativa, os Dados locais, a confusão e o Poder variável usam o mesmo atributo original ajustado. Todos os estágios de −6 a +6, valores 1–1250, condições, item, habilidade, ordem e clima são verificados. Não confundir Velocidade com prioridade nem com o resultado dos dados. |
| Dados e chances | Comparam-se todas as combinações de 2d6 e 3d6 (melhores/piores dois) com as chances da ferramenta e do Guia; d100 normal, vantagem e desvantagem com chances de fronteira e intermediárias. Empates favorecem a oposição. |
| Precisão e dano | Arredondamento direcional, ausência de teste quando aplicável, supressão de No Guard, imunidade, efetividade, variação por impacto e proteção. O dano usa o Poder original e modificadores antes de converter; estágios afetam a disputa e o limite, não multiplicam diretamente o dano. |
| Poder variável | Razões inteiras de HP para Eruption, Water Spout, Dragon Energy, Hard Press, Crush Grip e Wring Out; velocidades efetivas para Gyro Ball e Electro Ball. Facade usa apenas as condições que aumentam seu Poder. Knock Off não recebe bônus de itens intrinsecamente protegidos. |
| Efeitos de HP | Razões inteiras de cura, drenagem, recuo e efeitos finais. Contagem exata dos resultados possíveis do sorteio da sobra. Wish conserva o máximo de HP de quem o usou. Proteção contra nocaute usa a faixa completa de HP Max. |
| PP e turnos | O cenário de turnos da suíte de navegador usa os PP atuais (Quick Attack e Tackle: 20; Protect: 8). Uma ação válida gasta exatamente um PP; escolher ou tentar repetir uma ação já feita não gasta outro. |
| XP e EV | A meta do próximo nível vem de uma única função usada também pelo Guia e pela progressão. Testes avaliam todos os níveis dos dois limites, as recompensas dos desafios e o orçamento de EV. |
| Captura | Fórmula d100 própria do RPG, comparada com cálculo inteiro independente em todas as taxas 0–255, Balls comuns, condições e diferentes HP máximos/atuais. |
| Formas e medidas | As contas proporcionais de HP multiplicam antes de dividir para não inventar um ponto devido a erro decimal. As medidas físicas continuam no formato natural; os resultados de jogo continuam inteiros. |

A suíte de regressão `tests/calculation-consistency.unit.test.mjs` soma-se à suíte existente de casos de regras, simulação de batalha, transformações, efeitos, progressão, testes do servidor e consistência de dados. Execute `npm test`, `npm run lint`, `npm run typecheck` e `npm run build`.

## Referência de mecânicas

- [Eruption](https://bulbapedia.bulbagarden.net/wiki/Eruption_(move))
- [Gyro Ball](https://bulbapedia.bulbagarden.net/wiki/Gyro_Ball_(move))
- [Electro Ball](https://bulbapedia.bulbagarden.net/wiki/Electro_Ball_(move))
- [Facade](https://bulbapedia.bulbagarden.net/wiki/Facade_(move))
- [Knock Off](https://bulbapedia.bulbagarden.net/wiki/Knock_Off_(move))

A escala e as regras de arredondamento, disputa, XP, proteção e captura são as do MyOwnDex; a referência dos jogos serve para conservar as diferenças entre movimentos e capacidades.

## Limite da auditoria

Testes de intervalos, fórmulas, fronteiras e casos reais não são uma prova de todas as combinações possíveis de movimentos, habilidades, formas, condições e cenas. Efeitos cuja automação ainda exige uma decisão do Narrador continuam guiados: não devem aparecer como cálculos oficiais completos. Ao criar ou modificar uma regra, atualize a explicação do Guia e acrescente casos reproduzíveis à suíte de consistência.

## Complemento — 2.4.1

- Disputas: multiplicar os inteiros do estágio antes de dividir elimina dependência de frações binárias. Tera Blast e Photon Geyser usam os atributos originais ajustados; Shell Side Arm compara as proporções por multiplicação cruzada. Os modificadores de dano seguem a categoria escolhida.
- Sacred Sword, Darkest Lariat e Chip Away ignoram os estágios de Defesa. Nas referências anteriores a Champions, ignoram também Evasão. Unaware afeta os estágios pertinentes de precisão/evasão em movimentos de dano, sem apagar os bônus independentes de Poder.
- Custos de HP: a mesma fórmula verifica a possibilidade de pagar e aplica o valor. Não se concede aumento de atributos quando o custo é impagável. Substitute ativo impede outro; a tentativa mantém o gasto de PP, sem pagar HP nem substituir a proteção existente.
- Conversion 2: a seleção de tipos válidos usa o intervalo correto da fonte aleatória.
- Referências adicionais: [Unaware](https://bulbapedia.bulbagarden.net/wiki/Unaware_(Ability)), [Sacred Sword](https://bulbapedia.bulbagarden.net/wiki/Sacred_Sword_(move)), [Darkest Lariat](https://bulbapedia.bulbagarden.net/wiki/Darkest_Lariat_(move)), [Chip Away](https://bulbapedia.bulbagarden.net/wiki/Chip_Away_(move)).

## Complemento — 2.4.3

As regras 3.3 e 7.1, seus procedimentos de mesa, a descrição de Unaware e o retorno dos cálculos expressam a mesma mecânica: em movimentos de dano, Unaware ignora os estágios ofensivos e de Precisão do atacante ao defender, e os defensivos e de Evasão do alvo ao atacar. O teste de regressão cobre aumentos e reduções, movimentos de Status e a distinção de Sacred Sword em Champions. A revisão não muda o cálculo da 2.4.2.

## Complemento — 2.4.4

Substitui a regra de disputa proporcional das versões anteriores: Aventura, Dados e testes de Pokémon usam 2d6 + atributo ajustado na escala RPG; subtraem o menor atributo dos dois lados (ou do grupo de mesma prioridade na iniciativa). Um golpe de dano com precisão numérica exige essa disputa. O d100 é reservado à precisão ajustada abaixo de 100%; movimentos sem precisão não exigem nem disputa nem d100, embora preservem bloqueios, imunidades, requisitos e variações de dano. Status não disputa atributos. Prioridade decide primeiro; só participantes da mesma prioridade rolam Velocidade. Os atributos originais continuam necessários às fórmulas próprias de movimentos de Poder variável. Leech Seed transfere a recuperação na troca pelo painel. As armadilhas de entrada comuns continuam acompanhadas pelo Narrador; o Guia especifica os danos e condições.
