# Regras de Negócio — PamellaApp

> **Documento de prioridade 3 na ordem de leitura obrigatória.**
> Memória viva de todas as regras de negócio do sistema, tela por tela, e de todas as regras de tomada de decisão na lógica das páginas e dos objetos.

Última atualização: 2026-12-22

---

## Como usar este documento

**Antes de alterar comportamento:**

1. Localizar a tela em `Índice de telas`.
2. Ler as regras daquela tela e as regras transversais aplicáveis.
3. Verificar se a mudança pedida contradiz alguma regra `confirmada`.
4. Se contradisser, **parar e perguntar** ao usuário antes de implementar.

**Depois de alterar comportamento:**

1. Criar ou atualizar a regra correspondente.
2. Atualizar a rastreabilidade (arquivo e teste).
3. Registrar no `Histórico`.
4. Uma tarefa que muda comportamento **não está concluída** com este documento desatualizado.

**Nunca apagar uma regra.** Regra que deixou de valer é marcada como `revogada`, com data e motivo.

### Status obrigatório em toda regra

| Status | Significado |
| --- | --- |
| `confirmada` | Validada pelo usuário ou pelo negócio. Pode ser tratada como verdade. |
| `⚠ inferida` | Extraída do código ou deduzida pela IA, **aguardando confirmação**. Pode ser bug, não regra. |
| `a definir` | Lacuna conhecida. O comportamento ainda não foi decidido. |
| `revogada` | Histórica. Mantida com data e motivo da revogação. |

> **Nota de criação (2026-12-22):** este documento ainda não existia neste projeto. Esta primeira versão cobre apenas o domínio de autenticação/papéis de usuário (motivo da tarefa que criou o arquivo). As demais telas e regras do sistema (estudo livre, simulado, importação, pacotes) ainda não foram formalizadas aqui e devem ser adicionadas incrementalmente, tela por tela, conforme forem alteradas.

---

## Glossário do domínio

| Termo | Significado no negócio | Onde aparece no código |
| --- | --- | --- |
| Administrador (`ADMIN`) | Papel com acesso total, incluindo gestão de usuários | `User.role`, `apps/api/src/admin.ts` |
| Estudante I (`ESTUDANTE_I`) | Papel padrão de quem entra via Google; acesso apenas a estudo livre e demonstração | `User.role`, `apps/api/src/sync.ts` |
| Estudante II (`ESTUDANTE_II`) | Estudante com acesso também ao modo simulado | `User.role` |
| Estudo livre (`LIVRE`) | Prática de questões aleatórias, correção imediata, sem tempo | `@pamella/contracts` `Mode` |
| Demonstração (`DEMO`) | Simulado reduzido (até 10 questões autorais), sem exigir conta Google | `@pamella/contracts` `Mode` |
| Simulado (`SIMULADO`) | Composição de prova conforme regra do edital (`Rule`), com tempo e nota mínima por matéria | `@pamella/contracts` `Mode` |

---

## Índice de telas

| ID | Tela | Rota | Arquivo principal | Papéis com acesso | Regras | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-01 | Login | `/` (não autenticado) | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | Público | RN-AUTH-001, RN-AUTH-002 | confirmada |
| T-02 | Estudar (seleção de modo) | `/` (autenticado, aba "Estudar") | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | `ADMIN`, `ESTUDANTE_I`, `ESTUDANTE_II` | RN-STUDY-001 | confirmada |
| T-03 | Painel administrativo — Usuários | `/admin` (aba "Usuários") | `apps/web/app/admin/page.tsx` | `ADMIN` | RN-AUTH-003 | confirmada |

Demais telas (histórico, perfil, importação, pacotes, exame) ainda não documentadas aqui — `a definir` nesta tarefa, fora do escopo do pedido de três tipos de usuário.

---

## Regras por tela

### T-01 — Login

- **Objetivo:** autenticar o usuário via Google OAuth ou chave de acesso (Passkey), ou explorar a conta de demonstração local.
- **Rota:** `/` quando não há sessão válida.
- **Arquivo:** `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx`.
- **Acesso:** público.
- **Status:** confirmada.

#### Ações disponíveis

| Ação | Condição de habilitação | Papel exigido | Efeito | Regra |
| --- | --- | --- | --- | --- |
| Entrar com Google | Consentimento marcado e dispositivo online | nenhum (público) | Cria ou autentica usuário; define papel conforme RN-AUTH-001/002 | RN-AUTH-001, RN-AUTH-002 |
| Entrar com chave de acesso (Passkey) | Chave já registrada neste dispositivo/conta | nenhum (público) | Autentica sem alterar papel existente | — |
| Explorar demonstração local | `NEXT_PUBLIC_ENABLE_DEMO`/`EXPO_PUBLIC_ENABLE_DEMO` ativo | nenhum (público) | Cria sessão local fictícia com papel `ESTUDANTE_II` (acesso total ao conteúdo demo, sem vínculo com o backend) | ⚠ inferida |

