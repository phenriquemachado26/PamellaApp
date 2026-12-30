# Regras de Negócio — PamellaApp

> **Documento de prioridade 3 na ordem de leitura obrigatória.**
> Memória viva de todas as regras de negócio do sistema, tela por tela, e de todas as regras de tomada de decisão na lógica das páginas e dos objetos.

Última atualização: 2026-12-23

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
| Estudo livre (`LIVRE`) | Prática de questões 100% aleatórias entre todo o banco publicado, sem seleção de matéria/dificuldade/assunto, início instantâneo (sem tela de configuração), correção imediata, sem tempo | `@pamella/contracts` `Mode`, `apps/web/app/page.tsx:begin` |
| Demonstração (`DEMO`) | Simulado reduzido: até 10 questões sorteadas do banco publicado, com seleção opcional de matéria (switches) e dificuldade; nota de treino 0–10, sem classificação editalícia | `@pamella/contracts` `Mode`, `packages/domain/src/index.ts:selectQuestions` |
| Simulado (`SIMULADO`) | Composição de prova conforme regra do edital (`Rule`), com tempo e nota mínima por matéria | `@pamella/contracts` `Mode` |
| Concurso (`Contest`) | Entidade que agrupa um ou mais editais (`ContestVersion`) por `code` único (ex.: `CFS2027`) | `apps/api/db/schema.sql`, `POST /admin/contests` |
| Edital/regra (`ContestVersion` → `Rule`) | Versão específica das regras de um concurso (matérias, pesos, nota mínima, duração do simulado); editar sempre cria uma versão nova, nunca sobrescreve a anterior | `packages/contracts/src/index.ts` (`Rule`), `apps/api/src/admin.ts` (`POST /admin/contests`) |

---

## Índice de telas

| ID | Tela | Rota | Arquivo principal | Papéis com acesso | Regras | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-01 | Login | `/` (não autenticado) | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | Público | RN-AUTH-001, RN-AUTH-002 | confirmada |
| T-02 | Estudar (seleção de modo) | `/` (autenticado, aba "Estudar") | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | RN-STUDY-001, RN-STUDY-002, RN-STUDY-003, RN-STUDY-007, RN-STUDY-008, RN-STUDY-009, RN-CONTEST-003 | confirmada |
| T-03 | Painel administrativo — Usuários | `/admin` (aba "Usuários") | `apps/web/app/admin/page.tsx` | `ADMIN` | RN-AUTH-003 | confirmada |
| T-04 | Resultado da sessão | `/` (autenticado, após finalizar tentativa) | `apps/web/app/page.tsx` (tela `result`), `apps/mobile/app/index.tsx` | `ADMIN`, `ESTUDANTE_I`, `ESTUDANTE_II` | RN-STUDY-004, RN-STUDY-006 | confirmada |
| T-05 | Perfil | `/` (autenticado, aba "Perfil") | `apps/web/app/page.tsx` (tela `profile`), `apps/mobile/app/index.tsx` | `ADMIN`, `ESTUDANTE_I`, `ESTUDANTE_II` | RN-STUDY-005 | confirmada |
| T-06 | Painel administrativo — Banco de questões | `/admin` (aba "Banco de questões") | `apps/web/app/admin/page.tsx` | `ADMIN` | RN-AUTH-005 | confirmada |
| T-07 | Painel administrativo — Concursos | `/admin` (aba "Concursos") | `apps/web/app/admin/page.tsx` | `ADMIN` | RN-CONTEST-001, RN-CONTEST-002 | confirmada |

Demais telas (histórico, importação, pacotes, exame) ainda não documentadas aqui — `a definir`, fora do escopo das tarefas que criaram/atualizaram este arquivo até agora.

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
| Iniciar estudo livre | Pacote de conteúdo baixado | qualquer papel autenticado | Início **instantâneo**, sem tela de configuração: sorteia questões 100% aleatórias de todo o banco publicado, sem filtro de matéria/dificuldade/assunto e sem exibir nome/versão do edital. Acionável tanto no card "Começar a estudar"/"Estudo livre" da Home quanto dentro de "Estudar" | RN-STUDY-002 |
| Iniciar demonstração | Pacote de conteúdo baixado | qualquer papel autenticado | Exibe seleção de matéria (switches deslizantes, opcional) e dificuldade (opcional); inicia tentativa modo `DEMO` sorteando até 10 questões do banco publicado que atendam ao filtro | RN-STUDY-003 |
| Iniciar simulado | Pacote de conteúdo baixado e cobertura completa do edital | `ADMIN` ou `ESTUDANTE_II` | Inicia tentativa modo `SIMULADO`; oculto na interface e rejeitado no servidor (403) para `ESTUDANTE_I` | RN-STUDY-001 |
| Escolher concurso | Mais de um concurso cadastrado (`GET /contests` retorna mais de um item) | qualquer papel autenticado | Exibe seletor (`<select>` no web, botões de alternância no mobile) antes de iniciar o modo; filtra o pacote de conteúdo ativo pelo `contestCode` escolhido; com um único concurso cadastrado, o seletor não aparece e o único concurso é usado automaticamente (comportamento anterior, preservado) | RN-CONTEST-003 |

#### Estados da tela

| Estado | Quando ocorre | O que o usuário vê |
| --- | --- | --- |
| Sem permissão (simulado) | `role==='ESTUDANTE_I'` | Card/botão "Simulado de concurso" não é exibido; seletor de modo mostra apenas Demonstração (e Simulado quando aplicável) — Estudo livre não aparece mais no seletor por não ter mais tela de configuração própria |

---

### T-03 — Painel administrativo — Usuários

- **Objetivo:** permitir que um administrador visualize, bloqueie/desbloqueie e migre o papel de qualquer usuário.
- **Rota:** `/admin` (aba "Usuários").
- **Arquivo:** `apps/web/app/admin/page.tsx`, `apps/api/src/admin.ts` (`PATCH /admin/users/:id`).
- **Acesso:** `ADMIN` — basta sessão válida com esse papel (MFA removido em 2026-12-22; ver `docs/Auth.md`). Acessível pelo item "Administração" no menu principal do app web (visível apenas para `ADMIN`) ou diretamente pela URL `/admin`. Exclusivo do app web — o app mobile não tem rota equivalente.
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

### T-04 — Resultado da sessão

- **Objetivo:** mostrar o desempenho do estudante ao final de uma tentativa (livre, demonstração ou simulado).
- **Rota:** `/` (autenticado), tela `result`, exibida após finalizar uma tentativa ou ao abrir um item do histórico.
- **Arquivo:** `apps/web/app/page.tsx` (tela `result`), `apps/mobile/app/index.tsx`.
- **Acesso:** `ADMIN`, `ESTUDANTE_I`, `ESTUDANTE_II` (qualquer dono da tentativa).
- **Status:** confirmada.

#### Ações disponíveis

| Ação | Condição de habilitação | Papel exigido | Efeito | Regra |
| --- | --- | --- | --- | --- |
| Repetir estudo | — | qualquer papel autenticado | Se a tentativa era `LIVRE`, inicia instantaneamente uma nova tentativa `LIVRE` (sem tela de configuração); caso contrário, abre a tela "Estudar" no modo da tentativa | RN-STUDY-002, RN-STUDY-004 |
| Voltar ao início | — | qualquer papel autenticado | Volta para a Home | — |

