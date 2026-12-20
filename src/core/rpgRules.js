import { requiredXpForNextLevel } from "./integerRules.js";
import { convertToTTRPG } from "./mechanics.js";
import { finiteNumberOrNull, integerInRange } from "./math.js";
import { randomChoice, roll2D6, rollD6, rollD100 } from "./random.js";

export const FUMBLE_SUGGESTIONS = Object.freeze([
    "Seu Pokémon pode perder uma boa posição ou ficar exposto até a próxima ação.",
    "O movimento pode atingir o cenário e criar um novo problema.",
    "A tentativa pode levar mais tempo ou prejudicar a posição, conforme o risco combinado antes dos dados. Não cobre PP ou itens extras depois de conhecer o resultado.",
    "O oponente pode ganhar uma posição favorável. Isso não concede uma ação extra nem refaz um resultado já resolvido.",
]);

export const getFumbleSuggestion = random =>
    randomChoice(FUMBLE_SUGGESTIONS, random) || FUMBLE_SUGGESTIONS[0];

export const EXPERIENCE_MODES = {
    rpg: {
        id: "rpg",
        label: "RPG",
        shortLabel: "RPG",
        description: "Regras dos jogos adaptadas à mesa, com espaço para soluções criativas.",
        isTTRPG: true,
        isFreeform: false,
        color: "violet"
    },
    game: {
        id: "game",
        label: "Como nos jogos",
        shortLabel: "Jogos",
        description: "Atributos originais e sugestões compatíveis com o jogo escolhido.",
        isTTRPG: false,
        isFreeform: false,
        color: "blue"
    },
    free: {
        id: "free",
        label: "Criação livre",
        shortLabel: "Livre",
        description: "Crie sem limites: movimentos, habilidades, tipos e atributos ficam à sua escolha.",
        isTTRPG: true,
        isFreeform: true,
        color: "purple"
    }
};

