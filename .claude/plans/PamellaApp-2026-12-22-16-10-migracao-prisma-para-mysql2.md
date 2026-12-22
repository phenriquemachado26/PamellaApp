# Plano: Migração de apps/api de Prisma para mysql2

## Objetivo

Eliminar o risco de incompatibilidade de binário nativo do Prisma na Hostinger
(GLIBC do ambiente de build), substituindo o acesso ao banco por `mysql2/promise`
com SQL parametrizado, reaproveitando a receita já validada em produção nos
projetos irmãos "Amigos do São Jerônimo" e "Meu Amigo José" (mesma hospedagem,
mesma decisão — ADR-006 nesses projetos).

## Contexto

- Decisão confirmada com o usuário: migrar agora, não esperar um deploy falhar.
- `apps/api` usa `@prisma/client` (motor nativo) em `db.ts`, `auth.ts`, `sync.ts`,
  `admin.ts`, `content.ts`, `seed.ts`, `database.integration.ts`, `server.ts`
  (health check). Nenhum dado real existe em produção ainda — sem risco de
  migração de dados, só de código.
- Codebase pequeno (~209 linhas em `apps/api/src`), análise completa já feita
  arquivo por arquivo.
- MySQL 8.4 local via `docker-compose.yml` permite testar a migração de verdade
  antes de entregar (não é só uma reescrita sem validação).

## Arquivos envolvidos

- `apps/api/src/db.ts` — pool mysql2 + helper de transação com nível de isolamento
- `apps/api/src/auth.ts`, `sync.ts`, `admin.ts`, `content.ts`, `seed.ts` — reescrever todas as consultas Prisma como SQL parametrizado
- `apps/api/src/server.ts` — healthcheck (`SELECT 1` via pool)
- `apps/api/src/database.integration.ts` — adaptar teste de integração
- `apps/api/src/migrate.ts` (novo) — aplica `db/schema.sql` no banco
- `apps/api/db/schema.sql` (novo) — schema MySQL puro, reaproveitando o DDL já gerado pelo Prisma (sem mudança de estrutura de tabelas/colunas)
- `apps/api/prisma/` — remover (schema.prisma + migrations)
- `apps/api/package.json` — remover `@prisma/client`/`prisma`, adicionar `mysql2`; ajustar scripts `build`, `db:generate` (remover), `db:migrate`
- `package.json` (raiz) — remover script `db:generate`
- `apps/api/.env.example` — trocar `DATABASE_URL` por `MYSQL_HOST`/`MYSQL_PORT`/`MYSQL_DATABASE`/`MYSQL_USER`/`MYSQL_PASSWORD` (evita problema de caracteres especiais de senha em connection string, mesmo padrão dos projetos irmãos)
- `docs/Infraestrutura.md`, `README.md` — atualizar variáveis de ambiente e comandos

## Decisões técnicas

- Sem ORM/ferramenta de migração: SQL cru, mesmo padrão dos projetos irmãos (ADR-006 lá). `db:migrate` passa a ser um script próprio que aplica `db/schema.sql` uma vez (não idempotente — mesmo modelo manual usado nos projetos irmãos, documentado).
- `ON DUPLICATE KEY UPDATE` para todo upsert (User por `googleSub`, Contest por `code`, ContestVersion/QuestionBank por chave única, Favorite por chave composta com incremento atômico de `version`).
- IDs que o Prisma gerava implicitamente via `@default(uuid())` (User, Session, Contest, ContestVersion, QuestionBank, ImportBatch, AuditLog, Report) passam a usar `randomUUID()` explícito no código, no momento do insert.
- Colunas `updatedAt` sem default de banco (`AttemptRecord`, `Favorite`) passam a receber `NOW(3)` explícito em todo INSERT/UPDATE, repetindo o que o Prisma fazia via `@updatedAt`.
- Consultas "pegar a versão mais recente por grupo" (Contest→ContestVersion, QuestionBank→QuestionVersion) usam `ROW_NUMBER() OVER (PARTITION BY ... ORDER BY ... DESC)` (MySQL 8.4 suporta funções de janela), substituindo o `include:{...,take:1}` do Prisma.
- Transações com isolamento Serializable (`processEvent` em `sync.ts`, commit de importação e publicação de pacote em `admin.ts`) via `SET TRANSACTION ISOLATION LEVEL SERIALIZABLE` + `beginTransaction()`/`commit()`/`rollback()` no mesmo `PoolConnection`.
- Cascata de exclusão (`Session`, `AttemptRecord`, `SyncEvent`, `Favorite`, `Report`, `ImportBatch` ao excluir `User`) continua via `ON DELETE CASCADE` no schema SQL — sem mudança de comportamento. `MobileGrant` não tem FK (já era assim no Prisma) — continua exigindo exclusão manual antes de excluir o usuário.
- Contrato de resposta das rotas administrativas preservado (ex.: `/admin/contests` ainda retorna `Contest` com array `versions` aninhado).