---

### T-02 — Estudar (seleção de modo)

- **Objetivo:** escolher entre estudo livre, demonstração e simulado.
- **Rota:** `/` (autenticado).
- **Arquivo:** `apps/web/app/page.tsx` (tela `study`), `apps/mobile/app/index.tsx`.
- **Acesso:** `ADMIN`, `ESTUDANTE_I`, `ESTUDANTE_II`.
- **Status:** confirmada.

#### Ações disponíveis

| Ação | Condição de habilitação | Papel exigido | Efeito | Regra |
| --- | --- | --- | --- | --- |
| Iniciar estudo livre | Pacote de conteúdo baixado | qualquer papel autenticado | Inicia tentativa modo `LIVRE` | — |
| Iniciar demonstração | Pacote de conteúdo baixado | qualquer papel autenticado | Inicia tentativa modo `DEMO` | — |
| Iniciar simulado | Pacote de conteúdo baixado e cobertura completa do edital | `ADMIN` ou `ESTUDANTE_II` | Inicia tentativa modo `SIMULADO`; oculto na interface e rejeitado no servidor (403) para `ESTUDANTE_I` | RN-STUDY-001 |

#### Estados da tela

| Estado | Quando ocorre | O que o usuário vê |
| --- | --- | --- |
| Sem permissão (simulado) | `role==='ESTUDANTE_I'` | Card/botão "Simulado de concurso" não é exibido; seletor de modo mostra apenas Livre e Demonstração |

---

### T-03 — Painel administrativo — Usuários

- **Objetivo:** permitir que um administrador visualize, bloqueie/desbloqueie e migre o papel de qualquer usuário.
- **Rota:** `/admin` (aba "Usuários").
- **Arquivo:** `apps/web/app/admin/page.tsx`, `apps/api/src/admin.ts` (`PATCH /admin/users/:id`).
- **Acesso:** `ADMIN` (com MFA válido há ≤12h — ver `docs/Auth.md`).
- **Status:** confirmada.

#### Ações disponíveis

| Ação | Condição de habilitação | Papel exigido | Efeito | Regra |
| --- | --- | --- | --- | --- |
| Alterar papel do usuário | Usuário-alvo diferente do próprio administrador | `ADMIN` | Atualiza `User.role`; revoga todas as sessões ativas do usuário-alvo; registra `AuditLog` (`USER_UPDATE`) | RN-AUTH-003 |
| Bloquear/desbloquear usuário | Usuário-alvo diferente do próprio administrador | `ADMIN` | Atualiza `User.status`; revoga sessões se bloqueado; registra `AuditLog` | RN-AUTH-003 |

#### Validações de campo

| Campo | Obrigatório | Regra | Mensagem ao usuário |
| --- | --- | --- | --- |
| `role` (no PATCH) | Não (mas `status` ou `role` devem estar presentes) | Enum `ADMIN`/`ESTUDANTE_I`/`ESTUDANTE_II` | Erro de validação Zod padrão |
| `id` (usuário-alvo) | Sim | Não pode ser igual ao `userId` da sessão autenticada | "Não é possível alterar a própria conta." |

---

## Tabelas de decisão

### RN-AUTH-001 — Papel padrão no primeiro login via Google

- **Tela:** T-01
- **Status:** confirmada
- **Origem:** decisão do usuário (pedido explícito: "todo acesso via google, é estudante I")

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| Primeiro login via Google, e-mail ≠ e-mail de bootstrap | `User.role = 'ESTUDANTE_I'` | `apps/api/src/auth.ts:upsertUser` | confirmada |
| Login subsequente (usuário já existe) | Papel atual **não é alterado** pelo login | `apps/api/src/auth.ts:upsertUser` (`ON DUPLICATE KEY UPDATE` não inclui `role`) | ⚠ inferida — decisão de implementação para não sobrescrever uma migração manual feita por um admin; não confirmada explicitamente pelo usuário |

- **Caso não previsto:** login via Passkey não altera papel (a Passkey apenas autentica um usuário já existente).
- **Motivo da regra:** garantir que qualquer pessoa que entre pela primeira vez via Google comece com o nível de acesso mais restrito.

### RN-AUTH-002 — Bootstrap do primeiro administrador

