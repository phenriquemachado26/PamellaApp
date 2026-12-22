# Progresso — PamellaApp

## Status atual

- Estado: EM DESENVOLVIMENTO (homologação pendente — ver `docs/homologacao.md`)
- Última atualização: 2026-12-22
- Branch atual: main

## Em andamento

- [ ] Confirmar se o deploy automático (Git-integration) voltou a funcionar agora que o repositório foi tornado público pelo usuário em 2026-12-22 (build anterior falhou com `ERROR: Failed to clone the repository` por o repositório estar privado).
- [ ] Confirmar no hPanel se o plano permite duas aplicações Node.js simultâneas (`apps/api` e `apps/web`).
- [ ] `npm run test:integration` ainda não executado contra o banco real — deliberadamente não rodado nesta tarefa contra produção (testes criam/removem linhas de `User`; preferir rodar contra uma cópia/MySQL local antes de usar em produção).

## Concluído

A coluna `Documentos` recebe apenas os documentos com estado `atualizado` ou
`criado` na tabela de sincronização — os `criado` marcados com `(novo)`.

| Data | Tarefa | Plano | Rodadas | Validator | Tester | Segurança | Regras | Documentos | Observações |
| --- | --- | --- | ---: | --- | --- | --- | --- | --- | --- |
| 2026-12-22 | Documentação de variáveis de ambiente e passo a passo de deploy/banco MySQL na Hostinger | `PamellaApp-2026-12-22-15-26-doc-deploy-hostinger.md` | 1 | APPROVED | N/A (sem código executável) | APPROVED | n/a | CLAUDE.md (novo), Infraestrutura.md (novo), Progresso.md (novo) | Decisão inicial: manter só Prisma — revista na tarefa seguinte após consulta aos projetos irmãos na Hostinger |
| 2026-12-22 | Migração de `apps/api` de Prisma para `mysql2/promise` (SQL parametrizado), para eliminar risco de incompatibilidade de binário nativo (GLIBC) confirmado em dois projetos irmãos na mesma Hostinger; `apps/web/next.config.ts`→`.mjs`; `engines.node` relaxado para `>=20.9.0`; `docs/Infraestrutura.md` revisado com fatos reais de deploy (Phusion Passenger, deploy via Git, MySQL em host separado) | `PamellaApp-2026-12-22-16-10-migracao-prisma-para-mysql2.md` | 1 | APPROVED | N/A (sem MySQL/Docker disponível no ambiente para `test:integration`/`db:migrate` reais — validado por typecheck limpo em todos os workspaces, 8/8 testes unitários e revisão de código linha a linha contra a versão Prisma original) | APPROVED | n/a | Infraestrutura.md (atualizado), Progresso.md (atualizado) | `apps/api/prisma/` removida manualmente pelo usuário (modo automático bloqueou a exclusão recursiva via terminal). Encontrada e corrigida uma senha real colada por engano em `.env.example` (raiz) — nunca chegou a ser commitada |
| 2026-12-22 | `apps/web` preparado para deploy na Hostinger: `server.js` (entrada Passenger), `scripts/preparar-deploy.mjs`, `output:'standalone'` no `next.config.mjs`, `@next/env`/`cross-env` adicionados; build e start validados localmente (`npm run build -w @pamella/web && npm run start -w @pamella/web`, HTTP 200). Banco MySQL `u353819224_PamellaApp` criado pelo usuário no hPanel (host `srv1056.hstgr.io`) e registrado em `docs/Infraestrutura.md` | — | 1 | APPROVED (build/start reais, não revisão de código separada) | APPROVED (build e start reais retornaram HTTP 200) | n/a | Infraestrutura.md (atualizado) | Descoberto durante o build: Next.js `^15.5.9` não tem a flag `--webpack` dos projetos irmãos (específica do Next 16) — `next build` já usa Webpack por padrão nesta versão |
| 2026-12-22 | Reformulação da tela de login mobile/PWA (`apps/web/app/page.tsx`) seguindo mockup de referência, reaproveitando só as cores já existentes do site; primeiro lote de 100 questões de Direitos Humanos/DUDH (CFS2027/CP) validado via `validateRows` e salvo em `apps/api/db/imports/CFS2027-CP-DUDH-001.json` | — | 1 | APPROVED (revisão de código + verificação visual real via Playwright/Chromium) | APPROVED (100/100 válidas, 0 duplicadas) | n/a | sem alteração | Commit `783436e`. Imagem de referência `apps/image.png` excluída após uso, a pedido do usuário. Banco de dados ainda não aplicado (sem MySQL acessível neste ambiente) |
| 2026-12-22 | Botão "Copiar prompt" na área administrativa (`apps/web/app/admin/page.tsx`), para o admin copiar o texto de geração de novas questões (`docs/prompt-questoes-pamellaapp.txt`, espelhado em `apps/web/lib/question-prompt.ts`) | — | 1 | APPROVED | APPROVED (typecheck limpo) | n/a | sem alteração | Commit `d5fa0fc`. `docs/prompt-questoes-pamellaapp.txt` passou a ser versionado nesta tarefa |
| 2026-12-22 | Três tipos de usuário (`ADMIN`/`ESTUDANTE_I`/`ESTUDANTE_II`): papel padrão `ESTUDANTE_I` em todo login Google, bootstrap de `phenriquemachado26@gmail.com` como primeiro admin, gestão de papel pelo admin (`PATCH /admin/users/:id`), restrição de modo `SIMULADO` por papel (servidor em `sync.ts` + interface oculta em web/mobile) | `PamellaApp-2026-12-22-18-08-tres-tipos-usuario.md` | 2 (1ª rodada + correção após Security Specialist) | APPROVED (revisão independente via agente dedicado — typecheck e 10/10 testes confirmados de forma independente) | APPROVED | APPROVED, com 1 observação de severidade baixa corrigida na 2ª rodada: gate de `SIMULADO` trocado de denylist (`role==='ESTUDANTE_I'`) para allow-list (`role==='ADMIN'\|\|role==='ESTUDANTE_II'`), para negar por padrão um papel legado/desconhecido (ex.: `'STUDENT'`) em vez de liberar acesso total | RegrasNegocio.md (novo), Auth.md (novo), Progresso.md (atualizado) | Duas decisões do usuário ficaram **fora do escopo desta tarefa**, aguardando confirmação explícita antes de implementar: (1) aplicar schema + lote de 100 questões no banco de produção; (2) reinterpretar o estudo offline como cache transparente de perguntas/respostas em vez de download manual de pacotes. Novo teste de integração cobrindo a allow-list (incluindo papel legado/vazio) adicionado a `database.integration.ts`, não executado por falta de MySQL real neste ambiente |
| 2026-12-22 | Correção de bug relatado pelo usuário: aviso "Sincronização concluída." aparecia a cada sincronização automática em segundo plano (ao abrir o app, trocar de aba, ou no timer periódico), tanto no PWA/web quanto ao abrir no navegador mobile. `synchronize()` (`apps/web/app/page.tsx`) passou a receber `manual=false` por padrão; o aviso só é exibido quando `manual=true`, ou seja, apenas nos cliques explícitos em "Sincronizar agora" e "Sincronizar antes de sair" | — | 1 | APPROVED (typecheck limpo) | APPROVED (10/10 testes unitários) | n/a | sem alteração | Sincronizações automáticas continuam ocorrendo normalmente em segundo plano; só o aviso visual deixou de aparecer sem ação do usuário |
| 2026-12-22 | Aplicação real no banco de produção `u353819224_PamellaApp`: (1) migração de dados dos 2 usuários existentes de `role='STUDENT'` (valor legado) para `ADMIN` (e-mail de bootstrap) e `ESTUDANTE_I` (demais), com revogação das sessões ativas; (2) `ALTER TABLE User` para alinhar o default da coluna `role` a `ESTUDANTE_I`; (3) `npm run db:seed` criou o `Contest`/`ContestVersion` CFS2027 (sem seed de demonstração); (4) novo script `apps/api/src/import-commit.ts` (`npm run db:import -- <arquivo> <actorUserId>`) aplicou e publicou as 100 questões de `CFS2027-CP-DUDH-001.json` — `QuestionBank`: 100, `QuestionVersion`: 300 (rascunho→revisada→publicada por questão), `ContentPackage` v1 com as 100 questões `PUBLICADA` | — | 1 | APPROVED (consultas de verificação pós-execução: contagens batem, nenhuma linha órfã) | N/A (execução real contra produção, não teste automatizado) | Ver observações | n/a | Progresso.md (atualizado) | Execução autorizada explicitamente pelo usuário. Conexão ao MySQL remoto só funcionou após o usuário liberar o IP de saída deste ambiente no hPanel (antes: `ER_ACCESS_DENIED_ERROR`). Nenhum valor de `.env` foi exibido no terminal/chat em nenhum momento. `db:import` ficou registrado como script reaproveitável em `apps/api/package.json` para os próximos lotes gerados pelo prompt do painel administrativo |

