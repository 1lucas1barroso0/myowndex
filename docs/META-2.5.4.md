# MyOwnDex 2.5.4 | Sem Lendas e Vale-Tudo

Os dois campeonatos compartilham regras, fichas, busca, estatísticas, recordes e criação de equipes. No Vale-Tudo voltam as cinco categorias e suas linhas evolutivas. Cada modalidade compara todos os participantes de novo. Uma transformação faz parte das possibilidades da forma regular.

| Campeonato | Gimmicks | S | A | B | C | D | E | Total |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Sem Lendas | Sem | 2 | 133 | 374 | 370 | 57 | 19 | 955 |
| Sem Lendas | Com | 1 | 35 | 470 | 430 | 17 | 2 | 955 |
| Vale-Tudo | Sem | 28 | 132 | 438 | 470 | 83 | 23 | 1174 |
| Vale-Tudo | Com | 0 | 86 | 522 | 538 | 23 | 5 | 1174 |

## Como ler a classificação

O cálculo usa nível 50, IV 31, natureza neutra e nenhum EV. Compara tipos, dano, disputa, velocidade, resistência, opções de golpes, habilidades, apoio e preparação. Dá o mesmo peso ao uso com equipamento compatível e sem itens comuns, preservando os requisitos de transformação. Popularidade e tiers de outros jogos não entram na conta.

Cada formato pesa 25% — duelo, dupla, grupo e equipe de seis. A comparação exclui o próprio participante. Um cenário dá peso igual aos demais. Outros dois dão mais peso aos adversários fortes, usando exp(k × desempenho preliminar), com k igual a 4 e 8. Em cada formato, o modelo subtrai a média do cenário e converte a margem em pontos por 70 + 48 × margem. Vale a menor das três médias de quatro formatos, limitada ao intervalo de 1 a 100 e arredondada a uma casa. S começa em 90, A em 80, B em 70, C em 54 e D em 43. Os demais ficam em E. Empates seguem número da Pokédex e nome. Nenhum tier tem cota.

Na ficha, cada barra mostra a colocação em um formato. Em cada modalidade, ordenamos os resultados daquele formato usando, para cada Pokémon, o cenário que definiu sua nota. Os valores são comparados com duas casas decimais. Empates dividem a posição. A colocação geral depende da média dos desempenhos, não da média das posições. No Vale-Tudo com gimmicks, Archaludon lidera com 87,8. A diferença de 0,3 para Dialga Forma Origem é pequena e ambos ficam no A.

## Battle Bond e críticos

Só no modo Livre, com gimmicks e autorização da mesa, o treinador pode escolher Battle Bond no lugar da habilidade inicial. Um nocaute direto aumenta Ataque, Ataque Especial e Velocidade em um estágio uma vez por batalha. O modelo reserva 1/6 do peso à possibilidade excepcional de escolher o vínculo. Estima ganho efetivo de 0% em duelo, 10% em dupla, 15% em grupo e 20% em equipe para representar oportunidades após um nocaute. Esses pesos são hipóteses, sem limite obrigatório por equipe ou frequência observada.

Dois 6 na disputa dão sucesso automático salvo se a oposição atingir pelo menos o dobro do total de quem age. Crítico melhorado ou garantido exige acertar primeiro. Uma ação sem disputa dispensa os d6 e só verifica crítico especial quando aplicável, pelo d100 ou pela garantia.

## Conferência

O cálculo está em scripts/revisar-tiers-sem-lendas.py. Para cada campeonato, gere as matrizes com e sem itens comuns (AUDIT_NO_ITEMS=1), depois as variantes com vínculo (AUDIT_BOND=1 apenas com gimmicks). Combine cada par em partes iguais com AUDIT_REUSE_MATRICES e AUDIT_INTRINSIC_MATRICES. Use AUDIT_BOND_MATRICES para ponderar a variante no cálculo final. scripts/resumir-meta.py exporta os dados de cada participante. tests/meta-aberto.unit.test.mjs confere as 4.258 notas contra os componentes publicados em src/data/meta-desempenho.json.

As notas são estimativas. Os pesos, cortes e efeitos condicionais são escolhas do modelo. Ele aproxima a duração, o apoio e as janelas de transformação. Não simula cada sequência de turnos, efeito especial, terreno, parceiro, distribuição de EVs ou decisão da mesa. A ordem não prova superioridade em toda partida.
