# Frontend — PamellaApp

> Consultar antes de criar componentes. Reutilizar o que já existe. Atualizar após alterações aprovadas.

## Stack

| Item | Versão / Detalhe |
| --- | --- |
| Linguagem | TypeScript |
| Framework (web) | Next.js (App Router), PWA |
| Framework (mobile) | Expo Router / React Native (Android/iOS) |
| Bundler | Next.js (web) / Metro (mobile) |
| Roteamento | Next.js App Router (web, single-page com controle de `screen` em estado) / Expo Router (mobile) |
| CSS | CSS puro (`apps/web/app/globals.css`), **não** Tailwind/shadcn — divergência deliberada já estabelecida neste projeto antes desta tarefa, mantida sem bloqueio |
| Componentes | Próprios (sem biblioteca de design externa) |
| Gerenciador de estado | Estado local (`useState`/`useEffect`), sem Redux/Zustand |
| Armazenamento local | Web: IndexedDB. Mobile: SQLite + Expo SecureStore |
| Requisições | `fetch` via helper `json()` próprio |
| Ícones | `lucide-react` (web) / `lucide-react-native` (mobile) |
| Gerenciador de pacotes | npm (workspaces) |
| Runtime | Node.js >= 22.13 |

## Design system

| Atributo | Valor |
| --- | --- |
| Cor de fundo (claro) | `--bg:#F8FAFC` |
| Cor de fundo (escuro) | `--bg:#0B1220` |
| Cor primária | `--navy:#14243D` |
| Cor de destaque | `--gold:#DDB66B` |
| Cor de sucesso / ativo | `--green` (`#166534` claro / `#86EFAC` escuro); verde fluorescente `#22c55e` usado especificamente no indicador "Online" e em "Biometria ativa" |
| Cor de erro | `--red` (`#B91C1C` claro / `#FCA5A5` escuro) |
| Cor de alerta | `--amber` (`#92400e` claro / `#FCD34D` escuro) |
| Texto | `--text` (`#14243D` claro / `#F8FAFC` escuro) |
| Tema | Claro e escuro, via `[data-theme=dark]` e `prefers-color-scheme`; tela de login sempre força fundo escuro (`.login .login-area{background:#0B1220}`) |
| Biblioteca de ícones | `lucide-react` / `lucide-react-native` |

Regras visuais fixas:

- Não usar emoji como ícone — usar `lucide-react`/`lucide-react-native`.
- Toda cor de texto sobre fundo colorido deve ser verificada com o fundo real do contêiner, não assumida pelo tema — bug já ocorrido nesta tarefa (texto claro sobre fundo claro na tela de login web).
- Botão "Biometria ativa" usa a mesma cor verde fluorescente do indicador "Online" (`#22c55e`), para reforçar visualmente o significado de "ativo".

## Estrutura de diretórios do frontend

```text
apps/web/app/
  page.tsx           # tela única controlada por estado (`screen`): home, study, result, history, profile
  admin/page.tsx      # painel administrativo (web-only)
  Passkeys.tsx         # componente de biometria/WebAuthn (login + perfil)
  globals.css          # design system e estilos globais
apps/mobile/app/
  index.tsx            # tela única controlada por estado: home, study, result, history, profile
```

## Mapa de componentes

Consultar antes de criar qualquer componente. Se existir equivalente, reutilizar.

