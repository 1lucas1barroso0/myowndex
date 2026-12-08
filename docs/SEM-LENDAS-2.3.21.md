# Sem Lendas — revisão das classificações após a análise de tipos

O cruzamento de tipos e tiers revelou uma concentração de Psíquicos no S que persistia entre os representantes sem evolução posterior. Não há cotas por tipo: a distribuição é um diagnóstico, não uma entrada do cálculo.

## Revisão da estimativa

- A pressão ofensiva usa uma seleção de até quatro golpes contra o elenco inteiro, reservando até dois espaços para golpes de Status com papéis distintos. Não se soma a utilidade de todo o repertório nem se soma novamente a pressão dos golpes de dano como utilidade.
- Preparações relevantes (por exemplo, Quiver Dance, Swords Dance e Shell Smash) têm um efeito esperado sobre os três atributos ofensivos/de velocidade, ponderado por resistência e oportunidade de agir. Não se assume sucesso nem se garante a ativação.
- Technician usa o poder base por acerto do catálogo versionado quando disponível; Skill Link e Loaded Dice ajustam o número esperado de acertos. A prioridade recebe peso em função da Velocidade e não é herdada pelos golpes Max.
- Supreme Overlord estima aliados já derrotados por contexto, não um bônus permanente; Emergency Exit e Wimp Out têm um custo de disponibilidade. Analytic e os terrenos de Grassy, Electric e Psychic Surge têm efeitos aproximados. A vulnerabilidade de Wonder Guard ao dano indireto tem peso adicional.
- Os itens, habilidades, transformações e movimentos considerados continuam limitados às opções elegíveis. A seleção de perfis, a estimativa de pressão, a utilidade e a representação de confrontos permanecem heurísticas (não simulações de turnos).
- Sem gimmicks e Com gimmicks são executados separadamente nos quatro contextos, com a mesma escala e cortes fixos de classificação. Os 955 representantes, quem fica de fora, regulamento, equipes salvas e regras de batalha estão preservados.

## Distribuição

| Tier | Sem anterior | Sem atual | Com anterior | Com atual |
|---|---:|---:|---:|---:|
| S | 80 | 24 | 76 | 15 |
| A | 304 | 327 | 324 | 340 |
| B | 232 | 292 | 213 | 274 |
| C | 231 | 241 | 237 | 259 |
| D | 79 | 54 | 80 | 53 |
| E | 29 | 17 | 25 | 14 |
| Total | 955 | 955 | 955 | 955 |

324 classificações mudam no modo puro e 302 no modo com gimmicks. 109 representantes têm tiers diferentes entre os modos. Entre os 50 Psíquicos sem evolução posterior, os S passam de 22 para 6 (Sem) e de 21 para 2 (Com); os Insetos não recebem uma promoção por tipo, mas têm 19/46 e 20/46 representantes sem evolução posterior em A/S. A pressão para obter S é maior na escala mantida. Casos fronteiriços não são arredondados para cima por preferência editorial.

## Reprodução e validação

```sh
OPENBLAS_NUM_THREADS=1 AUDIT_WORKERS=4 python scripts/revisar-tiers-sem-lendas.py src/data/sem-lendas.json /tmp/tiers.json /caminho/audit_inputs.json both
```

Os dados de entrada congelados são os de Meta_Pokemon_Auditoria.zip; o catálogo versionado e o patch Champions presentes no repositório fornecem o poder base adicional. AUDIT_WORKERS é opcional: seu valor padrão é 1. A execução Sem gimmicks com as notas antigas adulteradas e as rotas de gimmicks removidas produziu as mesmas 955 entradas do cálculo normal.

A avaliação não comprova vitórias, nem enumera todas as distribuições de EVs, naturezas, itens, quatro golpes, sequência de turnos ou sinergias de equipes. Os números servem como classificação comparativa para o RPG e não alteram os valores do motor de batalha. Nenhuma redistribuição manual foi feita para equilibrar a quantidade por tipo.

## Verificação da diferença competitiva entre tiers

O tier não é apenas uma faixa de notas. A auditoria verifica diretamente os confrontos estimados entre os Pokémon de cada tier e os do tier ocupado imediatamente abaixo, separadamente em duelo, dupla, grupo e equipe. A vantagem média deve ser de pelo menos 0,10 na escala de margem normalizada de −1 a +1 (aproximadamente metade de um degrau regular na escala de notas). Se não atingir esse mínimo em qualquer contexto, a geração é interrompida para revisão; não se força a ocupação de tiers nem se promove por tipo.

| Comparação | Sem: duelo / dupla / grupo / equipe | Com: duelo / dupla / grupo / equipe |
|---|---|---|
| S sobre A | 0,1948 / 0,1433 / 0,1503 / 0,1522 | 0,2027 / 0,1504 / 0,1536 / 0,1535 |
| A sobre B | 0,2795 / 0,1973 / 0,2004 / 0,2005 | 0,2656 / 0,1925 / 0,1952 / 0,1953 |
| B sobre C | 0,3056 / 0,2160 / 0,2173 / 0,2177 | 0,3081 / 0,2152 / 0,2163 / 0,2175 |
| C sobre D | 0,2948 / 0,2219 / 0,2248 / 0,2248 | 0,3009 / 0,2314 / 0,2373 / 0,2372 |
| D sobre E | 0,4431 / 0,3971 / 0,4064 / 0,4064 | 0,3545 / 0,3452 / 0,3584 / 0,3676 |

As 40 comparações passaram pelo critério; as 1.910 classificações anteriores foram reproduzidas exatamente. As margens não são porcentagens de vitórias e não implicam que qualquer Pokémon de um tier superior sempre vença um de tier inferior.
