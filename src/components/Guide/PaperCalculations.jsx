import { countTrainerOutcomes } from '../../core/guideMath.js';

export default function PaperCalculations() {
    return <section aria-label="Contas para jogar sem aplicativo" className="guide-paper-calculations">
        <h3>Dificuldade de um teste do Treinador</h3>
        <p>Role dois dados de seis lados e some os resultados. Normalmente a soma precisa superar a dificuldade. Dois 6 também passam com dificuldade menor que o dobro da soma.</p>
        <table><caption>Teste normal (regra 8.5)</caption><thead><tr><th scope="col">Dificuldade</th><th scope="col">Soma que passa</th><th scope="col">Chances de passar</th></tr></thead><tbody>{[5,7,9].map(value=>{
            const outcome=countTrainerOutcomes(value);
            return <tr key={value}><th scope="row">{value}</th><td>{value+1} a 12</td><td>{outcome.successes} de {outcome.total}</td></tr>;
        })}</tbody></table>
        <p>Os dois dados têm 36 combinações possíveis, todas com a mesma chance. A tabela não vale para disputas de atributos entre Pokémon nem para testes com vantagem ou desvantagem.</p>
        <p>Combine a dificuldade e o risco antes de rolar os dados. Se a tarefa for possível e não tiver risco nem custo, não precisa rolar (regra 8.8).</p>
        <h3>Quando a perda de HP não dá um número inteiro</h3>
        <p>No exemplo da regra 6.2, Pikachu tem 3 HP máximos e está envenenado. Poison tira um oitavo do HP máximo: nesse caso, 3/8 de HP.</p>
        <ol><li>Role um dado de oito lados.</li><li>Se sair 1, 2 ou 3, Pikachu perde 1 HP.</li><li>Se sair de 4 a 8, ele não perde HP dessa vez. Continua envenenado.</li></ol>
        <p>Não tem esse dado? Numere oito papéis iguais de 1 a 8, dobre, misture e tire um sem olhar. Devolva o papel antes do próximo sorteio.</p>
        <p>Para qualquer efeito de HP, aplique primeiro a parte inteira e sorteie somente a sobra, uma vez por aplicação. Não perder HP nessa vez não cura a condição nem acumula dano para depois. Use os números da ficha do Pokémon, não os do exemplo.</p>
    </section>;
}
