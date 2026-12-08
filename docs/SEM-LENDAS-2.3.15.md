# Sem Lendas — revisão 2.3.15

O elenco, perfis, repertórios regulares e exclusões de 06/12/2026 continuam intactos. O Mundo Perdido serve exclusivamente como caso de aceitação.

## Tiers

| Tier | Sem gimmicks | Com gimmicks |
|---|---:|---:|
| S | 82 | 81 |
| A | 274 | 277 |
| B | 246 | 246 |
| C | 256 | 254 |
| D | 75 | 75 |
| E | 22 | 22 |
| Total | 955 | 955 |

Revisão conservadora da auditoria original **Meta_Pokemon_Auditoria.zip**, com os mesmos cortes (86, 76, 65, 54, 43). O cálculo considera duelo, equipe e recursos, com comparação dos adversários ponderada pela distância entre pontuações. Aplica correção limitada a ±2,6 à nota publicada; mantém a nota anterior quando os três cenários discordam sobre o tier. A modalidade com gimmicks combina o perfil regular e alternativas de uso individual de recursos, não uma simulação exaustiva de todas as combinações empilhadas. Battle Bond universal é uma regra de mesa, não uma previsão quantitativa nesta revisão. Portanto, são estimativas relativas, não resultados de torneios.

Para recomputar com a entrada congelada original:

    OPENBLAS_NUM_THREADS=1 python scripts/revisar-tiers-sem-lendas.py src/data/sem-lendas.json src/data/sem-lendas-tiers-mode.json /caminho/audit_inputs.json

## Implementação

Novas partidas recebem regras 2; snapshots anteriores mantêm a versão original. Cotas independentes persistem no registro da batalha. A transformação temporária Max não elimina a Mega ou Tera persistentes. A ordem de preparação para a combinação é Mega, Max e Tera; Mega não é oferecida durante a janela Max. Z e Max disputam a escolha do ataque; o motor impede Z durante Max. O PC normal mantém seu comportamento, com as permissões adicionais somente nas fichas criadas pelo Sem Lendas.

Z de status: tabela de 191 efeitos conhecidos (Pokémon Showdown, Dex gen7, efeitos de aumento de estágio, recuperação, limpeza de reduções e Curse). O motor não oferece os efeitos ainda não representados (redirecionamento, crítico e cura do substituto), nem inventa bônus de status de golpes posteriores à sétima geração. A execução de golpes que chamam outros golpes continua bloqueada como Z.

A grade mede suas colunas reais e revela duas linhas, completando as linhas após redimensionamento. O catálogo e a navegação do Guia/Pokédex não mudaram.