- **Tela:** T-01
- **Status:** confirmada
- **Origem:** decisão do usuário ("primeiro administrador / phenriquemachado26@gmail.com")

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| Primeiro login via Google com e-mail `phenriquemachado26@gmail.com` (case-insensitive) | `User.role = 'ADMIN'` | `apps/api/src/auth.ts:upsertUser`, `BOOTSTRAP_ADMIN_EMAIL` | confirmada |

- **Caso não previsto:** se o e-mail de bootstrap já existir como `ESTUDANTE_I`/`ESTUDANTE_II` (ex.: usuário mudou de e-mail de login antes desta regra existir), o papel não é corrigido automaticamente — exige ação manual de outro admin.
- **Motivo da regra:** garantir que o sistema tenha pelo menos um administrador funcional desde o primeiro acesso, sem depender de acesso direto ao banco.

### RN-AUTH-003 — Gestão de usuários pelo administrador

- **Tela:** T-03
- **Status:** confirmada
- **Origem:** decisão do usuário ("o administrador terá acesso a tudo, inclusive gestão de usuários")

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| Admin tenta alterar `status` ou `role` de outro usuário | Alteração aplicada; sessões do usuário-alvo revogadas se bloqueado ou se o papel mudou | `apps/api/src/admin.ts` (`PATCH /admin/users/:id`) | confirmada |
| Admin tenta alterar a própria conta | Rejeitado (400) | `apps/api/src/admin.ts` | confirmada |

- **Caso não previsto:** não há limite de quantos administradores podem existir; qualquer `ADMIN` pode promover outro usuário a `ADMIN`.
- **Motivo da regra:** administração centralizada e auditável, sem o risco de um admin se autobloquear ou se autorrebaixar acidentalmente.

### RN-STUDY-001 — Restrição de modo por papel

- **Tela:** T-02
- **Status:** ⚠ inferida — aguardando confirmação explícita do usuário
- **Origem:** inferida da frase do usuário "Estudante II ... outra forma de responder as questões, ou escolher as questões" interpretada como acesso ao modo `SIMULADO` (composição estruturada por edital), em contraste com `ESTUDANTE_I`, limitado a questões aleatórias (`LIVRE`/`DEMO`)

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| `role!=='ADMIN'` e `role!=='ESTUDANTE_II'` e tentativa de iniciar modo `SIMULADO` | Rejeitado com 403 no servidor (allow-list: nega por padrão qualquer papel não explicitamente permitido, inclusive valor legado/desconhecido); opção ocultada na interface (web e mobile) para `ESTUDANTE_I` | `apps/api/src/sync.ts:processEvent`, `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | ⚠ inferida |
| `role==='ESTUDANTE_II'` ou `role==='ADMIN'` | Acesso a `LIVRE`, `DEMO` e `SIMULADO` | idem | ⚠ inferida |

- **Caso não previsto:** conta de demonstração local (`demoProfile`) recebeu `role:'ESTUDANTE_II'` para preservar o comportamento atual (acesso total ao conteúdo demo); essa conta nunca sincroniza com o servidor, então o gate de `sync.ts` nunca chega a ser avaliado para ela.
- **Motivo da regra:** diferenciar o benefício de `ESTUDANTE_II` sobre `ESTUDANTE_I` por uma forma de estudo adicional (simulado estruturado), conforme pedido do usuário.
- **Pendência:** confirmar com o usuário se o mapeamento `ESTUDANTE_I → {LIVRE, DEMO}` / `ESTUDANTE_II → {LIVRE, DEMO, SIMULADO}` é exatamente o pretendido, ou se "outra forma de responder" tinha outro significado.

---

## Regras por objeto / entidade

### E-USER — Usuário

- **Descrição:** conta de estudo ou administração, criada via Google OAuth ou Passkey.
- **Origem do dado:** Google OAuth (identidade) + banco local (papel, status).
- **Status:** confirmada.

#### Ciclo de vida

| Estado atual | Evento | Condição | Estado destino | Quem pode | Regra |
| --- | --- | --- | --- | --- | --- |
| (inexistente) | Primeiro login Google/Passkey | — | `role` conforme RN-AUTH-001/002, `status='ACTIVE'` | sistema | RN-AUTH-001, RN-AUTH-002 |
| `status='ACTIVE'` | Admin bloqueia | usuário-alvo ≠ ator | `status='BLOCKED'`, sessões revogadas | `ADMIN` | RN-AUTH-003 |
| `status='BLOCKED'` | Admin desbloqueia | usuário-alvo ≠ ator | `status='ACTIVE'` | `ADMIN` | RN-AUTH-003 |
| `role` qualquer | Admin altera papel | usuário-alvo ≠ ator | novo `role`, sessões revogadas | `ADMIN` | RN-AUTH-003 |

#### Invariantes

| ID | Invariante | Onde é garantido | Status |
| --- | --- | --- | --- |
| RN-AUTH-003 | Um administrador nunca altera `status`/`role` da própria conta via `PATCH /admin/users/:id` | `apps/api/src/admin.ts` | confirmada |
| RN-AUTH-001 | `User.role` é sempre um de `ADMIN`/`ESTUDANTE_I`/`ESTUDANTE_II` | `apps/api/db/schema.sql` (coluna) + Zod em `admin.ts` | confirmada |

---

## Regras transversais

### Matriz de permissões

| Papel | Recurso | Ler | Criar | Editar | Excluir | Observação |
| --- | --- | --- | --- | --- | --- | --- |
| `ADMIN` | Usuários (`/admin/users`) | Sim | — | Sim (status/role, exceto a própria conta) | Não | RN-AUTH-003 |
| `ADMIN` | Questões/importações/pacotes (`/admin/imports`, `/admin/packages`) | Sim | Sim | Sim | Não | fora do escopo desta tarefa |
| `ESTUDANTE_I` | Modo `LIVRE`/`DEMO` | Sim | Sim (iniciar tentativa) | Sim (responder) | Não | RN-STUDY-001 |
| `ESTUDANTE_I` | Modo `SIMULADO` | Não | Não | Não | Não | RN-STUDY-001 |
| `ESTUDANTE_II` | Modo `LIVRE`/`DEMO`/`SIMULADO` | Sim | Sim | Sim | Não | RN-STUDY-001 |

---

## Rastreabilidade

| Regra | Implementada em | Teste que cobre | Verificada em |
| --- | --- | --- | --- |
| RN-AUTH-001 | `apps/api/src/auth.ts:upsertUser` | `apps/api/src/auth.test.ts` | 2026-12-22 |
| RN-AUTH-002 | `apps/api/src/auth.ts:upsertUser`, `BOOTSTRAP_ADMIN_EMAIL` | `apps/api/src/auth.test.ts` | 2026-12-22 |
| RN-AUTH-003 | `apps/api/src/admin.ts` (`PATCH /admin/users/:id`) | sem teste automatizado dedicado nesta tarefa (dívida registrada em `docs/Progresso.md`) | — |
| RN-STUDY-001 | `apps/api/src/sync.ts:processEvent`, `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | `apps/api/src/database.integration.ts` (requer MySQL real; não executado nesta sessão) | — |

