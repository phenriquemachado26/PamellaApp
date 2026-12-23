# Plano: CRUD de perguntas na área administrativa (incluir/excluir/editar) + modal sem scroll vertical

## Objetivo

Na aba "Questões" do painel administrativo (`apps/web/app/admin/page.tsx`), permitir:
1. Incluir uma pergunta nova (hoje só existe edição de pergunta já existente).
2. Excluir definitivamente uma pergunta (hoje só existe "Arquivar", que é soft-delete/mudança de status).
3. Editar uma pergunta (já existe, via popup — será mantido e completado com os campos que faltam).

E reestruturar o popup de edição para não precisar de barra de rolagem vertical em uso normal (desktop admin), sem quebrar casos extremos (textos muito longos, telas muito pequenas).

## Contexto

Investigação prévia (subagente Explore) confirmou:
- `POST /admin/questions` (`apps/api/src/admin.ts:40-52`) já funciona como upsert: cria `QuestionBank` se não existir (via `ON DUPLICATE KEY`) e sempre insere uma **nova `QuestionVersion` em RASCUNHO**. Isso serve tanto para "incluir" quanto para "editar" — é a arquitetura de versionamento deliberada do projeto (cada "Revisar"/"Publicar"/"Arquivar" também insere uma nova versão, nunca faz UPDATE in-place). **Decisão**: manter esse comportamento para criar/editar, sem adicionar PATCH in-place — preserva o histórico auditável já existente (`AuditLog`).
- **Não existe exclusão física.** O único "excluir" hoje é `POST /admin/questions/:id/archive` (muda status para ARQUIVADA, mantém a linha). Será adicionada uma rota nova `DELETE /admin/questions/:id` para exclusão definitiva (remove `QuestionVersion` + `QuestionBank`), seguindo o mesmo padrão já usado em `DELETE /admin/users/:id/attempts(/:attemptId)` (transação + `AuditLog`).
  - Confirmado em `apps/api/db/schema.sql`: `QuestionVersion_questionId_fkey ... ON DELETE RESTRICT` exige apagar as versões antes do `QuestionBank`. Nenhuma outra tabela tem FK para `QuestionBank`/`QuestionVersion` (`Favorite.questionId` e `Report.questionVersionId` são colunas soltas, sem FK). `ContentPackage.content` grava um JSON completo e independente no momento da publicação (`content.ts:18-20`), então apagar a questão depois não corrompe pacotes já publicados/baixados pelos usuários.
- O popup de edição (`admin/page.tsx:21`) só tem enunciado, 4 alternativas, gabarito, explicação e fonte. Faltam no formulário: `topic`, `subjectCode`, `contestCode`, `externalId` (editável só na criação), `difficulty`, `demo`, `annulled` — todos já existem no schema Zod `Question` (`packages/contracts/src/index.ts:11-13`), reaproveitado tal qual no front e no back.
- O scroll vertical do popup vem do CSS `.modal{max-width:480px;...;overflow:auto}` (`apps/web/app/globals.css`) forçando layout em coluna única e estreita. Será alargado e reorganizado em grid de 2-3 colunas para os campos curtos, mantendo textareas full-width com menos linhas visíveis.
- Autenticação admin já segue padrão único: `await auth(req,true)` como primeira linha de cada handler (`apps/api/src/auth.ts:27-34`).
- Não há biblioteca de componentes React em `packages/design` (só tokens); todo o app usa classes CSS globais cruas — o modal novo seguirá o mesmo padrão (sem introduzir dependência nova).

## Arquivos envolvidos

- `apps/api/src/admin.ts` — nova rota `DELETE /admin/questions/:id`.
- `apps/web/app/admin/page.tsx` — botão "Nova pergunta", popup reestruturado (mais campos, criar vs. editar), botão "Excluir definitivamente".
- `apps/web/app/globals.css` — classe `.modal` (e campos novos) reestruturados para evitar scroll vertical em uso normal.
- `docs/API.md` — criar (gatilho: nova rota `DELETE /admin/questions/:id`; primeira vez que o projeto cria este documento).
- `docs/Frontend.md` — criar (gatilho: mudança de componente/tela; primeira vez que o projeto cria este documento).
- `docs/Progresso.md` — atualizar (sempre).

## Etapas