#### Conteúdo exibido

| Elemento | Exibido | Regra |
| --- | --- | --- |
| Cartão de pontuação/nota | Sim | — |
| Cartão "Desempenho por matéria" | Sim | — |
| "Revisão comentada" (lista de questões com gabarito e explicação) | **Não** (removido) | RN-STUDY-004 |

- **Origem do dado exibido:** o cartão de pontuação e o desempenho por matéria são lidos diretamente de `attempt.score` (agregado calculado uma única vez ao finalizar e persistido), não mais recalculados a cada abertura da tela a partir do pacote de conteúdo original — ver RN-STUDY-006.

---

### T-05 — Perfil

- **Objetivo:** gerenciar conta, tema, biometria/chaves de acesso e privacidade.
- **Rota:** `/` (autenticado), aba "Perfil".
- **Arquivo:** `apps/web/app/page.tsx` (tela `profile`), `apps/web/app/Passkeys.tsx`, `apps/mobile/app/index.tsx`.
- **Acesso:** `ADMIN`, `ESTUDANTE_I`, `ESTUDANTE_II`.
- **Status:** confirmada.

#### Ações disponíveis

| Ação | Condição de habilitação | Papel exigido | Efeito | Regra |
| --- | --- | --- | --- | --- |
| Ativar/gerenciar biometria (Passkey) | Navegador com suporte a WebAuthn | qualquer papel autenticado | Registra chave; botão mostra "Biometria ativa" (texto verde) quando a conta já tem ao menos uma chave (`GET /passkeys`) | RN-STUDY-005 |
| Remover todas as chaves da conta | Ao menos uma chave registrada | qualquer papel autenticado | `DELETE /passkeys`; próximo login exige Google | — |
| Acessar painel administrativo | `role==='ADMIN'` | `ADMIN` | Link movido do Perfil para o menu principal (ver T-03) — **não existe mais dentro de Perfil** | — |

#### Funcionalidades removidas desta tela

| Funcionalidade | Status | Motivo |
| --- | --- | --- |
| Seção "Downloads e sincronização" (seletor de concurso, botão "Baixar/atualizar questões", botão "Sincronizar agora") | Removida (web e mobile) | Pedido explícito do usuário. O download do pacote mais recente e o envio de eventos pendentes continuam automáticos em segundo plano (login, retomada de foco/visibilidade, intervalo); só a ação manual foi retirada |
| Botão "Exportar meus dados" | Removido (web; não existia no mobile) | Pedido explícito do usuário. O endpoint `GET /me/export` continua existindo no backend, sem botão de acesso na interface |

---

### T-07 — Painel administrativo — Concursos

- **Objetivo:** permitir que um administrador edite as regras (edital) de um concurso existente ou cadastre um concurso novo do zero.
- **Rota:** `/admin` (aba "Concursos").
- **Arquivo:** `apps/web/app/admin/page.tsx`, `apps/api/src/admin.ts` (`POST /admin/contests`).
- **Acesso:** `ADMIN`.
- **Status:** confirmada.

#### Ações disponíveis

| Ação | Condição de habilitação | Papel exigido | Efeito | Regra |
| --- | --- | --- | --- | --- |
| Editar regras de um concurso existente | Concurso já cadastrado (ex.: CFS/2027) | `ADMIN` | Abre formulário pré-preenchido com a regra vigente (instituição, banca, duração, matérias com peso/quantidade/nota mínima/pontos); ao salvar, `POST /admin/contests` insere uma **nova** `ContestVersion` — nunca sobrescreve a versão anterior | RN-CONTEST-001 |
| Criar novo concurso | — | `ADMIN` | Abre formulário em branco exigindo um `code` novo e único; ao salvar, cria `Contest` + primeira `ContestVersion` | RN-CONTEST-002 |
| Adicionar/remover matéria no formulário | Ao menos uma matéria deve permanecer | `ADMIN` | Lista dinâmica de matérias da regra (código/nome/quantidade/peso/nota mínima/pontos), editável linha a linha | — |

- **Caso não previsto:** editar a regra de um concurso não afeta imediatamente quem já baixou um pacote de conteúdo — só passa a valer depois que o admin gerar um novo pacote (`POST /admin/packages/publish`), mesmo padrão já usado para edição de questões (RN-AUTH-005).
- **Motivo da regra:** antes desta tarefa, `POST /admin/contests` existia no backend mas não tinha nenhuma tela associada — a única forma de criar/editar um concurso era acesso direto ao banco.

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

### RN-AUTH-004 — Exclusão de tentativas de usuários pelo administrador

- **Tela:** T-03
- **Status:** confirmada
- **Origem:** pedido explícito do usuário ("em administração, possibilitar excluir tentativas de usuarios (pois estou testando e a cada teste esta ficando registrado) / separar por usuario e ao clicar no usuario, exibe as tentativas desse usuario, possibilitando escolher uma ou todas para a exclusão")

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| Admin clica em "Ver tentativas" de um usuário na aba "Usuários" | Lista até 200 tentativas (`AttemptRecord`) desse usuário, mais recentes primeiro, com modo/data/percentual | `apps/api/src/admin.ts` (`GET /admin/users/:id/attempts`), `apps/web/app/admin/page.tsx` | confirmada |
| Admin seleciona uma ou mais tentativas e confirma exclusão | Tentativas selecionadas são removidas (`DELETE /admin/users/:id/attempts/:attemptId` por item); exige confirmação (`confirm()`) antes de executar | idem | confirmada |
| Admin aciona "Excluir todas" | Todas as tentativas do usuário são removidas em um único `DELETE /admin/users/:id/attempts`; exige confirmação | idem | confirmada |
| Qualquer exclusão de tentativa | Grava `AuditLog` (`ATTEMPT_DELETE` ou `ATTEMPT_DELETE_ALL`) com o admin autor, o usuário afetado e (na exclusão total) a contagem removida | `apps/api/src/admin.ts` | confirmada |
| Exclusão referenciando tentativa de outro usuário (`attemptId` não pertence a `:id`) | Rejeitado com 404 | `apps/api/src/admin.ts` | confirmada |
| Usuário cujas tentativas foram excluídas pelo admin sincroniza o app (web ou mobile) | Todos os contadores derivados de tentativas (pontuação, acertos/erros/brancos, desempenho por matéria, tentativa ativa) zeram/desaparecem para as tentativas excluídas — `GET /sync` passa a retornar `attemptIds` com o conjunto completo e atual de tentativas do usuário no servidor; o cliente remove do estado local qualquer tentativa cujo id não esteja mais nesse conjunto, inclusive `activeId` se a tentativa ativa foi excluída | `apps/api/src/sync.ts` (`GET /sync`), `apps/web/app/page.tsx:synchronize`, `apps/mobile/app/index.tsx:sync` | confirmada |

- **Caso não previsto:** a exclusão é definitiva (hard delete) — não há soft-delete nem período de recuperação, pois o motivo declarado do usuário é justamente remover dados de teste que não devem persistir. Os contadores não são armazenados separadamente: são sempre recalculados a partir das tentativas (`packages/domain/src/index.ts:progress`/`result`), então a reconciliação de sincronização é suficiente para "zerá-los" — não há uma tabela de contadores agregados para redefinir.
- **Motivo da regra:** permitir que o administrador limpe tentativas geradas durante testes manuais, sem exigir acesso direto ao banco de produção, e garantir que essa limpeza se reflita de fato na experiência do usuário (e não apenas no banco), já que o app é offline-first e mantém cópia local das tentativas.