## Etapas

1. Criar `apps/api/db/schema.sql` com o DDL (idêntico ao já gerado pelo Prisma).
2. Criar `apps/api/src/db.ts` (pool + `withTransaction`) e `apps/api/src/migrate.ts`.
3. Reescrever `content.ts`, `auth.ts`, `sync.ts`, `admin.ts`, `seed.ts`, `server.ts`, `database.integration.ts`.
4. Atualizar `apps/api/package.json` (dependências e scripts), raiz `package.json`, `.env.example`.
5. Remover `apps/api/prisma/`.
6. Testar de verdade: subir o MySQL local (`docker compose up -d`), aplicar `db:migrate`, rodar `db:seed`, `npm test`, `npm run test:integration`, `npm run typecheck`.
7. Corrigir o que falhar, repetir até verde.
8. Atualizar `docs/Infraestrutura.md` e `README.md` com as novas variáveis/comandos.
9. Revisão independente (Validator + Security Specialist) do diff completo.

## Sincronização de documentação

| Documento                | Previsto      | Motivo                                                        |
| ------------------------ | -------------- | ---------------------------------------------------------------- |
| `docs/RegrasNegocio.md`  | sem alteração  | nenhuma regra de negócio/tela mudou — só a camada de acesso a dados |
| `docs/Arquitetura.md`    | sem alteração* | documento ainda não existe neste projeto; decisão registrada aqui e em `docs/Infraestrutura.md`/`CLAUDE.md` em vez disso |
| `docs/Organograma.md`    | sem alteração* | documento ainda não existe; fora do escopo                        |
| `docs/Infraestrutura.md` | atualizado     | variáveis de ambiente mudam de `DATABASE_URL` para `MYSQL_*`, comandos de migração mudam |
| `docs/API.md`            | n/a            | nenhum contrato de rota/payload muda (mesma forma de resposta)    |
| `docs/Frontend.md`       | n/a            | nenhuma tela muda                                                  |
| `docs/Auth.md`           | n/a            | nenhuma regra de authn/authz muda (mesma lógica, outra camada de SQL) |
| `docs/RAG.md`            | sem alteração* | documento ainda não existe; fora do escopo                        |
| `docs/Progresso.md`      | atualizado     | sempre                                                             |
| `docs/Memoria.md`        | sem alteração* | documento ainda não existe; fora do escopo (decisão registrada no histórico de `docs/Infraestrutura.md`) |
| `docs/Harness.md`        | sem alteração* | documento ainda não existe; fora do escopo                        |

## Validação

- [ ] `npm run typecheck` sem erros nos workspaces afetados.
- [ ] `npm test` (unitários) verde.
- [ ] `npm run test:integration` verde contra o MySQL local (Docker).
- [ ] `npm run db:seed` aplica o concurso/10 questões sem erro.
- [ ] Validator aprovou (equivalência comportamental com a versão Prisma).
- [ ] Security Specialist aprovou (SQL parametrizado, sem concatenação de string em query, sem segredo exposto).
- [ ] `docs/Progresso.md` atualizado.

## Riscos e decisões pendentes

- `db:migrate` não é idempotente (replica o modelo manual dos projetos irmãos). Documentar isso explicitamente para não rodar duas vezes no mesmo banco.
- Prisma usava timeout de transação configurável (120s no commit de importação); mysql2/MySQL não tem um equivalente direto exposto aqui — documentar como limitação conhecida, não há regressão funcional para o volume de uso atual.
- Dois processos Node separados (`apps/api` e `apps/web`) na Hostinger: compatível com o padrão de múltiplos "apps Node.js" por subdomínio do hPanel (já previsto em `EXPO_PUBLIC_API_URL`/`API_INTERNAL_URL` apontando para URL pública da API, não `localhost`) — não verificado na prática, fica como pendência a confirmar no primeiro deploy real.