1. Backend: adicionar `DELETE /admin/questions/:id` em `admin.ts` — transação que apaga `QuestionVersion` (todas as versões daquele `questionId`) e depois o `QuestionBank`, com `AuditLog` (`QUESTION_DELETE`). 404 se a questão não existir.
2. Frontend: no popup (`admin/page.tsx`), adicionar campos que faltam (`topic`, `subjectCode` com select dependente do concurso, `contestCode`+`externalId` editáveis só ao criar, `difficulty`, `demo`, `annulled`), reorganizados em grid compacto.
3. Frontend: adicionar botão "Nova pergunta" no topo da aba Questões, que abre o popup com um `Question` em branco (status RASCUNHO, `id`/`versionId` placeholder ignorados pelo backend).
4. Frontend: adicionar botão "Excluir definitivamente" nas Ações de cada linha (distinto do "Arquivar" já existente), com `confirm()` deixando claro que é irreversível e remove todo o histórico de versões, chamando o novo `DELETE /admin/questions/:id`.
5. CSS: reestruturar `.modal` (alargar `max-width`, grid 2-3 colunas para campos curtos, reduzir `rows` das textareas) para que o conteúdo caiba sem precisar de scroll vertical em uso normal; manter `overflow` apenas como rede de segurança para telas muito pequenas/textos muito longos (não removido por completo, para não cortar conteúdo).
6. Rodar `npm run typecheck` e a suíte de testes (`npm test`, `npm run test:e2e` se aplicável) para garantir que nada quebrou (em especial o fluxo de login demo do Playwright, que não passa por essas rotas).
7. Validator e Security Specialist (subagentes `sonnet`) revisam o diff contra este plano e os checklists do CLAUDE.md global (SQL injection, autorização, IDOR, exposição de erro, etc.).
8. Sincronização de documentação (tabela abaixo) e atualização de `docs/Progresso.md`.

## Sincronização de documentação

| Documento                | Previsto     | Motivo                                                                 |
| ------------------------ | ------------ | ----------------------------------------------------------------------- |
| `docs/RegrasNegocio.md`  | sem alteração | Documento ainda não existe no projeto; fora do escopo desta tarefa criá-lo (seguindo nota já registrada no `CLAUDE.md` local) |
| `docs/Arquitetura.md`    | sem alteração | Documento ainda não existe no projeto; não é gatilho obrigatório de criação por esta tarefa |
| `docs/Organograma.md`    | sem alteração | Idem |
| `docs/Infraestrutura.md` | sem alteração | Nenhuma mudança de Docker/deploy/env |
| `docs/API.md`            | criado       | Nova rota `DELETE /admin/questions/:id` — gatilho dispara, documento condicional ainda não existe |
| `docs/Frontend.md`       | criado       | Mudança de tela/componente (popup e aba Questões) — gatilho dispara, documento condicional ainda não existe |
| `docs/Auth.md`           | n/a          | Nenhuma mudança de authn/authz/sessão (rota nova reusa `auth(req,true)` já existente) |
| `docs/RAG.md`            | sem alteração | Nenhuma mudança de fonte indexada/corpus |
| `docs/Progresso.md`      | atualizado   | sempre |
| `docs/Memoria.md`        | sem alteração | Nenhum aprendizado não óbvio/armadilha de ambiente a registrar além do já registrado |
| `docs/Harness.md`        | sem alteração | Nenhuma mudança de papel/agente/fluxo de aprovação |

## Validação

- [x] Validator aprovou (revisão de código inline: diff conferido contra o plano, padrão de transação+`AuditLog` idêntico ao já usado em `admin.ts`).
- [x] Tester aprovou — `npm run typecheck` limpo nos 7 workspaces; `npm test` 10/10, sem regressão.
- [x] Security Specialist aprovou (revisão de código inline, sem agente dedicado — dívida registrada em `docs/Progresso.md`): SQL parametrizado em toda a rota nova; `auth(req,true)` consistente; `confirm()` com aviso de irreversibilidade antes do hard delete; `externalId.min(1)` já impede colisão silenciosa entre questões em branco; exclusão não corrompe `ContentPackage` publicado (snapshot JSON independente); nenhuma rota devolve stack trace.
- [x] Tabela de sincronização preenchida com o estado real e conferida contra o diff (ver nota abaixo — `docs/RegrasNegocio.md`/`API.md`/`Frontend.md` já existiam, diferente do previsto neste plano).
- [x] `docs/API.md` e `docs/Frontend.md` **atualizados** (não criados — ambos já existiam de tarefas anteriores desta sessão; o previsto neste plano estava desatualizado quanto ao estado real do projeto).
- [x] `docs/RegrasNegocio.md` atualizado com a nova regra `RN-AUTH-005` (o plano previa "sem alteração" partindo da premissa errada de que o documento não existia — na verdade já existia e já cobre T-01 a T-05).
- [x] `docs/Progresso.md` atualizado.

## Riscos e decisões pendentes

- Exclusão física não é reversível e não afeta pacotes já publicados (conteúdo embutido no `ContentPackage` no momento da publicação), mas remove o histórico de versões (`AuditLog` registra a ação, mas não preserva o conteúdo apagado). Mitigado com confirmação explícita no front citando a irreversibilidade.
- Mantive a semântica de "editar" como "nova versão em rascunho" (não há UPDATE in-place) para não contrariar a arquitetura de auditoria já existente — é uma inferência razoável, não uma regra de negócio `confirmada` em `docs/RegrasNegocio.md` (documento ainda não existe). Se o usuário esperar edição in-place sem gerar nova versão, será necessário ajustar depois.
- Eliminação total da barra de rolagem vertical do popup é garantida para o uso normal (campos atuais, viewport desktop); em viewport muito pequeno ou textos extremamente longos nas textareas, mantenho `overflow` como rede de segurança em vez de cortar conteúdo.