| Componente | Arquivo | Finalidade | Usado em | Reutilizável |
| --- | --- | --- | --- | --- |
| `Passkeys` | `apps/web/app/Passkeys.tsx` | Registro/remoção de chave de acesso (WebAuthn) e exibição de status "Biometria ativa" | Login web, Perfil web | Sim |
| Toggle deslizante de matéria (`.switch`/`.switch-slider`/`.switch-row`) | `apps/web/app/globals.css` + markup em `page.tsx` | Seleção múltipla de matérias no modo Demonstração | Tela Estudar (web, modo `DEMO`) | Sim — padrão reutilizável para qualquer seleção on/off por item |
| Cartão (`.card`) | `apps/web/app/globals.css` | Contêiner padrão de seções | Todas as telas web | Sim |
| `Card`/`H`/`T`/`B` (mobile) | `apps/mobile/app/index.tsx` | Equivalentes mobile de cartão, título, texto e botão | Todas as telas mobile | Sim |
| Modal de criação/edição de questão (`.modal`/`.modal-backdrop`/`.grid3`) | `apps/web/app/admin/page.tsx` + `apps/web/app/globals.css` | Único modal do app; serve tanto para criar (`blankQuestion()`) quanto editar uma questão, com `<select>` de status (Publicado/Inativo) e botão de exclusão definitiva quando em modo edição | `/admin`, aba "Banco de questões" | Sim — é o único modal existente; reutilizar sua estrutura (`.modal-backdrop`/`.modal`/`.grid2`/`.grid3`) antes de criar um novo padrão de popup |
| Botão de alternância de status (`.button.button-sm.action-btn`) | `apps/web/app/admin/page.tsx` | Alterna uma questão entre `PUBLICADA`/`INATIVA` com um clique (rótulo e cor mudam conforme o estado atual); confirmação (`confirm()`) ao tornar inativa | `/admin`, aba "Banco de questões", coluna de ações da listagem | Sim — padrão reutilizável para qualquer alternância binária de estado |
| Seleção em lote por checkbox (`Set<string>` de ids + checkbox de cabeçalho "selecionar todas") | `apps/web/app/admin/page.tsx` | Marca itens individualmente ou todos de uma vez (checkbox no `<th>`); uma única confirmação informando a quantidade antes de aplicar; limpa a seleção ao concluir ou ao trocar filtro/página. **Envio ao servidor:** no painel de tentativas por usuário (`selected`), ainda é uma requisição HTTP por id, em sequência (volume tipicamente pequeno); na listagem de questões (`qSelected`), é uma única requisição com todos os ids (`POST /admin/questions/bulk-status`/`bulk-delete`), corrigido em 2026-12-23 porque o loop por item estourava o rate limit global (`max:120`/min) ao selecionar muitas questões | Painel de tentativas por usuário (aba "Usuários"); listagem de questões (aba "Banco de questões") | Sim — reutilizar a UI de seleção antes de criar outro mecanismo; para o envio, preferir sempre uma rota de lote dedicada (uma requisição) quando o volume selecionável puder ultrapassar ~100 itens |
| Modal de concurso (`.modal`/`.modal-backdrop`/`.grid3`, campos dinâmicos de matéria) | `apps/web/app/admin/page.tsx` | Formulário completo de regra de concurso (instituição/banca/duração/fonte/eliminação por mínimo) com lista dinâmica de matérias (`updateSubject`, adicionar/remover linha); reaproveita a mesma estrutura visual do modal de questão | `/admin`, aba "Concursos" | Sim — reaproveita `.modal`/`.grid3`; o editor de lista dinâmica de matéria é o primeiro desse padrão no app |
| Aviso de pacote desatualizado (`.notice.warn`) | `apps/web/app/admin/page.tsx` | Por concurso, mostra "Há alterações... ainda não publicadas" quando `pendingPublish` (vindo de `GET /admin/contests`) é verdadeiro; opção do seletor de concurso ganha sufixo "(pendente)"; botão da aba "Pacotes" no menu ganha "⚠" quando qualquer concurso está pendente. Só avisa — **não** gera pacote sozinho | `/admin`, aba "Pacotes" | Sim — reutilizar `.notice.warn` para qualquer outro aviso não bloqueante no admin |

## Telas e rotas

| Rota | Tela | Componente raiz | Acesso | Regras de negócio |
| --- | --- | --- | --- | --- |
| `/` (estado `home`) | T-01 Início | `apps/web/app/page.tsx` | `ADMIN`, `ESTUDANTE_I`, `ESTUDANTE_II` | — |
| `/` (estado `study`) | T-02 Estudar | `apps/web/app/page.tsx` | `ADMIN`, `ESTUDANTE_I`, `ESTUDANTE_II` | RN-STUDY-001, RN-STUDY-002, RN-STUDY-003, RN-STUDY-007, RN-STUDY-008, RN-CONTEST-003 |
| `/` (estado `result`) | T-04 Resultado da sessão | `apps/web/app/page.tsx` | `ADMIN`, `ESTUDANTE_I`, `ESTUDANTE_II` | RN-STUDY-004, RN-STUDY-006 |
| `/` (estado `profile`) | T-05 Perfil | `apps/web/app/page.tsx` | `ADMIN`, `ESTUDANTE_I`, `ESTUDANTE_II` | RN-STUDY-005 |
| `/admin` | T-03/T-06/T-07 Administração | `apps/web/app/admin/page.tsx` | `ADMIN` — exclusivo do app web, sem equivalente mobile | ver `docs/Auth.md`; aba "Concursos": RN-CONTEST-001, RN-CONTEST-002 |
| Expo Router `index` (estado `home`/`study`/`result`/`profile`) | Telas equivalentes no app mobile | `apps/mobile/app/index.tsx` | `ADMIN`, `ESTUDANTE_I`, `ESTUDANTE_II` — **apenas para responder perguntas**, sem painel administrativo | RN-STUDY-001 (mobile ainda não recebeu RN-STUDY-002/003/004 — ver pendência abaixo) |

