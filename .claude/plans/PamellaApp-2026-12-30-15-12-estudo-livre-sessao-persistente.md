# Plano: Estudo livre — ocultar perguntas já respondidas e sessão sempre aberta

## Contexto

Hoje, no modo `LIVRE` (Estudo livre), uma tentativa sorteia **todo** o banco publicado de uma vez (`packages/domain/src/index.ts:selectQuestions`, `questionIds` = banco inteiro embaralhado) e a navegação (`pos`) é um índice sequencial fixo nesse array. Dois problemas, conforme relatado pelo usuário:

1. Ao sair da sessão (botão "Sair" → "Continuar depois", ou fechar o app) e voltar, tanto web (`apps/web/app/page.tsx:resume`) quanto mobile (`apps/mobile/app/index.tsx`, botões "Continuar estudo"/"Retomar sessão em andamento") fazem `setPos(0)` — ou seja, sempre reabre na primeira posição do array, mostrando de novo perguntas já confirmadas, em vez de ir direto para a próxima pendente.
2. O botão "Finalizar" aparece sempre, inclusive no modo `LIVRE`, permitindo encerrar a sessão manualmente a qualquer momento — documentado como comportamento confirmado em `docs/RegrasNegocio.md` (RN-STUDY-008, linha "Estudante quer parar antes de esgotar o banco"). O usuário pediu explicitamente para remover essa possibilidade: a sessão livre deve ficar **sempre aberta** até todas as perguntas do sorteio atual serem respondidas — só aí ela se encerra e recomeça sozinha (isso já existe: `RN-STUDY-008`, efeito "reinício automático ao esgotar o banco", `apps/web/app/page.tsx:68` e `apps/mobile/app/index.tsx:28`).

Confirmado com o usuário (via AskUserQuestion):
- Remover de vez o botão/ação de finalizar manualmente no modo `LIVRE` (Demonstração e Simulado continuam como estão).
- "Próxima"/"Anterior" e a retomada da sessão devem pular automaticamente as perguntas já confirmadas, circulando só entre as pendentes (não respondidas, ou marcadas "responder depois" mas ainda não confirmadas).
- Ele pode sair para a Home normalmente; se clicar em "Estudo livre" de novo com uma sessão `LIVRE` já ativa, deve retomar direto na próxima pendente (não dar erro, não começar uma sessão nova).

Isso **revoga** a exceção documentada em RN-STUDY-008 ("finalizar manualmente a qualquer momento") e formaliza o novo comportamento como regra nova — ver seção de sincronização abaixo. Nenhuma mudança de schema, API ou domínio compartilhado é necessária: tudo já existe em `Answer.confirmed`/`Answer.review` (`packages/contracts`) e no array `questionIds` da tentativa.

## Arquivos envolvidos

- `apps/web/app/page.tsx` — tela `exam` (modo `LIVRE`), `resume()`, botão/card "Estudo livre", modais `finish`/`exit`.
- `apps/mobile/app/index.tsx` — mesmos pontos equivalentes (`start`, `end`, `nav`, botões Home/Estudar/exam).
- `docs/RegrasNegocio.md` — nova regra `RN-STUDY-009`; atualizar tabela de decisão de `RN-STUDY-008`; atualizar rastreabilidade e histórico.
- `tests/web.spec.ts` — ajustar/estender os testes existentes de RN-STUDY-007/008 para cobrir o novo comportamento.
- `docs/Progresso.md` — linha da tarefa (sempre).

## Abordagem

### 1. Helper de navegação "pendente" (só para modo `LIVRE`)

Em cada app, adicionar duas funções puras pequenas (próximas ao topo do arquivo, junto das demais funções utilitárias do componente):

```ts
function firstPending(ids: string[], answers: Record<string, {confirmed?: boolean}>) {
  const i = ids.findIndex(id => !answers[id]?.confirmed);
  return i === -1 ? 0 : i;
}
function neighborPending(ids: string[], answers: Record<string, {confirmed?: boolean}>, from: number, dir: 1 | -1) {
  for (let i = from + dir; i >= 0 && i < ids.length; i += dir) if (!answers[ids[i]]?.confirmed) return i;
  return null;
}
```

Usadas apenas quando `active.mode==='LIVRE'`; os demais modos (`DEMO`/`SIMULADO`) mantêm a navegação sequencial atual (eles já têm "Mapa de questões" para pular livremente e permissão de finalizar antes do fim).

### 2. Web (`apps/web/app/page.tsx`)

- `resume` (linha 76): se `active.mode==='LIVRE'`, `setPos(firstPending(active.questionIds, active.answers))`; senão mantém `setPos(0)`.
- Card "Estudo livre" da Home (dentro do `grid2`, `onClick={()=>begin('LIVRE')}`): trocar para o mesmo padrão do botão "Começar a estudar" — se já existe `active`, chama `resume()` em vez de `begin('LIVRE')` (que hoje erra com "Conclua ou retome a sessão em andamento.").
- Dentro da IIFE da tela `exam` (linha 85):
  - Calcular `next`/`prev` com `neighborPending`/índice sequencial conforme o modo, substituindo a condição `pos<active.questionIds.length-1` e `disabled={pos===0}`.
  - Botão "Finalizar" (`onClick={()=>setModal('finish')}`): só renderizar quando `active.mode!=='LIVRE'`.
