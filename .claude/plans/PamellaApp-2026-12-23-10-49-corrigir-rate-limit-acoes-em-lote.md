# Plano: Corrigir "Rate limit exceeded" nas ações em lote do banco de questões

## Objetivo

Corrigir o erro relatado pelo usuário ao excluir questões em lote: "Rate limit
exceeded, retry in 26 seconds".

## Contexto

A tarefa anterior (`PamellaApp-2026-12-23-10-38-acoes-em-lote-questoes.md`) implementou
as ações em lote chamando, pelo cliente, as rotas existentes de item único
(`POST /admin/questions/:id/status`, `DELETE /admin/questions/:id`) uma vez por id
selecionado, em sequência — mesmo padrão já usado no painel de tentativas por usuário.

Causa raiz: `apps/api/src/app.ts` registra `@fastify/rate-limit` globalmente com
`max:120` requisições por IP por minuto (`timeWindow:'1 minute'`), sem exceção para
rotas administrativas. Selecionar mais de ~120 questões (ex.: "selecionar todas" com
itens-por-página 200/500/1000) gera mais de 120 requisições HTTP em sequência rápida,
estourando o limite no meio do lote — diferente do painel de tentativas, onde o volume
tipicamente selecionado por usuário é muito menor.

Correção: substituir o loop client-side por duas rotas novas de lote de verdade
(`POST /admin/questions/bulk-status`, `POST /admin/questions/bulk-delete`), que recebem
a lista de ids num único corpo de requisição e processam tudo em uma única transação no
servidor. Isso reduz N requisições HTTP para 1, eliminando o estouro de rate limit na
raiz (e não só paliativamente, ex. aumentando o limite global ou adicionando atraso
artificial entre chamadas) e é mais eficiente. Ids não encontrados são ignorados
silenciosamente (não abortam a transação inteira), mesma tolerância que uma falha
concorrente de outra aba já exigiria.

## Arquivos envolvidos

- `apps/api/src/admin.ts`
- `apps/web/app/admin/page.tsx`
- `docs/API.md`, `docs/RegrasNegocio.md`, `docs/Frontend.md`, `docs/Progresso.md`

## Etapas

1. `POST /admin/questions/bulk-status` — body `{ids:string[] (1–1000), status:'PUBLICADA'|'INATIVA'}`, uma transação, uma `QuestionVersion` nova + um `AuditLog` por id válido.
2. `POST /admin/questions/bulk-delete` — body `{ids:string[] (1–1000)}`, uma transação, hard delete + um `AuditLog` por id válido.
3. Frontend: `bulkQuestionStatus`/`bulkDeleteQuestions` passam a chamar essas rotas com uma única requisição, em vez de iterar chamando as rotas de item único.
4. Atualizar `docs/API.md` (rotas novas), `docs/RegrasNegocio.md` (RN-AUTH-005), `docs/Frontend.md` (componente de seleção em lote).

## Sincronização de documentação

| Documento | Previsto | Motivo |
| --- | --- | --- |
| `docs/RegrasNegocio.md` | atualizado | RN-AUTH-005: ação em lote passa a ser uma única requisição/transação, não mais N chamadas sequenciais |
| `docs/Arquitetura.md` | n/a | documento ainda não existe neste projeto |
| `docs/Organograma.md` | n/a | idem |
| `docs/Infraestrutura.md` | sem alteração | nenhuma mudança de deploy/infra/rate-limit global |
| `docs/API.md` | atualizado | duas rotas novas |
| `docs/Frontend.md` | atualizado | componente de seleção em lote passa a chamar rota de lote, não mais loop client-side |
| `docs/Auth.md` | sem alteração | mesma autenticação (`auth(req,true)`) das demais rotas admin |
| `docs/RAG.md` | n/a | documento ainda não existe neste projeto |
| `docs/Progresso.md` | atualizado | sempre |
| `docs/Memoria.md` | n/a | documento ainda não existe neste projeto |
| `docs/Harness.md` | n/a | documento ainda não existe neste projeto |

## Validação

- [x] Typecheck completo (7 workspaces) limpo.
- [x] `npm test`: 11/11, sem regressão.
- [x] Revisão própria: SQL parametrizado, `auth(req,true)` nas rotas novas, limite de tamanho do array (1–1000), ids ausentes não abortam a transação inteira.
- [x] Tabela de sincronização preenchida com o estado real.
- [x] `docs/Progresso.md` atualizado.

## Riscos e decisões pendentes

- Limite de 1000 ids por requisição escolhido para cobrir a maior opção de
  itens-por-página já existente na listagem (1000); acima disso, o admin precisaria
  repetir a ação por página — aceitável, não foi pedido suporte a mais que isso.
