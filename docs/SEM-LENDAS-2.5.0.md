# Sem Lendas — auditoria competitiva integral (2.5.0)

## Método
A versão 2.5.0 recalcula todos os 955 representantes em cada modalidade. A classificação usa três painéis de adversários (todos com peso positivo, com ênfase progressiva nos mais ameaçadores), e considera o painel menos favorável na média de duplas, grupos e equipes de seis. O duelo isolado é diagnóstico adicional, não substitui partidas em equipe. Cada rota usa uma habilidade, um item e até quatro movimentos compatíveis; as rotas de apoio são alternativas ao papel ofensivo, com custo de preparação, durabilidade, possibilidade de resposta e limites próprios. Vantagens de recuperação e suporte não são acumuladas repetidamente. Quando há referência competitiva convencional comparável, ela é uma segunda evidência de igual peso, não uma regra nem uma cópia de tiers: usa classes ordinais da Smogon em Singles, National Dex e Doubles, sem importar banimentos ou cláusulas, sem bônus proporcional à popularidade e sem punir ausência de dados. A referência negativa é neutralizada quando restrições de outro formato atingem uma rota de jogo relevante ou uma Mega recente não tem dados comparáveis. Mantidos os cortes absolutos S ≥ 90, A ≥ 80, B ≥ 70, C ≥ 54, D ≥ 43, E abaixo de 43. Não há cotas ou ajustes manuais por espécie.

## Correções verificáveis
- Last Respects considera desmaios aliados; Rage Fist considera golpes recebidos, sem presumir potência máxima. Prioridade, mudanças de tipos, contrajogo e custo dos golpes permanecem condicionados. Parental Bond, Contrary, Speed Boost, Sheer Force, Stamina, efeitos de clima, recuperação e Mega foram revistos. Golpes que consomem metade do HP têm custo adicional na janela de dois ataques.
- Uma rota de apoio pode substituir o papel ofensivo em equipe; o ganho fica limitado pela iniciativa estimada do próprio plano, não pela soma de todas as alternativas. O plano registra os movimentos necessários. Choice não pode pressupor duas ações diferentes seguidas; Assault Vest não habilita Status. Rest não é recuperação grátis. Sono, aprisionamento, golpes de KO e evasão têm respostas e imunidades específicas. O valor de cada Mega usa a habilidade da forma ativa na janela correspondente.
- A referência externa foi congelada em [competitive-tier-reference.json](../scripts/competitive-tier-reference.json), derivada de [Pokémon Showdown / formats-data.ts](https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/formats-data.ts), consultado em 19/12/2026. SHA-256 da cópia factual: 2a1ddd043af88a089e63dfdde78ce1db4198ecaf1f050c2801d920ae74f0b020. Classes convencionais não são sinônimos de vitória, nem são as classes Sem Lendas. As observações são comparadas em suas populações elegíveis, com midranks; LC/NFE não constituem evidência de força em torneio aberto. O melhor canal contextual (Singles ou Doubles) é referência de especialidade, combinado com a estimativa de equipe do formato. Nenhuma espécie recebe ajuste nominal.
- Regressão regularizada em cinco partições por número da Pokédex verifica se os atributos e mecanismos possuem poder explicativo também em espécies mantidas fora do treinamento de cada partição. A regressão é diagnóstico de referência convencional, não taxa de vitória nem substituta do cálculo próprio.

## Resultado
| Tier | Sem gimmicks | Com gimmicks |
|---|---:|---:|
| S | 3 | 3 |
| A | 124 | 126 |
| B | 426 | 431 |
| C | 317 | 320 |
| D | 61 | 61 |
| E | 24 | 14 |
| Total | 955 | 955 |

Mudaram de tier 387 sem gimmicks e 354 com gimmicks em relação à 2.4.11. Todos os 40 contrastes adjacentes permanecem positivos. Nas 30 comparações de equipe (dupla, grupo e equipe), cada contraste supera 0,10; o menor é 0.1769. O duelo isolado tem contraste mínimo 0.0916, abaixo de 0,10 em um caso: é diagnóstico, não permite afirmar dominância individual. A mediana da amplitude de posição nos três painéis é 25 e 22, respectivamente; logo, diferenças próximas continuam sensíveis às hipóteses, sem alegar estabilidade da ordem exata.

Referência: 349 representantes com classes de Singles, 492 National Dex e 340 Doubles (conjuntos sobrepostos). Os seis testes de regressão de referência têm erro quadrático médio fora da partição menor que a estimativa tática isolada no mesmo conjunto. Isto não demonstra acerto empírico na regra sem clauses. Métricas completas, notas tática e de referência, painéis, contexto e intervalo de posição por representante (cada linha segue o vetor de colunas indicado no JSON): [auditoria por Pokémon](SEM-LENDAS-2.5.0-auditoria.json).

## Limites
A lista é estimativa de viabilidade, não um ranking comprovado por partidas do próprio Sem Lendas. Dados convencionais refletem formatos, popularidade e decisões competitivas diferentes; são evidência auxiliar, não garantia de mérito. Os pesos, janelas de tempo, aproximação de dano, seleção de configurações e equivalência entre papéis permanecem hipóteses. Não se afirma que cada posição seja ideal, que todas as combinações históricas sejam legais, nem que o motor automatize todas as interações. Os contrastes agregados não garantem vitória individual e o intervalo de posição entre painéis não é intervalo estatístico.

## Reprodução
```sh
OPENBLAS_NUM_THREADS=1 AUDIT_WORKERS=4 AUDIT_MATRICES=/tmp/tiers python scripts/revisar-tiers-sem-lendas.py src/data/sem-lendas.json /tmp/tiers.json /caminho/audit_inputs.json both
OPENBLAS_NUM_THREADS=1 python scripts/testar-tiers-sem-lendas.py /caminho/audit_inputs.json
npm test
```

O JSON oficial de classificação do aplicativo é `src/data/sem-lendas-tiers-mode.json`. As regras de elegibilidade, compatibilidades de origem, registros e fichas não mudaram.
