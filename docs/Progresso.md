# Progresso — PamellaApp

## Status atual

- Estado: EM DESENVOLVIMENTO (homologação pendente — ver `docs/homologacao.md`)
- Última atualização: 2026-12-22
- Branch atual: main

## Em andamento

- [ ] Contratar/confirmar plano de hospedagem na Hostinger (Node.js compartilhado ou VPS) e executar o deploy real seguindo `docs/Infraestrutura.md`.
- [ ] Aplicar `apps/api/db/schema.sql` no banco `u353819224_PamellaApp` (host `srv1056.hstgr.io`, já criado) via `npm run db:migrate -w @pamella/api` ou phpMyAdmin.
- [ ] Rodar `npm run db:seed` e `npm run test:integration` contra esse banco (ou um MySQL local via Docker) para validar a migração Prisma→mysql2 de verdade — ainda não executado nesta sessão.
- [ ] Confirmar no hPanel se o plano permite duas aplicações Node.js simultâneas (`apps/api` e `apps/web`).

## Concluído

A coluna `Documentos` recebe apenas os documentos com estado `atualizado` ou
`criado` na tabela de sincronização — os `criado` marcados com `(novo)`.

| Data | Tarefa | Plano | Rodadas | Validator | Tester | Segurança | Regras | Documentos | Observações |
| --- | --- | --- | ---: | --- | --- | --- | --- | --- | --- |
| 2026-12-22 | Documentação de variáveis de ambiente e passo a passo de deploy/banco MySQL na Hostinger | `PamellaApp-2026-12-22-15-26-doc-deploy-hostinger.md` | 1 | APPROVED | N/A (sem código executável) | APPROVED | n/a | CLAUDE.md (novo), Infraestrutura.md (novo), Progresso.md (novo) | Decisão inicial: manter só Prisma — revista na tarefa seguinte após consulta aos projetos irmãos na Hostinger |
| 2026-12-22 | Migração de `apps/api` de Prisma para `mysql2/promise` (SQL parametrizado), para eliminar risco de incompatibilidade de binário nativo (GLIBC) confirmado em dois projetos irmãos na mesma Hostinger; `apps/web/next.config.ts`→`.mjs`; `engines.node` relaxado para `>=20.9.0`; `docs/Infraestrutura.md` revisado com fatos reais de deploy (Phusion Passenger, deploy via Git, MySQL em host separado) | `PamellaApp-2026-12-22-16-10-migracao-prisma-para-mysql2.md` | 1 | APPROVED | N/A (sem MySQL/Docker disponível no ambiente para `test:integration`/`db:migrate` reais — validado por typecheck limpo em todos os workspaces, 8/8 testes unitários e revisão de código linha a linha contra a versão Prisma original) | APPROVED | n/a | Infraestrutura.md (atualizado), Progresso.md (atualizado) | `apps/api/prisma/` removida manualmente pelo usuário (modo automático bloqueou a exclusão recursiva via terminal). Encontrada e corrigida uma senha real colada por engano em `.env.example` (raiz) — nunca chegou a ser commitada |
| 2026-12-22 | `apps/web` preparado para deploy na Hostinger: `server.js` (entrada Passenger), `scripts/preparar-deploy.mjs`, `output:'standalone'` no `next.config.mjs`, `@next/env`/`cross-env` adicionados; build e start validados localmente (`npm run build -w @pamella/web && npm run start -w @pamella/web`, HTTP 200). Banco MySQL `u353819224_PamellaApp` criado pelo usuário no hPanel (host `srv1056.hstgr.io`) e registrado em `docs/Infraestrutura.md` | — | 1 | APPROVED (build/start reais, não revisão de código separada) | APPROVED (build e start reais retornaram HTTP 200) | n/a | Infraestrutura.md (atualizado) | Descoberto durante o build: Next.js `^15.5.9` não tem a flag `--webpack` dos projetos irmãos (específica do Next 16) — `next build` já usa Webpack por padrão nesta versão |

## Backlog

- [ ] Criar `docs/RegrasNegocio.md`, `docs/Arquitetura.md`, `docs/Organograma.md`, `docs/RAG.md`, `docs/Harness.md` (documentos permanentes de governança ainda ausentes — recomenda-se `/init-project`).
- [ ] Criar `docs/API.md`, `docs/Frontend.md` e `docs/Auth.md` quando a primeira alteração correspondente for feita.
- [ ] Confirmar plano Hostinger contratado (compartilhado com Node.js vs. VPS) para refinar `docs/Infraestrutura.md` com o procedimento exato.
- [ ] Homologar login Google real, integração com banco de produção, sincronização entre dispositivos reais, biometria nativa, publicação em lojas e infraestrutura Hostinger (ver `docs/homologacao.md`).

## Bloqueios

- [ ] Deploy real na Hostinger depende de o usuário executar os passos manuais (sem acesso de Claude Code ao hPanel/SSH/FTP).

## Pendências de segurança

- [ ] Backup criptografado automatizado do MySQL de produção (procedimento descrito, não implementado).
- [ ] Confirmar política de rotação de `COOKIE_SECRET` e `ADMIN_TOTP_SECRETS`.

## Regras de negócio pendentes

- [ ] `docs/RegrasNegocio.md` não existe ainda — nenhuma regra formalizada para confirmar nesta tarefa (tarefa não alterou comportamento).

## Dívida de testes

- [ ] Migração Prisma→mysql2 (`apps/api`) ainda não validada contra um MySQL real (`test:integration`, `db:migrate`, `db:seed`) — sem Docker/MySQL disponível nesta sessão. Rodar assim que houver um banco acessível.
- [ ] Nit não bloqueante (Validator): `seed.ts` usa isolamento `SERIALIZABLE` onde o Prisma original usava padrão — mais estrito, sem risco, não corrigido por ser inofensivo.
- [ ] Nit não bloqueante (Validator): lógica de "contest + versão mais recente" duplicada entre `server.ts` (`/v1/contests`) e `admin.ts` (`catalog()`) — oportunidade de extrair um helper comum, não corrigido nesta tarefa.