### RN-AUTH-005 — Criação, edição e exclusão de questões pelo administrador

- **Tela:** T-06
- **Status:** confirmada
- **Origem:** pedido explícito do usuário ("na area administrativa, crie a possibilidade de incluir, excluir e editar uma pergunta"); revisada em 2026-12-23 por novo pedido explícito ("quanto aos status, deve ser apenas Publicado e inativo")

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| Admin clica em "Nova pergunta" na aba "Banco de questões" | Abre o mesmo modal de edição, em branco, com concurso/matéria pré-selecionados pela primeira regra de edital disponível, status padrão `PUBLICADA`; campos "Concurso" e "ID externo" ficam editáveis (travados ao editar uma questão existente) | `apps/web/app/admin/page.tsx` (`blankQuestion`) | confirmada |
| Admin salva uma questão (nova ou edição) | Sempre cria uma nova `QuestionVersion` vinculada ao `QuestionBank` (criado via upsert por concurso+ID externo, se ainda não existir) com o **status escolhido no formulário** (`PUBLICADA` ou `INATIVA`); nunca faz `UPDATE` em uma versão já existente — preserva o histórico de versões já usado pelo fluxo de importação/publicação | `apps/api/src/admin.ts` (`POST /admin/questions`) | confirmada |
| Admin salva uma questão "nova" cujo concurso+ID externo já existe no banco | Vira uma nova versão da questão existente (upsert), não um registro duplicado — mesmo comportamento já usado pela importação em lote | `apps/api/src/admin.ts:upsertQuestionBank` | confirmada |
| Admin clica no botão de alternância de status na listagem ("Publicar" ↔ "Tornar inativa") | Cria uma nova `QuestionVersion` idêntica à atual, só com o status trocado; ao tornar inativa, exige confirmação (`confirm()`) explicando que a questão deixa de entrar no próximo pacote gerado; grava `AuditLog` (`QUESTION_PUBLICADA`/`QUESTION_INATIVA`) | `apps/api/src/admin.ts` (`POST /admin/questions/:id/status`) | confirmada |
| Questão com status `INATIVA` | Continua aparecendo normalmente na listagem do admin (não fica escondida atrás de um filtro); só deixa de ser incluída no próximo pacote de conteúdo gerado (`publishPackage` só inclui `status='PUBLICADA'`) | `apps/api/src/admin.ts`, `apps/api/src/content.ts:publishPackage` | confirmada |
| Admin aciona "Excluir definitivamente" ao editar uma questão | Após confirmação (`confirm()` com aviso de irreversibilidade), remove fisicamente o `QuestionBank` e todo o seu histórico de `QuestionVersion` (hard delete — único mecanismo de remoção definitiva; distinto de tornar `INATIVA`, que é reversível e não remove histórico); grava `AuditLog` (`QUESTION_DELETE`) com o `externalId` e a quantidade de versões removidas | `apps/api/src/admin.ts` (`DELETE /admin/questions/:id`) | confirmada |
| Questão excluída já fazia parte de um `ContentPackage` publicado anteriormente | Pacotes já publicados **não são afetados** — `ContentPackage.content` é um snapshot JSON independente gravado no momento da publicação, sem referência viva ao `QuestionBank`/`QuestionVersion` | `apps/api/src/content.ts:publishPackage` | confirmada |
| Banco de questões (ou regra do concurso) muda após o último pacote gerado para aquele concurso | Aba "Pacotes" (admin) exibe aviso ("notice warn") por concurso com alteração pendente; aba do menu ganha indicador visual (⚠); seletor de concurso marca "(pendente)" — **apenas lembrete, não gera pacote sozinho**: admin confirmou explicitamente que não quer automatizar essa etapa | `apps/api/src/content.ts:pendingPublish`, `GET /admin/contests`, `apps/web/app/admin/page.tsx` | confirmada |
| Importação em lote (planilha/commit) | Cada linha é inserida com uma única `QuestionVersion` já no status indicado na coluna `status` da planilha (`PUBLICADA`/`INATIVA`), aplicado imediatamente — não existe mais um estágio de rascunho intermediário | `apps/api/src/import-commit.ts`, `apps/api/src/importer.ts` | confirmada |
| Admin marca uma ou mais questões (checkbox por linha) na listagem | Checkbox no cabeçalho da tabela marca/desmarca todas as questões da **página atual** (seleção não atravessa páginas); trocar de página, busca, status ou itens-por-página limpa a seleção automaticamente | `apps/web/app/admin/page.tsx` | confirmada |
| Admin aciona "Tornar inativas"/"Publicar" com questões selecionadas | Uma única requisição (`POST /admin/questions/bulk-status`, body com todos os ids) aplica a mudança de status a todas as questões selecionadas numa única transação no servidor; ao tornar inativas, exige uma única confirmação informando a quantidade; limpa a seleção ao concluir | `apps/api/src/admin.ts` (`POST /admin/questions/bulk-status`), `apps/web/app/admin/page.tsx:bulkQuestionStatus` | confirmada |
| Admin aciona "Excluir selecionadas" com questões selecionadas | Uma única requisição (`POST /admin/questions/bulk-delete`, body com todos os ids) aplica a exclusão definitiva a todas as questões selecionadas numa única transação no servidor, após uma única confirmação com aviso de irreversibilidade e a quantidade; limpa a seleção ao concluir | `apps/api/src/admin.ts` (`POST /admin/questions/bulk-delete`), `apps/web/app/admin/page.tsx:bulkDeleteQuestions` | confirmada |
| Id selecionado não encontrado no momento de processar a ação em lote (ex.: já excluído por outra aba) | Ignorado silenciosamente dentro da transação — não aborta o processamento dos demais ids do mesmo lote | `apps/api/src/admin.ts` (`POST /admin/questions/bulk-status\|bulk-delete`) | confirmada |

- **Caso não previsto:** não existe conceito de "dono" de questão — qualquer `ADMIN` pode criar, editar, (in)ativar ou excluir qualquer questão (mesmo padrão de autorização já usado em todas as demais rotas de `admin.ts`, sem escopo por criador).
- **Motivo da regra:** antes desta tarefa, o painel só permitia editar metadados pontuais de uma questão existente (criando nova versão) e arquivar (soft-delete via status `ARQUIVADA`), dentro de uma máquina de 4 estados (Rascunho→Revisada→Publicada→Arquivada) que o usuário considerou desnecessariamente complexa; pediu explicitamente a redução para 2 estados (Publicado/Inativo), válidos em todo o sistema, inclusive importação em lote. Em seguida pediu explicitamente a possibilidade de inativar ou excluir em lote, marcando uma a uma ou marcando todas.
- **Revogado (2026-12-23):** o modelo de 4 estados (`RASCUNHO`/`REVISADA`/`PUBLICADA`/`ARQUIVADA`) e as rotas `POST /admin/questions/:id/review|publish|archive` que o implementavam — substituídos pelo modelo de 2 estados acima. Motivo: pedido explícito do usuário.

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

### RN-STUDY-002 — Estudo livre instantâneo e totalmente aleatório

