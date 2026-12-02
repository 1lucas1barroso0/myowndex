# Atualização dos dados Pokémon

O aplicativo consulta a PokéAPI com cache de seis horas e reaproveitamento offline em caso de falha. Isso atualiza os recursos consultados, mas não recompila os catálogos locais, traduções ou regras executadas pelo aplicativo. O catálogo servido no mesmo endereço usa rede primeiro no service worker; o código compilado acompanha a versão do aplicativo.

## Atualização e publicação

O workflow `freshness.yml` executa a regeneração diariamente às 10h17 UTC (7h17 em Belém). `scripts/atualizar-dados.py` resolve revisões exatas de PokeAPI, Pokémon Showdown e PokeMiners, atualiza os consumidores e hashes juntos e executa os seis geradores na ordem de dependência. As fontes e saídas têm comprovação em `docs/*provenance.json` e `docs/data-refresh-sources.json`.

Se há mudanças, o workflow incrementa o patch, atualiza o cache do PWA e executa testes, verificação de tipos e build antes de enviar a main. Um push concorrente interrompe a publicação; não há force push. A integração existente da Vercel recebe a main. O workflow dispara também `quality.yml`, porque pushes com GITHUB_TOKEN não disparam outros workflows automaticamente. Publicação precisa ser conferida na Vercel; passar no build não comprova deploy.

Alterações de callbacks, esquemas ou textos sem tradução interrompem a atualização e preservam produção. Elas são atendidas pela revisão diária do MyOwnDex, que já acompanha também a megafauna e passou a abranger dados, regras, novidades oficiais e falhas de sincronização. A conta atingiu o limite de cinco tarefas; o acompanhamento existente do mesmo projeto foi ampliado, conservando os critérios de megafauna. Nenhum monitor de outro assunto foi removido.

O atualizador não executa código baixado de fontes externas e não traduz durante uso, instalação ou build. A opção de desenvolvimento `--review-mechanics` só deve ser usada depois de comparar mudanças da fonte com a implementação e testar as interações afetadas. Novas descrições precisam de pares EN/PT preparados e persistidos. Não alterar expectativas de teste apenas para aceitar uma fonte nova.

## Mudanças anunciadas e jogos históricos

`pending-game-updates.json` mantém anúncios com fonte, data prevista, valores anteriores e posteriores e validações necessárias. O patch de Champions de 2 de dezembro de 2026 está **vigente** (versão 1.3.0, Nintendo Support). A camada editorial `src/data/champions-patch-1-3-0.json` mantém os deltas oficiais independentes do catálogo comunitário regenerável. A versão 2.3.5 foi conferida em produção em 02/12/2026: `/api/version` retornou a revisão `426e44b4a221bee4af07583b2a6252ac1546e223`, e o deployment Vercel `dpl_dZW3RDRRmCoeTz3S1u7sThhDaKZ5` está READY com o domínio principal. Os jobs de qualidade e navegador da execução GitHub Actions `46952221790` passaram; os 22 testes específicos de Champions foram repetidos nesta conferência e passaram. A comparação global das fontes continua bloqueada por alterações de upstream ainda não revisadas, portanto não se declara o workflow inteiro aprovado. A vigência no jogo original não comprova publicação no MyOwnDex.

Jogos históricos continuam com seus valores e aprendizados próprios. Novos movimentos de Champions são treinamento, sem inventar níveis. RPG, Jogos e Livre mantêm suas regras de seleção de referência. Atualizar dados não migra automaticamente um indivíduo salvo, apaga sua história ou renova HP/PP gastos.

## Limites verificáveis

Uma fonte comunitária pode demorar a incorporar uma notícia oficial; a revisão de anúncios cobre essa diferença. Uma nova geração pode exigir novos índices, limites, sprites e regras: o workflow interrompe ao encontrar estrutura desconhecida, e a revisão trata a adaptação. Não há garantia de disponibilidade ininterrupta de GitHub, fontes, automações ou Vercel; falhas devem ser identificadas e corrigidas, sem afirmar atualização concluída antes de conferir a produção.

A rotina também roda quando seu workflow ou atualizador muda, permitindo conferir a configuração imediatamente. Depois de enviar uma atualização de dados, verifica `/api/version` em produção: a versão e a revisão Git precisam coincidir com a entrega. Uma versão antiga no ar não é tratada como publicação concluída.

Na revisão de 20/11/2026, as fontes foram regeneradas, 375 traduções novas foram preparadas e outras 211 foram reaproveitadas após conferir equivalência de pontuação. Nihil Light passou a integrar o catálogo disponível na PokéAPI. Foram corrigidos PP de Champions com cache frio, Last Resort como único movimento e o recuo de Struggle após acerto sem dano. O patch de dezembro, então futuro, entrou em vigor em 02/12/2026. Next.js e sua configuração de lint foram atualizados para 16.4.6, com auditoria de produção sem vulnerabilidades reportadas. Os testes de regras/dados, lint, tipos, build e comparação das 51 fontes passaram antes da publicação.

## Champions 1.3.0 — Regulation M-D

A camada `champions-patch-1-3-0.json` contém os ajustes oficiais e as referências editoriais. `champions-md-learnsets.json` contém o elenco adicional com seus registros de formas e os aprendizados provenientes de uma revisão fixa de Pokémon Showdown, com IDs de movimentos de uma revisão fixa da PokéAPI. Os aprendizados atuais complementam o cache e não substituem registros históricos. Os dados e efeitos disponíveis entram no RPG; sequências ainda dependentes do Narrador são marcadas como guiadas, em vez de executar uma simulação incompleta silenciosamente. O bloqueio global de atualização automática continua preservando a produção quando mudanças de mecânica ainda não foram revisadas.

### Auditoria M-D (2.3.5)

A revisão automatiza o vínculo Commander na dupla inequívoca, Order Up, Bound, mudanças de tipo de Conversion/Conversion 2, cópia de habilidade por Doodle e redirecionamento de alvo individual. Fire Boost permanece um estado até a saída de campo. A referência de tipos e restrições de habilidades fica separada das fichas salvas. A atualização global não pode avançar o pin de Showdown apenas porque os callbacks de Champions foram revisados: alterações de gerações anteriores também exigem revisão. Os registros de fonte distinguem revisões examinadas de revisões efetivamente regeneradas.