/** Canonical rules. Stable chapter IDs preserve existing references; number is the reading order. */
export const RPG_RULE_SECTIONS = [
    {
        "id": "rolagens",
        "number": 1,
        "title": "Dados e testes",
        "shortTitle": "Dados",
        "summary": "Quando rolar, como usar vantagem e o que os dados mostram.",
        "rules": [
            {
                "id": "1.1",
                "title": "Vamos rolar os dados",
                "plain": "Role quando o resultado for incerto e fizer diferença. Primeiro diga o que seu Pokémon tenta e o que pode acontecer.",
                "body": "Role quando houver incerteza e uma consequência relevante. Uma tarefa tranquila e possível pode acontecer sem dados; uma tentativa impossível precisa de outro plano. Antes de rolar, definam o objetivo, o atributo e quem se opõe.\n\n2d6 quer dizer dois dados de seis lados. Role os dois e some os resultados. Numa disputa entre Pokémon, cada lado soma aos dados o atributo ajustado na escala do RPG. Subtraia o menor atributo dos dois lados: 29 contra 20 vira 2d6 + 9 contra 2d6. A diferença continua a mesma, sem números negativos. Para o limite de um crítico use os totais completos, antes de tirar o atributo em comum. O MyOwnDex faz essa conta.\n\nNormalmente, quem age precisa superar a defesa; no empate, a defesa vence. Dois 6 nos dados mantidos de quem age garantem a vitória na disputa, salvo se o total completo da oposição for pelo menos o dobro do seu. O aplicativo considera atributos, nível, IVs, EVs, natureza, estágios, condições, habilidades e itens. A regra é a mesma na Aventura e nos Dados.",
                "example": "Pikachu tenta alcançar Pidgey antes que ele entre na mata. O Narrador combina uma disputa de Velocidade. Cada lado usa os dados e a Velocidade ajustada na escala do RPG; quem superar o outro alcança seu objetivo. Se empatarem sem crítico válido de Pikachu, Pidgey mantém a dianteira.",
                "steps": [
                    "Na perseguição, escolha Pikachu como quem tenta alcançar e Pidgey como quem tenta escapar. Use Velocidade para os dois.",
                    "Abra a disputa de Pokémon nos Dados. O aplicativo usa as fichas dos dois e mostra o vencedor.",
                    "Pikachu só alcança Pidgey se vencer a disputa. No empate comum, quem estava tentando impedir a ação leva a melhor; dois 6 de quem age seguem a regra 1.3. A Aventura e o Campo usam essa mesma regra."
                ],
                "auditCase": "race",
                "number": 1
            },
            {
                "id": "1.2",
                "title": "Vantagem e desvantagem",
                "plain": "Preparar-se ou receber ajuda pode facilitar uma tentativa. Um obstáculo importante pode atrapalhá-la. Combine isso antes dos dados.",
                "body": "O Narrador combina se há vantagem ou desvantagem antes de rolar.",
                "bullets": [
                    "Vantagem: role três dados de seis lados e some os dois maiores.",
                    "Desvantagem: role três dados de seis lados e some os dois menores.",
                    "Normal: role apenas dois dados. Use este modo se houver vantagem e desvantagem juntas.",
                    "Várias vantagens não dão mais dados. O mesmo vale para várias desvantagens."
                ],
                "example": "O Treinador procura pegadas de Eevee. Um mapa preparado pode dar vantagem; a chuva que apaga as marcas pode dar desvantagem. Se as duas valerem, ele rola normalmente. Acrescentar outra pessoa com o mesmo mapa não dá mais dados.",
                "steps": [
                    "Antes da busca por Eevee, o Narrador decide se a preparação do Treinador ajuda e se há algum obstáculo importante.",
                    "Escolha Vantagem quando a ajuda valer: o aplicativo rola um dado extra e fica com os melhores. Desvantagem faz o contrário.",
                    "Se houver ajuda e obstáculo que deem esses dois modos ao mesmo tempo, escolha Normal. Juntar várias ajudas não acrescenta dados sem parar."
                ],
                "number": 2
            },
            {
                "id": "1.3",
                "title": "Acertos e erros críticos",
                "plain": "Dois 6 nos dados mantidos de quem age vencem a disputa, a menos que o total do oponente seja pelo menos o dobro do seu. Um crítico válido também fortalece o dano. Uma complicação muda a situação conforme o risco combinado antes da tentativa.",
                "body": "Olhe os dois dados que ficaram no teste, mesmo quando você rolou três.",
                "bullets": [
                    "Dois 6: quem age vence a disputa mesmo se o total for menor ou igual ao da oposição. Exceção: se o total completo da oposição (dados + atributo) for igual ou superior ao dobro do total completo de quem rolou os dois 6, a disputa é perdida. Não use os totais após subtrair o atributo em comum. Precisão, imunidades e bloqueios ainda valem. Exemplo: 18 contra 30 vence com dois 6; 18 contra 36 não vence.",
                    "Dano crítico: multiplique o dano por 3 e divida por 2. Flower Trick, Wicked Blow e Surging Strikes são exemplos de crítico garantido quando causam dano; Shell Armor e Battle Armor impedem críticos, salvo quando a habilidade é ignorada. Um crítico garantido não dispensa um teste de acerto que o golpe normalmente exija. Ele pode passar do limite comum, mas ainda respeita a proteção contra hit kill.",
                    "Chance aumentada: some os estágios de crítico. Um movimento como Stone Edge, Scope Lens, Razor Claw e Super Luck dão +1 cada. Focus Energy e Lansat Berry dão +2; Dragon Cheer dá +2 a um aliado Dragon ou +1 a outro aliado. Focus Energy, Lansat e Dragon Cheer não se acumulam entre si. G-Max Chi Strike dá +1 cumulativo. Com +1, após acertar, role d100: 1 a 13 é crítico (12,5% arredondados para facilitar o dado físico). Com +2, 1 a 50 é crítico; com +3 ou mais, o crítico é garantido. Dois 6 numa disputa vencida pela regra 1.3 garantem o crítico de dano se o golpe alcançar o alvo e o crítico não estiver bloqueado. O dado extra é só para o crítico, não para acertar. Os dois 6 continuam sendo outra forma de conseguir crítico apenas quando há disputa. Se um golpe causa dano por declaração (sem precisão numérica), não role 2d6 e não invente crítico comum: use apenas o d100 se a chance estiver aumentada, ou aplique o crítico garantido depois de confirmar o dano. Movimentos sem dano não recebem multiplicador crítico. No RPG, sorteie uma vez por alvo: todos os impactos desse movimento usam o mesmo resultado. Dano fixo e nocaute direto não recebem bônus de crítico. Dire Hit e bônus Z que concedem foco seguem o mesmo +2 e não acumulam com Focus Energy; se não estiverem automatizados, registre um efeito de foco com +2 até a troca. Lucky Chant protege todo o lado contra críticos durante 5 rodadas: registre o lado e acompanhe a duração, inclusive após trocas. Se a proteção ainda não aparecer no cálculo, use o dano sem multiplicador crítico e respeite seu limite comum, sem repetir acerto nem variação. A troca comum encerra os efeitos temporários; o item e a habilidade voltam a ser considerados quando ativos.",
                    "Dois 1: o Narrador e o grupo escolhem uma complicação que combine com a cena. Um erro crítico na defesa também pode complicar a situação; ele não retira a proteção contra hit kill sozinho.",
                    "Seu Pokémon pode perder uma boa posição ou ficar exposto até a próxima ação.",
                    "O movimento pode atingir o cenário e criar um novo problema.",
                    "A tentativa pode levar mais tempo ou prejudicar a posição, conforme o risco combinado antes dos dados. Não cobre PP ou itens extras depois de conhecer o resultado.",
                    "O oponente pode ganhar uma posição favorável. Isso não concede uma ação extra nem refaz um resultado já resolvido."
                ],
                "example": "Bulbasaur tenta puxar uma corda com Vine Whip. O grupo combinou que uma falha importante pode prender as vinhas no galho errado. Se isso acontecer, será preciso soltá-las ou mudar o plano. É um improviso da aventura; Vine Whip não ganhou um efeito oficial novo.",
                "steps": [
                    "Primeiro confira se a tentativa era possível. Um ataque precisa acertar o alvo e vencer a defesa quando houver disputa, antes de aplicar o crítico aumentado ou garantido. Golpes sem disputa não ganham crítico de 2d6.",
                    "Dois 6 nos dados mantidos vencem a disputa de quem age, exceto quando a oposição tem pelo menos o dobro do total completo. O aplicativo ainda confere precisão, imunidades, bloqueios e a proteção de sobrevivência.",
                    "Os dois menores resultados podem trazer uma complicação. No improviso de Bulbasaur, o grupo pode combinar que as vinhas se prenderam no galho errado. O Narrador não transforma isso em um efeito oficial novo de Vine Whip.",
                    "Uma complicação na defesa também precisa fazer sentido. Ela não retira, por si só, a proteção de sobrevivência."
                ],
                "auditCase": "survival",
                "number": 3
            },
            {
                "id": "1.4",
                "title": "Testes de chance e efeitos extras",
                "plain": "Acertar um movimento e provocar seu efeito extra são acontecimentos diferentes. Resolva cada chance no momento certo.",
                "body": "1d100 é uma rolagem de 1 a 100. Se o resultado for igual ou menor que a chance, funciona. Com vantagem, faça duas tentativas e fique com a melhor; com desvantagem, fique com a pior. Quando a chance não cabe certinho no d100, o MyOwnDex usa um sorteio exato.\n\nUm ataque que vence a disputa ganha vantagem na precisão e nos efeitos secundários se a soma de seus dados mantidos for pelo menos 2 maior que a da defesa. Compare só os dados, sem os atributos. O aplicativo confere isso para você.",
                "example": "Pikachu usa Thunder Shock contra Eevee. Primeiro se resolve o movimento; depois, se for permitido, a chance de paralisia. Eevee pode receber o golpe e continuar sem paralisia. Um efeito que impeça paralisia continua valendo mesmo quando o ataque acerta.",
                "steps": [
                    "Pikachu escolhe Thunder Shock e Eevee é o alvo. Confira primeiro se o movimento alcançou Eevee.",
                    "A paralisia é um efeito separado: um golpe que alcançou o alvo pode não paralisá-lo. O painel registra o que aconteceu naquela tentativa.",
                    "Quando a vantagem nos dados permitir outra tentativa de precisão ou efeito, o aplicativo já faz essa verificação. Não repita o sorteio por fora para procurar um resultado melhor."
                ],
                "number": 4
            },
            {
                "id": "1.5",
                "title": "Um pouquinho mais ou menos de dano",
                "plain": "O dano de um golpe pode variar um pouco. Sorteie uma vez por impacto, respeite seus limites e mantenha o resultado registrado.",
                "body": "Calcule o dano com seus modificadores e arredonde. Depois, role um d6 para cada impacto em cada alvo: de 2 a 5, o dano fica como está; com 1, diminui um passo; com 6, aumenta um passo.\n\nO passo é o dano já calculado com os modificadores e arredondado, dividido por 10 e arredondado para baixo, com mínimo de 1. Dano 1 continua em 1. Depois aplique o limite comum de dano, salvo as exceções da regra do movimento. Esse limite pode cortar o aumento.\n\nCura, custos de HP, recuo, dano contínuo e dano fixo (inclusive Super Fang, que tira metade do HP atual) não usam essa variação. Eruption e outros movimentos cujo HP muda o Poder, não o dano fixo, usam a variação normalmente. O resultado é sorteado ao aplicar o impacto e fica registrado; consultá-lo outra vez não dá uma nova rolagem. Esta é uma adaptação do RPG.",
                "example": "Pikachu acerta Thunder Shock em Eevee. O dano dessa tentativa pode sair um pouco maior ou menor, dentro do limite permitido. Anotem o HP perdido. Consultar o registro não permite rolar de novo; uma próxima tentativa será outra ação, com seus próprios custos.",
                "steps": [
                    "Se Thunder Shock causar dano em Eevee, leia o HP que mudou e o resultado registrado. O poder do movimento continua importando.",
                    "A pequena variação já faz parte de cada impacto. Não role outro dano só porque abriu a prévia ou o Diário.",
                    "O limite de dano ainda pode reduzir o resultado. Cura, veneno, recuo, custos de HP e movimentos de dano próprio seguem suas regras, sem receber essa variação extra."
                ],
                "auditCase": "damage",
                "number": 5
            }
        ]
    },
    {
        "id": "matematica",
        "number": 2,
        "title": "Os números da ficha",
        "shortTitle": "Ficha",
        "summary": "Entenda os atributos, os valores inteiros e o crescimento dos seus parceiros.",
        "rules": [
            {
                "id": "2.1",
                "title": "As forças do seu Pokémon",
                "plain": "HP mostra quanto seu parceiro aguenta; PP mostra quantos usos restam em cada movimento. Os outros atributos expressam suas forças.",
                "body": "Nível, IVs, EVs e natureza ajudam a formar os atributos, como nos jogos. IVs são características naturais; EVs vêm do treinamento; a natureza também influencia esses valores. Você pode usar os cálculos do aplicativo ou uma ficha pronta combinada com o Narrador.\n\nHP são os pontos de vida: mostram quanto seu parceiro ainda aguenta antes de desmaiar. PP são os pontos de poder: mostram quantas vezes ele pode usar cada movimento.\n\nSepare o nível, os atributos-base da espécie e forma, os IVs, os EVs e a natureza. Atributo-base, IV e EV são valores diferentes: não use o atributo final como se fosse o atributo-base.\n\nPara cada atributo, divida seus EVs por 4 e descarte a sobra. Some esse resultado ao IV e ao dobro do atributo-base. Multiplique pelo nível, divida por 100 e descarte a sobra outra vez.\n\nPara HP, some o nível e depois 10. Shedinja é a exceção: seu HP máximo é 1. A natureza não modifica HP.\n\nPara os demais atributos, some 5. Se a natureza aumenta esse atributo, multiplique por 110 e divida por 100; se reduz, multiplique por 90 e divida por 100. Natureza neutra mantém o valor. Descarte a sobra ao final.\n\nGuarde esses atributos originais para calcular os estágios e efeitos que dependem deles. Para as disputas, converta para o RPG: HP dividido por 8, os demais por 10. Arredonde ao inteiro mais próximo; na metade exata, HP sobe e outros atributos descem. O máximo de HP nunca fica abaixo de 1.\n\nPlanejando o treinamento: IVs vão de 0 a 31; EVs podem chegar a 252 por atributo e 510 no total. A cada 4 EVs completos há uma contribuição para o cálculo do atributo; o resultado depende do nível e do arredondamento. Natureza aumenta um atributo em 10% e reduz outro em 10%, ou é neutra; não altera HP. Consulte a ficha no nível em que vai jogar, não presuma que todos estão no nível 100 ou com EVs completos.",
                "example": "Dois Pikachu estão no mesmo nível, mas tiveram treinamentos diferentes. Antes de uma corrida, comparem a Velocidade de cada ficha. Não suponham que sejam iguais por pertencerem à mesma espécie. Gastar PP de Thunder Shock também não reduz a Velocidade de nenhum deles.",
                "steps": [
                    "Abra a ficha de cada Pikachu antes de comparar a corrida. Mesmo nível não significa que os parceiros são idênticos.",
                    "Natureza, características naturais e treinamento ajudam a formar os atributos. IVs é o nome usado para as características naturais; EVs registra o treinamento.",
                    "HP mostra quanto o parceiro aguenta antes de desmaiar. Os PP pertencem a cada movimento e mostram os usos que restam."
                ],
                "number": 6
            },
            {
                "id": "2.2",
                "title": "Números menores para jogar",
                "plain": "HP é quanto seu Pokémon aguenta; Poder é a força do movimento. Subir de nível aumenta os atributos e, normalmente, o HP, mas não o Poder escrito no golpe.",
                "body": "Divida o HP original por 8. Divida os outros atributos e o poder dos movimentos por 10. Escolha o inteiro mais próximo: se ficar exatamente no meio, o HP sobe e os outros valores descem. Shedinja continua com 1 HP.\n\nHP, dano, cura, XP, EVs e Amizade não ficam quebrados. STAB é o bônus de usar um movimento do próprio tipo. Para o bônus comum, multiplique por 3 e divida por 2 antes de arredondar. A regra 6.2 explica os efeitos pequenos.\n\nA Pokédex usa os valores mais recentes dos movimentos, mesmo quando o Pokémon aprendeu o golpe em outro jogo. Escolher um jogo específico mostra os dados daquela época. Por exemplo, First Impression tem poder 100 e 12 PP na referência atual.\n\nO HP normalmente cresce com o nível, mas um movimento comum conserva seu Poder. Por isso, o mesmo golpe pode tirar uma parte maior do HP de um Pokémon de nível baixo. O nível do atacante também define o limite comum de dano por impacto (regra 3.3).\n\nA Amizade usa a escala de 0 a 255 na ficha original. No RPG, divida por 10 e arredonde para baixo: o máximo é 25.",
                "example": "Bulbasaur usa Tackle contra Eevee. Os dois usam fichas na escala do RPG, então o dano também deve seguir essa escala. Bulbasaur conserva seus tipos e Tackle continua Normal: diminuir os números não muda a identidade dos Pokémon nem dos movimentos.",
                "steps": [
                    "Na ficha de Bulbasaur, escolha o modo RPG para ver os valores na escala da mesa. O aplicativo faz a conversão.",
                    "Compare o HP atual e o máximo na mesma escala. Não misture o dano de uma ficha convertida com o HP de uma ficha dos jogos.",
                    "Bulbasaur mantém seus tipos e a identidade de seus movimentos. O número menor não dá a Tackle o tipo Grass nem cria um efeito novo.",
                    "Shedinja continua com seu HP especial. Os resultados de jogo continuam inteiros; o caso conferido mostra como a ficha de Pikachu foi produzida."
                ],
                "auditCase": "scale",
                "number": 7
            },
            {
                "id": "2.3",
                "title": "Atributos que sobem e descem",
                "plain": "Aumentar Ataque ajuda a superar a Defesa. Aumentar Defesa ajuda a impedir o dano. Nenhum dos dois multiplica ou divide diretamente o dano do golpe.",
                "body": "Essas mudanças são os estágios: vão de −6 a +6. O MyOwnDex ajusta o atributo original antes de passá-lo para a escala do RPG. Precisão e Evasão também têm estágios.\n\nAtaque e Ataque Especial tornam mais fácil vencer a disputa ofensiva correspondente. Defesa e Defesa Especial dificultam essa vitória para o adversário; se ele vencer, o dano não diminui só por causa da Defesa. Estágios ofensivos positivos também aumentam o limite de dano, quando esse atributo é usado no ataque. Body Press, por exemplo, usa a Defesa do usuário no lugar do Ataque.\n\nVelocidade ajuda a agir antes entre movimentos de mesma prioridade. Para movimentos que dependem da Velocidade (como Gyro Ball e Electro Ball), use os mesmos atributos originais ajustados por estágios, condições, itens e habilidades usados na iniciativa, sem incluir os dados nem a prioridade. Precisão e Evasão alteram a chance de o movimento alcançar o alvo, não os atributos da disputa.\n\nÀs vezes, dois estágios mostram o mesmo número pequeno. A mudança não se perdeu: outro aumento pode alcançar o próximo número. O valor nunca anda para o lado contrário ao estágio.\n\nPara calcular sem aplicativo, comece pelo atributo original. No estágio +n, multiplique por (2 + n) ÷ 2; no estágio −n, multiplique por 2 ÷ (2 + n), com n representando a quantidade de estágios. Para a disputa, divida o resultado por 10 e arredonde como na regra 2.2. Use o atributo ajustado do RPG como bônus dos dados. Se a conversão esconder um aumento ou uma redução, marque ao menos um passo na direção correta quando isso for possível.\n\nPara Precisão e Evasão, subtraia o estágio de Evasão do alvo do estágio de Precisão do usuário, entre −6 e +6. Se o resultado for positivo, multiplique a chance por (3 + n) ÷ 3; se negativo, por 3 ÷ (3 + n), com n sendo a quantidade de estágios. Aplique também os modificadores de precisão válidos. Se a chance aumentar, arredonde para cima; se diminuir, para baixo. O resultado fica entre 0 e 100%.\n\nUm estágio +1 multiplica o atributo por 3 ÷ 2; +2 dobra; −1 multiplica por 2 ÷ 3. Um estágio a menos não é perder um ponto fixo. Iron Defense aumenta a Defesa em dois estágios; Body Press usa essa Defesa para disputar contra a Defesa do alvo. Torch Song aumenta o Ataque Especial; a melhoria vale para a próxima disputa especial, não muda o Poder de Torch Song.",
                "example": "Bulbasaur usa Growl e reduz o Ataque de Pikachu. Depois, Quick Attack de Pikachu terá mais dificuldade de superar a Defesa. Se vencer a disputa, o dano não cai automaticamente por causa de Growl. Thunder Shock usa Ataque Especial, que Growl não alterou.",
                "steps": [
                    "Growl de Bulbasaur tenta diminuir o Ataque de Pikachu. Confira se o efeito foi aplicado na ficha.",
                    "Quick Attack usa o Ataque reduzido na disputa. O golpe não perde uma parte do dano só por causa de Growl. Thunder Shock usa Ataque Especial.",
                    "A marca da mudança continua guardada mesmo quando a escala pequena exibe o mesmo número. Não acrescente um bônus por fora para compensar o arredondamento."
                ],
                "number": 8
            },
            {
                "id": "2.4",
                "title": "Quando um valor chega a zero",
                "plain": "Com HP zerado, o Pokémon desmaia e precisa de cuidados. Um erro ou uma imunidade pode impedir todo o dano.",
                "body": "O HP máximo nunca fica abaixo de 1. Um dano direto que realmente acontece causa pelo menos 1 de dano. Um erro, uma imunidade ou um bloqueio pode causar 0.\n\nEfeitos pequenos também podem dar 0 naquela vez, como explica a regra 6.2. Isso não remove uma condição nem ignora uma proteção. Se uma escolha exige pagar HP, o custo continua sendo pelo menos 1.",
                "example": "Pikachu tenta Thunder Shock contra Geodude de Kanto. O tipo Ground de Geodude impede o dano elétrico; não se inventa uma perda mínima para atravessar a imunidade. Isso é diferente de um Pokémon ficar sem HP e desmaiar.",
                "steps": [
                    "Se Thunder Shock alcançar Geodude de Kanto, confira a imunidade de Ground: o golpe não causa dano.",
                    "Isso é diferente de errar a precisão. Também não há um dano mínimo que possa atravessar a imunidade.",
                    "Quando um Pokémon fica sem HP, ele desmaia e precisa de cuidados; a regra não declara sua morte. Efeitos pequenos podem passar uma vez sem tirar HP e continuar ativos."
                ],
                "auditCase": "immunity",
                "number": 9
            },
            {
                "id": "2.5",
                "title": "Ganhar XP e subir de nível",
                "plain": "Superar um desafio pode dar experiência. Recompense a contribuição, registre uma vez e guarde a XP que sobrar ao subir de nível.",
                "body": "XP quer dizer experiência: o que seu parceiro aprende na jornada. Você pode ganhar XP ao vencer, capturar, negociar, resgatar ou descobrir algo. Se tudo isso resolveu o mesmo desafio, receba a recompensa uma vez só.",
                "bullets": [
                    "Recompensa-base: 1 XP para um desafio comum, 2 para um importante e 3 para uma grande conquista. Fora de batalha, fique entre 1 e 3 XP. Repetir uma tarefa fácil e sem risco não cria outro desafio.",
                    "Depois da batalha: termine a rodada e use Encerrar batalha antes de dar XP. Trocar apenas a fase não basta. Termine também as transformações, inclusive Transform. Tera Shift é automático: fora da batalha, Terapagos pode crescer com as duas formas atualizadas juntas. Não refaça uma iniciativa em andamento para atualizar atributos.",
                    "Subir de nível: a meta é metade do próximo nível, arredondada para baixo. Ao alcançá-la, desconte a meta, suba e guarde a sobra. Se ainda tiver XP para outro nível, repita.",
                    "Vitória difícil: dobre a recompensa se um adversário tiver pelo menos o dobro do maior nível do lado vencedor. Dobre também se houver pelo menos o dobro de Pokémon participantes no lado adversário. As duas situações juntas multiplicam por 4. Use os níveis de entrada e conte quem participou, mesmo que tenha saído ou desmaiado; ficar só no banco não conta.",
                    "Vitória mais fácil: se o dobro do nível ou dos participantes favorecer o vencedor, tire 1 XP por situação, sem dar o multiplicador daquela situação. Quando houver uma vantagem de cada lado, multiplique primeiro e subtraia depois. A recompensa final fica em pelo menos 1 XP.",
                    "Recompensa do grupo: a XP recebida já é inteira. A divisão padrão é igual, com resultado arredondado para baixo; combinem outra divisão antes. Cada Pokémon que contribuiu de verdade e enfrentou o risco recebe pelo menos 1 XP. Só entrar em campo ou ficar na Box não basta.",
                    "Treinamento: cada XP recebida dá 2 EVs para distribuir. São até 252 EVs por atributo e 510 ao todo. Registrar a mesma recompensa de novo não entrega XP ou EVs outra vez. Editar a XP atual serve para corrigir a ficha."
                ],
                "example": "Eevee ajuda a encontrar uma saída depois de uma tempestade. Ao concluir o desafio, o Narrador pode conceder XP pelo que o grupo superou. Procurar pistas e chegar à saída são partes dessa mesma conquista; não viram prêmios repetidos por cada pequena etapa.",
                "steps": [
                    "Quando Eevee concluir o desafio, o Narrador escolhe a recompensa em Ganhar XP. Comum, Importante e Conquista representam a importância do que aconteceu.",
                    "Se foi uma batalha, conclua as vezes dos participantes e use Encerrar batalha antes de entregar a recompensa. Só mudar a fase não encerra o confronto.",
                    "O aplicativo considera a dificuldade da batalha, distribui a recompensa combinada e acompanha os níveis. Quem apenas entrou em campo ou ficou na Box não recebe crédito por contribuir.",
                    "Confira o nível, a XP guardada e os EVs para treinar na ficha de Eevee. Uma recompensa pode permitir mais de um crescimento; a XP que sobrar continua com ele.",
                    "Registre a mesma conquista apenas uma vez. Editar a XP para corrigir uma ficha não entrega novos EVs, e reler o registro não concede a recompensa outra vez."
                ],
                "auditCase": "xp",
                "number": 10
            }
        ]
    },
    {
        "id": "combate",
        "number": 3,
        "title": "Hora da batalha",
        "shortTitle": "Batalha",
        "summary": "Escolha sua ação, acompanhe a vez e descubra o resultado dos movimentos.",
        "rules": [
            {
                "id": "3.1",
                "title": "Quem joga primeiro?",
                "plain": "Uma rodada é uma volta completa da batalha; turno é a vez de um Pokémon. Escolham as ações antes de definir a ordem.",
                "body": "Antes de rolar a iniciativa, escolha um movimento, Trocar Pokémon, Improvisar, Tentar fugir ou Passar a vez. Escolher ainda não gasta PP. Você pode mudar até a iniciativa ser rolada.\n\nDepois disso, siga sua escolha. Se o plano ficar impossível, você pode aguardar ou seguir uma alternativa já combinada. Isso não libera outro ataque para escolher depois de ver a ordem.\n\nJet Punch e Sucker Punch têm prioridade +1. Sucker Punch só funciona se o alvo declarou um golpe que causa dano e ainda não agiu nessa rodada; escolher cura, apoio ou troca pode fazê-lo falhar. First Impression tem prioridade +2 e funciona na primeira rodada em campo na referência comum; com a referência Champions, vale a primeira ação de movimento após entrar. Prioridade não garante acerto; Psychic Terrain pode bloquear prioridade positiva contra adversários no chão. Uma troca comum tem prioridade 0 no RPG, diferente da ordem usual dos jogos.",
                "bullets": [
                    "Prioridade: movimentos de prioridade maior vêm primeiro. Protect tem +4, Quick Attack tem +1 e Tackle tem 0. Valores negativos vêm depois de 0. Aguardar, improvisar, fugir e trocar usam 0. Prioridade não aumenta a Velocidade nem dá outra ação.",
                    "Mesma prioridade: some 2d6 à Velocidade efetiva na escala do RPG. Subtraia a menor Velocidade do grupo de todas as demais. Se só houver um Pokémon nessa prioridade, não precisa rolar. Se empatar, role 1d6 entre os empatados até decidir.",
                    "Habilidades: Prankster dá +1 a movimentos da categoria Status; Gale Wings dá +1 a movimentos do tipo Flying (Voador) com HP cheio; Triage dá +3 às curas que sua regra permite. A habilidade precisa estar ativa. Você vê a prioridade antes de rolar.",
                    "Durante a rodada: a ordem fica como foi rolada. Uma mudança de Velocidade conta na próxima rodada, salvo um efeito que mude a ordem de propósito. Mudar a seleção não adianta sua vez.",
                    "Para continuar: use Próximo turno depois da ação. No último turno, Encerrar rodada aplica os efeitos finais. Então escolha de novo e role a próxima iniciativa."
                ],
                "example": "Pikachu escolhe Quick Attack e Bulbasaur escolhe Tackle. Quick Attack tem prioridade maior, então Pikachu tenta primeiro. Bulbasaur ainda terá sua vez. Depois das duas tentativas, resolvam o fim da rodada e escolham as ações da próxima. Prioridade não dá outra ação.",
                "steps": [
                    "Uma rodada é uma volta completa da batalha. Nesta cena, Pikachu terá sua vez e Bulbasaur terá a dele. A vez de cada Pokémon também é chamada de turno.",
                    "Antes dessa volta começar, escolha Quick Attack para Pikachu e Tackle para Bulbasaur. Escolher não gasta PP.",
                    "Definir a ordem organiza a fila. Quick Attack tem prioridade maior e vem antes de Tackle; se a prioridade for igual, o aplicativo considera a Velocidade.",
                    "Quando Pikachu terminar sua tentativa, use Próximo turno para chegar à vez de Bulbasaur. Quando todos terminarem, use Encerrar rodada: o aplicativo aplica os efeitos finais e prepara uma nova volta.",
                    "A ordem e as escolhas ficam firmes durante essa volta. Uma mudança de Velocidade normalmente conta na próxima; se um plano ficar impossível, aguarde ou siga uma alternativa já combinada."
                ],
                "number": 11
            },
            {
                "id": "3.2",
                "title": "O movimento acertou?",
                "plain": "Golpes de dano com precisão numérica disputam atributos. Movimentos com precisão abaixo de 100% fazem também um teste de acerto. Sem precisão numérica, declarar na vez basta.",
                "body": "Mesmo com precisão de 100%, um golpe de dano com precisão numérica pode não causar dano se perder a disputa ou for bloqueado. Um movimento que alcança o alvo, mas perde a disputa, ainda pode aplicar um efeito secundário permitido.\n\nMovimentos sem precisão numérica dispensam tanto a disputa de 2d6 quanto o d100. Declare e resolva na vez do Pokémon, respeitando imunidades, bloqueios, custos, alvos e requisitos. Se a precisão ajustada for menor que 100%, use d100: igual ou menor que a chance é acerto. Com 100%, não role d100; a disputa de 2d6 ainda vale para golpes de dano com precisão numérica. Movimentos de Status não disputam atributos: se têm 100% ou não têm precisão numérica, basta declarar na vez; se a chance ajustada for menor que 100%, role somente d100. Mesmo uma precisão de 100% pode mudar com os estágios de Precisão e Evasão.\n\nSe o ataque vencer a disputa e a soma de seus dados mantidos for pelo menos 2 maior que a da defesa, ele ganha a segunda tentativa da regra 1.4.\n\nKowtow Cleave e Swift não têm precisão numérica, então dispensam a disputa e o d100; respeitam alvo, tipos e bloqueios. No Guard garante a precisão, mas um golpe que tem precisão numérica ainda disputa atributos. Um efeito que aumenta chance de precisão não aumenta o Ataque usado nos dois dados.",
                "example": "Eevee usa Sand Attack para reduzir a Precisão de Pikachu. Quando Pikachu tentar Thunder Shock, use a chance ajustada. Se errar, a tentativa gastou sua vez e os PP devidos, mas não alcançou Eevee nem pode aplicar nele o efeito extra.",
                "steps": [
                    "Na vez de Eevee, Sand Attack pode atrapalhar a precisão de Pikachu. Depois chega a vez de Pikachu tentar Thunder Shock.",
                    "O aplicativo confere se o movimento alcançou Eevee. Uma precisão que costuma ser boa ainda pode piorar; movimentos que dispensam esse teste mantêm sua exceção.",
                    "Se Thunder Shock errar, não há impacto no alvo, mas a tentativa usou a vez e os PP. Uma imunidade de tipo é outra situação: ela não é um erro de precisão."
                ],
                "number": 12
            },
            {
                "id": "3.3",
                "title": "Usar um movimento",
                "plain": "Acertar e causar dano não são a mesma coisa. Primeiro resolva os dados e a precisão; depois descubra quanto HP o golpe tira, se houver dano.",
                "body": "Golpes físicos com precisão numérica usam Ataque contra Defesa. Golpes especiais com precisão numérica usam Ataque Especial contra Defesa Especial. Golpes sem precisão numérica causam o dano sem disputa, respeitando bloqueios e imunidades. Vencer essa disputa, inclusive com um crítico válido da regra 1.3, permite causar dano se a precisão passar e o alvo não estiver protegido ou imune. Perder a disputa impede o dano direto, mas não necessariamente um efeito secundário de um movimento que alcançou o alvo. Movimentos de Status podem fortalecer, atrapalhar ou mudar a cena. Sem precisão ou com precisão ajustada de 100%, basta declarar na vez; abaixo de 100%, role somente d100. Respeite seus alvos, imunidades e efeitos.\n\nNo RPG, aumentar o atributo não é o mesmo que aumentar o dano: Swords Dance fortalece o Ataque usado nos dados e pode elevar o limite de dano; Choice Band aumenta o dano físico calculado, mas não o resultado da disputa. Iron Defense fortalece os dados de Defesa; Assault Vest reduz o dano especial recebido, mas não aumenta a Defesa Especial na disputa. A redução de dano é aplicada antes do arredondamento, da variação e do limite. Esses efeitos também têm suas próprias restrições e exceções.\n\nRecover e Swords Dance, por exemplo, agem no próprio usuário. Eles também esperam a vez do Pokémon. Escolher um movimento ainda não aplica seu efeito.\n\nAntes de aplicar um movimento que gasta HP, confira se o Pokémon consegue pagar e continuar com pelo menos 1 HP. Belly Drum, Fillet Away e Shed Tail custam metade do HP máximo; Clangorous Soul, um terço; Substitute, um quarto. Descarte a sobra e cobre no mínimo 1 HP. Se não puder pagar, a tentativa gasta PP, mas não concede o efeito. Não se pode criar outro Substitute enquanto o primeiro está ativo. Curse de tipo Ghost pode deixar o usuário com 0 HP.\n\nPara calcular o dano de um movimento comum na mesa, comece pelo Poder do movimento: multiplique esse Poder pelos bônus de tipo próprio (STAB), efetividade e quaisquer modificadores válidos de crítico, habilidade, item, clima ou terreno; divida tudo por 10. Arredonde uma vez ao inteiro mais próximo, para baixo quando estiver exatamente no meio. Se o golpe acertou e o resultado positivo ficou menor que 1, use 1. Depois aplique a variação da regra 1.5 e o limite por impacto desta regra. Movimentos de dano fixo, nocaute direto e efeitos especiais seguem suas exceções.\n\nBody Press usa a Defesa do usuário para atacar. Foul Play usa o Ataque do alvo. Tera Blast terastalizado compara os dois atributos ofensivos originais já ajustados pelos estágios, sem usar os valores arredondados da ficha. O tipo de dano escolhido também determina quais itens e habilidades modificam o dano. Sacred Sword, Darkest Lariat e Chip Away ignoram os estágios de Defesa do alvo; nas referências anteriores a Champions, também ignoram os de Evasão. Em Champions, Sacred Sword e Darkest Lariat não ignoram Evasão. Unaware ignora os estágios pertinentes da disputa, de Precisão e de Evasão em movimentos de dano, conforme a regra 7.1; não ignora os bônus de Poder de Stored Power ou Power Trip.\n\nAlguns golpes alteram o próprio Poder: Hex dobra o Poder contra um alvo com condição, não pela diferença de atributos. Knock Off aumenta o Poder se o alvo segura um item que pode perder. Sticky Hold ou Substitute podem impedir a remoção sem perder esse bônus; um cristal Z ou a Mega Stone compatível com o alvo não dão o bônus. O movimento pode remover um item quando alcança o alvo, mesmo se a disputa não tirar HP. Lunge reduz o Ataque do alvo; Skitter Smack reduz o Ataque Especial. Essas reduções podem funcionar se o movimento alcançar o alvo, mesmo sem dano direto, desde que o efeito seja permitido. Um bloqueio total é diferente de perder a disputa: Protect pode impedir o dano e o efeito aplicado ao alvo.\n\nProtect e movimentos semelhantes: a proteção dura até o fim da rodada e bloqueia as ações direcionadas que ela permite bloquear. Não cura HP, não impede os efeitos finais de Burn, Poison ou Leech Seed, e não substitui as condições de imunidade. Protect, Detect e Max Guard têm teste automático de repetição: se ainda houver ação depois da dele, o primeiro funciona sem sorteio; agir por último faz a proteção falhar. Após um sucesso consecutivo, a chance passa a 1 em 3, depois 1 em 9, até 1 em 729. Uma falha ou outra ação interrompe a sequência. Endure, Wide Guard, Quick Guard e proteções com reação própria precisam de acompanhamento do Narrador; não trate seus efeitos como Protect comum. Usar Protect não dá outra ação. A exceção de Z-Moves contra proteção está na regra 7.3.",
                "bullets": [
                    "Para causar dano, o atacante precisa vencer a disputa quando exigida. Empate ou resultado menor impedem o dano, salvo dois 6 válidos pela regra 1.3. Se o movimento acertou, um efeito secundário ainda pode funcionar.",
                    "Aplique cada efeito em quem a descrição manda: o usuário, o Pokémon escolhido, um grupo ou o campo.",
                    "O jogo combina poder, STAB, tipos e outros bônus antes de arredondar uma vez. Depois vêm a pequena variação da regra 1.5 e o limite comum.",
                    "O limite comum por impacto é o nível do atacante. Multiplique esse limite pela efetividade se for maior que 1 e pelo multiplicador de estágios ofensivos se for maior que 1; arredonde o limite final para cima. Resistência diminui o dano, mas não aumenta o limite. Críticos e movimentos com regras próprias seguem suas exceções."
                ],
                "example": "Scyther usa Swords Dance em si mesmo. Ele gasta sua ação e os PP para fortalecer o próprio Ataque; não precisa vencer a Defesa de Eevee. Numa ação posterior, um movimento físico poderá aproveitar esse aumento. Swords Dance não causa também um ataque gratuito.",
                "steps": [
                    "Espere a vez de Scyther e escolha Swords Dance. O alvo do efeito é o próprio Scyther.",
                    "Confira o aumento de Ataque na ficha. Swords Dance não causa dano nem exige vencer a Defesa do adversário.",
                    "Mais tarde, Quick Attack de Scyther pode aproveitar esse Ataque fortalecido. Um movimento especial usaria Ataque Especial em vez dele.",
                    "Para um ataque que causa dano, o painel confere o atributo correto, a defesa, a precisão, os tipos e o limite. Compare a disputa com a precisão: um movimento que alcançou o alvo pode aplicar um efeito secundário permitido mesmo sem tirar HP. O dano, quando ocorre, é calculado separadamente."
                ],
                "number": 13
            },
            {
                "id": "3.4",
                "title": "Aguentar um golpe decisivo",
                "plain": "Com HP cheio e a proteção disponível, um Pokémon pode resistir a um golpe decisivo e continuar com 1 HP. Confira as exceções.",
                "body": "Esta é a Proteção contra hit kill do MyOwnDex, uma adaptação para o RPG. Ela pode ajudar uma vez por Pokémon em cada batalha. Ela precisa estar disponível quando a ação começa, com o HP cheio.\n\nSome o dano direto dos impactos do mesmo movimento que realmente chegaram ao Pokémon, depois da precisão, dos bloqueios e do limite de dano. Se esse total o derrubaria, mas for menor que três vezes seu HP máximo, ele termina o dano direto da ação com 1 HP. Os outros impactos dessa mesma ação não tiram esse último HP. A proteção fica usada.\n\nShedinja não tem esta proteção geral. Movimentos de nocaute direto e dano total de pelo menos três vezes o HP máximo seguem suas exceções. Um crítico sozinho não remove a proteção.\n\nOutras ações, efeitos de contato e dano contínuo são contados à parte. Sturdy, Focus Sash e a reserva de sobrevivência seguem suas próprias regras; usar a proteção geral não consome Focus Sash no mesmo movimento. Curar, trocar ou mudar de fase não renova a proteção. Tirar o próprio HP encerra essa proteção na batalha.\n\nHP cheio não é o mesmo que proteção disponível. Um dano de entrada, queimadura ou veneno pode deixar o Pokémon abaixo do máximo e, por isso, ele não terá a proteção geral no começo do próximo golpe. Voltar ao HP cheio pode satisfazer a condição novamente se a proteção ainda não foi usada nem desativada. Gastar o próprio HP (por exemplo com Substitute ou recuo) desativa essa proteção pelo restante da batalha. Focus Sash e Sturdy têm regras próprias e não são a proteção geral.\n\nGuillotine, Fissure, Horn Drill e Sheer Cold são movimentos de nocaute direto: quando o cálculo comum do RPG vence a disputa, passa na precisão e não encontra imunidade ou bloqueio, tenta retirar o HP restante, sem o limite comum de dano nem a proteção geral. O nocaute não é automático ao selecionar o movimento. O painel ainda usa a precisão informada do movimento e o teste genérico; não verifica todas as regras próprias de nível e Sturdy. Na referência dos jogos, um alvo de nível maior não pode ser atingido por esses golpes, e Sturdy impede o nocaute direto mesmo sem HP cheio. Confira essas exceções com o Narrador antes de resolver, sem repetir a tentativa ou conceder dano grátis.",
                "example": "Eevee usa Tackle em Pikachu. Neste RPG, Pikachu pode terminar o dano direto da ação com 1 HP se começou com HP cheio e cumpriu os limites da proteção. Marquem o uso. Outro golpe ou o veneno ainda pode derrubá-lo; curar ou trocar não devolve essa chance.",
                "steps": [
                    "Pikachu precisa estar com HP cheio quando a ação de Eevee começa e ainda não ter usado essa proteção na batalha.",
                    "Se o dano direto do movimento o derrubaria e estiver dentro dos limites da proteção, Pikachu termina essa ação com o último HP. Os outros impactos do mesmo movimento não tiram esse último ponto.",
                    "A proteção geral é uma adaptação do RPG. Shedinja não a recebe; nocaute direto e um golpe forte o bastante para atravessá-la mantêm suas exceções.",
                    "Veneno, contato e outras ações são acontecimentos separados. Sturdy, Focus Sash e a reserva de sobrevivência têm regras próprias. Curar, trocar ou mudar de fase não devolve a proteção; tirar o próprio HP a encerra nessa batalha.",
                    "Veja o caso conferido: ele mostra Eevee usando Tackle e a ficha de Pikachu antes e depois, em vez de supor um dano sem origem."
                ],
                "auditCase": "survival",
                "number": 14
            },
            {
                "id": "3.5",
                "title": "Movimentos com vários impactos",
                "plain": "Alguns movimentos atingem mais de uma vez. Use a sequência própria do movimento, sem repetir a ação nem o gasto inicial de PP.",
                "body": "Tipos, STAB, imunidades, condições, recuo e drenagem seguem suas regras, com as adaptações deste Guia. Escolher outro jogo para consultar movimentos não muda as regras do RPG.",
                "bullets": [
                    "Movimentos comuns de 2 a 5 acertos: o RPG usa 35% para 2, 35% para 3, 15% para 4 e 15% para 5.",
                    "Skill Link: garante o máximo de acertos. Loaded Dice: dá 4 ou 5, com a mesma chance para cada resultado.",
                    "Contagens fixas e movimentos especiais: siga a descrição própria. Quando a sequência exige precisão, poder ou reações diferentes entre impactos, o painel avisa que o Narrador precisa acompanhá-la.",
                    "Sequência acompanhada pelo Narrador: o cálculo automático para antes de gastar recursos. Resolva e registre PP, dano, proteção e ação uma vez só."
                ],
                "example": "Em Scarlet/Violet, Combusken pode aprender Double Kick ao evoluir de Torchic. Ao usar o movimento em Geodude de Kanto, resolve dois chutes conforme sua descrição. Não sorteia uma quantidade qualquer de impactos nem ganha uma nova vez para cada chute.",
                "steps": [
                    "Combusken aprendeu Double Kick ao evoluir de Torchic no jogo de referência indicado. Escolha esse movimento e Geodude como alvo.",
                    "Double Kick prevê dois chutes. O aplicativo não troca essa descrição pelo sorteio de movimentos com quantidade variável de impactos.",
                    "Skill Link e Loaded Dice só mudam as sequências que suas próprias regras permitem. Cada impacto respeita o alvo, as proteções e a possibilidade de o alvo já ter desmaiado.",
                    "Se o painel pedir acompanhamento do Narrador por causa de uma sequência especial, pare o cálculo automático antes de gastar recursos. Resolva e registre ação, PP e consequências sem repetir o gasto."
                ],
                "number": 15
            },
            {
                "id": "3.6",
                "title": "Onde seu Pokémon está?",
                "plain": "Posição, alcance e obstáculos importam. Descreva o caminho antes de decidir se seu Pokémon consegue chegar ou atingir o alvo.",
                "body": "Use três distâncias simples: Perto, Longe e Muito Longe. Não precisa contar quadradinhos. Considere alcance, obstáculos, área e Velocidade.\n\nArrastar o desenho de um Pokémon só organiza o campo. Isso não dá deslocamento grátis, alcance maior ou outra ação. Traga o parceiro escolhido para o campo; os demais ficam no banco. Uma troca preserva HP, PP, condições, itens gastos e a proteção já usada ou perdida.",
                "example": "Pikachu quer atravessar um rio. O grupo observa a correnteza, as margens e as opções de passagem. Mover uma miniatura ou arrastar seu desenho não realiza a travessia. Se houver perigo, combinem ação, teste e consequência antes de mudar a posição de Pikachu.",
                "steps": [
                    "Pikachu quer chegar à outra margem. Primeiro observem o rio, a distância, os obstáculos e o que ele consegue fazer.",
                    "O grupo usa Perto, Longe e Muito Longe para acompanhar o espaço. Uma travessia sob perigo pode exigir a ação e um teste combinado antes dos dados.",
                    "Arrastar o desenho só organiza o campo. Não atravessa o rio, não aumenta o alcance e não oferece outra ação.",
                    "Os parceiros que não entraram ficam no banco. Trocar não apaga ferimentos, condições, PP gastos ou a proteção já usada."
                ],
                "number": 16
            },
            {
                "id": "3.7",
                "title": "Sua vez de agir",
                "plain": "Cada Pokémon tem uma ação principal na sua vez. Uma tentativa válida usa essa ação mesmo quando falha.",
                "body": "Na batalha, procure Agora para saber de quem é a vez. A defesa normal já faz parte da disputa e não custa outra ação.",
                "bullets": [
                    "Ação principal: use um movimento, faça um improviso importante ou troque de Pokémon. Prioridade só define a vez. No Campo dos Dados, Treino livre permite praticar; Definir a ordem começa uma batalha. Encerrar rodada não devolve o treino livre nem permite atacar antes da próxima iniciativa.",
                    "Tentativa válida: gasta a ação mesmo que o movimento erre, seja bloqueado ou uma condição impeça agir. Se a condição impedir a ação, não gaste PP. Uma escolha inválida, como um movimento sem PP, pode ser corrigida antes da tentativa e não gasta a ação.",
                    "Troca por escolha: declare Trocar Pokémon antes da iniciativa. Quem sai usa sua ação; quem entra ocupa esse lugar e não ganha outra ação nessa rodada. Substituir um parceiro desmaiado não gasta a ação da rodada seguinte. Os recursos de cada Pokémon continuam com ele.",
                    "Deslocamento: mover-se na mesma faixa pode acompanhar a ação. Atravessar uma faixa sob oposição ou conquistar uma posição importante pode exigir a ação e um teste. Combine isso antes de rolar.",
                    "Reação: só acontece quando um movimento, habilidade, item ou situação permite. Ela não dá uma nova ação por conta própria.",
                    "Aguardar, improvisar, fugir e trocar: usam prioridade 0. Aguardar passa a vez sem outro efeito. Para improvisar, combine objetivo e risco antes da iniciativa e anote o plano. Nenhuma dessas opções guarda um ataque para escolher depois. Se uma regra der outra ação ou mudar a ordem, o Narrador registra a exceção no Diário."
                ],
                "example": "Eevee tenta Tackle em Pikachu e erra. A tentativa termina, os PP devidos ficam gastos e a fila segue. Eevee não escolhe Sand Attack para substituir o erro. Se a escolha era inválida antes da tentativa, como um golpe sem PP, corrijam-na sem cobrar uma ação inexistente.",
                "steps": [
                    "Procure Agora na fila da batalha para saber se é a vez de Pikachu. A defesa comum já faz parte da disputa, sem cobrar outra ação de quem se defende.",
                    "Pikachu pode tentar o movimento escolhido, trocar, improvisar, fugir ou aguardar conforme sua declaração. Se atacar e errar, sua vez foi usada.",
                    "Se uma condição impedir o movimento, a vez termina, mas os PP daquele movimento não são gastos. Se a escolha nem era válida, como um golpe sem PP, corrija antes da tentativa.",
                    "Ao trocar Pikachu por Bulbasaur, a troca ocupa a vez de Pikachu. Bulbasaur não ganha um ataque extra nessa mesma volta. Substituir um parceiro desmaiado não gasta a ação da rodada seguinte.",
                    "Próximo turno leva ao próximo Pokémon. Encerrar rodada fecha a volta depois que todos terminarem; não devolve treino livre nem permite um ataque antes da próxima iniciativa."
                ],
                "number": 17
            },
            {
                "id": "3.8",
                "title": "Encerrar a batalha e continuar",
                "plain": "Quando o confronto terminar, conclua a rodada e registre suas consequências. Encerrar uma batalha não é recuperar todos os recursos.",
                "body": "Depois de todos concluírem suas vezes, aplique os efeitos de fim de rodada e encerre o confronto. Termine transformações e cópias temporárias, remova estágios e efeitos temporários e preserve os acontecimentos da aventura.\n\nHP, PP, condições persistentes, itens consumidos e proteções gastas continuam registrados. Encerre a batalha antes de conceder XP, descansar ou atualizar o crescimento dos parceiros. Mudar apenas a fase da cena não realiza esse encerramento.\n\nUma nova batalha começa quando há um novo confronto de verdade. Ela renova somente os recursos de uso por batalha; não cura HP, recupera PP, devolve itens nem permite repetir a recompensa do desafio anterior.",
                "example": "Pikachu e Eevee param de lutar quando o resgate termina. O grupo conclui a rodada e registra o resultado. Pikachu continua ferido e com os PP que gastou. Agora podem receber a recompensa e procurar cuidados. Uma pausa na narração não reinicia o mesmo confronto para devolver a proteção.",
                "steps": [
                    "Depois de concluir a rodada, use Encerrar batalha. Confira HP, PP, condição, itens e transformações de cada parceiro.",
                    "Registre o resultado do desafio e conceda a recompensa uma vez. Se houver segurança e tempo, siga as regras de descanso.",
                    "Use Nova batalha para outro confronto real; não para curar, recuperar itens ou reiniciar a proteção durante o mesmo desafio."
                ],
                "number": 18
            }
        ]
    },
    {
        "id": "treinador",
        "number": 4,
        "title": "Seu Treinador na jornada",
        "shortTitle": "Treinador",
        "summary": "Capturar, usar itens, cuidar da equipe e preparar a próxima aventura.",
        "rules": [
            {
                "id": "4.1",
                "title": "O Treinador também participa",
                "plain": "O Treinador também ajuda durante a batalha. Sua intervenção tem uma oportunidade própria e não substitui a ação do parceiro.",
                "body": "Cada Treinador tem uma intervenção por rodada em batalha. Use-a no começo do turno de um Pokémon sob seu controle, antes de verificar condições e fazer a ação. Se você controla vários parceiros, escolha uma dessas oportunidades: continua sendo uma intervenção.\n\nA intervenção é gasta mesmo se a tentativa falhar. Ela não interrompe uma rolagem ou um dano já resolvido para desfazer o resultado. Aliados e oponentes seguem o mesmo momento. Fora da batalha, considere o tempo e o risco da cena.",
                "example": "No começo da vez de Pikachu, seu Treinador usa uma Potion nele. Anotem o item e a intervenção gastos e a cura permitida. Depois, Pikachu verifica sua condição e tenta a ação escolhida. O Treinador não pode usar outra intervenção com outro parceiro na mesma rodada.",
                "steps": [
                    "No começo da vez de Pikachu, antes de verificar sua condição ou seu movimento, o Treinador pode usar sua intervenção.",
                    "Se usar um item na mesa, o Narrador conduz o efeito e anota o gasto. Em Item do Treinador, escolha Pikachu, informe Potion e registre a intervenção. A marcação usa a oportunidade do Treinador; não aplica cura nem retira a Potion automaticamente.",
                    "Pikachu conserva a própria ação, se puder agir. O Treinador não ganha outra intervenção por controlar mais parceiros e não recupera a oportunidade se a tentativa falhar.",
                    "Não volte a uma rolagem já encerrada para usar um item e desfazer o resultado. Fora de batalha, combinem o tempo e o risco da cena."
                ],
                "number": 19
            },
            {
                "id": "4.2",
                "title": "Vamos capturar um Pokémon!",
                "plain": "Uma captura começa com um Pokémon selvagem que possa ser capturado e uma Ball disponível. Falhar também gasta a Ball.",
                "body": "A captura comum precisa de um Pokémon selvagem, consciente e que possa ser capturado naquela cena. Em batalha, a tentativa usa uma Poké Ball e a intervenção do Treinador, mesmo se falhar. Ela não usa a ação do Pokémon.\n\nQuando um confronto terminar, conclua a rodada e use Encerrar batalha. Isso encerra transformações e efeitos temporários, mas não cura HP nem devolve PP, itens, proteção ou usos de técnicas. Só mudar a fase não encerra o confronto. Nova batalha começa outro.",
                "bullets": [
                    "Chance de captura: o MyOwnDex usa a taxa da espécie, o HP, a condição e a Ball. A conta é 100 × taxa da espécie ÷ 255 × (3 × HP máximo − 2 × HP atual) ÷ (3 × HP máximo) × bônus da Ball × bônus da condição. Arredonde só o resultado final para baixo. Taxa positiva dá de 1% a 100%; taxa 0 não permite captura comum.",
                    "Poké Balls: Poké Ball, Premier, Luxury e Heal usam bônus 1. Great multiplica por 3 e divide por 2. Ultra dobra. Balls especiais seguem sua própria descrição.",
                    "Condições: sono e congelamento multiplicam por 5 e dividem por 2. Queimadura, paralisia e veneno multiplicam por 3 e dividem por 2.",
                    "Resultado: no d100, igual ou menor que a chance é captura. A taxa vem da Pokédex; HP e condição vêm da cena. A vantagem de um ataque não passa para a captura. Master Ball dispensa o teste, mas não captura o parceiro de outro Treinador.",
                    "Bolsa e PC: anote suas Balls na bolsa. O aplicativo retira uma e registra resultado e intervenção juntos. Repetir o mesmo registro não gasta outra Ball. Depois da captura, guarde seu novo parceiro no PC.",
                    "Formas Max: termine Dynamax, Gigantamax ou Eternamax antes da captura. Para uma captura depois de uma raid, o grupo precisa combinar esse formato antes."
                ],
                "example": "O Treinador tenta capturar um Pidgey selvagem e consciente com uma Poké Ball. Confiram HP, condição, taxa da espécie e Ball; então resolvam a chance. Em batalha, isso usa a intervenção do Treinador. Se Pidgey escapar, a Ball continua gasta e a ação do parceiro permanece disponível.",
                "steps": [
                    "Pidgey precisa ser selvagem, ainda não ter desmaiado e poder ser capturado naquela cena. A captura comum não toma o parceiro de outro Treinador.",
                    "No início da vez de Eevee, antes de seu movimento, abra Captura. Escolha quem está ajudando, o Pidgey selvagem e a Poké Ball que está na bolsa.",
                    "O assistente consulta a espécie e considera o HP perdido, a condição e a Ball. A chance e o resultado vêm dessa situação; a vantagem de um ataque anterior não passa para a captura.",
                    "Lançar a Ball usa a intervenção do Treinador e gasta a Ball mesmo se Pidgey escapar. Reler o registro não gasta outra. Eevee ainda conserva a própria ação.",
                    "Encerre uma forma Max antes de uma captura comum. Uma captura depois de raid precisa seguir o formato combinado. Depois de conseguir, registre o novo parceiro no PC."
                ],
                "auditCase": "capture",
                "number": 20
            },
            {
                "id": "4.3",
                "title": "Hora de descansar",
                "plain": "Descansar exige tempo e segurança. Cada tipo de descanso recupera apenas o que sua regra permite.",
                "body": "HP, PP, condições e itens gastos acompanham seus Pokémon. Encerrar uma sessão não restaura esses recursos. Trocar de cena, de parceiro ou de fase também não os recupera.",
                "bullets": [
                    "Descanso curto: são dez minutos em segurança. Um Pokémon consciente recupera um quarto do HP máximo, arredondado para baixo, com mínimo de 1 e sem passar do máximo. Pode fazer isso uma vez entre descansos completos. Não recupera PP, não cura condições e não renova proteção. O uso fica registrado mesmo que você troque de fase ou de Pokémon.",
                    "Descanso completo: são oito horas em segurança ou atendimento completo num Centro Pokémon. Recupera HP e PP, trata condições comuns e permite outro descanso curto. Não devolve itens consumidos, dinheiro, Balls, Amizade ou a proteção da mesma batalha.",
                    "Antes do descanso: conclua a rodada e use Encerrar batalha. Mudar só a fase não basta. Termine as transformações, inclusive Transform, e as cópias temporárias de movimentos. Ferimentos da história precisam dos cuidados que o grupo combinou."
                ],
                "example": "Depois do confronto, o grupo encontra um abrigo seguro para Eevee. Um descanso curto pode recuperar parte do HP se ele estiver consciente e ainda puder usá-lo. Não recupera PP nem cura veneno. Para cuidados completos, procurem um Centro Pokémon ou um descanso completo seguro.",
                "steps": [
                    "Termine as vezes dos Pokémon e use Encerrar batalha. Depois, confirme com o Narrador que Eevee encontrou um lugar seguro para descansar.",
                    "Uma pausa curta dura dez minutos e ajuda um Pokémon que ainda não desmaiou a recuperar parte do HP. Ela não devolve PP, não cura a condição e não pode ser repetida até outro descanso completo.",
                    "Um descanso completo dura oito horas em segurança; atendimento completo num Centro Pokémon também serve. Ele recupera HP e PP e trata condições comuns.",
                    "Antes de descansar, termine transformações e cópias temporárias. Itens consumidos, dinheiro, Balls, Amizade e proteção gasta não voltam só porque o grupo descansou. Ferimentos da história precisam dos cuidados combinados."
                ],
                "auditCase": "rest",
                "number": 21
            },
            {
                "id": "4.4",
                "title": "Itens e Pokédólares",
                "plain": "Itens e Pokédólares pertencem à sua jornada. Registre o que entrou, o que saiu e o que foi consumido.",
                "body": "Use a bolsa para acompanhar itens e Pokédólares. Um item consumido só volta se uma regra permitir recuperá-lo ou se você conseguir uma reposição. O Narrador pode corrigir um registro errado; essa correção não cria outra recompensa.",
                "example": "A Treinadora compra uma Potion e depois a usa para cuidar de Eevee. O dinheiro pago e a Potion consumida continuam gastos depois da cena. Se houve erro de anotação, corrijam o registro; abrir a bolsa outra vez não entrega uma segunda compra nem outra cura.",
                "steps": [
                    "Se o Treinador usou uma Potion em Pikachu, anote esse gasto e o efeito confirmado pelo Narrador. Um item consumido precisa ser reposto ou recuperado por uma regra.",
                    "O assistente de Captura controla a quantidade de Balls registrada na bolsa. Não atribua esse controle automático a outros itens que não foram registrados por uma ferramenta.",
                    "Pokédólares e recompensas também acompanham o que foi ganho ou gasto. Corrigir uma anotação errada não cria uma segunda compra ou recompensa."
                ],
                "number": 22
            },
            {
                "id": "4.5",
                "title": "Explorar e descobrir caminhos",
                "plain": "Observe o lugar, faça perguntas e escolha um objetivo. As capacidades do parceiro podem abrir caminhos sem exigir uma batalha.",
                "body": "O Narrador descreve o que os personagens percebem e responde às perguntas que podem esclarecer a cena. Informações evidentes e tarefas tranquilas não exigem dados. Uma pista necessária para continuar não deve depender de repetir a mesma rolagem sem outra saída.\n\nQuando houver risco ou oposição, combinem o objetivo, quem participa, qual teste é adequado e a consequência antes dos dados. Use as capacidades reais do parceiro: corpo, sentidos, movimentos e conhecimentos. Um uso criativo de movimento segue a regra 8.6; não cria um efeito oficial novo.\n\nNa falha, aplique a consequência combinada e descreva o que mudou. O grupo pode tentar outra abordagem, buscar ajuda ou seguir outro caminho. Descoberta, negociação e resgate também podem concluir desafios e dar XP, sem repetir prêmios por cada etapa.",
                "example": "Eevee percebe pegadas perto de uma trilha alagada. Sua Treinadora pergunta para onde seguem e procura um caminho seguro. Se a chuva estiver apagando a pista, combinem o risco e o teste. Se a informação estiver visível e não houver obstáculo, o Narrador conta o que encontraram e a exploração continua.",
                "steps": [
                    "Na fase Exploração, descreva o lugar e o objetivo da equipe. Use as fichas para conferir as capacidades pertinentes dos parceiros.",
                    "Se houver incerteza com risco, combine o teste e a consequência; faça a rolagem apropriada nos Dados.",
                    "Registre a descoberta e o que mudou na cena. Na falha, apresente ajuda, outra abordagem ou outro caminho possível."
                ],
                "number": 23
            }
        ]
    },
    {
        "id": "criacao",
        "number": 5,
        "title": "Conheça seus parceiros",
        "shortTitle": "Parceiros",
        "summary": "Prepare fichas, escolha movimentos e acompanhe a história de cada Pokémon.",
        "rules": [
            {
                "id": "5.1",
                "title": "Seu Treinador, sua história",
                "plain": "Dê ao Treinador um objetivo, uma origem e pessoas importantes. Sua história orienta escolhas e pode mudar com a aventura.",
                "body": "Escolha nome, aparência, origem, objetivo e pessoas importantes para seu Treinador. Essas ideias ajudam a definir suas especialidades e suas decisões. Ele pode descobrir novos sonhos pelo caminho.",
                "example": "Uma Treinadora quer conhecer Lapras e procura informações num porto. Seu objetivo dá direção à viagem e às conversas, mas não garante que Lapras esteja ali. Se uma pista exigir um teste, use a preparação e as especialidades que fazem sentido para ela.",
                "steps": [
                    "Escolha o nome, a aparência e de onde veio a Treinadora que quer conhecer Lapras.",
                    "Conte por que esse encontro é importante e quem já faz parte de sua história. Isso ajuda o Narrador a preparar lugares, pessoas e desafios.",
                    "Encontrar Lapras é um desejo, não uma recompensa garantida. A Treinadora pode descobrir outros sonhos durante a jornada."
                ],
                "number": 24
            },
            {
                "id": "5.2",
                "title": "Preparar a ficha de um Pokémon",
                "plain": "Cada ficha representa um parceiro. Guarde sua espécie, forma, capacidades, recursos e história sem perder sua identidade.",
                "body": "A ficha guarda quem é o Pokémon e o que ele viveu na jornada.",
                "bullets": [
                    "Dados do parceiro: espécie e forma, nível, natureza, habilidade, gênero, tipos, IVs, EVs e até quatro movimentos. Em Jogos, use as opções daquela edição. No RPG, o jogo escolhido define os movimentos; atributos, tipos e habilidades usam a referência atual. Livre permite criar exceções de propósito.",
                    "Detalhes da jornada: anote item, Poké Ball, Treinador original, Amizade e o que aconteceu com esse parceiro.",
                    "Atributos: o MyOwnDex faz as contas. Se o grupo combinar um valor personalizado, deixe essa escolha anotada. Uma transformação de batalha não apaga a ficha de origem."
                ],
                "example": "Um Eevee recebe o apelido Amora depois de conhecer sua Treinadora. Guardá-lo no PC e trazê-lo à aventura mantém o mesmo Amora, com seu HP, PP, item e acontecimentos. Criar outra ficha não deve apagar ferimentos nem duplicar os recursos desse parceiro.",
                "steps": [
                    "Na ficha de Eevee, registre o apelido Amora e onde vocês se conheceram.",
                    "Confira espécie, forma, nível, natureza, habilidade, tipos, treinamento e movimentos no jogo de referência escolhido. O aplicativo monta os atributos.",
                    "Amora pode levar até quatro movimentos; se aprender outro, escolha qual sai. Guardar a ficha na Box conserva a identidade do parceiro.",
                    "Em Jogos, respeite a edição escolhida. No RPG, o jogo escolhido orienta o repertório. Livre permite exceções conscientes e registradas, sem apresentá-las como regra oficial."
                ],
                "number": 25
            },
            {
                "id": "5.3",
                "title": "Escolher os movimentos",
                "plain": "Seu Pokémon conhece até quatro movimentos. Cada aprendizado precisa respeitar sua espécie, forma, método e jogo de referência.",
                "body": "Quando aprender outro movimento, escolha qual sai. Trocar os movimentos não dá outra ação nem recupera PP durante a batalha.\n\nConsulte o repertório do jogo escolhido. Jogos anteriores continuam disponíveis. Gerar Pokémon e Adicionar à Box usam a mesma seleção automática de movimentos aprendidos por nível. A opção automática procura o jogo mais recente com esse aprendizado. Uma escolha explícita de jogo continua valendo para aquele jogo.\n\nNv. 1 e Ao evoluir são aprendizados diferentes. Movimentos de evolução, Máquina, Tutor, Ovo ou Treinamento não entram como aprendizado comum automático. Em Champions, escolha os movimentos por treinamento na ficha. O movimento mantém nome original, alvos, precisão, PP, tipo e efeitos. Deixe exceções combinadas anotadas.\n\nPlaneje o repertório para o nível e o ponto da jornada: um golpe que só se aprende mais tarde não está automaticamente disponível no início. Confira também se a evolução, habilidade oculta, item ou transformação necessária já foi obtida. Por exemplo, Unaware é habilidade oculta de Skeledirge; uma Ability Patch pode concedê-la quando disponível na referência. Uma configuração de fim de jogo não substitui o aprendizado e as condições da aventura. O Narrador pode autorizar uma exceção e registrá-la.",
                "example": "Em Scarlet/Violet, Combusken pode receber Double Kick ao evoluir de Torchic. Esse aprendizado não significa que Torchic conhecia o golpe no começo da jornada. Se Combusken já souber quatro movimentos, escolha qual sai; aprender um novo não restaura os PP dos que ficaram.",
                "steps": [
                    "Escolha o jogo antes de conferir como Torchic aprende seus movimentos. O aprendizado pode mudar de uma edição para outra.",
                    "Em Scarlet/Violet, Double Kick pode aparecer para Combusken como Ao evoluir. Isso marca a evolução de Torchic; não transforma o golpe em aprendizado inicial.",
                    "O Gerador e Adicionar à Box usam o mesmo critério de aprendizado por nível. TM, Tutor, Ovo, evolução e treinamento não devem entrar como se fossem aprendizado comum por nível.",
                    "Ao aprender um movimento para a ficha, confirme sua origem. Trocar o repertório durante a batalha não devolve PP nem oferece outra ação. Em Champions, a escolha por treinamento é feita na ficha."
                ],
                "number": 26
            },
            {
                "id": "5.4",
                "title": "Crescer e evoluir",
                "plain": "Subir de nível e evoluir são mudanças diferentes. Confira a condição de evolução e preserve o mesmo parceiro ao atualizar a ficha.",
                "bullets": [
                    "Níveis: ao subir, desconte a meta de XP e guarde a sobra. Uma recompensa pode dar mais de um nível. Os EVs usam toda a XP recebida, uma vez só. O limite padrão é nível 100; uma exceção em Livre pode combinar outro limite, até 200. No limite, guarde a XP sem criar mais níveis. Subir de nível não acorda um Pokémon com 0 HP.",
                    "Escolha de evoluir: o jogador pode adiar uma evolução. Prepare desafios em que o parceiro atual possa ajudar por suas capacidades reais; não invente atributos ou formas para igualar todas as espécies.",
                    "Evolução: pode pedir nível, item, Amizade, troca, lugar, horário ou outra condição. Preserve a ideia dos jogos; o grupo pode criar um momento equivalente na história.",
                    "Seu parceiro continua com apelido, vínculo, histórico, PP, condição e escolhas registradas. Evoluir não apaga isso.",
                    "Amizade: muda pelos acontecimentos da regra 5.5. Não aumenta automaticamente ao ganhar XP, subir de nível ou terminar a sessão."
                ],
                "example": "Pikachu pode evoluir para Raichu de Kanto com uma Thunder Stone quando a referência e a cena permitirem. O jogador decide se quer essa evolução. O apelido, o vínculo e os recursos gastos continuam pertencendo ao parceiro; evoluir não é um descanso nem uma cura gratuita.",
                "steps": [
                    "Confira a condição que permite a Machoke evoluir para Machamp. Evolução pode depender de troca, item, vínculo, lugar ou outra condição própria.",
                    "O parceiro mantém o apelido, a história, os PP e a condição registrada. Evoluir ou ganhar um nível não acorda um Pokémon desmaiado.",
                    "Quando a XP permitir crescer, o aplicativo guarda a sobra e os EVs recebidos. No limite do modo escolhido, a experiência pode continuar guardada sem criar outro nível.",
                    "Ganhar XP, evoluir ou terminar uma sessão não aumenta a Amizade automaticamente."
                ],
                "auditCase": "xp",
                "number": 27
            },
            {
                "id": "5.5",
                "title": "Amizade e confiança",
                "plain": "Amizade cresce por cuidados e acontecimentos importantes. Ela registra o vínculo, sem exigir cliques ou vitórias repetidas.",
                "body": "O Narrador pode dar +5 por um cuidado significativo, +10 por um marco e +20 por uma grande virada. +50 fica para um acontecimento excepcional. Cuidados do dia a dia somam no máximo +10 por sessão; grandes marcos diferentes não entram nesse limite. Conte cada acontecimento uma vez.\n\nDesmaiar, perder ou falhar não reduz a Amizade automaticamente. Uma perda de confiança precisa fazer sentido na história e ser conversada. Evoluções usam o valor original, de 0 a 255. A Amizade não dá salvamentos, críticos ou ações extras sem uma regra que permita isso.",
                "example": "Pikachu hesita diante de uma ponte. Seu Treinador percebe o medo, espera e acompanha sua travessia. O Narrador pode reconhecer esse cuidado e registrar o motivo da mudança de Amizade. Perder uma batalha depois não apaga automaticamente o vínculo que construíram.",
                "steps": [
                    "Antes da ponte, Pikachu precisa de apoio do Treinador. Narrem o cuidado que realmente aconteceu.",
                    "O Narrador pode reconhecer esse acontecimento nos controles de Amizade. Um cuidado cotidiano, um marco importante e uma virada excepcional não são a mesma coisa.",
                    "Conte cada acontecimento uma vez. Repetir o botão não cria novas lembranças, e os cuidados cotidianos têm um limite por sessão.",
                    "Desmaiar, perder ou falhar não diminui a confiança automaticamente. Uma perda de vínculo precisa fazer sentido na história e ser conversada; Amizade não cria críticos ou ações extras por conta própria."
                ],
                "number": 28
            }
        ]
    },
    {
        "id": "condicoes",
        "number": 6,
        "title": "Condições e cuidados",
        "shortTitle": "Condições",
        "summary": "Acompanhe o que afeta seu parceiro e descubra como ajudá-lo.",
        "rules": [
            {
                "id": "6.1",
                "title": "Condições do Pokémon",
                "plain": "Uma condição pode mudar o que seu Pokémon consegue fazer. Aplique seu efeito no momento indicado, uma vez por tentativa.",
                "body": "Um Pokémon tem uma condição por vez. Antes de agir, o jogo verifica seu efeito uma vez por tentativa, e não por alvo ou impacto. Se a condição impedir a ação, a vez é usada, mas não se gasta PP. Estas durações e chances são as usadas no RPG.",
                "bullets": [
                    "Burn (queimadura): reduz pela metade o dano físico calculado, não o atributo Ataque nem a chance de vencer a disputa. Guts e Facade são exceções. No fim da rodada, perde uma parte em 16 do HP máximo.",
                    "Paralysis (paralisia): a Velocidade cai pela metade, salvo Quick Feet. Antes de agir, há 1 em 8 de chance de perder a ação. Não se cura sozinha.",
                    "Sleep (sono): impede 1 ou 2 oportunidades de agir. Há 1 em 3 de chance de acordar antes da segunda; se isso não acontecer, acorda antes da terceira. Trocar de Pokémon guarda essa contagem. Rest tem duração própria; Early Bird reduz a duração; Snore e Sleep Talk permitem agir dormindo.",
                    "Freeze (congelamento): antes de agir, há 25% de chance de descongelar. Se não acontecer nas duas primeiras oportunidades, descongela antes da terceira. Um movimento que descongela o usuário dispensa o teste. Dano do tipo Fire (Fogo) e efeitos próprios de descongelar também removem a condição.",
                    "Poison e Badly Poisoned: no fim da rodada, perde uma parte em 8 do HP máximo. Em Badly Poisoned, começa em uma parte em 16 e aumenta mais uma parte em 16 por rodada, até 15 partes em 16. O aumento continua mesmo se uma habilidade impedir a perda de HP. Trocar reinicia esse aumento, mas não cura o veneno por si só."
                ],
                "example": "Jigglypuff usa Sing contra Eevee. Se o movimento acertar e puder adormecê-lo, Eevee recebe Sleep e fica dormindo. Na vez de Eevee, verifiquem a condição antes de gastar PP de Tackle. Se o sono impedir a ação, a vez termina sem gastar os PP daquele golpe.",
                "steps": [
                    "Jigglypuff tenta Sing contra Eevee. Só se o efeito funcionar é que Eevee fica dormindo.",
                    "Quando chegar a vez de Eevee tentar Tackle, o aplicativo confere o sono antes do movimento. Se ele não puder agir, passa a vez sem gastar os PP de Tackle.",
                    "Burn (queimadura): reduz o dano físico, não a chance de vencer a disputa de Ataque. Também pode tirar HP no fim da rodada. Guts e Facade mantêm suas exceções.",
                    "Paralysis (paralisia): atrapalha a Velocidade e pode impedir uma tentativa de agir. Sono e congelamento também têm sua própria verificação de recuperação; trocar não apaga a contagem de sono.",
                    "Poison e Badly Poisoned: é verificado ao encerrar a rodada, depois das vezes dos participantes. O Badly Poisoned pode piorar com o tempo; trocar reinicia esse aumento, mas não cura a condição.",
                    "Uma condição ocupa seu próprio espaço na ficha. Não repita a verificação para cada alvo de um mesmo movimento. Rest, Early Bird, Snore, Sleep Talk, Quick Feet e movimentos que descongelam respeitam suas descrições."
                ],
                "auditCase": "sleep",
                "number": 29
            },
            {
                "id": "6.2",
                "title": "Poison, Badly Poisoned e efeitos finais",
                "plain": "Veneno, clima e outros efeitos têm um momento próprio. Uma perda pequena pode não tirar HP naquela ocorrência e continuar ativa.",
                "body": "Alguns efeitos tiram uma quantidade tão pequena de HP que ela não chega a um ponto inteiro. Se todos esses efeitos tirassem sempre 1 HP, ficariam fortes demais. Por isso, o MyOwnDex usa a parte inteira do dano e sorteia se há mais 1 HP a perder.\n\nA quantidade de HP vem do efeito que está ativo e do HP máximo do Pokémon. O aplicativo aplica a parte inteira que couber e sorteia apenas a parte que resta. O caso de Pikachu identifica a ficha e mostra resultados produzidos por esse cálculo. Não existe saldo escondido para cobrar depois.\n\nO resultado é sorteado uma vez, quando o efeito acontece. Consultar a prévia ou abrir o Diário não sorteia outra vez. Se perder 0 HP, o Pokémon ainda está afetado pela condição, e nenhuma proteção foi gasta. Imunidades, custos e momentos próprios de cada efeito continuam valendo.\n\nEm Dynamax e Gigantamax, esses efeitos proporcionais comuns usam o HP máximo de antes da transformação, salvo quando uma regra disser outra coisa. Essa maneira de lidar com números inteiros é uma adaptação do RPG.\n\nExemplo conferido da regra: o Pikachu do caso tem 3 HP máximos na escala do RPG. O Poison vale um oitavo desse máximo no fim da rodada. Com um dado de oito faces, resultados 1, 2 ou 3 tiram 1 HP; os outros não tiram HP naquela rodada. Mesmo no segundo resultado, Pikachu continua envenenado. Isto não é um valor fixo para outros Pokémon.\n\nDano contínuo e dano de entrada não disputam Ataque contra Defesa nem passam pela precisão de um golpe. Use o efeito e suas imunidades. Burn e Leftovers usam 1/16 do HP máximo; Poison e Leech Seed usam 1/8. O sorteio da sobra da regra 6.2 é sobre HP, não uma nova chance de acertar o movimento.",
                "example": "Em Scarlet/Violet, Ekans usa Poison Sting contra Pikachu. Se acertar e conseguir envenená-lo, o impacto acontece primeiro. O veneno só age no fim da rodada. Pikachu pode não perder HP naquela aplicação e continuar envenenado; isso não é cura nem uma dívida guardada.",
                "steps": [
                    "Na cena, Ekans usa Poison Sting e consegue envenenar Pikachu. O impacto do golpe e o veneno que continua depois são acontecimentos diferentes.",
                    "Pikachu ainda terá sua vez, e os demais Pokémon também terão as deles. Quando todos terminarem, o Narrador escolhe Encerrar rodada. É nesse momento que o veneno é aplicado.",
                    "Na escala pequena do RPG, o veneno nem sempre tira HP naquela aplicação. Se o registro mostrar que Pikachu não perdeu HP, ele continua envenenado. Isso não o curou e não cria uma cobrança escondida para depois.",
                    "Tempestade de areia, queimadura e outros efeitos são conferidos separadamente, com suas imunidades. Tyranitar com Sand Stream pode criar areia; ele não sofre esse dano por ser Rock, enquanto Pikachu exposto pode sofrer.",
                    "Abrir o Diário apenas relê o resultado guardado. Dynamax e Gigantamax usam o HP de antes da transformação para esses efeitos comuns, salvo uma exceção própria.",
                    "O caso conferido abaixo foi executado no núcleo do aplicativo. Ele identifica as fichas, o impacto de Poison Sting e os resultados de encerrar a rodada."
                ],
                "auditCase": "poison",
                "additionalAuditCases": ["poison-comparison"],
                "number": 30
            },
            {
                "id": "6.3",
                "title": "Recuperar HP",
                "plain": "Cura recupera HP até o máximo. Drenagem depende do dano causado; recuo e custos retiram HP do próprio usuário.",
                "body": "Uma cura comum não revive um Pokémon desmaiado; isso precisa de uma regra que permita. Drenagem recupera HP; recuo é o dano que o próprio usuário recebe ao usar certos movimentos. Os dois usam o dano que realmente foi aplicado. Drenagem, recuo e curas baseadas no HP seguem a regra 6.2; o MyOwnDex faz essas contas.\n\nUma escolha com custo de HP, como Substitute, custa pelo menos 1 HP e exige poder pagar esse custo. Um resultado 0 não dá o benefício de graça. Curar HP não devolve PP, itens ou proteção por conta própria.\n\nSlack Off e Recover recuperam metade do HP máximo; Wish guarda o HP máximo de quem usou o movimento e, quando a cura acontece, sorteia a sobra dessa metade se necessário; Giga Drain recupera metade do dano realmente causado. Leftovers recupera 1/16 do HP máximo do portador ao fim da rodada. Leech Seed semeia um adversário que não seja Grass, tira 1/8 do HP máximo dele a cada fim de rodada e recupera a perda real de HP para quem ocupa a posição do usuário, respeitando o máximo. Magic Guard impede a perda de HP; Liquid Ooze inverte a cura e Big Root pode ampliá-la. Se o alvo semeado trocar normalmente, a semente sai. A cura vai para quem ocupa a posição de quem plantou, se estiver consciente. Na troca pelo painel, a transferência é automática; ao trocar fora do painel, registre a transferência sem duplicar o dreno.\n\nSubstitute custa um quarto do HP máximo, arredondado para baixo, com mínimo de 1, e exige HP suficiente para pagar e continuar consciente. O substituto absorve impactos e bloqueia efeitos conforme suas exceções. O custo desativa a proteção geral contra hit kill; curar depois não desfaz isso. Recuo de Wave Crash corresponde a 33% do dano efetivamente causado, conforme o arredondamento do RPG, não de uma fração da ficha do adversário.",
                "example": "Bulbasaur aprendeu Giga Drain por TM em LeafGreen e o usa contra Eevee. Resolva o dano real antes da drenagem. Se o golpe não causar dano, não há o que drenar. A recuperação respeita o máximo de Bulbasaur e não devolve PP nem itens.",
                "steps": [
                    "Bulbasaur aprendeu Giga Drain pela TM do jogo escolhido. Escolha Eevee como alvo quando chegar a vez de Bulbasaur.",
                    "Se o movimento retirar HP de Eevee, o painel pode recuperar HP de Bulbasaur a partir do dano que realmente aconteceu. Um erro ou uma imunidade não oferece energia para drenar.",
                    "A cura não ultrapassa o máximo e não revive um Pokémon desmaiado sem uma regra que permita. Ela também não devolve PP, itens ou proteção.",
                    "Recuo é o dano que certos movimentos causam ao próprio usuário. Uma escolha com custo de HP, como Substitute, precisa poder ser paga; um resultado arredondado não compra o benefício de graça."
                ],
                "number": 31
            },
            {
                "id": "6.4",
                "title": "Quando os efeitos terminam",
                "plain": "Acompanhe a duração de cada efeito. Um aumento de atributo, uma condição e um efeito do campo não terminam todos do mesmo jeito.",
                "body": "Anote cada efeito separadamente: em quem age, quando começou e o que o encerra.\n\nArmadilhas ficam no lado atingido até serem removidas ou terminar a batalha. O painel não registra automaticamente as armadilhas comuns. O Narrador registra as armadilhas comuns e aplica seus efeitos na entrada, sem rolar uma disputa ou precisão. Stealth Rock tira 1/8 do HP máximo multiplicado pela efetividade de Rock contra quem entra. Spikes tira 1/8, 1/6 ou 1/4 do HP máximo de quem toca o chão, com uma, duas ou três camadas. Toxic Spikes envenena quem toca o chão, ou causa Badly Poisoned com duas camadas; Pokémon Poison no chão removem as camadas, e imunidades continuam valendo. Sticky Web reduz Velocidade em um estágio de quem toca o chão. Heavy-Duty Boots protege dos efeitos; Magic Guard impede perda de HP, não reduções de atributos ou condições. Use o sorteio de frações da regra 6.2. Não aplique duas vezes. Leech Seed é diferente: tira 1/8 do HP máximo do alvo ao fim da rodada, cura o ocupante da posição de quem plantou e termina quando o alvo sai. Planta é imune ao plantio; Magic Guard impede o dano; Liquid Ooze inverte a cura. O motor transfere a fonte da semente quando seu usuário é substituído. O campo não perde a armadilha só porque quem a colocou saiu. Use estágios de −6 a +6 para Ataque, Defesa, Ataque Especial, Defesa Especial, Velocidade, Precisão e Evasão, conforme a regra 2.3; condições seguem a 6.1; confusão e hesitação seguem a 6.5.\n\nUma troca comum encerra os estágios e efeitos temporários de quem sai. Sono, queimadura, paralisia e veneno não são curados apenas pela troca. Badly Poisoned conserva a condição, mas reinicia seu aumento. Efeitos que transferem ou conservam algo ao trocar seguem sua própria descrição.\n\nChuva multiplica o dano Water por 1,5 e Fire por 0,5; sol faz o inverso. Tempestade de areia tira 1/16 do HP máximo a cada fim de rodada, salvo imunidades (como Rock, Ground e Steel), e multiplica a Defesa Especial de Rock por 1,5 nos dados. Neve multiplica a Defesa de Ice por 1,5 nos dados, sem dano no fim da rodada. Não confunda esse bônus de atributo com redução direta de dano.\n\nTerrenos afetam quem toca o chão: Electric, Grassy e Psychic multiplicam por 1,3 o dano Electric, Grass e Psychic, respectivamente, quando o usuário está no chão. Electric impede sono; Psychic protege o alvo no chão de prioridade positiva do adversário; Misty impede novas condições e confusão e reduz pela metade o dano Dragon recebido. Grassy cura 1/16 do HP máximo no fim da rodada, reduz pela metade Earthquake, Bulldoze e Magnitude contra alvos no chão e dá prioridade +1 a Grassy Glide usado no chão. Flying, Levitate e Air Balloon normalmente mantêm o Pokémon fora do chão; efeitos que o prendem ao chão têm suas próprias regras.\n\nReflect e Light Screen reduzem pela metade o dano físico ou especial recebido, respectivamente, em singles; em duplas, multiplicam por 2/3. Aurora Veil faz os dois, sem acumular com Reflect e Light Screen. Duram 5 rodadas, ou 8 com Light Clay; Aurora Veil exige neve para ser criado. Críticos ignoram essas reduções e Infiltrator as atravessa. Registre o lado, inclusive após trocas, e aplique a redução antes do arredondamento e do limite caso o painel não a calcule. Brick Break e outros golpes de remoção seguem a descrição.\n\nClima, terreno e outros efeitos de campo têm duração própria: não acabam só porque um Pokémon saiu. Ao terminar a rodada, aplique cada efeito no momento indicado e avance sua duração uma vez. Encerrar a batalha limpa os estados temporários dos Pokémon, preservando HP, PP, condições persistentes e itens gastos. O clima do lugar pode continuar na história; o Narrador acompanha a duração de clima e terreno separadamente. Clima e terreno comuns criados por movimentos ou habilidades duram 5 rodadas (8 com a rocha apropriada ou Terrain Extender quando aplicável). Efeitos particulares de clima, terreno e proteção que não aparecem no cálculo precisam ser resolvidos pelo Narrador conforme a referência, sem repetir os efeitos já aplicados pelo painel.\n\nTroca voluntária: o Pokémon que entra ocupa a posição do que saiu, mas não ganha outro turno naquela rodada. A troca comum descarta estágios, efeitos temporários e o movimento fixado por Choice Band, Choice Specs ou Choice Scarf. Não recupera HP, PP, condições ou itens gastos. U-turn e Flip Turn são ataques que permitem trocar depois de resolver seu efeito quando a referência autoriza; o Narrador acompanha a troca e a ação já gasta, sem conceder uma segunda ação.\n\nStealth Rock não acumula outra camada nem recebe STAB. Rapid Spin e Defog podem limpar armadilhas conforme suas referências. Registre no Diário e remova o registro quando um efeito válido as limpar.",
                "example": "Geodude usa Defense Curl e fortalece sua Defesa. Uma troca comum encerra esses estágios, mas não cura um veneno que ele já tinha. Ao retornar, use a Defesa sem aquele aumento e mantenha a condição. Confiram cada efeito em vez de reiniciar a ficha inteira.",
                "steps": [
                    "Depois de Defense Curl de Geodude, acompanhe o estágio de Defesa separadamente da sua condição.",
                    "Ao trocar Geodude normalmente, remova seus estágios e efeitos temporários; mantenha HP, PP, item gasto e a condição persistente.",
                    "Confira a duração do clima e dos outros efeitos do campo à parte. Mudar a fase da cena não encerra o confronto nem recupera os recursos."
                ],
                "number": 32
            },
            {
                "id": "6.5",
                "title": "Confusion e Flinch",
                "plain": "Confusão e hesitação são efeitos separados da condição. Verifique a duração e a oportunidade de agir de cada um.",
                "body": "São efeitos separados da condição, também chamados de efeitos temporários. Cada um tem sua própria duração.",
                "bullets": [
                    "Confusion (ficar confuso): Dura de 2 a 5 oportunidades próprias de agir; o Pokémon se recupera antes da última. Enquanto estiver confuso, há 1 em 3 de chance de perder a ação e se atingir com um ataque físico sem tipo de poder 40. Use seu próprio Ataque, Defesa, nível e estágios, sem STAB, efetividade, crítico ou disputa adicional. Esse dano encerra a proteção geral contra hit kill. Sturdy, Focus Sash e outras proteções só funcionam quando suas próprias regras permitem. Trocar encerra a confusão.",
                    "Flinch (perder a vez): impede apenas a próxima ação da mesma rodada, se o Pokémon ainda não agiu. Trocar encerra o efeito."
                ],
                "example": "Golbat usa Supersonic em Pikachu. Se funcionar, Pikachu pode ficar confuso mesmo que já esteja envenenado. Na própria vez, resolva a confusão; no fim da rodada, resolva o veneno. Uma troca encerra a confusão, mas não cura esse veneno.",
                "steps": [
                    "Golbat tenta Supersonic contra Pikachu. Se funcionar, a confusão é anotada separadamente da condição.",
                    "Quando Pikachu tentar agir, a confusão pode fazê-lo se atingir em vez de usar o movimento. O aplicativo usa os atributos dele para esse dano, sem inventar STAB, tipo ou crítico.",
                    "Esse dano no próprio Pokémon encerra a proteção geral de sobrevivência. Sturdy e Focus Sash só ajudam se suas regras específicas permitirem.",
                    "Trocar Pikachu por Bulbasaur termina a confusão de Pikachu. Se ele também estava envenenado, o veneno continua: Supersonic não foi a origem desse veneno.",
                    "Hesitação impede apenas a vez que o Pokémon ainda não usou naquela volta da batalha. Não tira uma vez que já passou e termina na troca."
                ],
                "number": 33
            }
        ]
    },
    {
        "id": "recursos-pokemon",
        "number": 7,
        "title": "O que torna cada Pokémon especial",
        "shortTitle": "Capacidades",
        "summary": "Habilidades, itens, tipos e formas que fazem diferença na aventura.",
        "rules": [
            {
                "id": "7.1",
                "title": "As habilidades dos Pokémon",
                "plain": "Uma habilidade age quando seu gatilho acontece e ela está ativa. Confira quem é afetado e o que realmente muda.",
                "body": "Habilidades podem agir ao entrar em campo, fazer contato, causar dano, mudar o clima ou chegar ao fim da rodada. A habilidade precisa estar ativa e a situação descrita precisa acontecer. Só estar escrita na ficha não basta.\n\nIntimidate, Download, habilidades de clima e terreno, Sturdy, Adaptability, Technician, absorções, recuperação e mudanças de Velocidade entram nos cálculos. Imposter e Illusion seguem suas próprias regras. O painel explica o efeito e mantém o texto de referência disponível. Se houver uma escolha de alvo, troca ou ordem, quem joga faz a escolha.\n\nUnaware funciona contra movimentos de dano. Ao defender, ignora os estágios do atributo ofensivo usado pelo atacante e os estágios de Precisão dele. Ao atacar, ignora os estágios do atributo defensivo usado pelo alvo e os estágios de Evasão dele. Isso vale para aumentos e reduções, sem apagar os estágios da ficha. Não ignora Velocidade, os bônus de Poder de Stored Power e Power Trip, nem modificadores de dano como Choice Band, STAB ou Burn. Movimentos de Status seguem suas próprias regras de Precisão e Evasão. Tinted Lens dobra o dano de golpes resistidos; não melhora os dados de Ataque e não atravessa imunidades.\n\nMoody: ao fim da rodada, aumenta em dois estágios um de cinco atributos (Ataque, Defesa, Ataque Especial, Defesa Especial ou Velocidade) e reduz outro em um. Não altera Precisão nem Evasão. Não sorteia aumento para um atributo que já esteja no máximo nem redução para um que já esteja no mínimo. A troca comum perde os estágios.\n\nStamina aumenta a Defesa em um estágio por impacto que tire HP do usuário enquanto ele sobreviver, inclusive em golpes múltiplos. Isso melhora Body Press e a disputa defensiva, sem reduzir diretamente o dano. Supreme Overlord conta parceiros desmaiados ao entrar: aumenta o dano em 10% por parceiro (até 50%), sem aumentar os atributos dos dados. Spicy Spray de Mega Scovillain queima quem lhe tirar HP com um movimento, mesmo sem contato e mesmo que Scovillain desmaie; não ativa se o Substitute absorver o impacto. O motor aplica essas reações; se um golpe múltiplo exigir reações entre impactos (por exemplo, com Spicy Spray), resolva na mesa em vez de repetir o efeito depois. Respeite imunidades à condição.",
                "example": "Gyarados com Intimidate entra diante de Eevee. Resolva a habilidade e as proteções que puderem impedir seu efeito. Se o Ataque de Eevee cair, isso importa para Tackle. Intimidate não causa dano nem se repete só porque alguém consultou a ficha de Gyarados.",
                "steps": [
                    "Coloque Gyarados em campo diante de Eevee com Intimidate ativa. Esse é o momento de verificar sua habilidade.",
                    "Se Eevee puder ser afetado, seu Ataque diminui. Se um efeito próprio o proteger, respeite essa proteção.",
                    "O painel mantém a descrição de cada habilidade. Intimidate não fica disponível para repetir a redução em qualquer momento só porque aparece na ficha.",
                    "Habilidades que pedem alvo, troca ou ordem deixam essa escolha com quem joga. Condições de entrada, contato, clima e fim da rodada são acontecimentos diferentes."
                ],
                "number": 34
            },
            {
                "id": "7.2",
                "title": "Itens que acompanham seu parceiro",
                "plain": "Um item equipado tem suas próprias condições de uso. Acompanhe se ele está disponível, consumido, removido ou recuperado.",
                "body": "Itens podem estar ativos, consumidos, removidos, trocados ou recuperados. Um item consumido ou removido só funciona outra vez se alguma regra o devolver.\n\nNo RPG, Choice Band multiplica o dano físico por 3 ÷ 2; Choice Specs faz o mesmo com o dano especial. Nenhum deles aumenta o atributo ofensivo na disputa. Assault Vest multiplica o dano especial recebido por 2 ÷ 3, sem aumentar a Defesa Especial nos dados, e impede movimentos da categoria Status. Os itens de escolha limitam o movimento que o Pokémon pode repetir até sair de campo ou perder o efeito do item. Leftovers recupera HP no fim da rodada, em vez de aumentar a Defesa.\n\nBerries, itens de escolha, Life Orb, Leftovers, Focus Sash, Weakness Policy, Air Balloon, sementes, orbes e outros modificadores entram nos cálculos. Trick, Switcheroo, Knock Off, Thief, Covet, Fling, Recycle, Bug Bite, Pluck e Incinerate também atualizam o item.\n\nA Box guarda de quem era o equipamento. Um item original consumido continua consumido ao registrar o progresso. Uma troca temporária não muda o equipamento de origem na ficha; o consumo fica marcado na ficha de onde aquele item veio. Recycle ou uma reposição registrada pode devolvê-lo.\n\nChoice Scarf multiplica a Velocidade usada para iniciativa por 3 ÷ 2; não ganha prioridade nem aumenta o dano. Leftovers recupera HP, não reduz o dano de um golpe. Heavy-Duty Boots evita efeitos de armadilhas de entrada conforme a referência, não aumenta a Defesa. Quando a armadilha for acompanhada pelo Narrador, a proteção do item também deve ser conferida. O mesmo raciocínio vale para outras habilidades e itens: se o efeito não for calculado, confira sua descrição e aplique-o uma vez na etapa correspondente.",
                "example": "Eevee segura uma Oran Berry. Quando o gatilho válido acontecer, resolva a recuperação e marque a Berry consumida. A fruta não volta ao trocar de Pokémon ou terminar a batalha. Só uma reposição ou um efeito que a recupere permite usá-la novamente.",
                "steps": [
                    "Eevee está segurando uma Oran Berry. Se o ferimento alcançar a condição de uso do item, a Berry pode recuperar HP e é consumida.",
                    "A recuperação respeita o máximo de Eevee. Encerrar a batalha não coloca outra Berry no lugar da que foi comida.",
                    "Acompanhe se o item está ativo, consumido, removido ou temporariamente trocado. Trick, Knock Off, Recycle e outros movimentos só fazem o que suas descrições permitem.",
                    "Registrar o progresso na Box conserva a origem e o gasto. Uma troca temporária de item não vira um equipamento novo de origem para cada parceiro."
                ],
                "number": 35
            },
            {
                "id": "7.3",
                "title": "Variantes, formas e transformações",
                "plain": "Variante regional, forma e transformação de batalha são coisas diferentes. Cada mudança precisa de uma condição legítima.",
                "body": "Variantes regionais e outras variantes separadas são identidades diferentes. O mesmo parceiro não troca livremente entre elas. Diferenças só de aparência ficam agrupadas na Pokédex.\n\nFormas do mesmo Pokémon, Mega Evolution, Dynamax, Gigantamax e Terastallization seguem suas próprias regras. Transformar não dá outra ação nem recupera recursos por conta própria.\n\nTransform copia aparência, tipos atuais, habilidade, atributos que não são HP, estágios e movimentos com 5 PP. Mantém HP, nível, item e progresso do usuário. Ao voltar, a ficha original continua guardada.\n\nStance Change, Schooling, Shields Down, Zero to Hero, Hunger Switch, Gulp Missile, Zen Mode, Power Construct e Forecast mudam a forma em situações próprias. O painel mostra o que muda e o que permanece.\n\nZero to Hero: Palafin começa em Zero Form e só assume Hero Form ao voltar depois de sair de campo. A forma muda os atributos da ficha, não o Poder escrito dos movimentos nem o HP máximo. A troca e a transformação precisam ficar explícitas no Diário; a forma não é uma espécie separada nem um botão para fortalecer Palafin antes de cumprir o gatilho.\n\nMega Evolução: use a forma oficialmente elegível com sua Mega Stone (e as exceções próprias). A forma substitui os atributos não-HP, tipos e habilidade conforme seus dados, conserva o HP e os estágios e não dá outra ação. Scovillain pode ter Moody antes e Spicy Spray após Mega Evoluir; o novo efeito não acumula as duas habilidades. O aumento dos atributos beneficia as disputas, não multiplica todo dano automaticamente.\n\nTerastallization muda os tipos defensivos e os bônus de dano conforme 7.5. O tipo Tera não é uma nova habilidade nem um aumento geral de atributos. Z-Move usa um cristal compatível, um movimento conhecido e sua única energia Z; o golpe ofensivo adota Poder próprio, dispensa a disputa e o teste de precisão, respeita imunidades e não herda os efeitos secundários do movimento de origem. Por exemplo, Darkinium Z permite Black Hole Eclipse a partir de Kowtow Cleave (Poder 85 torna-se 160). Contra Protect comum, golpes Z, Max e G-Max ofensivos têm seu dano multiplicado por 1/4, antes de arredondar e aplicar a variação. Max Guard bloqueia esses golpes; Feint, G-Max One Blow e G-Max Rapid Flow atravessam inclusive Max Guard com dano inteiro, sem desfazer Max Guard. Hyper Drill e Mighty Cleave atravessam Protect comum com dano inteiro; Feint, Hyperspace Hole, Hyperspace Fury, Phantom Force e Shadow Force também removem a proteção comum. Unseen Fist e Piercing Drill atravessam Protect comum com golpes de contato, causando 1/4 do dano. Não exige outra tentativa nem gasta outra energia.\n\nNa batalha comum, cada Treinador tem um uso de Mega, Tera, Z e Dynamax, quando permitidos, por batalha (Dynamax e Gigantamax compartilham o uso); Pokémon que já usou um desses recursos fica impedido de usar outro nessa batalha. Prepare a transformação antes da iniciativa; usar Mega, Tera ou Z em outro parceiro depende dos recursos ainda disponíveis e do formato. Sem Lendas tem seu próprio meta de RPG, calculado pelas regras do MyOwnDex, não pelos tiers dos jogos eletrônicos. Sem Lendas tem modalidades próprias: Sem gimmicks não libera esses recursos; Com gimmicks usa sua lista de rotas elegíveis e permite combinações específicas, sem multiplicar o uso de uma categoria. Battle Bond é habilidade: na referência atual, após um nocaute causado, uma vez por batalha aumenta Ataque, Ataque Especial e Velocidade em um estágio. No Sem Lendas e no Vale-Tudo, a regra da casa permite personalizar Battle Bond apenas com gimmicks, se a mesa autorizar. Esse vínculo raro substitui a habilidade inicial. Ele não é automático. No modo Jogos, respeite as habilidades da forma na edição escolhida. Mudanças de habilidade em batalha seguem suas próprias condições. Não há clauses competitivas adicionais: as regras próprias de cada efeito continuam valendo. Formas como Primal Reversion e Ultra Burst têm exceções próprias. O modo Livre aceita combinações personalizadas, mas não as transforma em precedentes oficiais.",
                "example": "Um Raichu de Kanto não vira Raichu de Alola por trocar uma opção de aparência. Já Ditto pode usar Transform quando a regra permitir. A cópia conserva o HP de Ditto e termina nas condições próprias; ela não apaga sua ficha de origem.",
                "steps": [
                    "Venusaur segura Venusaurite; Blastoise é o adversário. Numa batalha que permite Mega Evolução, a Key Stone do Treinador pode permitir Mega Venusaur.",
                    "Prepare a transformação no momento permitido pelo painel. Ela não cria outra ação nem devolve recursos por conta própria.",
                    "Uma variante regional identifica outro Pokémon: Vulpix de Kanto não vira Vulpix de Alola livremente. Uma transformação permitida do mesmo parceiro conserva sua história.",
                    "Transform mantém HP, nível, item e progresso do usuário, enquanto copia os elementos permitidos do alvo. Os movimentos copiados têm PP temporários.",
                    "Schooling, Stance Change e outras mudanças de forma dependem de suas próprias condições. Confira o que mudou antes de voltar a agir."
                ],
                "number": 36
            },
            {
                "id": "7.4",
                "title": "Copiar ou chamar um movimento",
                "plain": "Copiar um movimento pode ser temporário ou permanente. Chamar outro movimento continua usando a mesma ação, com os custos devidos.",
                "body": "Sketch aprende permanentemente o último movimento observado que seja válido, no lugar de Sketch, inclusive na ficha vinculada. Mimic faz uma cópia temporária com 5 PP; ao desfazê-la ou encerrar a cena, voltam o movimento e os PP anteriores.\n\nMetronome, Copycat, Assist, Sleep Talk, Nature Power, Mirror Move, Me First e Instruct pedem o movimento que será usado. Só a escolha original gasta PP. O movimento chamado usa a mesma ação e a mesma vez; sua prioridade não cria outro turno nem muda a iniciativa.",
                "example": "Smeargle usa Sketch para aprender um movimento válido que observou. O aprendizado substitui Sketch e pode ficar na ficha. Uma cópia feita por Mimic é temporária. Não trate os dois métodos como iguais nem cobre outra ação para o movimento chamado dentro da mesma tentativa.",
                "steps": [
                    "Eevee acabou de usar Tackle. Na vez de Bonsly, Mimic pode copiar esse último movimento válido do alvo.",
                    "A cópia é temporária e tem seus próprios PP. Ao terminar o efeito, Bonsly volta a ter Mimic e os PP que estavam guardados.",
                    "Sketch é diferente: pode registrar um aprendizado permanente válido, inclusive na ficha vinculada. Não trate Mimic como se fosse Sketch.",
                    "Movimentos como Metronome e Sleep Talk podem pedir a escolha do movimento chamado. Eles usam a mesma ação e o PP da escolha original, sem ganhar outra prioridade ou outro turno."
                ],
                "number": 37
            },
            {
                "id": "7.5",
                "title": "Tipos, fraquezas e transformações",
                "plain": "Compare o tipo do movimento com os tipos atuais do alvo. Fraquezas, resistências e imunidades têm consequências diferentes.",
                "body": "Use os tipos atuais do alvo. Uma imunidade mantém o dano em 0, salvo um efeito que a remova.",
                "bullets": [
                    "Efetividade: uma resistência deixa metade do dano; duas deixam um quarto. Um acerto neutro mantém o dano. Uma fraqueza dobra; duas multiplicam por 4. Uma fraqueza e uma resistência se equilibram e mantêm o dano.",
                    "STAB: é o bônus de usar um movimento do próprio tipo. Normalmente, multiplique o dano por 3 e divida por 2.",
                    "Terastallization: o bônus vale para um tipo original ou para o tipo Tera. Se o movimento corresponder aos dois, o bônus dobra o dano. Adaptability ajusta o bônus quando está ativa.",
                    "Clima e terreno: sol, chuva e terrenos têm seus próprios efeitos. O resultado mostra cada um separadamente.",
                    "Tipos defensivos após Tera: um tipo Tera comum substitui os tipos defensivos anteriores. Os tipos originais continuam dando STAB; um tipo que era original e também é Tera recebe o bônus dobrado. Tera Stellar conserva os tipos defensivos; na regra atual do painel, os movimentos originais recebem multiplicador 2 e os demais 1,2. Isso não altera a Defesa nem a chance de vencer a disputa de atributos."
                ],
                "example": "Bulbasaur usa Vine Whip contra Geodude de Kanto. Grass é forte contra Rock e contra Ground, então as fraquezas se combinam se o ataque causar dano. Thunder Shock de Pikachu encontra a imunidade de Ground. Uma fraqueza aumenta o dano se houver impacto; não dá vantagem nos dados de Ataque. Uma resistência reduz o dano, mas não aumenta os dados de Defesa. Uma imunidade pode impedir o efeito por completo.",
                "steps": [
                    "Confira qual Geodude está em campo e quais tipos ele tem agora. O de Kanto tem Ground; o de Alola tem Electric em seu lugar.",
                    "Vine Whip de Bulbasaur aproveita as fraquezas de Geodude de Kanto. Thunder Shock de Pikachu não causa dano nesse alvo por causa da imunidade de Ground.",
                    "Um movimento do próprio tipo do usuário pode receber o bônus chamado STAB. Tackle de Bulbasaur continua Normal e não recebe esse bônus por Bulbasaur ser Grass/Poison.",
                    "Terastallization, clima, terreno e habilidades podem mudar os bônus aplicáveis. O resultado registra os efeitos; não ignore uma imunidade só porque outro bônus é grande."
                ],
                "number": 38
            },
            {
                "id": "7.6",
                "title": "O que acontece depois da escolha",
                "plain": "Resolva a tentativa na ordem certa e aplique cada consequência uma vez. O resultado de uma etapa pode impedir a seguinte.",
                "body": "O jogo confere se a ação é permitida e se alguma condição impede agir. Depois verifica a disputa, quando houver, a precisão e as imunidades. Calcula o dano e as proteções, aplica dano, efeitos secundários, contato, custos, cura e nocaute. O Diário guarda o resultado.\n\nVocê continua escolhendo alvo, troca ou movimento chamado quando a regra permite. Um crítico só vale depois de acertar. Shield Dust, Covert Cloak e Sheer Force mudam efeitos secundários; não apagam efeitos principais nem custos do usuário.\n\nLeia os resultados separadamente: disputa vencida, precisão, imunidade ou bloqueio, HP realmente perdido, efeitos secundários, mudanças de atributos e custos. Um movimento pode alcançar o alvo e ter dano zero; o efeito extra pode acontecer. Um golpe que perdeu a disputa não ganha dano só porque seu efeito secundário funcionou. Efeitos secundários têm sua chance própria e podem ser impedidos por Shield Dust, Covert Cloak e outros efeitos. Não aplique manualmente um efeito que o Diário já registrou.",
                "example": "Pikachu tenta Thunder Shock contra Eevee. Confiram a ação, a condição de Pikachu, a disputa, a precisão e os bloqueios aplicáveis. Só então resolvam dano e efeitos permitidos. Um golpe que errou não pode paralisar Eevee depois; consultar o registro não repete a tentativa.",
                "steps": [
                    "Escolha Thunder Shock e Eevee como alvo. O aplicativo confere se Pikachu pode agir antes de gastar os recursos da tentativa.",
                    "Depois são conferidos disputa, precisão, imunidades e o que o movimento realmente permite. O Diário guarda dano, efeitos e gastos confirmados.",
                    "Reler esse registro não aplica outro ataque. Uma tentativa nova precisa de sua própria vez e dos recursos necessários.",
                    "Shield Dust, Covert Cloak e Sheer Force podem alterar efeitos secundários, sem apagar os custos ou os efeitos principais por conta própria."
                ],
                "auditCase": "damage",
                "number": 39
            },
            {
                "id": "7.7",
                "title": "Dynamax e Gigantamax",
                "plain": "Dynamax e Gigantamax aumentam o HP por um tempo e mudam os movimentos. Exigem permissão, compatibilidade e acompanhamento da duração.",
                "body": "Prepare a transformação antes da iniciativa. Ela não refaz uma ordem já rolada e não dá outra ação. Dynamax e Gigantamax compartilham um uso por Treinador em cada batalha e terminam ao trocar de Pokémon.",
                "bullets": [
                    "Duração: Dynamax e Gigantamax duram três rodadas nesta adaptação de mesa. Conte cada fim de rodada após a ativação; ao encerrar a terceira, retorne à forma anterior. Trocar ou encerrar a batalha pode terminar a transformação antes.",
                    "HP: o nível Dynamax vai de 0 a 10. No nível 10, o HP dobra. Nível 0 também é válido. A permissão de usar Dynamax é uma escolha separada do nível Dynamax.",
                    "Conta do HP: some 30 ao nível Dynamax. Multiplique o HP por esse resultado, que vai de 30 a 40, e divida por 20. Arredonde o máximo para baixo e aumente o HP atual na mesma proporção inteira, sem curar o dano que já havia. A ficha mostra o HP de antes e o HP Max.",
                    "Ao terminar: entrar e sair sem receber dano ou cura conserva exatamente o HP de entrada. Se o HP mudou, o jogo converte a mudança de volta e arredonda para baixo. Um Pokémon consciente fica com pelo menos 1 HP; um desmaiado continua com 0.",
                    "Gigantamax: usa o mesmo aumento de HP e exige o fator Gigantamax e uma espécie compatível. Shedinja fica com 1 HP. Zacian, Zamazenta e Eternatus não usam Dynamax comum. Eternamax tem atributos próprios; não é só dobrar o HP.",
                    "Movimentos: ataques viram Max Moves com prioridade 0; movimentos da categoria Status viram Max Guard com prioridade 4. Gastam PP do movimento original e usam efeitos próprios. Não copiam recuo, múltiplos acertos ou efeitos secundários do original.",
                    "Proteções e efeitos: não sofrem hesitação, nocaute direto, Low Kick, Grass Knot, Heavy Slam ou Heat Crash. Roar e Whirlwind falham. Efeitos percentuais comuns usam o HP máximo de antes da transformação."
                ],
                "example": "O Pikachu do caso conferido entra em Dynamax no nível Dynamax 10, com HP já reduzido. Seu HP máximo dobra e o atual acompanha a proporção; ele não fica curado. Ao terminar, converta de volta e preserve o dano real. Gigantamax também exige o fator compatível.",
                "steps": [
                    "Na batalha permitida de Sword/Shield, prepare Dynamax de Pikachu antes de rolar a iniciativa. O nível Dynamax pertence à ficha; ter esse nível não substitui a permissão de transformar.",
                    "A ficha mostra HP normal e HP Max. Pikachu fica maior, mas o dano que já havia continua contando. Ao voltar sem dano ou cura no meio, conserva exatamente o HP com que entrou.",
                    "Dynamax dura três voltas completas da batalha: cada Pokémon tem sua vez em cada volta. O contador avança quando o grupo escolhe Encerrar rodada; trocar também termina a transformação.",
                    "Ataques se tornam Max Moves, e movimentos da categoria Status se tornam Max Guard. Eles usam PP do movimento original, com os próprios efeitos e prioridades.",
                    "Gigantamax exige espécie e fator compatíveis. Shedinja conserva seu HP especial; Zacian, Zamazenta e Eternatus não recebem Dynamax comum. Eternamax é uma forma própria.",
                    "As imunidades de Max a hesitação, nocaute direto, golpes de peso e expulsões específicas continuam valendo. O caso conferido mostra a entrada e a volta de um Pikachu de teste."
                ],
                "auditCase": "max",
                "number": 40
            }
        ]
    },
    {
        "id": "mesa",
        "number": 8,
        "title": "Jogar em grupo",
        "shortTitle": "Mesa",
        "summary": "Conte suas ideias, ajude seus amigos e encontrem novos caminhos juntos.",
        "rules": [
            {
                "id": "8.1",
                "title": "Narrador e jogadores",
                "plain": "Uma pessoa narra o mundo; os jogadores escolhem o que seus Treinadores e Pokémon tentam fazer. Todos conhecem os combinados.",
                "body": "O Narrador apresenta o mundo, acompanha a cena e ajuda a resolver dúvidas. Cada jogador escolhe o que seu Treinador tenta fazer e cuida de seus Pokémon. Todos acompanham os mesmos registros da aventura.\n\nO Narrador confirma mudanças que afetam o grupo e anota exceções para todos saberem como jogar.",
                "example": "O Narrador apresenta uma trilha bloqueada por uma árvore. A Treinadora propõe que Bulbasaur alcance um apoio com suas vinhas. O Narrador explica o alcance, os obstáculos e o risco, e o grupo combina como resolver. A escolha do plano continua com quem joga.",
                "steps": [
                    "O Narrador apresenta a ponte quebrada. A jogadora de Machop propõe firmar uma tábua, não sustentar uma ponte inteira sem combinar peso e apoio.",
                    "A jogadora de Eevee pode procurar outra passagem. Cada pessoa escolhe as ações do próprio Treinador e de seus parceiros.",
                    "Antes dos dados, o Narrador combina riscos e consequências com o grupo. Exceções que afetarem todos ficam anotadas para a próxima situação parecida."
                ],
                "number": 41
            },
            {
                "id": "8.2",
                "title": "O aplicativo ajuda; você escolhe",
                "plain": "O aplicativo ajuda a consultar, calcular e registrar. As decisões da história continuam com quem está jogando.",
                "body": "O aplicativo resolve o que já tem uma resposta definida. Ideias criativas e consequências da história ficam com o grupo. Combine a ideia antes de rolar. Se houver uma exceção, anote no Diário para usá-la do mesmo jeito depois.\n\nUm texto na Pokédex ou na ficha não promete automação. Há efeitos automáticos, que o painel aplica; assistidos, que pedem escolhas; e efeitos a narrar, que exigem registro. Antes de rolar, identifique qual é o caso e em que etapa o efeito age: atributo, precisão, iniciativa, dano, HP, condição, troca ou campo. Quando não houver implementação completa, siga a referência mais recente que se aplica ao encontro (regra 8.3), aplique o resultado uma única vez e anote no Diário. Se o cálculo comum não consegue representar a exceção, resolva com papel e dados e registre a consequência, em vez de executar uma segunda ação automática.",
                "example": "Bulbasaur quer alcançar uma corda com Vine Whip. O aplicativo conhece o movimento, mas não decide sozinho se a corda está ao alcance ou se o galho aguenta. O grupo combina a tentativa e registra o que aconteceu; uma indicação na tela não substitui esse acordo.",
                "steps": [
                    "O rival pede ajuda para encontrar Eevee. Seu Treinador escolhe se vai acompanhá-lo e como pretende ajudar.",
                    "O aplicativo pode registrar a escolha e resolver os testes que tiverem uma resposta definida. Ele não escolhe a atitude do personagem.",
                    "As consequências da história ficam com o grupo. Anote uma exceção combinada no Diário para continuar usando o mesmo critério depois."
                ],
                "number": 42
            },
            {
                "id": "8.3",
                "title": "E quando surgir uma dúvida?",
                "plain": "Quando surgir uma dúvida, use a adaptação explícita do Guia. Para o que ele não muda, confira a regra de referência e decida antes dos dados.",
                "body": "Quando duas explicações parecerem diferentes, confira nesta ordem:",
                "bullets": [
                    "Este Guia: use primeiro uma adaptação explícita do RPG. Ela vale para os dois lados e não muda só porque você consultou um jogo antigo.",
                    "Os jogos: quando o Guia não adapta a regra, use a regra oficial mais recente e corrigida disponível. Uma correção mais nova vale mais que um texto antigo. Consultar um jogo histórico não troca as regras do RPG sem combinar com o grupo.",
                    "Torneios: listas de Pokémon permitidos, banimentos, tiers e cláusulas de torneio não entram automaticamente na aventura. São regras de outros formatos.",
                    "Cada ação acontece uma vez: siga a ordem da regra 7.6. Uma exceção não devolve PP, HP, item ou turno sem dizer que devolve.",
                    "Dúvida que continua: o Narrador combina uma solução antes de rolar e anota. Aliados e oponentes seguem a mesma decisão na mesma situação. Não mude a regra depois de ver os dados."
                ],
                "example": "O grupo tem dúvida sobre Vine Whip de Bulbasaur numa travessia. Consulte o movimento e a regra de improviso. Se ainda faltar uma resposta, o Narrador combina um critério e o anota. Esse critério vale para situações iguais e não muda depois de ver a rolagem.",
                "steps": [
                    "Antes de Bulbasaur usar Vine Whip para puxar a corda, confiram o alcance, o apoio e o que pode dar errado.",
                    "Uma adaptação explícita deste Guia vale no RPG. Quando não houver adaptação, usem a regra oficial mais recente e corrigida aplicável.",
                    "Se a dúvida continuar, o Narrador combina a resposta antes dos dados e a registra. O resultado não muda o combinado.",
                    "Aliados e oponentes seguem o mesmo critério. Regras de torneio, banimentos e tiers não entram automaticamente na aventura; uma exceção não devolve HP, PP, item ou ação sem permitir isso."
                ],
                "number": 43
            },
            {
                "id": "8.4",
                "title": "A regra de ouro",
                "plain": "A aventura deve abrir espaço para explorar, cuidar, descobrir e batalhar. Combine escolhas justas e respeite o que diverte o grupo.",
                "body": "Use o cenário, pense em defesas criativas e experimente combinações inesperadas. Conte o que sua ideia quer conseguir e combine como tentar antes dos dados.\n\nCriatividade não dá recursos ou ações extras sem uma regra ou uma exceção combinada. As mesmas escolhas e os mesmos limites valem para todos.\n\nCombinem o tom e os limites da aventura. Qualquer participante pode pedir uma pausa ou uma mudança de abordagem. O Narrador distribui oportunidades de contribuição e retoma o jogo com o grupo; desconforto não é uma penalidade de personagem.",
                "example": "Eevee ajuda um Pikachu perdido a encontrar seus amigos. O resgate faz a história avançar sem exigir uma luta. O grupo pode considerar essa conquista importante, respeitando os riscos e a recompensa combinados. Conversem se alguém estiver sem espaço para participar ou desconfortável com a cena.",
                "steps": [
                    "Eevee encontra Pikachu perdido e ajuda a guiá-lo de volta. Exploração e cuidado também podem ser o momento importante da aventura.",
                    "Conte o que seu parceiro tenta fazer e combine a consequência. Uma ideia tranquila pode funcionar sem dados; perigo real pode pedir uma tentativa.",
                    "Criatividade não oferece poderes, recursos ou ataques gratuitos. A recompensa reconhece o desafio concluído, sem se repetir para cada pequena etapa."
                ],
                "number": 44
            },
            {
                "id": "8.5",
                "title": "Testes do Treinador",
                "plain": "O Treinador também investiga, conversa e supera obstáculos. Peça um teste apenas quando houver incerteza importante e consequência.",
                "body": "Diga o que quer fazer, o que atrapalha e o que pode acontecer. O Treinador rola 2d6; não usa atributos inventados de Pokémon. Uma ação tranquila não pede dados. Para uma ideia impossível, procure outro plano.\n\nUma especialidade da história, uma boa preparação ou uma ajuda útil pode dar vantagem. Um obstáculo importante pode dar desvantagem. Várias ajudas não acrescentam dados. Vantagem e desvantagem juntas usam Normal.\n\nO Narrador pode usar dificuldade 5 para uma situação favorável, 7 para uma exigente e 9 para uma muito difícil. O total precisa superar a dificuldade, exceto quando os dois dados mantidos são 6 e a dificuldade é menor que o dobro do total. O aplicativo mostra o resultado.",
                "example": "O Treinador procura pegadas de Eevee enquanto a chuva as apaga. O Narrador explica o risco e escolhe a dificuldade antes dos dados. O Treinador pode aproveitar uma especialidade pertinente ou preparação; não usa a Velocidade de Eevee emprestada. Sem risco ou dificuldade, a busca pode seguir sem teste.",
                "steps": [
                    "O Treinador está procurando as pegadas de Eevee. O Narrador verifica se existe uma dúvida importante e o que acontece se a pista se perder.",
                    "Se houver risco, use o teste do Treinador nos Dados. Preparação pode ajudar, e um obstáculo importante pode atrapalhar; ele não usa os atributos de um Pokémon emprestado.",
                    "O Narrador escolhe a dificuldade antes da rolagem. O resultado precisa superar essa dificuldade, salvo dois 6 válidos pela regra 1.3.",
                    "Uma tarefa tranquila não exige uma sequência de testes. Para algo impossível, procure uma abordagem que possa funcionar."
                ],
                "number": 45
            },
            {
                "id": "8.6",
                "title": "Tentar uma ideia diferente",
                "plain": "Uma ideia criativa pode mudar uma posição ou ajudar um teste. Defina o objetivo, o custo e o risco antes de tentar.",
                "body": "Improvisar pode dar vantagem, causar desvantagem ou mudar uma posição ou um objetivo. Antes dos dados, combinem o teste, o custo, o risco e quem será afetado. Em batalha, use a ação principal; se usar um movimento, gaste PP também.\n\nNo sucesso, escolha um benefício que combine com a ideia: vantagem ou desvantagem em um teste relacionado, ou uma mudança concreta de posição ou objetivo. O bônus no teste vale uma vez e acaba, no máximo, no fim da rodada seguinte.\n\nO improviso não junta dano completo com um bônus grátis, não acumula vantagem e não cria uma condição ou estágios permanentes sem a regra correspondente. Uma ideia tranquila não exige teste; uma impossível pede outro plano.",
                "example": "Bulbasaur quer segurar uma corda com Vine Whip para Eevee atravessar. Antes dos dados, combinem se há alcance, qual teste resolve e o que a falha coloca em risco. Em batalha, Bulbasaur usa sua ação e os PP. O sucesso ajuda a travessia, sem acrescentar um ataque gratuito.",
                "steps": [
                    "Antes de Bulbasaur alcançar a corda com Vine Whip, combinem o que ele pode alcançar, o risco, o custo e a ajuda que o sucesso oferece.",
                    "Na batalha, o improviso usa a vez de Bulbasaur e os PP do movimento empregado. Não vem junto de um ataque completo gratuito.",
                    "O sucesso pode facilitar uma tentativa relacionada ou mudar uma posição concreta. A ajuda para um teste é usada uma vez e não fica guardada indefinidamente.",
                    "Várias ajudas não acumulam dados. Uma ideia criativa não inventa uma condição ou estágios permanentes; respeite o cenário, o movimento e as regras próprias."
                ],
                "number": 46
            },
            {
                "id": "8.7",
                "title": "Vamos ajudar uns aos outros",
                "plain": "Ajude numa tarefa ou divida um plano em papéis úteis. Combinar quem participa e o risco evita testes e punições repetidos.",
                "body": "Para ajudar uma pessoa numa tarefa, ela rola com vantagem se sua ajuda for útil. Ajudantes compartilham o risco e usam sua ação em batalha.\n\nNum plano em grupo, cada participante faz sua parte e testa o atributo adequado. Antes de qualquer dado, combinem quem participa, a tarefa de cada um, quais são indispensáveis, o resultado que buscam e o que pode dar errado. Uma tarefa indispensável precisa funcionar para o plano dar certo.\n\nUm sucesso numa tarefa que possa alcançar o objetivo comum já pode bastar, desde que as tarefas indispensáveis também funcionem. Se todos passam, não há custo por falha. Se alguém falha, o risco combinado avança 1 passo, como fazer barulho ou gastar mais tempo. Se pelo menos metade falha, avança 2 passos. Não cobre uma punição para cada pessoa.\n\nNão acrescente participantes depois de ver os resultados nem invente tarefas inúteis para diminuir o peso das falhas. Resolva o objetivo uma vez. Para tentar de novo, siga a regra 8.8.",
                "example": "Bulbasaur segura uma corda e Machop firma uma tábua. O grupo combina antes dos dados que as duas tarefas são indispensáveis. Cada um resolve sua parte. Se uma falhar, a travessia ainda não fica pronta; a consequência afeta o plano comum, sem cobrar a mesma punição de cada participante.",
                "steps": [
                    "Bulbasaur segura a corda e Machop firma a tábua. Antes dos dados, o grupo define se cada parte é indispensável e o que a falha coloca em perigo.",
                    "Cada participante faz sua tarefa. Se uma parte indispensável falhar, outra pessoa ter feito bem a própria tarefa não completa a travessia.",
                    "O risco é compartilhado. O grupo sofre a consequência combinada para a tentativa, sem cobrar uma punição igual de cada pessoa.",
                    "Não acrescente gente depois de ver os dados só para diluir as falhas. Ajudar numa tarefa pode dar vantagem, mas a ajuda precisa servir para alguma coisa e usa a vez de quem ajuda em batalha.",
                    "O caso conferido mostra uma falha de Bulbasaur e um sucesso de Machop. Para tentar de novo, combinem a mudança de abordagem ou o novo custo."
                ],
                "auditCase": "group",
                "number": 47
            },
            {
                "id": "8.8",
                "title": "Posso tentar de novo?",
                "plain": "Uma nova tentativa precisa considerar o que mudou. Explique o tempo, o recurso ou o risco antes de pedir outros dados.",
                "body": "Uma falha muda a situação. Antes de tentar de novo, o Narrador explica o novo custo em tempo, recursos ou exposição ao perigo.\n\nSe você repetir imediatamente o mesmo plano sem uma mudança importante, use desvantagem quando ainda for possível continuar. Ela não se acumula. Preparar-se ou mudar de abordagem tira essa penalidade, mas não desfaz o perigo que já avançou.\n\nSe houver chance real de sucesso e nenhum custo ou risco, resolva o esforço sem uma sequência de rolagens repetidas. Essa regra não atrapalha ataques nem capturas comuns: eles já gastam ação, PP ou Balls e têm seus próprios riscos.",
                "example": "O Treinador não conseguiu mover uma pedra. Pode insistir, pedir ajuda a Machop ou procurar uma alavanca. Uma nova abordagem pode melhorar a tentativa, mas não desfaz o tempo perdido. Se não houver risco nem custo e a tarefa for possível, resolvam o esforço sem rolar sem parar.",
                "steps": [
                    "A pedra não saiu do caminho. O Narrador explica o que mudou: pode ter passado tempo ou o perigo pode ter se aproximado.",
                    "Repetir imediatamente o mesmo esforço sem mudança importante pode trazer desvantagem. Ela não se acumula sem parar.",
                    "Pedir ajuda a Machop ou procurar uma ferramenta muda o plano, mas não desfaz o risco que já aconteceu.",
                    "Ataques e capturas comuns continuam seguindo seus próprios custos de vez, PP ou Balls; esta regra não acrescenta outra punição automática a eles."
                ],
                "number": 48
            },
            {
                "id": "8.9",
                "title": "Fugir ou perseguir",
                "plain": "Recuar também é uma escolha. Defina quem tenta sair, quem impede a saída e o que acontece se a tentativa falhar.",
                "body": "Declare Tentar fugir com prioridade 0. Na batalha, dispute Velocidade com quem impede a saída. Empate comum favorece quem bloqueia; dois 6 de quem tenta fugir seguem a regra 1.3. No sucesso, deixe a cena de confronto; você não continua atacando de fora. Na falha, sua ação foi usada e os oponentes ainda podem agir. Efeitos que impedem fuga mantêm suas próprias exceções.\n\nNuma perseguição longa, use dois marcadores de 0 a 3: Fuga e Perigo. Faça uma disputa principal por rodada. Sucesso aumenta Fuga em 1; falha aumenta Perigo em 1. Outros personagens podem ajudar ou remover obstáculos com suas ações, sem criar outras disputas principais.\n\nQuando um marcador chegar a 3, conclua a saída ou a consequência combinada. Tentar outra vez não zera os marcadores.",
                "example": "Pikachu decide fugir de Pidgey antes da iniciativa. Na própria vez, disputa a saída com quem o bloqueia, respeitando impedimentos e exceções. Se conseguir, deixa o confronto; se falhar, usou sua ação. Não pode transformar a fuga malsucedida em um ataque escolhido depois.",
                "steps": [
                    "Antes da iniciativa, declare que Pikachu tentará fugir de Pidgey. Não espere descobrir a ordem para trocar essa escolha por um ataque.",
                    "Na vez de Pikachu, o aplicativo compara sua Velocidade com quem bloqueia a saída. Se conseguir, Pikachu deixa o confronto e não continua atacando de fora.",
                    "Se não conseguir, a tentativa usou sua vez. Movimentos e habilidades que impedem fuga continuam valendo.",
                    "Numa perseguição longa, o grupo combina a saída e o perigo e acompanha os marcadores Fuga e Perigo. Cada disputa principal avança o resultado correspondente; tentar outra vez não zera o que aconteceu."
                ],
                "auditCase": "chase",
                "number": 49
            },
            {
                "id": "8.10",
                "title": "Desafios para toda a equipe",
                "plain": "Prepare desafios com caminhos reais para os parceiros contribuírem. Defesa, apoio, exploração e retirada também precisam ter valor.",
                "body": "Para o Narrador: um chefe usa as mesmas regras. Não dobre atributos, ações ou barras de HP só por ele ser um chefe. Prepare movimentos físicos e especiais, aliados, terreno e sinais de ataques importantes. Inclua objetivos como resgatar, proteger ou recuar.\n\nAntes de jogar, compare as duas defesas com os ataques da equipe. A fraqueza de tipo só muda o dano depois de acertar. Preserve a Defesa e ofereça caminhos claros: ataque especial, estágios, apoio, outro objetivo ou retirada. Não peça para repetir um ataque sem chance de funcionar.\n\nMudar a fase não cura, não devolve proteção e não dá outro turno. Uma raid, ou batalha especial em grupo, é um formato à parte: o grupo precisa conhecer antes as regras especiais, seus limites, de onde vêm e como responder a elas. Não existe um bônus universal de chefe.\n\nDurante a sessão, observe se todos conseguem escolher, agir e contribuir. Ajustar a aventura com pessoas jogando ajuda a perceber o que está divertido e o que precisa melhorar.",
                "example": "A equipe encontra Golem de Kanto numa encosta. Bulbasaur pode tentar Vine Whip; Pikachu pode ajudar Eevee a sair das pedras soltas. O Narrador apresenta perigos e saídas compreensíveis. Golem usa sua ficha e seus recursos: ser chefe não lhe concede cura escondida nem ações extras.",
                "steps": [
                    "Prepare Golem com seus movimentos e defesas próprios. Ser chefe não lhe dá outra ação, cura escondida ou HP arbitrário.",
                    "Confira as opções reais da equipe: Bulbasaur pode tentar Vine Whip contra Golem, enquanto Pikachu usa sua vez para ajudar Eevee a sair das pedras soltas.",
                    "A fraqueza de tipo só melhora o dano depois de um ataque válido alcançar seu resultado. Se um caminho não puder funcionar, ofereça apoio, outro movimento, objetivo ou retirada compreensível.",
                    "Mudar uma fase da história não devolve proteção nem cria turno. Uma raid só usa regras especiais que o grupo conheceu antes, com limites e formas de resposta.",
                    "Observe as pessoas jogando: todos precisam conseguir escolher e contribuir. Os testes técnicos conferem funcionamento, não provam diversão ou compreensão por crianças."
                ],
                "number": 50
            }
        ]
    }
];

