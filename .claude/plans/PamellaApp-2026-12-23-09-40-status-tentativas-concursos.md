# Plano: status Publicado/Inativo, tentativas só com agregados, e gestão de concursos

## Objetivo

Três mudanças confirmadas pelo usuário, entregues num plano e commit únicos:

1. **Status de questão simplificado**: hoje são 4 estados (Rascunho/Revisada/Publicada/Arquivada). Passa a ser só **Publicado/Inativo**, em todo o sistema (admin manual e importação em lote). CRUD completo (incluir/editar/excluir) já existe desde a tarefa anterior — esta tarefa adapta esse CRUD ao novo modelo de status.
2. **Tentativas não guardam mais o detalhe por pergunta depois de finalizadas** — só pontuação e quantidades agregadas (acertos/erros/brancos/percentual/nota/desempenho por matéria). Enquanto a tentativa está em andamento, o detalhe por pergunta continua sendo mantido normalmente (necessário para navegação/retomada).
3. **Gestão de concursos/editais pelo admin** (editar regras do CFS/2027 existente, criar concursos novos do zero com suas próprias regras) e **seletor de concurso para o aluno** na tela Estudar, ao escolher o modo Simulado.

## Contexto

Investigação prévia (agente Explore + leitura direta) confirmou:

- `QuestionVersion.status` no MySQL é `VARCHAR(20)` livre, **sem CHECK/ENUM nativo** — a única fonte de verdade do conjunto de valores é o `z.enum` em `packages/contracts/src/index.ts`. Não há migração de schema necessária para reduzir de 4 para 2 valores.
- Transições hoje: `POST /admin/questions/:id/review|publish|archive` (RASCUNHO→REVISADA→PUBLICADA, ARQUIVADA sem restrição de origem). Serão **removidas**; o status passa a ser um campo comum do formulário de edição (`Publicado`/`Inativo`), reaproveitando a mesma rota `POST /admin/questions` que já existe (sempre cria nova versão).
- `content.ts:publishPackage` filtra `status IN ('PUBLICADA','ARQUIVADA')` só para então descartar `ARQUIVADA` — vira simplesmente `status='PUBLICADA'`.
- `packages/domain/src/index.ts` (`coverage`, `selectQuestions`) já filtram por `status==='PUBLICADA'` — texto igual, sem mudança de lógica.
- `importer.ts`/`import-commit.ts` hoje **sempre fixam `status:'RASCUNHO'`** nas questões importadas (mesmo a planilha tendo uma coluna `status` validada e descartada) e, no script de produção (`import-commit.ts`), inserem 3 versões sucessivas (rascunho→revisada→publicada) por questão. Com o novo modelo, passam a inserir **uma única versão**, respeitando o valor da coluna `status` da planilha (`PUBLICADA`/`INATIVA`).
- `AttemptRecord.snapshot` (JSON) guarda hoje, mesmo após finalizada, `questionIds` completo e `answers` (resposta por questão) para sempre; `AttemptRecord.score` (JSON) guarda a saída de `result()`, que inclui `rows` — um array com o objeto `Question` **inteiro** (enunciado, alternativas, explicação) para cada questão respondida. Nenhuma tela (web/mobile) usa `rows` nem exibe resposta por pergunta de tentativas passadas (a "Revisão comentada" já foi removida antes desta tarefa) — confirmado via investigação de código em `apps/web/app/page.tsx` e `apps/mobile/app/index.tsx`: as telas Result/Home/Histórico só leem campos agregados (`correct`,`wrong`,`blank`,`percent`,`points`,`grade`,`trainingCents`,`elapsedSeconds`,`subjects`).
- `packages/domain/src/index.ts:result()` é chamado tanto no momento de finalizar (dado completo ainda disponível) quanto **de novo, a cada renderização**, nas telas Result/Home/Histórico — hoje o cliente **recalcula o resultado a partir do snapshot bruto toda vez**. Para parar de guardar o detalhe por pergunta sem quebrar essas telas, é necessário: calcular o agregado **uma única vez**, no momento de finalizar (cliente e servidor), anexá-lo ao próprio objeto `Attempt` (`score`, novo campo opcional no schema Zod `Attempt`), e then usar esse `score` já calculado nas telas — sem recalcular. Isso é uma mudança de arquitetura pequena mas real, não só de schema.
- `finish()`/`setAnswer()`/`result()` (funções puras em `packages/domain`) **não mudam de assinatura** — continuam exigindo o `Content` completo para calcular. Só `result()` deixa de **retornar** `rows` (usado apenas internamente para montar os agregados). A anexação do `score` e a remoção de `questionIds`/`answers` acontece **fora** dessas funções puras, em `appendEvent` (cliente, `packages/domain/src/index.ts`) e em `processEvent` (servidor, `apps/api/src/sync.ts`), ambos únicos lugares que processam o evento `finish` e que já têm acesso ao `Content` do pacote.
- `GET /sync` hoje devolve só `snapshot` por tentativa; passa a mesclar `score` (coluna separada, já gravada desde sempre no `finish`) no objeto devolvido, para que tentativas antigas (já finalizadas antes desta tarefa) continuem funcionando sem nenhuma migração de dados — o `score` já existe há tempo na tabela, só nunca foi devolvido embutido no snapshot.
- `packages/domain/src/index.ts:progress()` passa a preferir `a.score` (já calculado) para tentativas finalizadas, caindo para o cálculo via `result(a,p)` só quando `a.score` ainda não existir (robustez) ou para o caso hoje já existente de tentativa `LIVRE` **em andamento** (progress já inclui LIVRE mesmo sem `finishedAt`, para refletir pontuação instantânea — esse caso precisa continuar calculando ao vivo, pois ainda não tem `score`).
- Gestão de concursos: `POST /admin/contests` **já existe no backend** (cria/atualiza `Contest` e sempre insere nova `ContestVersion`, nunca edita em lugar), mas **não há tela admin alguma** para isso hoje — só a rota, não usada pelo front. Cria-se uma aba/formulário novo no admin.
- Seletor de concurso para o aluno: o cliente (web e mobile) **já busca** `GET /contests` e já filtra pacotes pelo `contestCode` escolhido (`contestId`/`contest`, estado já existente), mas sempre usa o primeiro da lista sem nenhum seletor visível — só falta a UI.
- Nenhuma mudança de schema SQL é necessária para nenhuma das três partes (status é `VARCHAR` livre; concursos múltiplos já são suportados pelo schema existente; `AttemptRecord.snapshot`/`score` continuam `JSON` livre, só muda o que é escrito neles).