## Backlog

- [ ] Criar `docs/Arquitetura.md`, `docs/Organograma.md`, `docs/RAG.md`, `docs/Harness.md` (documentos permanentes de governança ainda ausentes — recomenda-se `/init-project`).
- [ ] Criar `docs/API.md` e `docs/Frontend.md` quando a primeira alteração correspondente for feita.
- [ ] Confirmar plano Hostinger contratado (compartilhado com Node.js vs. VPS) para refinar `docs/Infraestrutura.md` com o procedimento exato.
- [ ] Homologar login Google real, integração com banco de produção, sincronização entre dispositivos reais, biometria nativa, publicação em lojas e infraestrutura Hostinger (ver `docs/homologacao.md`).
- [x] Aplicar o schema/migração de papéis e o lote `apps/api/db/imports/CFS2027-CP-DUDH-001.json` no banco de produção `u353819224_PamellaApp` — concluído em 2026-12-22 (ver tabela acima).
- [ ] Esclarecer com o usuário o escopo exato da reinterpretação do estudo offline ("não é para baixar pacotes manualmente, e sim manter o app funcionando offline com cache transparente de perguntas/respostas até sincronizar") antes de alterar `packages`/`SyncEvent`/outbox.
- [x] Obter revisão independente (Validator/Security Specialist) da implementação dos três tipos de usuário — concluída em 2026-12-22, ambos APPROVED (ver tabela acima).