Regra `confirmada` sem teste é dívida técnica — registrada em `docs/Progresso.md` (RN-AUTH-003 ainda sem teste automatizado).

---

## Regras pendentes e conflitos

### Pendentes de levantamento

| Item | Tela / entidade | O que falta decidir | Bloqueia |
| --- | --- | --- | --- |
| Mapeamento exato de "outra forma de responder" do Estudante II | T-02 | Confirmar se RN-STUDY-001 reflete a intenção real do usuário | Marcar RN-STUDY-001 como `confirmada` |
| Reinterpretação do estudo offline (cache transparente de perguntas/respostas vs. pacotes baixados manualmente) | T-02, perfil | Escopo da mudança arquitetural pedida pelo usuário ("não é para realizar download... e sim utilizar o sistema offline, deixando as perguntas e respostas em cache") | Qualquer alteração em `packages`/`SyncEvent`/outbox |
| Aplicação do schema + lote de 100 questões (`apps/api/db/imports/CFS2027-CP-DUDH-001.json`) no banco de produção | — | Confirmação explícita do usuário antes de alterar dados em produção | Conclusão do pedido "atualizar o banco com as questões" |

### Conflitos detectados

Nenhum conflito identificado nesta tarefa entre código e regra de negócio documentada.

---

## Histórico

| Data | Regra | Alteração | Motivo | Plano |
| --- | --- | --- | --- | --- |
| 2026-12-22 | RN-AUTH-001, RN-AUTH-002, RN-AUTH-003, RN-STUDY-001 | criadas | Documento criado junto com a implementação dos três tipos de usuário | `.claude/plans/PamellaApp-2026-12-22-18-08-tres-tipos-usuario.md` |
| 2026-12-22 | RN-STUDY-001 | alterada (texto da condição) | Security Specialist (revisão independente) apontou que a checagem por denylist (`role==='ESTUDANTE_I'`) deixaria um papel legado/desconhecido (ex.: `'STUDENT'`, anterior a esta migração) com acesso total por padrão; trocado para allow-list (`role==='ADMIN'||role==='ESTUDANTE_II'`), que nega por padrão | — |