// The critical rule applies to the acting side. Full totals are required for
// the ratio; subtracting a common attribute preserves differences, not ratios.
export const attributeTestSucceeds = (total, opposition, critical = false) =>
    total > opposition || (critical && opposition < 2 * total);

export const rollAttributeTest = ({
    mode = "normal",
    attribute = 0,
    opposition = null,
    random
} = {}) => {
    const normalizedMode = ["normal", "advantage", "disadvantage"].includes(mode) ? mode : "normal";
    const dice = normalizedMode === "normal"
        ? roll2D6(random).dice
        : [rollD6(random), rollD6(random), rollD6(random)];
    const ordered = [...dice].sort((a, b) => a - b);
    const kept = normalizedMode === "advantage" ? ordered.slice(-2) : normalizedMode === "disadvantage" ? ordered.slice(0, 2) : dice;
    const diceTotal = kept.reduce((sum, value) => sum + value, 0);
    const normalizedAttribute = integerInRange(attribute, -99999, 99999, 0);
    const total = diceTotal + normalizedAttribute;
    const parsedTarget = opposition === "" || opposition == null ? null : finiteNumberOrNull(opposition);
    const target = parsedTarget == null ? null : integerInRange(parsedTarget, -99999, 99999, 0);
    return {
        mode: normalizedMode,
        dice,
        kept,
        diceTotal,
        attribute: normalizedAttribute,
        total,
        critical: kept.every(value => value === 6),
        fumble: kept.every(value => value === 1),
        success: Number.isFinite(target) ? attributeTestSucceeds(total, target, kept.every(value => value === 6)) : null,
        margin: Number.isFinite(target) ? total - target : null
    };
};