## Arquivos envolvidos

- `packages/contracts/src/index.ts` — `Question.status` enum (2 valores); novo `Score`/`GradeResult` zod schema; `Attempt.score` opcional.
- `packages/domain/src/index.ts` — `result()` para de retornar `rows`; `appendEvent()` anexa `score` e esvazia `questionIds`/`answers` ao finalizar; `progress()` usa `a.score` quando disponível.
- `apps/api/src/admin.ts` — remove rotas `/review`,`/publish`,`/archive`; `POST /admin/questions` aceita o `status` enviado pelo formulário (`PUBLICADA`/`INATIVA`) em vez de fixar `RASCUNHO`; nova rota `POST /admin/contests` já existente é reaproveitada sem mudança.
- `apps/api/src/sync.ts` — ao finalizar (`finish`), calcula `score` e grava `snapshot` já esvaziado de `questionIds`/`answers`; `GET /sync` mescla `score` no objeto devolvido.
- `apps/api/src/content.ts` — simplifica a query de `publishPackage` para `status='PUBLICADA'` direto.
- `apps/api/src/importer.ts` — `comparable()` usa um valor de status fixo válido só para comparação; `validateRows` valida só `['PUBLICADA','INATIVA']` e respeita o status da planilha (em vez de fixar RASCUNHO); textos de instrução do XLSX atualizados.
- `apps/api/src/import-commit.ts` — insere uma única versão (`PUBLICADA` ou o status do arquivo) em vez de três.
- `apps/web/app/admin/page.tsx` — select de status do formulário (Publicado/Inativo) substitui os botões Revisar/Publicar/Arquivar; nova aba/seção "Concursos" com formulário completo de regras (lista dinâmica de matérias) para criar/editar.
- `apps/web/app/page.tsx` — telas Home/Result/Histórico passam a ler `attempt.score` em vez de chamar `result()`; seletor de concurso na tela Estudar (modo Simulado).
- `apps/mobile/app/index.tsx` — mesmas mudanças de `result()`→`score` na tela Result; seletor de concurso na tela Estudar.
- `apps/api/src/sync.test.ts` / `packages/domain/src/domain.test.ts` — ajustar/adicionar testes para o novo formato de `result()` (sem `rows`) e para `appendEvent` com finalização.
- Scripts de migração de dados em produção (não incluídos no schema, executados à parte, só com confirmação explícita): normalizar `QuestionVersion.status` existente (RASCUNHO/REVISADA/ARQUIVADA → INATIVA) e, opcionalmente, esvaziar `questionIds`/`answers` de tentativas já finalizadas.
- `docs/RegrasNegocio.md`, `docs/API.md`, `docs/Frontend.md`, `docs/Progresso.md` — sincronização obrigatória.

