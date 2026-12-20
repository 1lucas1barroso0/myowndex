# MyOwnDex 2.6.0

A classificação de cada opção conserva as quatro médias e as posições da versão anterior. As fichas comparam o resultado com a opção sem ativação ou, no caso da entrada principal, com a vizinha na tabela. A classificação por formato usa o mesmo painel decisivo da nota geral.

O exemplo de cobertura usa o formato de maior desempenho numérico no cenário sem itens comuns. Primeiro, o motor escolhe o ataque com maior contribuição média. Depois, escolhe o golpe que mais acrescenta ao conjunto. A ficha conta contra quantos adversários o segundo supera o primeiro. O indicador inclui a pressão de prioridade e a precisão. Não mede vitórias. O modelo testa linhas de apoio separadamente. A opção de combate e o formato determinam os dados apresentados.

Após reproduzir a auditoria descrita em META-2.5.7.md, execute na raiz do projeto

```sh
export OPENBLAS_NUM_THREADS=1
for g in restricted open; do
  python scripts/leituras-meta.py /tmp/meta256 "$g" "/tmp/meta256/$g-input.json"
done
python scripts/empacotar-leituras.py /tmp/meta256
node --test tests/meta-opcoes.unit.test.mjs
```

Os recordes comparam os atributos base das formas elegíveis. O segundo cálculo aplica uma habilidade por vez sobre a escala da Pokédex, com HP cheio, sem preparação ou ajuda externa. Inclui efeitos de entrada e clima ou terreno criados pela própria habilidade. O aumento temporário do HP durante Dynamax não altera o HP base. As fichas de recordistas preservam as formas e os empates.

A interface mantém os sprites 2D do catálogo. Na falta de animação nativa, o componente aplica movimento de repouso enquanto a imagem está visível. A preferência de redução de movimento continua disponível.