// A common subtraction preserves the winner and margin, without negative bonuses.
export const rollPokemonOpposition = ({ attackAttribute, defenseAttribute, mode = "normal", random } = {}) => {
    const a = integerInRange(attackAttribute, 0, 99999, 0);
    const d = integerInRange(defenseAttribute, 0, 99999, 0);
    const common = Math.min(a, d);
    const attack = rollAttributeTest({ mode, attribute: a - common, random });
    const defense = rollAttributeTest({ attribute: d - common, random });
    const fullAttack = attack.total + common;
    const fullDefense = defense.total + common;
    const success = attributeTestSucceeds(fullAttack, fullDefense, attack.critical);
    return { attack, defense, success, ...(attack.critical ? {
        criticalTotals: { attack: fullAttack, defense: fullDefense, blocked: fullDefense >= 2 * fullAttack },
    } : {}) };
};

export const rollPercentTest = ({
    chance = 100,
    advantage = false,
    disadvantage = false,
    mode,
    random
} = {}) => {
    const normalizedMode = ["normal", "advantage", "disadvantage"].includes(mode)
        ? mode
        : advantage === true && disadvantage === true
            ? "normal"
            : advantage === true
            ? "advantage"
            : disadvantage === true
                ? "disadvantage"
                : "normal";
    const rolls = normalizedMode === "normal" ? [rollD100(random)] : [rollD100(random), rollD100(random)];
    const result = normalizedMode === "advantage" ? Math.min(...rolls) : Math.max(...rolls);
    const normalizedChance = integerInRange(chance, 0, 100, 0);
    return {
        rolls,
        result,
        chance: normalizedChance,
        mode: normalizedMode,
        advantage: normalizedMode === "advantage",
        disadvantage: normalizedMode === "disadvantage",
        success: result <= normalizedChance,
    };
};

export const getRpgScale = (value, isHp = false) => convertToTTRPG(value, isHp);

export const getNextLevelXp = requiredXpForNextLevel;

export const getDamageCeiling = level => Math.max(1, integerInRange(level, 1, 200, 1));
