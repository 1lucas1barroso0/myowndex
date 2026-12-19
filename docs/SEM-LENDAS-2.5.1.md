# Sem Lendas — meta próprio do MyOwnDex (2.5.1)
 
## Método
 
A versão 2.5.1 estima exclusivamente o meta do RPG MyOwnDex. As regras do próprio aplicativo e seu catálogo de configurações elegíveis determinam o que pode ser usado; a Pokédex e referências oficiais identificam espécies, formas, golpes e efeitos, não a posição competitiva. Tiers, bans e popularidade de outros jogos têm peso zero. A estimativa usa nível 50, IV 31, natureza neutra e sem EVs como cenário comum. A disputa normal usa 2d6 de cada lado mais o atributo na escala do RPG, com empate comum favorável à defesa. Dois 6 de quem age vencem a disputa exceto quando o total completo da oposição é pelo menos o dobro do seu; as probabilidades e o dano crítico incluem essa regra. Ataque e Defesa influenciam a chance de vencer a disputa, não multiplicam e dividem diretamente o dano. O dano usa Poder/10, STAB, efetividade, modificadores, HP na escala de mesa, limite comum e uma aproximação da proteção contra hit kill. Os cenários incluem precisão, custos, tempo de preparação, tipos, habilidades, apoio e respostas possíveis. Há três painéis de adversários, todos os 955 com peso positivo; médias de duplas, grupos e equipes de seis, com o duelo isolado como diagnóstico. São comparados dois contextos de igual peso: sem itens comuns e com equipamento compatível, preservando em ambos os requisitos de Mega e Z na modalidade com gimmicks. Itens, parceiros e demais recursos externos não recebem nota própria: só importam pela contribuição que o Pokémon consegue realizar com eles, sem presumir recursos simultâneos incompatíveis. Cada rota usa uma habilidade, um item e até quatro golpes compatíveis. Os cortes permanecem S ≥ 90, A ≥ 80, B ≥ 70, C ≥ 54, D ≥ 43 e E abaixo de 43, sem ajuste nominal ou cota por tipo.
 
## Resultado
 
| Tier | Sem gimmicks | Com gimmicks |
|---|---:|---:|
| S | 3 | 1 |
| A | 118 | 44 |
| B | 387 | 446 |
| C | 382 | 443 |
| D | 49 | 19 |
| E | 16 | 2 |
| Total | 955 | 955 |
 
Mudanças em relação à 2.5.0: 258 representantes mudaram de tier Sem gimmicks e 311 Com gimmicks. Consulte [os indicadores individuais](SEM-LENDAS-2.5.1-auditoria.json).
 
## Limites
 
As notas são estimativas comparativas, não probabilidades de vitória nem classificação observada em partidas. A probabilidade da disputa padrão é calculada pelos dados; o restante do modelo usa aproximações de poder, efeitos condicionais, precisão, críticos adicionais, HP, duração, janelas de transformação, planos de apoio e proteção de sobrevivência. Não é o motor completo de batalha, não cobre todas as combinações de equipe, investimento em EVs, decisões do Narrador ou terreno e não demonstra que cada posição é ideal. Os pesos dos cenários e os cortes são hipóteses comuns a todos, não constantes oficiais.
 
## Reprodução
 
```sh
OPENBLAS_NUM_THREADS=1 AUDIT_WORKERS=4 AUDIT_MATRICES=/tmp/equipado python scripts/revisar-tiers-sem-lendas.py src/data/sem-lendas.json /tmp/equipado.json /caminho/audit_inputs.json both
OPENBLAS_NUM_THREADS=1 AUDIT_WORKERS=4 AUDIT_NO_ITEMS=1 AUDIT_MATRICES=/tmp/intrinseco python scripts/revisar-tiers-sem-lendas.py src/data/sem-lendas.json /tmp/intrinseco.json /caminho/audit_inputs.json both
OPENBLAS_NUM_THREADS=1 AUDIT_REUSE_MATRICES=/tmp/equipado AUDIT_INTRINSIC_MATRICES=/tmp/intrinseco AUDIT_MATRICES=/tmp/final python scripts/revisar-tiers-sem-lendas.py src/data/sem-lendas.json /tmp/final.json /caminho/audit_inputs.json both
OPENBLAS_NUM_THREADS=1 python scripts/testar-tiers-sem-lendas.py /caminho/audit_inputs.json
npm test
```
 
O elenco, a legalidade da inscrição e as regras de batalha do campeonato permanecem inalterados.
