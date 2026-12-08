# Sem Lendas — auditoria independente dos tiers (2.3.16)

Esta revisão corrige uma dependência metodológica da 2.3.15: a classificação anterior partia de uma nota de referência que já combinava cenários com e sem gimmicks. O catálogo oficial, as regras de batalha, os 955 representantes elegíveis e suas exclusões, os cortes e a equipe Mundo Perdido não foram alterados.

## Resultados estimados

| Tier | Sem gimmicks | Com gimmicks |
|---|---:|---:|
| S | 86 | 76 |
| A | 298 | 324 |
| B | 230 | 213 |
| C | 236 | 237 |
| D | 76 | 80 |
| E | 29 | 25 |
| Total | 955 | 955 |

105 representantes mudam de tier entre modalidades. Não existe cota de Pokémon por tier, nem uma modalidade derivada da nota da outra. A nota é relativa ao ambiente competitivo da própria modalidade.

## Método reproduzível

- Cada modalidade compara cada um dos 955 representantes com os outros 954, todos com peso inicialmente igual. Não lê a nota, o tier, a posição ou a distribuição da outra modalidade nem da auditoria anterior.
- Repertórios regulares verificados contra o catálogo publicado, habilidades naturais e Battle Bond como alternativas, tipos, atributos, formas intrínsecas, itens representados, dano, imunidades, resistências, cobertura, prioridade, velocidade, utilidade, condições, preparação, suporte, alterações de tipo e efeitos selecionados.
- Duelo, dupla, grupo e equipe são contextos internos de cálculo, com contribuição igual para a nota final de cada modalidade. Não são novos formatos nem novos tiers.
- Sem gimmicks: nenhuma rota Mega, Z, Max ou Tera é avaliada.
- Com gimmicks: o estado regular é uma situação **dentro** da batalha com gimmicks, não a nota de Sem gimmicks. Considera os 18 tipos Tera e Stellar, Mega/Mega Z, Dynamax, Gigantamax, cristais de tipo e movimentos Z de status modelados; inclui estados combinados de Mega/Tera/Max e Tera/Z, com janela Max distinta do golpe Z e um único espaço de item. Os candidatos passam por triagem; os melhores de categorias distintas são comparados em cenários de recursos disponíveis/consumidos. A triagem contabilizou 439.265 configurações em cada um dos quatro contextos (1.757.060 no total).
- A média dos saldos de confronto dos quatro contextos recebe a transformação fixa nota = 70 + 48 × saldo, limitada à faixa 1–100 e arredondada a um decimal. Os cortes seguem 86/76/65/54/43. Essa escala é uma escolha de modelagem, não uma medida empírica de vitórias.

## Validação de isolamento

Executar com a entrada congelada de Meta_Pokemon_Auditoria.zip:

    OPENBLAS_NUM_THREADS=1 python scripts/revisar-tiers-sem-lendas.py src/data/sem-lendas.json /tmp/ambos.json /caminho/audit_inputs.json both

O quarto argumento aceita `without` ou `with` para gerar somente uma modalidade. Em ambos os casos, adulterar as notas, tiers e referências antigas não alterou nenhum dos 955 resultados; no teste Sem gimmicks, remover também todas as rotas de gimmicks não alterou nenhum resultado. A interface exige a modalidade explícita e não recorre à classificação histórica caso falte uma entrada.

## Limites

As duas classificações são estimativas táticas, não simulações exaustivas de partidas. A avaliação de repertório usa pressão máxima disponível por confronto e utilidade de papéis; não enumera todo conjunto de quatro golpes, naturezas, EVs, níveis, ordem de ações, alianças, terrenos, duração e combinação de todos os efeitos. Não calcula quantitativamente todos os itens e habilidades, todos os Z exclusivos, nem toda sequência legal de recursos (por exemplo, Z exclusivo seguido de Gigantamax). Battle Bond pós-nocaute, duração Max, G-Max e suporte em grupo são representados por aproximações. Não é lícito apresentar estes resultados como garantia de vitória ou comprovação de que absolutamente todas as possibilidades foram resolvidas. O modelo preserva as regras de jogo, que não são substituídas por sua estimativa.

O arquivo original `sem-lendas.json` permanece intocado como registro histórico; nenhuma nota dele é reutilizada no cálculo. As mecânicas de batalha e limitações do motor continuam documentadas em SEM-LENDAS-2.3.15.md.