## Etapas

1. **Contracts**: reduzir `Question.status` para `z.enum(['PUBLICADA','INATIVA'])`; adicionar `GradeResult`/`Score` zod schemas; adicionar `score:Score.optional()` em `Attempt`.
2. **Domain**: `result()` deixa de incluir `rows` no retorno (mantém como variável interna); `appendEvent()` — no ramo `finish`, buscar o `Content` do pacote (`s.packages`), calcular `score=result(finished,content)` e gravar o attempt atualizado com `score` anexado e `questionIds:[]`/`answers:{}`; `progress()` usa `a.score` quando presente (fallback para `result(a,p)` só quando ausente, cobrindo o caso de tentativa `LIVRE` ainda em andamento).
3. **API — `sync.ts`**: no ramo `finish` de `processEvent`, mesma lógica (calcular `score`, esvaziar snapshot, persistir ambos); `GET /sync` mescla a coluna `score` já existente no objeto de cada tentativa finalizada antes de devolver.
4. **API — `admin.ts`**: remover as 3 rotas de transição; `POST /admin/questions` passa a aceitar o `status` do corpo da requisição (como já faz com os demais campos de `Question`, sem fixar valor).
5. **API — `content.ts`**: simplificar a query de `publishPackage` (remover o caso `ARQUIVADA`).
6. **API — `importer.ts`/`import-commit.ts`**: ajustar enum de validação, respeitar status da planilha, reduzir `import-commit.ts` para uma única inserção por questão; atualizar textos/validação de lista suspensa do XLSX gerado.
7. **Web admin (`admin/page.tsx`)**: select de status (Publicado/Inativo) no modal de edição substitui os 3 botões de transição; nova seção "Concursos" (lista de concursos existentes com regra atual + botão "Editar regras"; botão "Novo concurso"; formulário com instituição/banca + campos da regra + lista dinâmica de matérias, reaproveitando `POST /admin/contests`).
8. **Web estudo (`page.tsx`)**: Home/Result/Histórico usam `attempt.score` em vez de `result()`; tela Estudar ganha `<select>` de concurso (visível quando houver mais de um concurso) antes de iniciar Simulado/Demonstração.
9. **Mobile (`index.tsx`)**: mesmas duas mudanças (score anexado na tela Result; seletor de concurso na tela Estudar).
10. **Testes**: atualizar `domain.test.ts` (resultado sem `rows`) e adicionar cobertura para `appendEvent` com finalização (score anexado, snapshot esvaziado); rodar toda a suíte.
11. **Scripts de migração de dados** (arquivos novos, não executados nesta tarefa sem confirmação): um script para normalizar `QuestionVersion.status` em produção; um script para esvaziar `questionIds`/`answers` de `AttemptRecord` já finalizados em produção. Ambos ficam prontos, documentados, mas só rodam contra o banco real com confirmação explícita do usuário (sem acesso a MySQL neste ambiente de qualquer forma).
12. Sincronização de documentação (tabela abaixo) e atualização de `docs/Progresso.md`.

## Sincronização de documentação

