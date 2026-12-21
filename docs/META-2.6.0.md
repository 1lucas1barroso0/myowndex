# MyOwnDex 2.6.0

## Classificações

O motor escolhe um conjunto de até quatro golpes por configuração, formato e condição de equipamento. Ataque, proteção, preparação, troca e resposta ao adversário disputam as mesmas vagas. A ficha recupera o conjunto usado no formato de melhor desempenho no cenário sem item opcional.

O núcleo de batalha informa os atributos do usuário e do alvo que participam da disputa e as restrições de uma ação após a preparação. Antes de pontuar uma sequência ofensiva, o motor compara o golpe com e sem a preparação contra o mesmo elenco de referência. O ganho precisa sobreviver à conversão dos atributos para a escala do RPG. A transferência de aumentos para um parceiro é avaliada separadamente.

Cada representante contribui uma vez para o painel de adversários. A avaliação combina em partes iguais os confrontos com e sem item opcional. Pedras, cristais e itens exigidos pela forma continuam ocupando a vaga. Os quatro formatos têm pesos iguais. A menor média entre as três distribuições de adversários determina a nota. Battle Bond personalizado fica disponível para consulta no Livre com gimmicks, fora das posições e estatísticas. A habilidade nativa participa apenas com gimmicks.

Os cortes de S a E permanecem em 90, 80, 70, 54, 43 e 0. O tier usa a nota exibida. Para desempatar na classificação geral, o motor conserva oito casas decimais antes de recorrer à ordem da Pokédex. A nota estima o desempenho tático. Uma pequena diferença entre posições não prevê quem vence um confronto direto.

## Reprodução e validação

Na raiz do projeto, use Bash, Node.js 24 com npm, Python 3.10 ou superior e NumPy. Antes do cálculo, o comando consulta a auditoria de dependências de produção e as fontes externas, confere a revisão e a integridade do catálogo de itens e testa as descrições por geração. Essas verificações exigem internet apenas durante a preparação dos dados.

O motor cruza os itens permitidos em cada versão com os efeitos atuais do catálogo. Se faltar a referência de um item avaliado, a geração para. Efeitos históricos ficam disponíveis para consulta na geração correspondente. As quatro listas são calculadas em uma pasta temporária e os sete arquivos de dados só são copiados após as verificações.

```sh
bash scripts/regerar-meta.sh
```

Use `bash scripts/regerar-meta.sh --check` para comparar o resultado com a versão do repositório sem substituir os arquivos. O cálculo foi verificado com Python 3.12 e NumPy 2.3.5.

O catálogo fornece as espécies, formas, atributos e repertórios. O arquivo `scripts/parametros-meta.json` conserva os dados complementares da auditoria, incluindo estimativas dos golpes, estados intrínsecos e a habilidade de referência para a triagem. A etapa final compara as habilidades elegíveis. As posições e os tiers anteriores não entram no cálculo.

As verificações cobrem legalidade, condições de uso, planos de preparação, simetria dos confrontos, separação entre faixas, notas por formato, ordem das posições e correspondência dos textos com os golpes avaliados. O modelo usa configurações representativas e não simula todas as sequências de uma partida.

## Recordes e apresentação

Os recordes comparam os atributos base das formas elegíveis. O segundo cálculo aplica uma habilidade por vez sobre a escala da Pokédex, com HP cheio, sem preparação ou ajuda externa. Inclui efeitos de entrada e clima ou terreno criados pela própria habilidade. O aumento temporário do HP durante Dynamax não altera o HP base. As fichas de recordistas preservam as formas e os empates.

A interface mantém os sprites 2D do catálogo. Na falta de animação nativa, o componente aplica movimento de repouso enquanto a imagem está visível. A preferência de redução de movimento continua disponível.