- **Tela:** T-02, T-04
- **Status:** confirmada
- **Origem:** pedido explícito do usuário ("quando clico em estudo livre, não precisa exibir PMESP - CFS/2027 - versão... as perguntas virão aleatoriamente... quando clicar em estudo livre já inicie as perguntas")

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| Usuário aciona "Estudo livre" (Home ou dentro de "Estudar") | Tentativa modo `LIVRE` inicia imediatamente, sem tela de configuração, sem seleção de matéria/dificuldade/assunto/filtro e sem exibir nome/versão do edital | `apps/web/app/page.tsx:begin`, botões que chamam `begin('LIVRE')` diretamente | confirmada |
| Questões do modo `LIVRE` | Sorteadas aleatoriamente de **todo** o banco de questões publicado (`status==='PUBLICADA'`, não anulada), sem filtro algum | `packages/domain/src/index.ts:selectQuestions` | confirmada |
| Tela de resultado de uma tentativa `LIVRE`, botão "Repetir estudo" | Inicia nova tentativa `LIVRE` instantaneamente (mesmo comportamento acima), em vez de abrir a tela de configuração | `apps/web/app/page.tsx` (tela `result`) | confirmada |

- **Caso não previsto:** nenhum — modo `LIVRE` nunca teve restrição de papel; continua disponível a `ADMIN`, `ESTUDANTE_I` e `ESTUDANTE_II`.
- **Motivo da regra:** simplificar o fluxo de estudo livre, já que a aleatoriedade total torna irrelevante qualquer seleção prévia de matéria, dificuldade, assunto ou edital.

### RN-STUDY-003 — Demonstração com seleção de matéria e dificuldade, sorteando do banco publicado

- **Tela:** T-02
- **Status:** confirmada
- **Origem:** pedido explícito do usuário ("Simulado demonstrativo / o estudante escolhe as matérias e a dificuldade / flag deslizante para as matérias")

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| Usuário abre "Estudar" e seleciona o modo "Simulado demonstrativo" (`DEMO`) | Exibe lista de matérias do edital com switch deslizante por matéria (nenhuma marcada = todas) e um seletor de dificuldade (Todas/`FACIL`/`MEDIA`/`DIFICIL`) | `apps/web/app/page.tsx` (tela `study`, ramo `DEMO`) | confirmada |
| Início da tentativa `DEMO` | Sorteia até 10 questões entre as `PUBLICADA` e não anuladas que atendam ao filtro de matéria/dificuldade escolhido | `packages/domain/src/index.ts:selectQuestions` (`mode==='DEMO'` limita a `slice(0,10)`) | confirmada |

- **Caso não previsto:** antes desta mudança, o modo `DEMO` só sorteava entre as 10 questões fixas marcadas `demo:true` nos fixtures de desenvolvimento; como as questões reais importadas em produção têm `demo:false`, o modo ficaria sem nenhuma questão disponível para contas reais. A restrição por `q.demo` foi removida de `selectQuestions` para todos os modos — mantém-se apenas o uso do fixture local de 10 questões demo no modo sandbox (`demoPackage`, conta de demonstração local), que não passa por este filtro.
- **Motivo da regra:** permitir que o modo demonstrativo seja útil com o banco real de produção, e dar ao estudante controle sobre matéria/dificuldade nesse modo.

### RN-STUDY-004 — Tela de resultado sem revisão comentada

- **Tela:** T-04
- **Status:** confirmada
- **Origem:** pedido explícito do usuário ("quando finalizar, apenas mostre o cartão com os pontos acumulados e o desempenho por matérias / não exiba a revisão comentada")

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| Tela de resultado de qualquer tentativa (`LIVRE`, `DEMO` ou `SIMULADO`) | Exibe apenas o cartão de pontuação/nota e o cartão "Desempenho por matéria"; não exibe a lista de questões com gabarito/explicação ("Revisão comentada") | `apps/web/app/page.tsx` (tela `result`) | confirmada |

- **Caso não previsto:** o app mobile (`apps/mobile/app/index.tsx`) ainda exibe a seção "Revisão comentada" na tela de resultado — paridade com o web pendente, não aplicada nesta tarefa.
- **Motivo da regra:** simplificar a tela de resultado conforme pedido do usuário.

### RN-STUDY-005 — Perfil sem downloads/sincronização manual nem exportação de dados

- **Tela:** T-05
- **Status:** confirmada
- **Origem:** pedido explícito do usuário ("para que serve o Downloads e sincronização / exclua essa funcionalidade tanto do mobile quanto do web"; "exluir em ambos o botão exportar meus dados")

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| Tela de Perfil (web e mobile) | Não exibe seção/card de downloads e sincronização manual (seletor de concurso, botão de baixar pacote, botão de sincronizar agora), nem botão "Exportar meus dados" | `apps/web/app/page.tsx` (tela `profile`), `apps/mobile/app/index.tsx` (tela `profile`) | confirmada |
| Download do pacote de conteúdo | Automático em segundo plano, ao detectar login e ausência de pacote baixado para o concurso (sem interação do usuário) | `apps/web/app/page.tsx` (efeito de auto-download), `apps/mobile/app/index.tsx:sync` | confirmada |
| Sincronização de eventos pendentes (`outbox`) com o servidor | Automática em segundo plano (login, retomada de foco/visibilidade, intervalo periódico) | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx:sync` | confirmada (já existia antes desta tarefa) |

- **Caso não previsto:** o endpoint `GET /me/export` continua ativo no backend; só o botão de acesso na interface web foi removido (não havia botão equivalente no mobile).
- **Motivo da regra:** simplificar a tela de Perfil, já que baixar pacote e sincronizar eventos já não exigiam ação manual do usuário.

### RN-STUDY-006 — Tentativa finalizada retém apenas agregados, não resposta por pergunta

- **Tela:** T-04
- **Status:** confirmada
- **Origem:** pedido explícito do usuário ("Não é preciso guardar as questões respondidas pelos usuários, guardar apenas pontuação, quantidades totais etc")

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| Tentativa recebe o evento `finish` (cliente ou servidor) | Calcula o agregado (`score`: acertos/erros/brancos/percentual/pontos/nota/desempenho por matéria) **uma única vez**, nesse momento, a partir do `Content`/`ContentPackage` ainda disponível; anexa `score` à tentativa e esvazia `questionIds` e `answers` (`[]`/`{}`) | `packages/domain/src/index.ts:finishWithScore`, `apps/api/src/sync.ts:processEvent` | confirmada |
| Servidor calcula o `score` ao finalizar | Sempre recomputado a partir do `ContentPackage` que o próprio servidor busca no banco — nunca aceito do payload enviado pelo cliente, impedindo que um cliente malicioso forje uma pontuação | `apps/api/src/sync.ts:processEvent` | confirmada |
| Telas Home, Resultado e Histórico (web e mobile) | Leem `attempt.score` diretamente; não recalculam mais a cada renderização a partir do detalhe por pergunta | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | confirmada |
| Tentativa ainda em andamento (não finalizada), inclusive modo `LIVRE` parcialmente respondido | Continua sendo computada ao vivo via `result()`, com `questionIds`/`answers` mantidos normalmente — a minimização só se aplica depois de finalizada | `packages/domain/src/index.ts:progress` | confirmada |
| Tentativa finalizada antes desta mudança (dado histórico já gravado) | Permanece com `questionIds`/`answers` completos até uma limpeza retroativa opcional, via script separado, só executado com confirmação explícita do usuário | `apps/api/src/strip-finished-attempts.ts` (não executado nesta tarefa) | confirmada |

- **Caso não previsto:** se o `Content`/`ContentPackage` não estiver disponível no momento de finalizar (caso defensivo, não deveria ocorrer em operação normal), a tentativa é finalizada sem esvaziar o detalhe, para nunca perder dado por falha ao calcular o agregado.
- **Motivo da regra:** reduzir a retenção de dado comportamental desnecessário — confirmado por investigação de código que nenhuma tela (web ou mobile) exibe resposta por pergunta de tentativas já finalizadas (a "Revisão comentada" já havia sido removida, ver RN-STUDY-004); só os agregados são usados.
- **Nota de robustez (2026-12-23, apontada por revisão independente do Validator):** como `Attempt.questionIds` deixou de exigir `.min(1)` no schema Zod (necessário para aceitar tentativas finalizadas e esvaziadas, que legitimamente têm array vazio), o servidor passou a impor explicitamente, no ramo que trata o evento `start` (`apps/api/src/sync.ts:processEvent`), que uma tentativa só pode ser criada com `questionIds.length>=1`, para qualquer modo (`LIVRE`/`DEMO`/`SIMULADO`) — evitando que um evento `start` montado diretamente (fora do fluxo normal da UI) crie uma tentativa degenerada sem questão alguma, que geraria `trainingCents` inválido (`NaN`) ao finalizar.

### RN-STUDY-007 — Modo livre: marcar "responder depois" libera a próxima questão sem confirmar

- **Tela:** T-02 (tela `exam`, modo `LIVRE`)
- **Status:** confirmada
- **Origem:** pedido explícito do usuário ("se o usuário estiver respondendo as questões e ele não souber, tem que possibilitar que ele marque que irá responder depois e possa ir para a próxima")

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| Questão do modo `LIVRE` ainda não confirmada | Exibe, ao lado de "Confirmar resposta", um botão "Responder depois" que alterna o campo `Answer.review` sem exigir alternativa selecionada | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` (tela `exam`) | confirmada |
| Questão marcada como "responder depois" (`review===true`) | Libera o botão "Próxima" mesmo sem a resposta confirmada, permitindo seguir para a questão seguinte; o estudante pode voltar depois (botão "Anterior") e respondê-la normalmente | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | confirmada |
| Resposta confirmada (`confirmed:true`) | Zera `review`, já que a resposta deixou de estar pendente | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | confirmada |
| Cálculo de resultado (`result`) | Não muda: uma resposta `LIVRE` não confirmada continua contando como "em branco", com ou sem `review` marcado — `review` é só um marcador de navegação na UI, igual ao já usado em `SIMULADO`/`DEMO` | `packages/domain/src/index.ts:result` | confirmada |