- Modal `exit` (linha 91): só mostrar o botão "Finalizar agora" (`onClick={()=>setModal('finish')}`) quando `active?.mode!=='LIVRE'`.

### 3. Mobile (`apps/mobile/app/index.tsx`)

- Botão "Começar a estudar"/"Continuar estudo" na Home (linha 38) e "Retomar sessão em andamento" em Estudar (linha 39): mesmo ajuste — `setPos(active.mode==='LIVRE'?firstPending(active.questionIds,active.answers):0)`.
- Card "Estudo livre" (linha 38, `onPress={()=>void start('LIVRE')}`): se já existe `active` com `mode==='LIVRE'`, retomar (`setPos(firstPending(...));setScreen('exam')`) em vez de chamar `start('LIVRE')` de novo (hoje isso cria uma tentativa duplicada e abandona a anterior, por `start` não checar `active` como o `begin` do web faz).
- Botões Anterior/Próxima da tela `exam` (linha 40): usar `neighborPending` para LIVRE, igual ao web.
- Botão "Finalizar" (`onPress={end}`, linha 40): só renderizar quando `active.mode!=='LIVRE'`.
- `nav()` (sair da sessão, linha 32): já não oferece atalho de finalizar — não precisa mudar.

### 4. `docs/RegrasNegocio.md`

- Atualizar a linha da tabela de decisão de `RN-STUDY-008` ("Estudante quer parar antes de esgotar o banco…") para refletir que essa exceção foi revogada, com data e referência à nova regra.
- Criar `RN-STUDY-009 — Modo livre: perguntas confirmadas ficam ocultas e a sessão não pode ser finalizada manualmente`, tela T-02, status `confirmada`, origem = pedido explícito do usuário nesta conversa, com tabela cobrindo: navegação pula perguntas confirmadas; retomar a sessão (Home/"Estudo livre"/"Retomar") leva direto à próxima pendente; botão "Finalizar" não existe mais no modo `LIVRE`; único jeito de encerrar continua sendo o reinício automático de RN-STUDY-008 ao confirmar todas.
- Adicionar entrada em `## Histórico` e nas tabelas de rastreabilidade (arquivo/teste) junto de RN-STUDY-007/008.

### 5. Testes (`tests/web.spec.ts`)

Estender o teste existente de "estudo livre reinicia automaticamente ao esgotar o banco" (ou adicionar um novo, próximo a ele) cobrindo:
- Responder uma questão, sair (ou simular reload do estado), reabrir — a questão respondida não deve reaparecer antes das demais.
- O botão "Finalizar" não deve existir na tela enquanto o modo ativo for `LIVRE`.

## Sincronização de documentação

| Documento | Previsto | Motivo |
| --- | --- | --- |
| `docs/RegrasNegocio.md` | atualizado | Nova regra RN-STUDY-009 + revogação parcial de exceção em RN-STUDY-008 |
| `docs/Arquitetura.md` | sem alteração | Nenhuma mudança de camada/dependência/schema |
| `docs/Organograma.md` | sem alteração | Nenhuma tela/fluxo novo, só ajuste de navegação dentro de T-02 |
| `docs/Infraestrutura.md` | sem alteração | Nenhuma mudança de infra |
| `docs/API.md` | n/a | Nenhuma rota/contrato de API alterado |
| `docs/Frontend.md` | sem alteração (avaliar no fim; atualizar se mudar padrão de componente) | Mudança é lógica de navegação, não novo componente/token de design |
| `docs/Auth.md` | n/a | Sem relação com autenticação |
| `docs/RAG.md` | sem alteração | Sem mudança de corpus/capacidade |
| `docs/Progresso.md` | atualizado | sempre |
| `docs/Memoria.md` | sem alteração | Nenhum aprendizado de ambiente/armadilha novo esperado |
| `docs/Harness.md` | sem alteração | Nenhuma mudança de papel/agente/harness |

## Validação

- [ ] Validator aprovou.
- [ ] Tester aprovou (`npm test`, e os testes novos/ajustados em `tests/web.spec.ts`).
- [ ] Security Specialist aprovou (mudança é só de UI/navegação local; sem novo endpoint, sem dado sensível).
- [ ] Tabela de sincronização preenchida com o estado real e conferida contra o diff.
- [ ] `docs/Progresso.md` atualizado.

## Riscos e decisões pendentes

- Nenhum risco de dado (não há mudança de schema/API). Risco principal é regressão de UX se o helper de "próxima pendente" não tratar corretamente o caso em que todas as perguntas restantes já foram confirmadas (nesse caso o efeito de reinício automático de RN-STUDY-008 já deve ter dessincronizado `active` antes que o usuário consiga clicar em algo — cobrir com teste).
