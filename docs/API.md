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
| `GET /v1/sync` | sessão | Pull incremental por cursor (`updatedAt`) de tentativas e favoritos do próprio usuário. Resposta inclui `attemptIds` (**novo, 2026-12-22**) — conjunto completo e atual de ids de `AttemptRecord` do usuário (sem o limite/janela do cursor), usado pelo cliente para podar do estado local offline-first qualquer tentativa excluída no servidor (ex.: por exclusão administrativa). |
| `GET /v1/attempts` | sessão | Últimas 100 tentativas (`snapshot`) do próprio usuário. |
| `GET /v1/attempts/:id` | sessão | Uma tentativa específica do próprio usuário (`snapshot`+`score`). |

## Administração (`apps/api/src/admin.ts`) — exige `role==='ADMIN'`

Todas as rotas abaixo chamam `auth(req,true)`; sem MFA (removido em 2026-12-22, ver `docs/Auth.md`).

| Rota | Descrição |
| --- | --- |
| `GET /v1/admin/dashboard` | Resumo: usuários ativos, questões, regras por concurso, últimas 10 importações. |
| `GET /v1/admin/contests` | Lista de concursos com versões de edital. |
| `POST /v1/admin/contests` | Cria nova versão de edital (`ContestVersion`) para um concurso; grava `AuditLog` (`CONTEST_VERSION`). |
| `GET /v1/admin/questions` | Lista questões publicadas/rascunho com busca e paginação (`search`,`status`,`page`). |
| `POST /v1/admin/questions` | Cria rascunho de questão; grava `AuditLog` (`QUESTION_DRAFT`). |
| `POST /v1/admin/questions/:id/review` | Transição de status para `REVISADA`; grava `AuditLog` (`QUESTION_REVISADA`). |
| `POST /v1/admin/questions/:id/publish` | Transição de status para `PUBLICADA`; grava `AuditLog` (`QUESTION_PUBLICADA`). |
| `POST /v1/admin/questions/:id/archive` | Transição de status para `ARQUIVADA`; grava `AuditLog` (`QUESTION_ARQUIVADA`). |
| `DELETE /v1/admin/questions/:id` | **Novo (2026-12-22).** Exclusão física (hard delete) de uma questão e de todo o seu histórico de versões (`QuestionVersion`), distinta do arquivamento (soft-delete por status). 404 se o `QuestionBank` não existir; grava `AuditLog` (`QUESTION_DELETE`) com `externalId` e quantidade de versões excluídas. Não afeta `ContentPackage` já publicados (snapshot independente em JSON). |
| `GET /v1/admin/imports/template` | Baixa modelo XLSX de importação. |
| `GET /v1/admin/questions/export` | Exporta todas as questões vigentes em XLSX. |
| `POST /v1/admin/imports` | Recebe arquivo (`.xlsx`/`.csv`/`.json`, multipart) e cria `ImportBatch` com preview de validação (`NEW`/`CHANGED`/`UNCHANGED`/`INVALID`). |
| `GET /v1/admin/imports/:id` | Consulta um `ImportBatch` já analisado (escopado ao admin que o criou). |
| `POST /v1/admin/imports/:id/commit` | Aplica o lote como rascunhos; grava `AuditLog` (`IMPORT_COMMIT`). |
| `POST /v1/admin/packages/publish` | Gera novo `ContentPackage` (versão incrementada) com as questões publicadas de um concurso. |
| `GET /v1/admin/audit` | Últimos 100 registros de `AuditLog`. |
| `GET /v1/admin/users` | Lista até 100 usuários (`id,name,email,status,role`). |
| `PATCH /v1/admin/users/:id` | Atualiza `status` e/ou `role` de um usuário; revoga sessões do alvo quando bloqueado ou quando o papel muda; não permite alterar a própria conta; grava `AuditLog` (`USER_UPDATE`). |
| `GET /v1/admin/users/:id/attempts` | **Novo (2026-12-22).** Lista até 200 tentativas (`AttemptRecord`) do usuário `:id`, mais recentes primeiro: `{id,mode,startedAt,finishedAt,updatedAt,percent}`. |
| `DELETE /v1/admin/users/:id/attempts/:attemptId` | **Novo (2026-12-22).** Exclui uma tentativa específica do usuário `:id` (404 se não pertencer a ele); grava `AuditLog` (`ATTEMPT_DELETE`). |
| `DELETE /v1/admin/users/:id/attempts` | **Novo (2026-12-22).** Exclui todas as tentativas do usuário `:id`; grava `AuditLog` (`ATTEMPT_DELETE_ALL`) com a contagem excluída. |

## Compatibilidade

Nenhuma rota existente teve payload, método ou código HTTP alterado nesta tarefa — apenas uma rota
nova foi adicionada (`DELETE /v1/admin/questions/:id`, seção Administração acima). `POST
/v1/admin/questions` (criação de rascunho) já existia e passou a ser reaproveitada pelo admin tanto
para criar questão nova quanto para editar uma existente (sempre cria nova versão; nunca faz UPDATE
in-place), sem mudança de contrato.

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