- **Caso não previsto:** nenhum — o campo `Answer.review` já existia no schema (usado por `SIMULADO`/`DEMO`); nenhuma mudança de contrato, domínio ou API foi necessária.
- **Motivo da regra:** hoje só os modos `SIMULADO`/`DEMO` permitem pular uma questão sem respondê-la; no modo `LIVRE` o estudante ficava bloqueado até selecionar e confirmar uma alternativa. A regra remove esse bloqueio quando o estudante explicitamente sinaliza que não sabe a resposta agora.

### RN-STUDY-008 — Modo livre reinicia automaticamente ao esgotar o banco, sem precisar finalizar

- **Tela:** T-02 (tela `exam`, modo `LIVRE`)
- **Status:** confirmada
- **Origem:** pedido explícito do usuário ("para as respostas aleatórias, não é preciso finalizar sessão, como ela é aleatória, quando ele responder todas, inicia aleatoriamente a responder novamente")

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| Tentativa `LIVRE` ativa tem todas as suas `questionIds` com resposta confirmada (`confirmed===true`) | Finaliza automaticamente a tentativa atual (gera e persiste o agregado, como qualquer `finish`) e, na sequência, inicia uma nova tentativa `LIVRE` (novo sorteio aleatório de todo o banco publicado), permanecendo na tela de questão (sem passar pela tela de resultado) | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` (tela `exam`) | confirmada |
| Estudante quer parar antes de esgotar o banco | **Revogado em 2026-12-30** — via RN-STUDY-009, o botão "Finalizar" deixou de existir no modo `LIVRE`; o estudante só pode sair para a Home (sessão continua ativa em segundo plano) | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | revogada |
| Questão marcada "responder depois" (RN-STUDY-007) nunca confirmada | Impede o reinício automático, já que nem todas as questões da tentativa estão confirmadas — o estudante precisa voltar e confirmá-la (não há mais opção de finalizar manualmente, ver RN-STUDY-009) | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | confirmada |

- **Caso não previsto:** nenhum — reaproveita os eventos `finish`/`start` e as funções `finishWithScore`/`startAttempt` já existentes e testados; nenhuma mudança de domínio, contrato ou API.
- **Motivo da regra:** o modo `LIVRE` sorteia todo o banco publicado sem repetição (RN-STUDY-002); ao esgotá-lo, forçar o estudante a clicar em "Finalizar" para só então poder recomeçar era um atrito desnecessário, já que o modo livre não tem nota/correção final que exija confirmação explícita (diferente de `SIMULADO`/`DEMO`).

### RN-STUDY-009 — Modo livre: perguntas confirmadas ficam ocultas e a sessão não pode ser finalizada manualmente

- **Tela:** T-02 (tela `exam`, modo `LIVRE`)
- **Status:** confirmada
- **Origem:** pedido explícito do usuário ("ao sair e retornar, não deve ser exibido a ele perguntas que ele ja respondeu... o estudo livre, não deve possibilitar que ele encerre a sessão, ela ficará aberta sempre... perguntas ja respondidas, não devem ser exibidas a ele, até que todas sejam respondidas"); confirmado via pergunta de esclarecimento que o botão "Finalizar" deve ser removido de vez do modo `LIVRE`, que a navegação deve pular automaticamente as perguntas já confirmadas, e que reabrir "Estudo livre" com uma sessão ativa deve retomar direto na próxima pendente

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| Navegação "Próxima"/"Anterior" dentro de uma tentativa `LIVRE` | Pula perguntas cuja resposta já está confirmada (`Answer.confirmed===true`), circulando só entre as pendentes (não respondidas, ou marcadas "responder depois" ainda não confirmadas); quando não há pendente na direção escolhida, o botão correspondente fica desabilitado/oculto | `apps/web/app/page.tsx` (`neighborPending`), `apps/mobile/app/index.tsx` (`neighborPending`) | confirmada |
| Estudante retoma uma tentativa `LIVRE` já iniciada (botão "Continuar estudo"/"Continuar depois" na Home, "Retomar sessão em andamento" em Estudar, ou clica em "Estudo livre" novamente com a sessão já ativa) | Abre direto na primeira pergunta ainda pendente da tentativa (`firstPending`), nunca na posição inicial do sorteio nem em pergunta já confirmada; clicar em "Estudo livre" com uma tentativa `LIVRE` ativa retoma em vez de recusar ou abrir uma tentativa nova | `apps/web/app/page.tsx` (`resume`, card "Estudo livre"), `apps/mobile/app/index.tsx` (botões Home/Estudar e card "Estudo livre") | confirmada |
| Botão/ação "Finalizar" no modo `LIVRE` | Não existe mais — nem na tela de questão, nem no atalho "Finalizar agora" do modal de saída; a única forma de a tentativa terminar continua sendo o reinício automático ao confirmar todas as perguntas (RN-STUDY-008) | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | confirmada |
| Estudante sai da sessão `LIVRE` (botão "Sair"/"Continuar depois") | Volta para a Home normalmente; a tentativa continua ativa em segundo plano (não finaliza, não se perde) até ser retomada ou até esgotar o banco | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | confirmada |
| Modos `DEMO`/`SIMULADO` | Não afetados — mantêm navegação sequencial, "Mapa de questões" e o botão "Finalizar" manual como antes | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | confirmada |

- **Caso não previsto:** como só existe uma tentativa ativa por vez no app (`StudyState.activeId`), iniciar uma tentativa `LIVRE` e não esgotar o banco impede iniciar `DEMO`/`SIMULADO` em seguida (o botão correspondente continua bloqueado por já existir uma tentativa ativa, e o modo `LIVRE` não tem mais botão para liberá-la manualmente) — o estudante só libera o slot respondendo todas as perguntas pendentes do sorteio atual. Não confirmado explicitamente com o usuário; registrado como pendência abaixo.
- **Motivo da regra:** o usuário reportou que, ao sair do Estudo livre e voltar, perguntas já respondidas reapareciam (a navegação reabria sempre na posição 0 do sorteio); pediu que a sessão fique sempre aberta e que perguntas respondidas fiquem ocultas até o ciclo completo terminar, eliminando por completo a finalização manual nesse modo.

### RN-CONTEST-001 — Edição de regras de um concurso existente pelo administrador

- **Tela:** T-07
- **Status:** confirmada
- **Origem:** pedido explícito do usuário ("deve ser possivel editar as regras desse concurso, que afetará na hora do usuario utilizar")

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| Admin edita a regra de um concurso existente (ex.: CFS/2027) e salva | `POST /admin/contests` insere uma **nova** `ContestVersion` para o mesmo `Contest` (mesmo `code`); a versão anterior **nunca é sobrescrita**, preservando histórico de editais | `apps/api/src/admin.ts` (`POST /admin/contests`) | confirmada |
| Edição salva | Não afeta imediatamente estudantes que já baixaram um pacote de conteúdo — só passa a valer depois que o admin gerar um novo pacote | `apps/api/src/content.ts:publishPackage` | confirmada |

- **Caso não previsto:** não há como excluir uma `ContestVersion` histórica pela interface — apenas criar uma nova que passa a ser a vigente (mesmo padrão de versionamento sem exclusão já usado para questões).
- **Motivo da regra:** antes desta tarefa, alterar a regra de um concurso exigia acesso direto ao banco, mesmo a rota de backend já existindo.

### RN-CONTEST-002 — Criação de novo concurso pelo administrador

- **Tela:** T-07
- **Status:** confirmada
- **Origem:** pedido explícito do usuário ("deve ser possivel incluir outros concursos no futuro, definindo as regras")

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| Admin preenche o formulário "Novo concurso" com um `code` ainda não cadastrado e salva | Cria um `Contest` novo e sua primeira `ContestVersion`, com instituição/banca/duração/matérias definidas no formulário | `apps/api/src/admin.ts` (`POST /admin/contests`) | confirmada |
| Admin tenta salvar com um `code` já existente | Trata como edição desse concurso (upsert por `code` único), não como erro | `apps/api/src/admin.ts` | confirmada |

- **Caso não previsto:** não há limite de quantos concursos podem coexistir; todos ficam disponíveis para seleção pelo estudante (RN-CONTEST-003) assim que tiverem ao menos um pacote de conteúdo publicado.
- **Motivo da regra:** permitir que o aplicativo suporte mais de um concurso no futuro, sem exigir alteração de schema ou deploy.

### RN-CONTEST-003 — Seleção do concurso pelo estudante ao estudar

- **Tela:** T-02
- **Status:** confirmada
- **Origem:** pedido explícito do usuário, esclarecido via pergunta de confirmação: "e o usuario na hora de fazer o simulado, deve poder excluir qual concurso" significava **escolher**, não excluir/apagar

| Condição | Resultado | Fonte | Status |
| --- | --- | --- | --- |
| Mais de um concurso cadastrado (`GET /contests` retorna mais de um item) | Exibe seletor de concurso na tela "Estudar" (web: `<select>`; mobile: botões de alternância); o pacote de conteúdo ativo é filtrado pelo `contestCode` do concurso escolhido | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | confirmada |
| Exatamente um concurso cadastrado | Seletor não aparece; o único concurso é usado automaticamente (comportamento anterior a esta tarefa, preservado) | idem | confirmada |

- **Caso não previsto:** nenhum — a escolha de concurso não exclui/remove dado algum, apenas filtra qual pacote de conteúdo é usado para sortear/compor as questões da tentativa.
- **Motivo da regra:** dar ao estudante controle explícito sobre qual concurso estudar quando houver mais de um disponível, sem depender de uma escolha silenciosa pelo primeiro da lista.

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
| `ADMIN` | Questões/importações/pacotes (`/admin/imports`, `/admin/packages`) | Sim | Sim | Sim | Sim (hard delete) | RN-AUTH-005 |
| `ADMIN` | Concursos/editais (`/admin/contests`) | Sim | Sim | Sim (sempre cria nova versão) | Não | RN-CONTEST-001, RN-CONTEST-002 |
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
| RN-AUTH-004 | `apps/api/src/admin.ts` (`GET/DELETE /admin/users/:id/attempts`), `apps/web/app/admin/page.tsx` | sem teste automatizado dedicado (dívida registrada em `docs/Progresso.md`) | — |
| RN-AUTH-005 | `apps/api/src/admin.ts` (`POST /admin/questions`, `POST /admin/questions/:id/status`, `DELETE /admin/questions/:id`, `POST /admin/questions/bulk-status`, `POST /admin/questions/bulk-delete`, `GET /admin/contests`), `apps/api/src/content.ts:pendingPublish`, `apps/web/app/admin/page.tsx` (`blankQuestion`, modal, `bulkQuestionStatus`, `bulkDeleteQuestions`, aba "Pacotes") | sem teste automatizado dedicado (dívida registrada em `docs/Progresso.md`) | — |
| RN-STUDY-001 | `apps/api/src/sync.ts:processEvent`, `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | `apps/api/src/database.integration.ts` (requer MySQL real; não executado nesta sessão) | — |
| RN-STUDY-002 | `apps/web/app/page.tsx:begin`, `packages/domain/src/index.ts:selectQuestions` | `packages/domain/src/domain.test.ts` (cobre sorteio geral, não o atalho de UI) | 2026-12-22 |
| RN-STUDY-003 | `apps/web/app/page.tsx` (tela `study`, ramo `DEMO`), `packages/domain/src/index.ts:selectQuestions`, `apps/api/src/sync.ts:processEvent` | `packages/domain/src/domain.test.ts` ("seed não pode iniciar simulado completo"); validação do servidor sem teste automatizado dedicado (requer MySQL real, dívida registrada em `docs/Progresso.md`) | 2026-12-22 |
| RN-STUDY-004 | `apps/web/app/page.tsx` (tela `result`) | sem teste automatizado dedicado (dívida registrada em `docs/Progresso.md`) | — |
| RN-STUDY-005 | `apps/web/app/page.tsx` (tela `profile`), `apps/mobile/app/index.tsx` (tela `profile`) | sem teste automatizado dedicado (dívida registrada em `docs/Progresso.md`) | — |
| RN-STUDY-006 | `packages/domain/src/index.ts:finishWithScore,progress`, `apps/api/src/sync.ts:processEvent` | `packages/domain/src/domain.test.ts` ("finalizar anexa pontuação e esvazia respostas detalhadas"); `apps/web/e2e` (fluxo completo de estudo/resultado/histórico, cobre indiretamente) | 2026-12-23 |
| RN-STUDY-007 | `apps/web/app/page.tsx` (tela `exam`), `apps/mobile/app/index.tsx` (tela `exam`) | `tests/web.spec.ts` ("estudo livre permite marcar responder depois e seguir sem confirmar") | 2026-12-23 |
| RN-STUDY-008 | `apps/web/app/page.tsx` (tela `exam`), `apps/mobile/app/index.tsx` (tela `exam`) | `tests/web.spec.ts` ("estudo livre reinicia automaticamente ao esgotar o banco, sem precisar finalizar") | 2026-12-23 |
| RN-STUDY-009 | `apps/web/app/page.tsx` (`firstPending`, `neighborPending`, `resume`), `apps/mobile/app/index.tsx` (idem) | `tests/web.spec.ts` ("estudo livre: correção imediata, perguntas respondidas ficam ocultas e sessão não finaliza manualmente") | 2026-12-30 |
| RN-CONTEST-001 | `apps/api/src/admin.ts` (`POST /admin/contests`), `apps/web/app/admin/page.tsx` (aba "Concursos") | sem teste automatizado dedicado (dívida registrada em `docs/Progresso.md`) | — |
| RN-CONTEST-002 | idem | sem teste automatizado dedicado (dívida registrada em `docs/Progresso.md`) | — |
| RN-CONTEST-003 | `apps/web/app/page.tsx`, `apps/mobile/app/index.tsx` | sem teste automatizado dedicado (dívida registrada em `docs/Progresso.md`) | — |