A lógica de decisão de cada tela é documentada em `docs/RegrasNegocio.md`, não aqui. Este arquivo trata da forma; aquele trata do comportamento.

**Paridade mobile (atualizado em 2026-12-22):** o app mobile (`apps/mobile/app/index.tsx`) recebeu, nesta mesma sessão, o início instantâneo do modo `LIVRE`, os filtros de matéria/dificuldade do modo `DEMO`, a remoção da seção "Revisão comentada" e a simplificação do feedback de resposta ("Resposta correta."/"Resposta incorreta." + explicação) — confirmado pelo usuário via pergunta explícita ("Sim, replicar agora"). Web e mobile estão em paridade nesses pontos; a área administrativa (`/admin`) continua exclusiva do web.

**Paridade mobile (atualizado em 2026-12-23):** o seletor de concurso na tela Estudar (RN-CONTEST-003) e a leitura de `attempt.score` na tela Resultado (RN-STUDY-006) foram implementados em paralelo no web e no mobile nesta tarefa — sem lacuna de paridade para esses dois pontos.

## Padrões de estado da interface

| Estado | Componente padrão | Regra |
| --- | --- | --- |
| Carregando | Texto "Carregando…" / `online` indicator | Usado enquanto aguarda resposta de rede |
| Vazio (sem pacote de conteúdo) | Cartão com mensagem "Conteúdo ainda não disponível" (web) / "Suas questões ainda não foram baixadas…" (mobile) | Exibido quando `!latest`; download automático ocorre em segundo plano, sem botão manual (RN-STUDY-005) |
| Erro | `error` em estado local, exibido em texto no card | Falha de rede ou validação |
| Sem permissão (admin) | Card "Acesso restrito" com link "Voltar ao estudo" | Exibido em `/admin` quando `role!=='ADMIN'` |

## Formulários e validação

- Sem biblioteca de formulário dedicada (campos controlados via `useState`).
- Validação de schema no backend: Zod (`apps/api`).
- Exibição de erro: mensagem textual simples dentro do card do formulário.
- Regra: validação no cliente **nunca** substitui validação no servidor.

## Acessibilidade

- Contraste mínimo: 4.5:1 — verificado manualmente (bug de contraste já corrigido nesta tarefa na tela de login).
- Foco visível obrigatório em elementos interativos.
- `aria-label` obrigatório em botões apenas com ícone.
- Navegação por teclado nos fluxos principais (web).

## Responsividade

| Breakpoint | Largura | Comportamento |
| --- | --- | --- |
| Mobile (media query) | conforme `globals.css` | Ajusta `.login-area` e demais contêineres para layout de tela estreita |
| Desktop | padrão | Layout com menu lateral (`.side-menu`) |

## Testes de frontend

- Framework: nenhum framework de teste de componente dedicado (sem Jest/RTL/Vitest nesta camada).
- Verificação atual: `tsc --noEmit` (`npm run typecheck`) por workspace.
- Testes end-to-end: Playwright (`npm run test:e2e`), fora do escopo desta tarefa.
- Mock de rede: não aplicável nesta camada.

## Regras de alteração

1. Consultar este arquivo e o mapa de componentes.
2. Consultar `docs/RegrasNegocio.md` se a alteração muda comportamento ou regra de exibição.
3. Reutilizar componente existente sempre que possível.
4. Respeitar o design system (CSS puro, sem introduzir Tailwind/shadcn sem decisão explícita do usuário).
5. Implementar.
6. Atualizar o mapa de componentes.
7. Atualizar as regras de negócio afetadas.
8. Atualizar ou criar testes.
9. Executar Validator, Tester e Security Specialist.

## Histórico

