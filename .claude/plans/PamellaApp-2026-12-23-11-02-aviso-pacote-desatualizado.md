# Plano: Avisar o admin quando o pacote publicado estiver desatualizado

## Objetivo

Lembrar o administrador, de forma visível no painel, sempre que o banco de questões de
um concurso tiver mudado (criar/editar/publicar/inativar/excluir, unitário ou em lote,
ou importação em lote) desde o último "Gerar novo pacote" — sem automatizar a geração
em si, que continua manual.

## Contexto

Pedido explícito do usuário, depois de confirmar que **não** quer automatizar a geração
de pacote (RN-AUTH-005 continua valendo: pacotes publicados só mudam quando o admin
clica em "Gerar novo pacote"): "pode manter como está, apenas preciso de algo que lembre
o administrador, que deve gerar um novo pacote, sempre que algo for alterado".

Mecanismo: comparar, para cada concurso, o conjunto de `versionId` das questões
`PUBLICADA` e não anuladas atuais com o conjunto de `versionId` já embutido no último
`ContentPackage` gerado para a versão de edital vigente desse concurso. Qualquer
diferença (criar, editar — sempre gera `versionId` novo —, alternar status, excluir, ou
editar a regra do concurso, que também muda a versão de edital vigente e portanto não
tem pacote correspondente ainda) já aparece como "pendente", sem precisar de um campo
novo no banco nem hashing sensível a ordenação.

## Arquivos envolvidos

- `apps/api/src/content.ts` (nova função `pendingPublish`)
- `apps/api/src/admin.ts` (`GET /admin/contests` passa a incluir `pendingPublish`)
- `apps/web/app/admin/page.tsx` (aviso na aba "Pacotes" + indicador na aba)

## Etapas

1. `pendingPublish(contestId)`: busca a `ContestVersion` vigente, monta o conjunto de
   `versionId` das questões que entrariam num pacote novo (mesma query de
   `publishPackage`, sem inserir nada) e compara com o conjunto de `versionId` do último
   `ContentPackage` da mesma `ContestVersion` (se não houver nenhum, considera pendente).
2. `GET /admin/contests` embute `pendingPublish:boolean` em cada concurso.
3. Aba "Pacotes": aviso (`"notice warn"`) por concurso quando `pendingPublish`; indicador
   visual no botão da aba "Pacotes" quando qualquer concurso estiver pendente.

## Sincronização de documentação

| Documento | Previsto | Motivo |
| --- | --- | --- |
| `docs/RegrasNegocio.md` | atualizado | RN-AUTH-005 ganha condição nova (aviso de pacote desatualizado) |
| `docs/Infraestrutura.md` | sem alteração | — |
| `docs/API.md` | atualizado | `GET /admin/contests` passa a incluir `pendingPublish` |
| `docs/Frontend.md` | atualizado | novo aviso/indicador na aba "Pacotes" |
| `docs/Progresso.md` | atualizado | sempre |

## Validação

- [x] Typecheck completo (7 workspaces) limpo.
- [x] `npm test`: 11/11, sem regressão.
- [x] Revisão própria: leitura sem transação (não há escrita), sem N+1 custoso (uma
      consulta por concurso, poucos concursos esperados).
- [x] Tabela de sincronização preenchida com o estado real.
- [x] `docs/Progresso.md` atualizado.

## Riscos e decisões pendentes

- Comparação é por conjunto de `versionId`, não por conteúdo serializado — correto e
  mais barato, mas depende de toda edição realmente gerar `versionId` novo (já é o
  comportamento confirmado de todas as rotas de escrita existentes).