Regra `confirmada` sem teste é dívida técnica — registrada em `docs/Progresso.md` (RN-AUTH-003, RN-AUTH-004, RN-AUTH-005, RN-STUDY-004, RN-STUDY-005, RN-CONTEST-001, RN-CONTEST-002, RN-CONTEST-003 ainda sem teste automatizado).

---

## Regras pendentes e conflitos

### Pendentes de levantamento

| Item | Tela / entidade | O que falta decidir | Bloqueia |
| --- | --- | --- | --- |
| Mapeamento exato de "outra forma de responder" do Estudante II | T-02 | Confirmar se RN-STUDY-001 reflete a intenção real do usuário | Marcar RN-STUDY-001 como `confirmada` |
| Reinterpretação do estudo offline (cache transparente de perguntas/respostas vs. pacotes baixados manualmente) | T-02, perfil | Escopo da mudança arquitetural pedida pelo usuário ("não é para realizar download... e sim utilizar o sistema offline, deixando as perguntas e respostas em cache") | Qualquer alteração em `packages`/`SyncEvent`/outbox |
| Bloqueio de `DEMO`/`SIMULADO` enquanto uma tentativa `LIVRE` está com perguntas pendentes (RN-STUDY-009) | T-02 | Confirmar se é aceitável que o estudante fique impedido de iniciar outro modo até esgotar o sorteio `LIVRE` atual, já que não há mais botão para liberar o slot manualmente | Eventual ajuste de UX (ex.: permitir mais de uma tentativa ativa, ou um aviso explícito nesse caso) |

