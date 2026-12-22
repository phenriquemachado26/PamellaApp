# Plano: 3 tipos de usuário (Administrador / Estudante I / Estudante II)

## Objetivo

Implementar o modelo de papéis de usuário pedido: `ADMIN`, `ESTUDANTE_I`, `ESTUDANTE_II`. Login Google cria conta como `ESTUDANTE_I` por padrão. `phenriquemachado26@gmail.com` inicia como `ADMIN` na primeira criação de conta. Administrador pode migrar qualquer usuário entre os três tipos (exceto a própria conta, por segurança). Estudante I só pratica no modo livre/demonstração; Estudante II e Administrador também têm acesso ao modo simulado estruturado.

## Contexto

- Schema atual (`apps/api/db/schema.sql`) tem `User.role VARCHAR(20) DEFAULT 'STUDENT'`, usado hoje só como `STUDENT`/`ADMIN`.
- `apps/api/src/auth.ts` → `upsertUser()` cria o usuário via `INSERT ... ON DUPLICATE KEY UPDATE`, sem definir role explicitamente (cai no default do schema).
- `apps/api/src/admin.ts` → `PATCH /admin/users/:id` já existe mas só aceita trocar `status` (ACTIVE/BLOCKED), não `role`.
- `apps/api/src/sync.ts` → `processEvent()` já valida o modo da tentativa (`LIVRE`/`DEMO`/`SIMULADO`) mas não considera o papel do usuário.
- Não existe ainda `docs/RegrasNegocio.md` nem `docs/Auth.md` neste projeto.
- Fora de escopo deste plano (pendente de confirmação com o usuário, tratado à parte): aplicar o schema/dados no banco de produção real e a reinterpretação do "estudo offline" como cache transparente em vez de download manual de pacotes.

## Arquivos envolvidos

- `apps/api/db/schema.sql`
- `apps/api/src/auth.ts`
- `apps/api/src/admin.ts`
- `apps/api/src/sync.ts`
- `apps/web/app/page.tsx`, `apps/web/app/admin/page.tsx`
- `apps/mobile/app/index.tsx`
- `docs/RegrasNegocio.md` (criar)
- `docs/Auth.md` (criar)
- `docs/Progresso.md`

## Etapas

1. Ajustar `schema.sql`: default de `role` passa de `STUDENT` para `ESTUDANTE_I`.
2. `auth.ts`: `upsertUser` define `role` explicitamente no INSERT — `ADMIN` se o e-mail for o do administrador inicial, senão `ESTUDANTE_I`; o `ON DUPLICATE KEY UPDATE` não mexe em `role` (preserva decisões de gestão de usuários feitas depois pelo administrador).
3. `admin.ts`: `PATCH /admin/users/:id` passa a aceitar `role` opcional (`ADMIN`/`ESTUDANTE_I`/`ESTUDANTE_II`) além de `status`; bloqueia alteração da própria conta também para `role` (mesma proteção que já existe para `status`); grava no `AuditLog` o que mudou.
4. `sync.ts`: `processEvent` passa a receber o papel do usuário; modo `SIMULADO` é rejeitado com 403 para `ESTUDANTE_I`.
5. Front-end (web e mobile): esconder/desabilitar a opção "Simulado de concurso" para quem é `ESTUDANTE_I`, evitando que o usuário veja uma ação que o backend vai recusar.
6. Criar `docs/RegrasNegocio.md` com as regras RN-AUTH-001 a 003 e RN-STUDY-001, todas `confirmada` (correspondem exatamente ao que o usuário pediu).
7. Criar `docs/Auth.md` descrevendo o modelo de papéis.
8. Atualizar `docs/Progresso.md`.
9. Testes: estender `apps/api/src/auth.test.ts` (bootstrap do primeiro admin) e criar teste para a restrição de modo por papel em `sync.ts`; typecheck completo.
10. Revisão independente (Validator/Security) via agente separado antes de considerar concluído.

## Sincronização de documentação

| Documento                | Previsto                                    | Motivo                           |
| ------------------------ | ------------------------------------------- | --------------------------------- |
| `docs/RegrasNegocio.md`  | criado | primeira vez que o projeto formaliza regra de negócio; comportamento de papéis mudou |
| `docs/Arquitetura.md`    | sem alteração | nenhuma camada/padrão arquitetural novo, só dado de domínio (role) |
| `docs/Organograma.md`    | sem alteração | nenhum fluxo de tela novo |
| `docs/Infraestrutura.md` | sem alteração | nenhuma mudança de deploy/infra nesta etapa |
| `docs/API.md`            | n/a | API.md ainda não existe neste projeto; contrato de `/admin/users/:id` muda mas documento API condicional não foi acionado até agora — será avaliado na resposta final |
| `docs/Frontend.md`       | sem alteração | ajuste pontual de visibilidade condicional, não um componente/tela nova |
| `docs/Auth.md`           | criado | authz mudou (3 papéis, bootstrap de admin, regra de migração) |
| `docs/RAG.md`            | sem alteração | nenhuma mudança de fonte indexada |
| `docs/Progresso.md`      | atualizado | sempre |
| `docs/Memoria.md`        | sem alteração | nada não óbvio a registrar além do já coberto pelas regras de negócio |
| `docs/Harness.md`        | sem alteração | nenhuma mudança de papel/fluxo de agente |

## Validação

- [ ] Validator aprovou.
- [ ] Tester aprovou (typecheck + testes unitários).
- [ ] Security Specialist aprovou.
- [ ] Tabela de sincronização preenchida com o estado real e conferida contra o diff.
- [ ] Documentos condicionais cujo gatilho disparou foram criados.
- [ ] `docs/Progresso.md` atualizado.

## Riscos e decisões pendentes

- Fora deste plano: aplicar schema/dados no banco de produção real (risco de alteração em produção — exige confirmação explícita do usuário antes de executar).
- Fora deste plano: reinterpretação do "estudo offline" (cache transparente vs. download manual de pacotes) — exige esclarecimento do usuário antes de qualquer mudança de arquitetura de sincronização.
