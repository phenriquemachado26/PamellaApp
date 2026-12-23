# API.md — PamellaApp

Documento de prioridade 7 na ordem de leitura (`./CLAUDE.md`). Criado em 2026-12-22, no primeiro
lote de trabalho desta sessão que alterou contrato de API após a introdução da regra de
sincronização obrigatória de documentação — cobre o estado real de todos os endpoints existentes
no momento da criação, não apenas os adicionados nesta tarefa.

## Visão geral

- Framework: Fastify, prefixo `/v1` para todas as rotas de negócio (ex.: `GET /v1/me`).
- `GET /health` é a única rota fora do prefixo `/v1` — checagem de vida do processo (`SELECT 1`).
- Autenticação: sessão própria via cookie `pa_refresh` (rotativo) emitido após login Google OAuth;
  endpoints autenticados chamam `auth(req)` (qualquer usuário ativo) ou `auth(req,true)` (exige
  `role==='ADMIN'`). Ver `docs/Auth.md` para o fluxo completo de login, refresh e MFA (removido).
- CORS/CSRF: toda requisição mutante (`POST`/`PATCH`/`PUT`/`DELETE`) exige `Origin` igual ao
  configurado em `webOrigin()`, exceto `/v1/auth/google`, `/v1/auth/refresh` e `/v1/auth/logout`.
- Erros: corpo `{code,message,details?,requestId}`. `code` é `INVALID_INPUT` (400, Zod),
  `UNAUTHENTICATED` (401), `FORBIDDEN` (403) ou `ERROR` (demais). Mensagens de erro 5xx nunca
  expõem detalhes internos (`'Serviço indisponível.'` genérico).
- Rate limit global: 120 requisições/minuto por IP (`@fastify/rate-limit`).
- Em ambiente não productivo, Swagger UI disponível em `/docs`.

## Autenticação (`apps/api/src/auth.ts`)

| Rota | Auth | Descrição |
| --- | --- | --- |
| `GET /v1/auth/google/start` | pública | Inicia o fluxo OAuth, redireciona ao Google. |
| `GET /v1/auth/google/callback` | pública | Callback OAuth (redirect, não chamado pelo cliente). |
| `POST /v1/auth/google` | pública | Troca `id_token` do Google por sessão própria; define cookie `pa_refresh`. Bootstrap: primeiro e-mail autorizado como admin recebe `role=ADMIN`, demais `role=ESTUDANTE_I`. |
| `POST /v1/auth/refresh` | cookie `pa_refresh` | Rotaciona o refresh token e emite novo access token. |
| `POST /v1/auth/logout` | cookie `pa_refresh` | Revoga a sessão atual. |
| `GET /v1/me` | sessão | Perfil do usuário autenticado. |
| `GET /v1/me/export` | sessão | Exporta `{profile,attempts,favorites,reports}` do próprio usuário (LGPD). Sem UI de botão (removida do web/mobile); endpoint mantido. |
| `DELETE /v1/me` | sessão | Exclui a própria conta. |

## Passkeys / biometria (`apps/api/src/passkeys.ts`)

| Rota | Auth | Descrição |
| --- | --- | --- |
| `POST /v1/passkeys/register/options` | sessão | Opções WebAuthn para registrar uma passkey. |
| `POST /v1/passkeys/register/verify` | sessão | Confirma registro de uma passkey. |
| `POST /v1/passkeys/login/options` | pública | Opções WebAuthn para login sem senha. |
| `POST /v1/passkeys/login/verify` | pública | Confirma login via passkey; define sessão. |
| `GET /v1/passkeys` | sessão | `{active:boolean}` — se o usuário tem ao menos uma passkey registrada (escopado ao próprio `userId` da sessão). |
| `DELETE /v1/passkeys` | sessão | Remove todas as passkeys do usuário autenticado. |

## Conteúdo e sincronização (`apps/api/src/app.ts`, `sync.ts`)