## Bloqueios

- [ ] Deploy real na Hostinger depende de o usuário executar os passos manuais (sem acesso de Claude Code ao hPanel/SSH/FTP).

## Pendências de segurança

- [ ] Backup criptografado automatizado do MySQL de produção (procedimento descrito, não implementado).
- [ ] Confirmar política de rotação de `COOKIE_SECRET` e `ADMIN_TOTP_SECRETS`.

## Regras de negócio pendentes

- [ ] RN-STUDY-001 (`docs/RegrasNegocio.md`) está `⚠ inferida` — confirmar com o usuário se o mapeamento Estudante I → {Livre, Demo} / Estudante II → {Livre, Demo, Simulado} reflete exatamente o que foi pedido.

## Dívida de testes

- [ ] Migração Prisma→mysql2 (`apps/api`) ainda não validada contra um MySQL real (`test:integration`, `db:migrate`, `db:seed`) — sem Docker/MySQL disponível nesta sessão. Rodar assim que houver um banco acessível.
- [ ] Teste de integração do gate de `SIMULADO` por papel/allow-list (`database.integration.ts`, caso "só ADMIN e ESTUDANTE_II podem iniciar modo SIMULADO") escrito mas não executado — requer MySQL real.
- [ ] `PATCH /admin/users/:id` (alteração de papel/status, proteção contra autoalteração) ainda sem teste automatizado dedicado — coberto apenas por typecheck e revisão de código.
- [ ] Nit não bloqueante (Validator): `seed.ts` usa isolamento `SERIALIZABLE` onde o Prisma original usava padrão — mais estrito, sem risco, não corrigido por ser inofensivo.
- [ ] Nit não bloqueante (Validator): lógica de "contest + versão mais recente" duplicada entre `server.ts` (`/v1/contests`) e `admin.ts` (`catalog()`) — oportunidade de extrair um helper comum, não corrigido nesta tarefa.
