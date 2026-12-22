# CLAUDE.md — PamellaApp

## Ordem obrigatória de leitura

Antes de qualquer plano, leitura de código, comando ou alteração:

1. `~/.claude/CLAUDE.md`
2. `./CLAUDE.md` (este arquivo)
3. `./docs/RegrasNegocio.md`, se existir
4. `./docs/Arquitetura.md`, se existir
5. `./docs/Organograma.md`, se existir
6. `./docs/Infraestrutura.md`, se existir
7. `./docs/API.md`, se existir
8. `./docs/Frontend.md`, se existir
9. `./docs/Auth.md`, se existir
10. `./docs/RAG.md`, se existir
11. `./docs/Progresso.md`, se existir
12. `./docs/Memoria.md`, se existir
13. `./docs/Harness.md`, se existir
14. `./docs/especificacao.txt` e `./docs/homologacao.md` — escopo funcional de referência e pendências de homologação

## Regras obrigatórias

- Ler o CLAUDE.md global antes deste arquivo.
- Ler este arquivo antes de criar planos.
- Ler este arquivo antes de executar alterações.
- Consultar `docs/RegrasNegocio.md` antes de alterar comportamento do sistema, quando o documento existir.
- Seguir o protocolo retrieval-first de `docs/RAG.md` antes de leitura ampla de código, quando o documento existir.
- Iniciar tarefas não triviais em modo plan.
- Criar planos em `.claude/plans/`, sempre na raiz deste projeto, nunca em subdiretório de trabalho.
- Nomear planos com nome da pasta, timestamp e sufixo descritivo.
- Não sobrescrever arquivos sem confirmação.
- Consultar documentação antes de alterar API, frontend, autenticação, banco ou infraestrutura.
- Executar a sincronização obrigatória de documentação ao fim de **toda** implementação, conforme a seção `## Sincronização de documentação` deste arquivo.
- Utilizar Planner, Coder, Validator, Tester e Security Specialist nas tarefas não triviais.
- Uma tarefa só está concluída após aprovação do Validator, Tester e Security Specialist e com a tabela de sincronização preenchida.

## Stack confirmada

- Objetivo: plataforma independente de estudo por questões para concurso (CFS/PMESP), sem vínculo oficial com PMESP ou VUNESP.
- Frontend web: Next.js, PWA, IndexedDB, pt-BR.
- Mobile: Expo Router / React Native (Android/iOS), SQLite, SecureStore.
- Backend: Fastify (`apps/api`), Node.js >= 22.13.
- Banco de dados: MySQL 8.4.
- ORM: Prisma (`@prisma/client` 6.19.0) — única camada de acesso ao banco; não criar conexões mysql2/raw paralelas.
- Autenticação: Google OAuth (`google-auth-library`), sessões rotativas via cookie (`@fastify/cookie`), MFA TOTP para admin.
- API própria: sim (Fastify, `/api/v1`, Swagger em desenvolvimento).
- APIs externas: Google OAuth.
- Docker: apenas para MySQL local de desenvolvimento (`docker-compose.yml`). Deploy real ainda a definir (Hostinger — ver `docs/Infraestrutura.md`).
- Testes: `node --test` (unit/integration), Playwright (e2e), `tsc --noEmit` (typecheck).

## Comandos

- Instalação: `npm ci`
- Desenvolvimento: `npm run dev:api`, `npm run dev:web`, `npm run dev:mobile`
- Build: `npm run build`
- Typecheck: `npm run typecheck`
- Testes: `npm test`, `npm run test:integration`, `npm run test:e2e`
- Banco: `npm run db:generate`, `npm run db:migrate`, `npm run db:seed`
- Docker (MySQL local): `docker compose up -d`

## Regras de negócio

- `docs/RegrasNegocio.md` ainda não existe neste projeto. Até ser criado, consultar `docs/especificacao.txt` e `docs/homologacao.md` como fonte de regras, e tratar qualquer regra extraída do código como `⚠ inferida` até confirmação do usuário.
- Quando `docs/RegrasNegocio.md` for criado, seguir as regras do CLAUDE.md global: ID estável `RN-<DOMINIO>-<NNN>`, status (`confirmada`/`⚠ inferida`/`a definir`/`revogada`), nunca apagar regra.

## Sincronização de documentação

Regra herdada de `~/.claude/CLAUDE.md`, seção `Sincronização obrigatória de documentação`, que é a fonte única. Replicada aqui para leitura sem o arquivo global à mão.

Toda tarefa que altere código, configuração, schema, API, autenticação, infraestrutura ou documentação técnica somente está concluída depois que os onze documentos abaixo forem avaliados e cada um receber um estado explícito: `atualizado`, `criado`, `sem alteração` ou `n/a`.

