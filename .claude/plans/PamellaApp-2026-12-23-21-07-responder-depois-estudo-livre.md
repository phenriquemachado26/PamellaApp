# Plano: Permitir marcar "Responder depois" no Estudo livre (LIVRE)

## Objetivo

No modo `LIVRE` (Estudo livre), hoje o estudante só avança para a próxima questão depois de
selecionar uma alternativa e clicar em "Confirmar resposta" — não há como pular uma questão que
não sabe responder. Pedido explícito do usuário: permitir marcar "vou responder depois" e seguir
para a próxima questão sem confirmar.

## Contexto

- Nos modos `SIMULADO`/`DEMO` isso já existe: botão "Marcar revisão" (campo `Answer.review`),
  "Limpar resposta" e navegação livre entre questões (mapa de questões, sem bloqueio em "Próxima").
- Só o modo `LIVRE` bloqueia o botão "Próxima" enquanto a resposta não estiver confirmada:
  `disabled={active.mode==='LIVRE'&&!locked}` (web) / `disabled={active.mode==='LIVRE'&&!confirmed}` (mobile).
- O campo `review` já existe no schema `Answer` (`packages/contracts`) e já é ignorado pelo cálculo
  de resultado (`packages/domain/src/index.ts:result` trata resposta `LIVRE` não confirmada como
  "em branco", independentemente de `review`). **Não é necessária nenhuma mudança de domínio,
  contrato ou API** — a mudança é só de UI (web + mobile), reaproveitando o campo já existente.
- Nenhuma regra `confirmada` em `docs/RegrasNegocio.md` (RN-STUDY-002) contradiz isso: ela trata do
  sorteio/início instantâneo do modo `LIVRE`, não da navegação dentro da sessão.

## Arquivos envolvidos

- `apps/web/app/page.tsx` (tela `exam`, ramo `LIVRE`)
- `apps/mobile/app/index.tsx` (tela `exam`, ramo `LIVRE`)
- `docs/RegrasNegocio.md` (nova regra `RN-STUDY-007`)
- `docs/Progresso.md`

## Etapas

1. Web: ao lado de "Confirmar resposta" (quando não confirmada), adicionar botão "Responder depois"
   que alterna `review` (`update({review:!a.review})`), com rótulo "Marcada para depois" quando
   `a.review` for verdadeiro. Ajustar o `disabled` do botão "Próxima" para liberar quando `a.review`
   for verdadeiro, mesmo sem confirmar. Ao confirmar a resposta, zerar `review` (`confirmed:true,review:false`).
2. Mobile: mesma mudança equivalente em `apps/mobile/app/index.tsx` (botão + desbloqueio de "Próxima").
3. Atualizar `docs/RegrasNegocio.md` com `RN-STUDY-007` (status `confirmada`, origem: pedido explícito
   do usuário) e sua linha de rastreabilidade/histórico.
4. Rodar `npm run typecheck` e os testes existentes relevantes (`packages/domain` já cobre o
   comportamento de `result`/`setAnswer`, que não muda).

## Sincronização de documentação

| Documento | Previsto | Motivo |
| --- | --- | --- |
| `docs/RegrasNegocio.md` | atualizado | nova regra de navegação no modo `LIVRE` (RN-STUDY-007) |
| `docs/Arquitetura.md` | n/a | documento permanente ainda não criado neste projeto; mudança é só de UI, sem impacto de camada/módulo/schema |
| `docs/Organograma.md` | n/a | documento permanente ainda não criado neste projeto; não altera fluxo entre módulos |
| `docs/Infraestrutura.md` | sem alteração | nenhuma mudança de Docker/deploy/env |
| `docs/API.md` | n/a | documento ainda não existe; mudança não altera rota/payload/API |
| `docs/Frontend.md` | atualizado | mudança de componente/tela (botão novo e desbloqueio de navegação na tela de questão) — primeira alteração de tela desde a criação do documento |
| `docs/Auth.md` | sem alteração | não altera autenticação/autorização |
| `docs/RAG.md` | n/a | documento ainda não criado |
| `docs/Progresso.md` | atualizado | sempre |
| `docs/Memoria.md` | sem alteração | nenhum aprendizado não óbvio/armadilha de ambiente além do já registrado |
| `docs/Harness.md` | n/a | documento ainda não criado; não altera papéis/fluxo de aprovação |

## Validação

- [ ] Validator aprovou.
- [ ] Tester aprovou.
- [ ] Security Specialist aprovou.
- [ ] Tabela de sincronização preenchida com o estado real e conferida contra o diff.
- [ ] Documentos condicionais cujo gatilho disparou foram criados.
- [ ] `docs/Progresso.md` atualizado.

## Riscos e decisões pendentes

- Nenhum risco de dados/segurança: a resposta marcada "para depois" continua sem seleção
  confirmada, contada como "em branco" no resultado, igual ao comportamento já existente quando o
  estudante simplesmente não responde.