| Rota | Auth | Descrição |
| --- | --- | --- |
| `GET /v1/contests` | sessão | Concursos ativos com a versão de edital mais recente. |
| `GET /v1/contests/:id/rules` | sessão | Regra (`Rule`) da versão de edital mais recente do concurso. |
| `GET /v1/contests/:id/packages/latest` | sessão | Metadados do pacote de conteúdo mais recente (`id`, `version`, `checksum`, contagem por matéria) — sem o conteúdo completo. |
| `GET /v1/packages/:id/download` | sessão | Baixa o conteúdo completo do pacote (`ContentPackage`), com `X-Checksum-SHA256`. |
| `POST /v1/sync/events` | sessão | Aplica eventos (`start`/`answer`/`finish`) de uma tentativa, gravando/atualizando `AttemptRecord`. |
| `GET /v1/sync` | sessão | Pull incremental por cursor (`updatedAt`) de tentativas e favoritos do próprio usuário. Resposta inclui `attemptIds` (**2026-12-22**) — conjunto completo e atual de ids de `AttemptRecord` do usuário (sem o limite/janela do cursor), usado pelo cliente para podar do estado local offline-first qualquer tentativa excluída no servidor (ex.: por exclusão administrativa). **Alterado (2026-12-23):** cada tentativa retornada em `attempts` agora mescla o campo `score` (agregado: acertos/erros/brancos/percentual/pontos/nota/desempenho por matéria) diretamente no objeto, quando a coluna `AttemptRecord.score` estiver preenchida (sempre o caso para tentativas finalizadas) — `score` não é mais algo que o cliente precisa recalcular a partir do detalhe por pergunta. |
| `GET /v1/attempts` | sessão | Últimas 100 tentativas do próprio usuário. **Alterado (2026-12-23):** mesma mesclagem de `score` descrita acima (antes só devolvia `snapshot`, sem `score` embutido). |
| `GET /v1/attempts/:id` | sessão | Uma tentativa específica do próprio usuário (`{attempt:snapshot,score}`, inalterado). |

## Administração (`apps/api/src/admin.ts`) — exige `role==='ADMIN'`

Todas as rotas abaixo chamam `auth(req,true)`; sem MFA (removido em 2026-12-22, ver `docs/Auth.md`).

