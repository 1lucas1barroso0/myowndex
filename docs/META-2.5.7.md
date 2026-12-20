# MyOwnDex 2.5.7

Cada lista separa o número de representantes da quantidade de configurações. A primeira recebe 955 representantes, a segunda 1.174. As respectivas classificações no modo Livre têm 955 e 1.174 opções sem gimmicks, 4.692 e 5.981 com gimmicks. O vínculo especial exige gimmicks, inclusive quando a habilidade vem do recrutamento. Na aba Pokémon, use Mais filtros → Opção de batalha. Vínculos personalizados exigem autorização da mesa e aparecem apenas no modo Livre com gimmicks.

Cada recurso opcional recebe uma avaliação própria. A opção sem ativação conserva as mudanças inerentes à sua habilidade. Os filtros não recalculam a classificação. A ficha usa o repertório da configuração e compara sua média com os cortes de 90, 80, 70, 54 e 43. A barra mostra a posição relativa e a letra indica a faixa daquele formato.

## Método

O cálculo agregado fornece os pesos preliminares dos adversários. Na análise condicional, cada opção enfrenta o mesmo painel da modalidade e do formato. Um representante fornece um adversário por formato. Com gimmicks, a rotação determinística usa o identificador e o índice do formato para escolher uma configuração entre as disponíveis. Cada confronto considera cenários com e sem itens comuns, com pesos iguais. O próprio representante fica fora do painel adversário. Cada representante contribui com uma média para centralizar os resultados, independentemente do número de formas.

Duelo sem reservas, duplas, grupo de três ou mais por lado e individual com seis Pokémon por lado têm pesos iguais. O último valoriza trocas e desgaste. A classificação usa a menor média entre três distribuições de adversários. As notas estimam o desempenho quando a opção está disponível. O peso de 1/6 da personalização só se aplica ao cálculo agregado preliminar.

O método seleciona configurações representativas. Não esgota todas as sequências de combate, combinações simultâneas de recursos, equipes, tipos Tera ou cristais. Os golpes das fichas ilustram usos possíveis. As estimativas dependem dos painéis, dos pesos e de aproximações para golpes sem ficha auditada.

## Reprodução

Use Python com NumPy em Linux. Extraia audit_inputs.json de Meta_Pokemon_Auditoria.zip. O gerador confere seu SHA-256. Na raiz do projeto, execute

```sh
export OPENBLAS_NUM_THREADS=1
python scripts/sincronizar-meta.py audit_inputs.json /tmp/meta256
for g in restricted open; do
  bash scripts/recalcular-meta.sh "$g" /tmp/meta256
  python scripts/opcoes-meta.py /tmp/meta256 "$g" "/tmp/meta256/$g-input.json"
  python scripts/evidencias-opcoes.py /tmp/meta256 "$g" "/tmp/meta256/$g-input.json"
done
python scripts/resumir-meta.py /tmp/meta256
python scripts/resumir-opcoes.py /tmp/meta256
node --test tests/meta-opcoes.unit.test.mjs tests/sem-lendas.unit.test.mjs tests/meta-aberto.unit.test.mjs
```

Consulte também [as regras de críticos](META-2.5.4.md) e [a organização da Pokédex](META-2.5.5.md).