| Documento                | Previsto     | Real         | Motivo                                                                 |
| ------------------------ | ------------ | ------------ | ----------------------------------------------------------------------- |
| `docs/RegrasNegocio.md`  | atualizado   | atualizado   | RN-AUTH-005 revisada (status 2 estados, trecho `ARQUIVADA` marcado `revogado`); RN-STUDY-006 criada (minimização de dado de tentativas, com nota de robustez pós-`REJECTED` do Validator); RN-CONTEST-001/002/003 criadas (gestão de concursos); T-02/T-04 atualizadas; nova tela T-07 |
| `docs/Arquitetura.md`    | sem alteração | sem alteração | Documento ainda não existe no projeto, fora do escopo |
| `docs/Organograma.md`    | sem alteração | sem alteração | Idem |
| `docs/Infraestrutura.md` | sem alteração | sem alteração | Nenhuma mudança de Docker/deploy/env/schema SQL |
| `docs/API.md`            | atualizado   | atualizado   | Rotas de transição removidas; nova rota `/status`; `GET /sync`/`GET /attempts` mudam payload (mescla `score`); `POST /admin/questions` muda semântica de `status`; `POST /admin/contests` documentada como efetivamente exposta via UI |
| `docs/Frontend.md`       | atualizado   | atualizado   | Novo seletor de concurso (web+mobile); nova aba "Concursos"; botão de alternância de status substitui os 3 botões de transição; telas Resultado/Home/Histórico passam a ler `attempt.score` |
| `docs/Auth.md`           | n/a          | n/a          | Nenhuma mudança de authn/authz |
| `docs/RAG.md`            | sem alteração | sem alteração | Nenhuma mudança de fonte indexada/corpus |
| `docs/Progresso.md`      | atualizado   | atualizado   | sempre |
| `docs/Memoria.md`        | sem alteração | sem alteração | — |
| `docs/Harness.md`        | sem alteração | sem alteração | — |

## Validação

- [x] Validator aprovou — **1ª rodada: `REJECTED`** (agente independente, `model:sonnet`). Problema: `Attempt.questionIds` perdeu `.min(1)` no schema Zod, mas `apps/api/src/sync.ts:processEvent` (ramo `start`) não tinha checagem de mínimo compensatória — um evento `start` com `questionIds:[]` passava por todas as validações (vacuamente verdadeiras em array vazio) e criava tentativa `LIVRE`/`DEMO` degenerada, gerando `trainingCents:NaN` ao finalizar. Corrigido acrescentando `a.questionIds.length<1||` como primeiro termo da validação em `sync.ts`. **2ª rodada: `APPROVED`** — o mesmo agente conferiu o diff da correção e reexecutou `npm test`/`npm run typecheck` por conta própria.
- [x] Tester aprovou — agente independente (`model:haiku`) rodou `npm run typecheck` (limpo, 7 workspaces), `npm test` (11/11) e `npm run test:e2e` (2/2) após a correção acima; `APPROVED`.
- [x] Security Specialist aprovou — agente independente (`model:sonnet`), `APPROVED`, com uma observação não bloqueante de severidade baixa (mesmo ponto do `questionIds.length<1` apontado pelo Validator) — já corrigida junto com o `REJECTED` do Validator, antes do fechamento da tarefa.
- [x] Tabela de sincronização preenchida com o estado real e conferida contra o diff.
- [x] `docs/Progresso.md` atualizado, refletindo o ciclo real `REJECTED`→correção→`APPROVED`, não um resultado presumido.

## Riscos e decisões pendentes

- **Dados de produção**: existem tentativas já finalizadas em produção com `questionIds`/`answers` completos gravados. Esta tarefa resolve o problema **daqui para frente** (novas finalizações já nascem sem o detalhe); a limpeza retroativa dos dados já existentes é um script à parte, só executado com confirmação explícita do usuário.
- **Status de questões já existentes em produção**: hoje há questões com status `PUBLICADA` (maioria) e possivelmente `RASCUNHO`/`REVISADA` (rascunhos nunca publicados pelo admin). A normalização desses valores para o novo enum de 2 estados também é script à parte, com confirmação explícita antes de rodar.
- **Edição de regra de concurso não afeta automaticamente quem já baixou o pacote**: como já acontece hoje com questões, só reflete para os alunos depois que o admin gerar um novo pacote (`POST /admin/packages/publish`) — mantido deliberadamente, sem mudança de comportamento aqui.
- **`score` só existe depois de finalizar**: tentativas em andamento (incluindo `LIVRE` parcialmente respondido) continuam sendo computadas ao vivo via `result()`, com o detalhe completo mantido até a finalização — a minimização de dado só vale para tentativas já fechadas, por ser o único ponto em que o detalhe por pergunta deixou de ter uso (confirmado: nenhuma tela usa resposta por pergunta de tentativa passada).