| Rota | Descrição |
| --- | --- |
| `GET /v1/admin/dashboard` | Resumo: usuários ativos, questões, regras por concurso, últimas 10 importações. |
| `GET /v1/admin/contests` | Lista de concursos com versões de edital. Cada item ganha `pendingPublish:boolean` (**novo, 2026-12-23**) — `true` quando o conjunto de questões `PUBLICADA` atual (ou a regra de edital vigente) difere do último `ContentPackage` gerado para esse concurso, isto é, há mudança ainda não aplicada aos estudantes. |
| `POST /v1/admin/contests` | Cria nova versão de edital (`ContestVersion`) para um concurso (upsert de `Contest` por `code`); grava `AuditLog` (`CONTEST_VERSION`). **Já existia antes (2026-12-22), sem UI; a partir de 2026-12-23 é efetivamente exposta/usada pela aba "Concursos" do admin** (ver `docs/Frontend.md`). |
| `GET /v1/admin/questions` | Lista questões com busca e paginação (`search`,`status`,`page`); `status` agora só aceita `PUBLICADA`/`INATIVA` (**alterado 2026-12-23**, antes aceitava os 4 valores do modelo anterior). |
| `POST /v1/admin/questions` | Cria uma nova `QuestionVersion` (nova questão ou nova versão de uma existente) com o `status` (`PUBLICADA`/`INATIVA`) enviado no corpo da requisição; grava `AuditLog` (`QUESTION_SAVE`). **Alterado (2026-12-23):** antes sempre fixava `status:'RASCUNHO'` (`AuditLog` `QUESTION_DRAFT`), ignorando qualquer status enviado. |
| `POST /v1/admin/questions/:id/status` | **Novo (2026-12-23), substitui as três rotas abaixo.** Body `{status:'PUBLICADA'\|'INATIVA'}`; cria uma nova `QuestionVersion` idêntica à atual só com o status trocado (nunca edita em lugar); grava `AuditLog` (`QUESTION_PUBLICADA`/`QUESTION_INATIVA`). |
| ~~`POST /v1/admin/questions/:id/review`~~ | **Removida (2026-12-23).** Fazia parte da máquina de 4 estados (Rascunho→Revisada→Publicada→Arquivada), substituída pelo modelo de 2 estados acima. |
| ~~`POST /v1/admin/questions/:id/publish`~~ | **Removida (2026-12-23).** Idem — ver `POST /v1/admin/questions/:id/status`. |
| ~~`POST /v1/admin/questions/:id/archive`~~ | **Removida (2026-12-23).** Idem — "arquivar" (soft-delete por status `ARQUIVADA`) foi substituído por tornar a questão `INATIVA` via `POST /v1/admin/questions/:id/status`. |
| `DELETE /v1/admin/questions/:id` | Exclusão física (hard delete) de uma questão e de todo o seu histórico de versões (`QuestionVersion`), distinta de tornar `INATIVA` (reversível, não remove histórico). 404 se o `QuestionBank` não existir; grava `AuditLog` (`QUESTION_DELETE`) com `externalId` e quantidade de versões excluídas. Não afeta `ContentPackage` já publicados (snapshot independente em JSON). |
| `POST /v1/admin/questions/bulk-status` | **Novo (2026-12-23).** Body `{ids:string[] (1–1000), status:'PUBLICADA'\|'INATIVA'}`; aplica a mesma lógica de `POST /v1/admin/questions/:id/status` a todos os ids numa única transação no servidor (um `AuditLog` por id válido); ids inexistentes são ignorados silenciosamente, não abortam a transação. Resposta: `{updated:number}`. |
| `POST /v1/admin/questions/bulk-delete` | **Novo (2026-12-23).** Body `{ids:string[] (1–1000)}`; aplica a mesma lógica de `DELETE /v1/admin/questions/:id` a todos os ids numa única transação no servidor (um `AuditLog` por id válido); ids inexistentes são ignorados silenciosamente. Resposta: `{deleted:number}`. **Motivo:** o painel administrativo chamava a rota de item único em loop pelo cliente, uma requisição HTTP por id selecionado; com `@fastify/rate-limit` (`max:120`/minuto por IP, global), selecionar mais de ~120 questões para ação em lote estourava o limite no meio do loop, interrompendo a exclusão/alternância de status silenciosamente a partir desse ponto (sem rollback do que já tinha sido processado, mas também sem terminar o lote) — substituído por uma única requisição que processa tudo numa única transação no servidor. |
| `GET /v1/admin/imports/template` | Baixa modelo XLSX de importação; lista suspensa da coluna `status` agora só oferece `PUBLICADA`/`INATIVA` (**alterado 2026-12-23**). |
| `GET /v1/admin/questions/export` | Exporta todas as questões vigentes em XLSX. |
| `POST /v1/admin/imports` | Recebe arquivo (`.xlsx`/`.csv`/`.json`, multipart) e cria `ImportBatch` com preview de validação (`NEW`/`CHANGED`/`UNCHANGED`/`INVALID`); validação da coluna `status` agora só aceita `PUBLICADA`/`INATIVA` (**alterado 2026-12-23**). |
| `GET /v1/admin/imports/:id` | Consulta um `ImportBatch` já analisado (escopado ao admin que o criou). |
| `POST /v1/admin/imports/:id/commit` | Aplica o lote; cada linha vira uma `QuestionVersion` já com o status indicado na planilha (**alterado 2026-12-23** — antes sempre criava 3 versões sucessivas rascunho→revisada→publicada, ignorando a coluna `status`); grava `AuditLog` (`IMPORT_COMMIT`). |
| `POST /v1/admin/packages/publish` | Gera novo `ContentPackage` (versão incrementada) com as questões publicadas de um concurso. |
| `GET /v1/admin/audit` | Últimos 100 registros de `AuditLog`. |
| `GET /v1/admin/users` | Lista até 100 usuários (`id,name,email,status,role`). |
| `PATCH /v1/admin/users/:id` | Atualiza `status` e/ou `role` de um usuário; revoga sessões do alvo quando bloqueado ou quando o papel muda; não permite alterar a própria conta; grava `AuditLog` (`USER_UPDATE`). |
| `GET /v1/admin/users/:id/attempts` | **Novo (2026-12-22).** Lista até 200 tentativas (`AttemptRecord`) do usuário `:id`, mais recentes primeiro: `{id,mode,startedAt,finishedAt,updatedAt,percent}`. |
| `DELETE /v1/admin/users/:id/attempts/:attemptId` | **Novo (2026-12-22).** Exclui uma tentativa específica do usuário `:id` (404 se não pertencer a ele); grava `AuditLog` (`ATTEMPT_DELETE`). |
| `DELETE /v1/admin/users/:id/attempts` | **Novo (2026-12-22).** Exclui todas as tentativas do usuário `:id`; grava `AuditLog` (`ATTEMPT_DELETE_ALL`) com a contagem excluída. |