| Documento | Gatilho | Sem gatilho |
| --- | --- | --- |
| `docs/RegrasNegocio.md` | comportamento, validação, permissão, máquina de estado ou regra de cálculo mudou | `sem alteração` |
| `docs/Arquitetura.md` | camada, módulo, padrão, dependência, fluxo de dados, schema ou decisão arquitetural mudou — regenerar também `docs/arquitetura.html` via skill `archify`, quando disponível | `sem alteração` |
| `docs/Organograma.md` | módulo, camada, fluxo de negócio, tela, integração externa ou relação entre componentes mudou de forma que o diagrama fique desatualizado | `sem alteração` |
| `docs/Infraestrutura.md` | Docker, Compose, deploy, rede, volume, variável de ambiente, build ou observabilidade mudou | `sem alteração` / `n/a` |
| `docs/API.md` | rota, método, payload, header, código HTTP, autenticação de endpoint, paginação ou filtro mudou | `sem alteração` / `n/a` |
| `docs/Frontend.md` | componente, tela, rota de UI, token de design, padrão de estado ou acessibilidade mudou | `sem alteração` / `n/a` |
| `docs/Auth.md` | authn, authz, sessão, token, papel, permissão ou política de senha mudou | `sem alteração` / `n/a` |
| `docs/RAG.md` | fonte indexada, corpus, exclusão de segurança ou capacidade do ambiente mudou | `sem alteração` |
| `docs/Progresso.md` | **sempre** — toda tarefa concluída gera uma linha | nunca `sem alteração` |
| `docs/Memoria.md` | aprendizado não óbvio, armadilha de ambiente, comando descoberto ou decisão com motivo | `sem alteração` |
| `docs/Harness.md` | papel, agente, fluxo de aprovação ou ferramenta do harness mudou | `sem alteração` |

Como ler a tabela:

- `sem alteração` é julgamento declarado, não silêncio. Documento não avaliado bloqueia a conclusão da tarefa.
- `n/a` vale apenas para documento condicional que este projeto legitimamente não tem.
- Gatilho disparado em documento condicional ausente **obriga a criar o documento**, a partir de `~/.claude/templates/init-project/<Nome>.md.tpl.md`.
- Documento `atualizado` ganha linha datada no seu `## Histórico`. Documento `sem alteração` não recebe linha.

Estado inicial deste projeto (em 2026-12-22):

- `docs/Infraestrutura.md`: criado nesta tarefa.
- `docs/API.md`: não existe — criar quando a primeira alteração de contrato de API for feita a partir de agora.
- `docs/Frontend.md`: não existe — criar quando a primeira alteração de tela/componente for feita a partir de agora.
- `docs/Auth.md`: não existe — criar quando a primeira alteração de autenticação for feita a partir de agora.
- `docs/RegrasNegocio.md`, `docs/Arquitetura.md`, `docs/Organograma.md`, `docs/RAG.md`, `docs/Harness.md`: documentos permanentes ainda **não criados** neste projeto. Recomenda-se rodar `/init-project` para gerar a estrutura completa de governança; não foram criados nesta tarefa por estarem fora do escopo pedido.
- `docs/Progresso.md`: criado nesta tarefa.
- `docs/Memoria.md`: não existe ainda.

## Regras de recuperação de contexto

- `docs/RAG.md` ainda não existe. Até ser criado, seguir a ordem padrão do CLAUDE.md global: regras de negócio → observações/corpus → busca de símbolo → leitura de arquivos.
- Nunca indexar `.env`, secrets, chaves, tokens ou dados pessoais.
- `/learn-codebase` é opt-in e caro — só com confirmação explícita.

## Regras de autenticação

- Senhas locais (se houver) devem usar Argon2id; login principal é Google OAuth (sem senha própria armazenada).
- Nunca registrar credenciais, tokens ou segredos TOTP em logs.
- Consultar `docs/Auth.md` antes de alterar autenticação, quando o documento existir.

## Regras de infraestrutura

- Consultar `docs/Infraestrutura.md` antes de alterar Docker, deploy, variáveis de ambiente ou banco de produção.
- Alterações de infraestrutura exigem confirmação do usuário antes de executar.
- Nenhum valor real de secret deve ser registrado em `docs/Infraestrutura.md`, commits ou logs.

## Referências

Documentos permanentes — devem existir e sempre entrar na sincronização; neste projeto ainda faltam ser criados (ver seção de sincronização acima):

- Regras de negócio: `docs/RegrasNegocio.md`
- Arquitetura: `docs/Arquitetura.md`
- Organograma: `docs/Organograma.md`
- RAG: `docs/RAG.md`
- Harness: `docs/Harness.md`
- Progresso: `docs/Progresso.md`
- Memória: `docs/Memoria.md`

Documentos condicionais — existem quando o projeto os justifica:

- Infraestrutura: `docs/Infraestrutura.md`
- API: `docs/API.md`
- Frontend: `docs/Frontend.md`
- Auth: `docs/Auth.md`

Documentação funcional de referência já existente neste projeto:

- Escopo funcional: `docs/especificacao.txt`
- Pendências de homologação e implantação: `docs/homologacao.md`
