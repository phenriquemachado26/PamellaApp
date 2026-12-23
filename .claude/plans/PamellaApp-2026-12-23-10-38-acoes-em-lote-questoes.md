# Plano: Ações em lote (inativar/excluir) no banco de questões

## Objetivo

Permitir que o admin selecione várias questões na listagem (uma a uma via checkbox,
ou todas da página atual via checkbox no cabeçalho) e aplique em lote: tornar
inativas, publicar ou excluir definitivamente.

## Contexto

Pedido explícito do usuário: "possibilitar inativar ou excluir em lotes (marcando
uma a uma ou marcando todas)". O painel já tinha os botões individuais por linha
(alternar status, excluir definitivamente) e já existia um precedente de seleção em
lote no próprio arquivo: a lista de tentativas de um usuário (`openAttempts`/`selected`)
já permitia marcar uma a uma ou "Selecionar todas" e excluir em lote, só que fazendo
um loop client-side chamando a rota de exclusão individual várias vezes — sem rota de
backend dedicada a lote.

Decisão de design: seguir exatamente esse mesmo precedente em vez de criar rotas novas
de backend. As rotas `POST /admin/questions/:id/status` e `DELETE /admin/questions/:id`
já existem, já são auditadas (`AuditLog`) e já são usadas uma a uma; a ação em lote no
cliente só precisa chamá-las em sequência para cada id selecionado. Isso significa:
nenhuma rota nova, nenhuma mudança de schema, nenhuma mudança de contrato de API —
só UI nova em `apps/web/app/admin/page.tsx`.

Seleção é por página (não atravessa páginas da listagem paginada), e é limpa
automaticamente ao trocar de busca, filtro de status, itens-por-página ou página —
evita que o admin exclua/inative por engano um item que não está mais visível.

## Arquivos envolvidos

- `apps/web/app/admin/page.tsx`

## Etapas

1. Estado novo `qSelected` (Set de ids) para a seleção da aba "Banco de questões".
2. Checkbox por linha + checkbox de "selecionar todas da página" no cabeçalho da tabela.
3. Limpar seleção ao mudar busca/status/itens-por-página/página.
4. Funções `bulkQuestionStatus(ids,status)` e `bulkDeleteQuestions(ids)`, reaproveitando
   `operation()` e as rotas já existentes, com confirmação única e mensagem com a
   quantidade de itens afetados.
5. Barra de ações em lote acima da tabela: contador de selecionadas + botões
   "Tornar inativas"/"Publicar"/"Excluir selecionadas", desabilitados quando nada
   selecionado ou durante outra operação em andamento (`busy`).

## Sincronização de documentação

| Documento | Previsto | Motivo |
| --- | --- | --- |
| `docs/RegrasNegocio.md` | atualizado | RN-AUTH-005 ganha linhas novas na tabela de decisão (seleção em lote, ações em lote, falha parcial) |
| `docs/Arquitetura.md` | n/a | documento ainda não existe neste projeto (gap pré-existente, fora do escopo desta tarefa) |
| `docs/Organograma.md` | n/a | idem |
| `docs/Infraestrutura.md` | sem alteração | nenhuma mudança de deploy/infra |
| `docs/API.md` | sem alteração | nenhuma rota nova nem mudança de contrato — reaproveita rotas já documentadas |
| `docs/Frontend.md` | atualizado | nova interação na tela "Banco de questões" (seleção em lote) |
| `docs/Auth.md` | sem alteração | nenhuma mudança de autenticação/autorização |
| `docs/RAG.md` | n/a | documento ainda não existe neste projeto |
| `docs/Progresso.md` | atualizado | sempre |
| `docs/Memoria.md` | n/a | documento ainda não existe neste projeto |
| `docs/Harness.md` | n/a | documento ainda não existe neste projeto |

## Validação

- [x] Typecheck completo (7 workspaces) limpo.
- [x] `npm test` (unit/integration): 11/11, sem regressão.
- [ ] e2e Playwright: sem cobertura da área administrativa neste projeto (gap pré-existente, não criado nesta tarefa).
- [x] Revisão própria (Validator/Security) descrita no resumo final — mudança é puramente
      aditiva no frontend, reaproveita rotas já autenticadas (`auth(req,true)`) e já
      auditadas; sem rota nova, sem mudança de schema.
- [x] Tabela de sincronização preenchida com o estado real.
- [x] `docs/Progresso.md` atualizado.

## Riscos e decisões pendentes

- Exclusão em lote é irreversível (hard delete, mesmo risco já aceito para a exclusão
  individual existente) — mitigado por confirmação única explícita informando a
  quantidade de questões antes de executar.
- Falha parcial no meio de um lote (ex.: uma questão já excluída por outra aba) interrompe
  a sequência e não limpa a seleção nem recarrega a lista automaticamente — mesmo
  comportamento já existente de `operation()` para qualquer erro; aceito como consistente
  com o resto do painel, não uma regressão nova.