### Conflitos detectados

Nenhum conflito identificado nesta tarefa entre código e regra de negócio documentada.

---

## Histórico

| Data | Regra | Alteração | Motivo | Plano |
| --- | --- | --- | --- | --- |
| 2026-12-22 | RN-AUTH-001, RN-AUTH-002, RN-AUTH-003, RN-STUDY-001 | criadas | Documento criado junto com a implementação dos três tipos de usuário | `.claude/plans/PamellaApp-2026-12-22-18-08-tres-tipos-usuario.md` |
| 2026-12-22 | RN-STUDY-001 | alterada (texto da condição) | Security Specialist (revisão independente) apontou que a checagem por denylist (`role==='ESTUDANTE_I'`) deixaria um papel legado/desconhecido (ex.: `'STUDENT'`, anterior a esta migração) com acesso total por padrão; trocado para allow-list (`role==='ADMIN'||role==='ESTUDANTE_II'`), que nega por padrão | — |
| 2026-12-22 | RN-STUDY-002, RN-STUDY-003, RN-STUDY-004, RN-STUDY-005 | criadas | Pedidos explícitos do usuário em sequência: estudo livre instantâneo e aleatório; demonstração com filtro de matéria/dificuldade sorteando todo o banco publicado; resultado sem revisão comentada; perfil sem downloads/sincronização manual nem exportação de dados | — |
| 2026-12-22 | RN-AUTH (acesso administrativo) | alterada (ver `docs/Auth.md`) | MFA/TOTP removido do acesso administrativo a pedido do usuário; `auth(req,true)` passa a exigir apenas `role==='ADMIN'` | — |
| 2026-12-22 | RN-AUTH-004 | criada | Pedido explícito do usuário: excluir tentativas de teste por usuário, com visualização por usuário e exclusão individual ou total | — |
| 2026-12-22 | RN-AUTH-004 | alterada (nova condição de sincronização) | Pedido explícito do usuário: "ao excluir as tentativas, deve zerar todos os contadores do usuario" — como o app é offline-first (cópia local das tentativas), a exclusão no servidor sozinha não bastava; `GET /sync` passou a expor o conjunto completo de ids de tentativas do usuário para o cliente reconciliar (podar) o estado local | — |
| 2026-12-22 | RN-STUDY-003 | corrigida (bug de regressão, sem mudança de texto da regra) | Usuário relatou "Demonstração Inválida" em vermelho no mobile. Causa raiz: ao implementar RN-STUDY-003 (modo `DEMO` sorteando de todo o banco publicado, não só de questões marcadas `demo`), `packages/domain/src/index.ts:selectQuestions` foi atualizado, mas a validação do servidor em `apps/api/src/sync.ts:processEvent` manteve a checagem antiga exigindo `q.demo===true` em todas as questões sorteadas — como nenhum dos lotes importados posteriormente usa `demonstracao:"SIM"`, toda tentativa `DEMO` real passou a ser rejeitada. Corrigido para validar apenas a contagem (`questionIds.length<=10`), igual à regra já confirmada | — |
| 2026-12-22 | RN-AUTH-005 | criada | Pedido explícito do usuário: "na area administrativa, crie a possibilidade de incluir, excluir e editar uma pergunta" — nova rota `DELETE /admin/questions/:id` (hard delete), botão "Nova pergunta" reaproveitando o modal/rota de edição já existente (`POST /admin/questions`, sempre cria nova versão) | `.claude/plans/PamellaApp-2026-12-22-21-31-admin-crud-perguntas.md` |
| 2026-12-23 | RN-AUTH-005 | alterada (status de 4 para 2 estados) + revogado o modelo antigo | Pedido explícito do usuário: "quanto aos status, deve ser apenas Publicado e inativo" — removidas as rotas `POST /admin/questions/:id/review\|publish\|archive`; nova rota `POST /admin/questions/:id/status`; `POST /admin/questions` passa a respeitar o status enviado pelo formulário em vez de fixar `RASCUNHO`; aplicado também na importação em lote. Decisão confirmada pelo usuário: vale em todo o sistema, inclusive importação | `.claude/plans/PamellaApp-2026-12-23-09-40-status-tentativas-concursos.md` |
| 2026-12-23 | RN-STUDY-006 | criada | Pedido explícito do usuário: "Não é preciso guardar as questões respondidas pelos usuarios, guardar apenas pontuação, quantidades totais etc" — tentativa finalizada passa a reter só o agregado (`score`), esvaziando `questionIds`/`answers`; confirmado por investigação de código que nenhuma tela usa o detalhe por pergunta de tentativas passadas | `.claude/plans/PamellaApp-2026-12-23-09-40-status-tentativas-concursos.md` |
| 2026-12-23 | RN-CONTEST-001, RN-CONTEST-002, RN-CONTEST-003 | criadas | Pedidos explícitos do usuário em sequência: editar regras do concurso existente (CFS/2027); criar novos concursos definindo suas próprias regras; estudante poder escolher qual concurso usar ao estudar (esclarecido via pergunta de confirmação que "excluir" significava "escolher", não apagar) | `.claude/plans/PamellaApp-2026-12-23-09-40-status-tentativas-concursos.md` |
| 2026-12-23 | RN-STUDY-006 | corrigida (nota de robustez acrescentada, sem mudança de comportamento para o usuário) | Revisão independente do Validator (primeira rodada desta tarefa) apontou `REJECTED`: a remoção de `.min(1)` de `Attempt.questionIds` no schema Zod não tinha compensação no ramo `start` de `apps/api/src/sync.ts:processEvent`, permitindo criar uma tentativa `LIVRE`/`DEMO` com `questionIds:[]` (nota `NaN` ao finalizar). Corrigido acrescentando a checagem explícita `questionIds.length<1` nesse ramo; Validator reavaliou o diff e aprovou (`APPROVED`) na segunda rodada | `.claude/plans/PamellaApp-2026-12-23-09-40-status-tentativas-concursos.md` |
| 2026-12-23 | RN-AUTH-005 | alterada (acrescentadas condições de seleção/ação em lote) | Pedido explícito do usuário: "possibilitar inativar ou excluir em lotes (marcando uma a uma ou marcando todas)" — seleção por checkbox (linha a linha ou todas da página atual) na aba "Banco de questões", com botões para aplicar em lote a alternância de status e a exclusão definitiva; reaproveita as rotas já existentes (`POST /admin/questions/:id/status`, `DELETE /admin/questions/:id`) chamadas em sequência pelo cliente, mesmo precedente já usado para tentativas de usuário — nenhuma rota nova no servidor | `.claude/plans/PamellaApp-2026-12-23-10-38-acoes-em-lote-questoes.md` |
| 2026-12-23 | RN-AUTH-005 | corrigida (mecanismo de aplicação em lote, sem mudança de comportamento visível pretendido) | Bug relatado pelo usuário em produção: "Rate limit exceeded, retry in 26 seconds" ao excluir em lote, seguido de confirmação de que a exclusão não tinha efeito real no banco (total de questões por matéria inalterado após "excluir todas"). Causa raiz: o loop client-side da entrada anterior gerava uma requisição HTTP por id selecionado; `@fastify/rate-limit` (`apps/api/src/app.ts`, `max:120`/minuto por IP, global) interrompia o loop no meio (ou quase de imediato, se o limite já estivesse parcialmente consumido por outra navegação no painel), deixando a maior parte — ou a totalidade — das questões selecionadas **não excluídas/não alteradas**, sem indicar claramente ao admin quantas de fato foram processadas. Substituído por duas rotas novas que processam todos os ids numa única requisição/transação no servidor (`POST /admin/questions/bulk-status`, `POST /admin/questions/bulk-delete`) — elimina o problema na raiz (1 requisição em vez de N) em vez de paliativos como aumentar o limite global ou adicionar atraso artificial entre chamadas | `.claude/plans/PamellaApp-2026-12-23-10-49-corrigir-rate-limit-acoes-em-lote.md` |
| 2026-12-23 | RN-AUTH-005 | alterada (acrescentada condição de aviso de pacote desatualizado) | Pedido explícito do usuário: "pode alterar para que quando o administrador fizer inclusões ou exclusões, que reflita no site". Perguntado se queria automatizar a geração de pacote (toda mudança ou só inclusão/exclusão) e se o botão manual deveria ser removido; usuário respondeu "pode manter como está, apenas preciso de algo que lembre o administrador, que deve gerar um novo pacote, sempre que algo for alterado" — **decisão final: geração continua manual**, só foi adicionado um aviso visual (aba "Pacotes" e indicador no menu) quando há mudança pendente de publicar | `.claude/plans/PamellaApp-2026-12-23-11-02-aviso-pacote-desatualizado.md` |
| 2026-12-23 | RN-STUDY-007 | criada | Pedido explícito do usuário: "se o usuário estiver respondendo as questões e ele não souber, tem que possibilitar que ele marque que irá responder depois e possa ir para a próxima" — botão "Responder depois" no modo `LIVRE` (reaproveita o campo `Answer.review` já existente), liberando o botão "Próxima" sem exigir confirmação | `.claude/plans/PamellaApp-2026-12-23-21-07-responder-depois-estudo-livre.md` |
| 2026-12-23 | RN-STUDY-008 | criada | Pedido explícito do usuário, na sequência do anterior: "para as respostas aleatórias, não é preciso finalizar sessão, como ela é aleatória, quando ele responder todas, inicia aleatoriamente a responder novamente" — ao confirmar todas as questões da tentativa `LIVRE` ativa, finaliza e inicia automaticamente uma nova tentativa `LIVRE`, sem exigir clique manual em "Finalizar" | `.claude/plans/PamellaApp-2026-12-23-21-07-responder-depois-estudo-livre.md` |
| 2026-12-30 | RN-STUDY-009 | criada; RN-STUDY-008 alterada (revogada a linha "finalizar manualmente a qualquer momento") | Pedido explícito do usuário: "quando o usuario clicar em estudo livre e responder diversas perguntas, ao sair e retornar, não deve ser exibido a ele perguntas que ele ja respondeu... o estudo livre, não deve possibilitar que ele encerre a sessão, ela ficará aberta sempre... perguntas ja respondidas, não devem ser exibidas a ele, até que todas sejam respondidas". Confirmado via pergunta de esclarecimento: remover de vez o botão "Finalizar" do modo `LIVRE`; "Próxima"/"Anterior" e a retomada da sessão pulam perguntas já confirmadas; clicar em "Estudo livre" com sessão já ativa retoma na próxima pendente em vez de dar erro ou criar tentativa nova | `.claude/plans/PamellaApp-2026-12-30-15-12-estudo-livre-sessao-persistente.md` |