## Compatibilidade

**Mudança de contrato nesta tarefa (2026-12-23):** `Question.status` deixou de aceitar os 4 valores
antigos (`RASCUNHO`/`REVISADA`/`PUBLICADA`/`ARQUIVADA`) e passou a aceitar só `PUBLICADA`/`INATIVA`
— qualquer requisição/arquivo de importação que ainda envie um valor antigo é rejeitada (400). As
rotas `POST /v1/admin/questions/:id/review|publish|archive` foram removidas; clientes que ainda as
chamem recebem 404. `GET /v1/sync` e `GET /v1/attempts` passaram a mesclar `score` no objeto de cada
tentativa — campo novo, aditivo, não remove nada do payload anterior. Dados de produção já existentes
(questões com status antigo, tentativas finalizadas sem `score` mesclado) seguem funcionando sem
migração para leitura; a normalização do status antigo em produção é um script separado
(`apps/api/src/migrate-question-status.ts`), não executado automaticamente por esta tarefa.

## Histórico

- 2026-12-22: documento criado, cobrindo o estado real de todos os endpoints (não apenas os novos),
  incluindo as três rotas de gestão de tentativas por usuário adicionadas nesta tarefa
  (`GET/DELETE /v1/admin/users/:id/attempts`, `DELETE /v1/admin/users/:id/attempts/:attemptId`).
- 2026-12-22: `GET /v1/sync` passou a retornar `attemptIds` (lista completa de ids de tentativas do
  usuário), para que a exclusão administrativa de tentativas se reflita nos contadores locais do
  app (offline-first) na próxima sincronização, não só no banco.
- 2026-12-22: nova rota `DELETE /v1/admin/questions/:id` (exclusão física de questão + histórico de
  versões), a pedido do usuário ("crie a possibilidade de incluir, excluir e editar uma pergunta").
  Segue o mesmo padrão de transação + `AuditLog` já usado pelas rotas de exclusão de tentativas.
- 2026-12-23: `Question.status` reduzido de 4 para 2 estados (pedido explícito do usuário); removidas
  `POST /v1/admin/questions/:id/review|publish|archive`; nova rota `POST /v1/admin/questions/:id/status`;
  `POST /v1/admin/questions` passa a respeitar o status enviado; importação em lote (planilha e commit)
  ajustada ao novo enum, aplicando o status imediatamente em vez de sempre criar rascunho.
- 2026-12-23: `GET /v1/sync` e `GET /v1/attempts` passam a mesclar `score` (agregado) no objeto de
  cada tentativa — motivado pela minimização de dado de tentativas finalizadas (`questionIds`/
  `answers` deixam de ser retidos após finalizar; ver `docs/RegrasNegocio.md` RN-STUDY-006).
- 2026-12-23: `POST /v1/admin/contests` (já existente desde antes, sem UI) passa a ser efetivamente
  exposta e usada pela nova aba "Concursos" do painel administrativo — sem mudança de contrato da
  própria rota.
- 2026-12-23: novas rotas `POST /v1/admin/questions/bulk-status` e `POST /v1/admin/questions/bulk-delete`,
  para substituir o loop client-side (uma requisição HTTP por id) que estourava o rate limit global
  (`max:120`/min) ao selecionar muitas questões — bug relatado pelo próprio usuário em produção
  ("Rate limit exceeded"), com perda silenciosa de parte (ou toda) a ação em lote pretendida.
- 2026-12-23: `GET /v1/admin/contests` passa a incluir `pendingPublish` por concurso, a pedido do
  usuário, para lembrar o admin de gerar um novo pacote sempre que o banco de questões (ou a regra do
  concurso) mudar — sem automatizar a geração em si, que continua exigindo o clique manual em "Gerar
  novo pacote" (decisão explícita do usuário, mantendo RN-AUTH-005 como já estava).