| Data | Componente / tela | Alteração | Motivo |
| --- | --- | --- | --- |
| 2026-12-22 | Documento | Criado | Gatilho acionado por mudanças significativas de tela nesta tarefa (estudo livre instantâneo, demonstração com filtros, resultado sem revisão comentada, perfil sem downloads/sincronização manual, menu com item Administração, botão "Biometria ativa") |
| 2026-12-22 | `/admin` — aba "Usuários" | Cada usuário passa a ter um botão "Ver tentativas" que expande um painel com a lista de tentativas (modo, data, percentual), checkbox por item, "Selecionar todas", "Excluir selecionadas" e "Excluir todas", todos com confirmação (`confirm()`) | Pedido explícito do usuário para limpar tentativas de teste, organizadas por usuário (RN-AUTH-004) |
| 2026-12-22 | Pendência de paridade mobile | Removida — resolvida nesta mesma sessão (ver nota acima) | — |
| 2026-12-22 | `/admin` — aba "Usuários" | Seletor "Tipo de usuário", botão "Bloquear/Desbloquear" e botão "Ver tentativas" passam a ficar lado a lado em uma única linha (`.user-actions`), com largura mínima padronizada (`.role-select`/`.user-action-btn`, 150px) e altura igual (`.button-sm`, 38px); padding lateral do painel admin reduzido de 24px para 16px (`.admin-main`) para acomodar os três controles | Pedido explícito do usuário: alinhamento horizontal inconsistente entre linhas de usuário e tamanhos desiguais dos controles |
| 2026-12-22 | `/admin` — aba "Banco de questões" | Listagem passa a ser paginada (100/200/500/1000 por página, seletor de tamanho) com navegação primeira/anterior/próxima/última página | Pedido explícito do usuário para não carregar a lista inteira de questões de uma vez |
| 2026-12-22 | `/` (estado `home`, web) — cartão "Estude onde estiver" | Removido (card e botão "Gerenciar downloads") | Pedido explícito do usuário ("sem função") — o botão levava ao Perfil, mas a seção de downloads manuais de lá já havia sido removida nesta sessão |
| 2026-12-22 | `/` (estado `study`, web) — seletor de modo "Simulado de concurso" / "Simulado demonstrativo" | Nova classe `.mode-switch` no `.row` que envolve os botões: `align-items:stretch` (iguala a altura quando um rótulo quebra linha e o outro não) e `flex:1` nos botões em qualquer largura de tela (antes só havia `flex:1` abaixo de 650px) | Pedido explícito do usuário: os dois botões deveriam ter o mesmo tamanho; no mobile "Simulado de concurso" não quebrava linha e ficava mais baixo que "Simulado demonstrativo" |
| 2026-12-22 | `/admin` — aba "Banco de questões" | Novo botão "Nova pergunta" no cabeçalho da aba (ao lado de "Exportar XLSX"); modal de edição reestruturado para também servir à criação (título muda para "Nova pergunta"; campos de concurso/ID externo ficam editáveis só na criação); novo botão "Excluir definitivamente" (vermelho, com confirmação de irreversibilidade) exibido apenas ao editar, chamando a nova rota `DELETE /v1/admin/questions/:id`; modal reorganizado em grades de 3 colunas (`.grid3`, nova classe em `globals.css`) para concurso/matéria/ID externo e assunto/dificuldade/gabarito, com `.modal` alargado de `max-width:480px` para `860px`, para eliminar a barra de rolagem vertical | Pedido explícito do usuário: "crie a possibilidade de incluir, excluir e editar uma pergunta" e "no pop up que edita a pergunta, estruturar de uma forma que não crie barra de rolagem vertical" |
| 2026-12-23 | `/admin` — aba "Banco de questões" | Filtro de status reduzido a Publicada/Inativa; os três botões de transição (Revisar/Publicar/Arquivar) substituídos por um único botão de alternância ("Publicar"/"Tornar inativa", com confirmação ao tornar inativa); modal de edição ganhou `<select>` de status (Publicado/Inativo) | Pedido explícito do usuário: "quanto aos status, deve ser apenas Publicado e inativo" (RN-AUTH-005 revisada) |
| 2026-12-23 | `/admin` — aba "Banco de questões" | Checkbox por linha + checkbox de cabeçalho ("selecionar todas da página atual"); barra de ações em lote com contador de selecionadas e botões "Tornar inativas"/"Publicar"/"Excluir selecionadas"; seleção limpa ao trocar busca/filtro/página | Pedido explícito do usuário: "possibilitar inativar ou excluir em lotes (marcando uma a uma ou marcando todas)" (RN-AUTH-005 revisada) |
| 2026-12-23 | `/admin` — aba "Banco de questões" | Ações em lote (`bulkQuestionStatus`/`bulkDeleteQuestions`) passam a enviar uma única requisição com todos os ids selecionados (`POST /admin/questions/bulk-status`/`bulk-delete`), em vez de uma requisição por id em sequência | Bug relatado pelo usuário em produção: "Rate limit exceeded" ao excluir em lote, seguido de confirmação de que a exclusão não tinha efeito real (total de questões por matéria inalterado) — o loop anterior estourava o rate limit global (`max:120`/min) e parava no meio, sem concluir o lote |
| 2026-12-23 | `/admin` — aba "Pacotes" | Aviso (`.notice.warn`) por concurso quando há mudança no banco de questões (ou na regra do concurso) ainda não publicada; opção do seletor ganha sufixo "(pendente)"; botão "Pacotes" no menu ganha "⚠" quando qualquer concurso está pendente | Pedido explícito do usuário, depois de confirmar que não quer automatizar a geração de pacote: "apenas preciso de algo que lembre o administrador, que deve gerar um novo pacote, sempre que algo for alterado" (RN-AUTH-005 revisada) |
| 2026-12-23 | `/admin` — aba "Importação" | Textos de ajuda e confirmação atualizados: status de cada linha agora é aplicado imediatamente (Publicada/Inativa), sem estágio intermediário de rascunho | Consequência do novo modelo de 2 estados, aplicado também à importação em lote por decisão explícita do usuário |
| 2026-12-23 | `/admin` — nova aba "Concursos" (T-07) | Nova aba: lista de concursos existentes com botão "Editar regras"; botão "Novo concurso"; formulário completo (código/nome/versão/instituição/banca/duração/fonte/eliminação por mínimo + editor dinâmico de matérias) chamando `POST /v1/admin/contests` | Pedidos explícitos do usuário: editar regras do CFS/2027 existente e poder cadastrar novos concursos no futuro (RN-CONTEST-001, RN-CONTEST-002) |
| 2026-12-23 | `/` (estado `study`, web e mobile) | Novo seletor de concurso (web: `<select>`; mobile: botões de alternância), visível apenas quando há mais de um concurso cadastrado, logo após o seletor de modo | Pedido explícito do usuário, esclarecido via pergunta de confirmação ("excluir qual concurso" = escolher, não apagar) (RN-CONTEST-003) |
| 2026-12-23 | `/` (estado `result`/`home`/`history`, web e mobile) | Passam a ler `attempt.score` (agregado já calculado) em vez de chamar `result()` recomputando a cada renderização a partir do pacote de conteúdo original; tela Resultado deixa de falhar com "Pacote original indisponível" quando o pacote local foi removido, desde que a tentativa já tenha `score` | Consequência da minimização de dado de tentativas finalizadas (RN-STUDY-006), pedido explícito do usuário |
| 2026-12-23 | `/` (estado `exam`, modo `LIVRE`, web e mobile) | Nova opção "Responder depois" ao lado de "Confirmar resposta" (alterna `Answer.review`, sem exigir alternativa selecionada); botão "Próxima" deixa de ficar bloqueado quando a questão está marcada assim | Pedido explícito do usuário: "se o usuário estiver respondendo as questões e ele não souber, tem que possibilitar que ele marque que irá responder depois e possa ir para a próxima" (RN-STUDY-007) |
| 2026-12-23 | `/` (estado `exam`, modo `LIVRE`, web e mobile) | Ao confirmar a última questão pendente da tentativa `LIVRE` ativa (todas as `questionIds` com `confirmed:true`), finaliza automaticamente a tentativa e inicia uma nova, permanecendo na tela de questão — sem precisar clicar em "Finalizar" | Pedido explícito do usuário: "para as respostas aleatórias, não é preciso finalizar sessão... quando ele responder todas, inicia aleatoriamente a responder novamente" (RN-STUDY-008) |
| 2026-12-30 | `/` (estado `exam`, modo `LIVRE`, web e mobile) | Botão "Finalizar" removido da tela de questão e do atalho "Finalizar agora" do modal de saída; "Próxima"/"Anterior" passam a pular perguntas já confirmadas (`neighborPending`); retomar a sessão (Home "Continuar estudo", "Retomar sessão em andamento" em Estudar, ou clicar em "Estudo livre" de novo) abre direto na primeira pergunta pendente (`firstPending`), nunca na posição inicial do sorteio. `DEMO`/`SIMULADO` não são afetados | Pedido explícito do usuário: "ao sair e retornar, não deve ser exibido a ele perguntas que ele ja respondeu... o estudo livre, não deve possibilitar que ele encerre a sessão" (RN-STUDY-009) |
