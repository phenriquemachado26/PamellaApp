# Autenticação e autorização — PamellaApp

> Consultar antes de qualquer alteração em login, sessão, papéis ou permissões.

## Estratégia

| Item | Valor |
| --- | --- |
| Tipo de autenticação | OAuth 2.0 (Google) com PKCE, como login principal; chaves de acesso (Passkeys/WebAuthn) como alternativa; sem senha própria armazenada |
| Provedores externos | Google OAuth (`google-auth-library`) |
| Mecanismo de sessão | `Session` no MySQL: `accessHash`/`refreshHash` (hash SHA-256 de tokens opacos). Web usa cookies `httpOnly` (`pa_access`/`pa_refresh`); mobile usa Bearer token (`Authorization: Bearer <access>`) |
| Expiração | Access token: 15 minutos. Refresh token: 30 dias |
| Refresh token | Sim — `POST /auth/refresh` emite novo par access/refresh; sessão pode ser revogada (`Session.revokedAt`) |
| MFA | Removido (2026-12-22). Acesso administrativo exige apenas sessão válida com `role==='ADMIN'` (e-mail Google autorizado) |
| Recuperação de senha | Não aplicável — não há senha própria. Login é sempre via Google ou chave de acesso já registrada |

## Armazenamento de senhas

Não há senha própria de usuário final armazenada (login via Google OAuth ou Passkey). Não há mais segredo TOTP (removido em 2026-12-22).

- Nunca armazenar senha em texto puro — não se aplica a este projeto, mas a regra permanece válida caso um fluxo de senha própria seja adicionado no futuro.
- Nunca registrar token de sessão ou código de autorização em log.

## Tokens

| Token | Formato | Expiração | Onde é armazenado | Revogação |
| --- | --- | --- | --- | --- |
| Access token | Opaco, `randomBytes(32).base64url()` | 15 min | Cookie `pa_access` (web) / resposta JSON (mobile, `SecureStore`) | `Session.revokedAt` ou expiração natural |
| Refresh token | Opaco, `randomBytes(32).base64url()` | 30 dias | Cookie `pa_refresh` (web) / resposta JSON (mobile) | `Session.revokedAt`; revogado automaticamente ao bloquear usuário ou ao admin alterar o papel do usuário |
| Código PKCE (`code_verifier`/`code_challenge`) | S256 | Duração do fluxo OAuth | Cookie temporário `pa_oauth` | Uso único |

- Claims: nenhum JWT — tokens são opacos; identidade resolvida via lookup de `Session` no banco (`loadSession`).
- Segredo/chave: `COOKIE_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — todos via variável de ambiente, nunca versionados.

## Papéis e permissões

| Papel | Descrição | Concedido por |
| --- | --- | --- |
| `ADMIN` | Acesso total ao sistema, incluindo gestão de usuários (`/admin/*`), importação de questões, publicação de pacotes e auditoria | Automático para `phenriquemachado26@gmail.com` no primeiro login (bootstrap); demais contas, apenas por outro `ADMIN` via painel administrativo |
| `ESTUDANTE_I` | Papel padrão de qualquer conta criada via login Google. Acesso a estudo livre (`LIVRE`) e demonstração (`DEMO`); **sem** acesso ao modo `SIMULADO` | Automático em todo primeiro login via Google, exceto o e-mail de bootstrap |
| `ESTUDANTE_II` | Mesmo acesso de `ESTUDANTE_I`, mais o modo `SIMULADO` (composição de prova conforme edital) | Apenas por migração manual de um `ADMIN` via painel administrativo |

Matriz completa de papel × recurso: `docs/RegrasNegocio.md`, seção `Regras transversais`.

## Middlewares e pontos de verificação

| Middleware / guarda | Onde se aplica | O que verifica | Resposta em falha |
| --- | --- | --- | --- |
| `auth(req, admin=false)` (`apps/api/src/auth.ts`) | Todas as rotas autenticadas | Sessão válida, não revogada, não expirada, usuário `ACTIVE`; se `admin=true`, exige apenas `role==='ADMIN'` (sem MFA) | 401 (sessão expirada/ausente) ou 403 (`'Administração exige autorização de administrador.'`) |
| Gate de modo `SIMULADO` (`apps/api/src/sync.ts`, `processEvent`) | `POST /sync/events`, evento `type:'start'` | Allow-list: rejeita início de tentativa `mode==='SIMULADO'` a menos que `role==='ADMIN'` ou `role==='ESTUDANTE_II'` (nega por padrão qualquer papel desconhecido/legado) | 403 (`'Estudantes do tipo I só têm acesso a questões aleatórias (estudo livre e demonstração).'`) |
| Proteção de autoalteração (`apps/api/src/admin.ts`) | `PATCH /admin/users/:id` | Impede que um admin altere `status` ou `role` da própria conta | 400 (`'Não é possível alterar a própria conta.'`) |

Regra: autorização verificada **no servidor** em ambos os casos acima. No frontend (web e mobile), o modo `SIMULADO` é apenas ocultado da interface para `ESTUDANTE_I` — não é controle de acesso por si só; a validação real está em `sync.ts`. O mesmo vale para o item "Administração" do menu web (`apps/web/app/page.tsx`): só aparece para `role==='ADMIN'`, mas o controle real é o `auth(req,true)` de cada rota `/admin/*`. A área administrativa existe apenas no app web (`apps/web/app/admin`); o app mobile não tem rota equivalente.

## Proteções obrigatórias

| Proteção | Situação | Detalhe |
| --- | --- | --- |
| Rate limiting no login | A definir | Não implementado nesta tarefa |
| Bloqueio após tentativas | Ativo (diferente de rate limiting) | `User.status='BLOCKED'` via admin revoga todas as sessões imediatamente |
| Mensagem de erro genérica no login | Ativo | Callback OAuth não revela se o e-mail existe antes do consentimento |
| Expiração de sessão inativa | Ativo | Access 15 min / refresh 30 dias, não renovável após revogação |
| Invalidação de sessão na troca de papel/bloqueio | Ativo (adicionado nesta tarefa) | `PATCH /admin/users/:id` revoga sessões ao bloquear ou ao mudar `role` |
| Proteção CSRF | Ativo | Cookies `SameSite=lax` + PKCE no fluxo OAuth |
| Auditoria de acesso | Ativo | `AuditLog` registra `USER_UPDATE` com `actorId`, `entityId` e corpo da alteração |

## Fluxos

### Login (Google)

1. Cliente chama `GET /auth/google/start` → gera PKCE, cookie `pa_oauth`, redireciona para Google.
2. Google redireciona para `GET /auth/google/callback` com `code`/`state`.
3. `upsertUser()` cria ou atualiza o usuário: papel `ADMIN` se o e-mail for `phenriquemachado26@gmail.com` (bootstrap), senão `ESTUDANTE_I` — **somente no INSERT**; login subsequente não sobrescreve um papel já alterado manualmente por um admin.
4. `issue()` cria `Session` e devolve tokens (cookies no web, JSON no mobile).

### Login (Passkey / WebAuthn)

1. `POST /passkeys/login/options` → desafio.
2. `POST /passkeys/login/verify` → valida assinatura, localiza usuário por `credential.userId`, emite sessão como acima (sem alterar papel).

### Logout

1. `POST /auth/logout` revoga a sessão atual (`Session.revokedAt`) e limpa cookies.

## Dados sensíveis

- Nunca registrar em log: tokens, segredos TOTP, `code_verifier`/`code_challenge`.
- Nunca indexar credenciais em RAG — ver `docs/RAG.md` (ainda não criado neste projeto).
- Retenção de logs de autenticação: a definir.

## Testes obrigatórios

- [x] Login Google (fluxo OAuth e Passkeys no mesmo domínio) — `apps/api/src/auth.test.ts`.
- [x] Bootstrap do primeiro administrador por e-mail — `apps/api/src/auth.test.ts`.
- [x] Acesso a recurso administrativo com papel comum — `auth()` com `admin=true` rejeita quando `role!=='ADMIN'`.
- [x] Rejeição de modo `SIMULADO` para `ESTUDANTE_I` — `apps/api/src/database.integration.ts` (requer MySQL real; não executado nesta sessão por falta de banco acessível).
- [ ] Rate limiting no login — não implementado.
- [ ] Acesso a recurso de outro usuário (IDOR/BOLA) — não coberto por teste automatizado específico nesta tarefa.

## Regras de alteração

1. Consultar este arquivo.
2. Consultar `docs/RegrasNegocio.md` para as regras de permissão afetadas.
3. Implementar.
4. Atualizar este arquivo e a matriz de permissões.
5. Executar os testes de autenticação e autorização.
6. Executar Security Specialist — alteração de auth **sempre** exige revisão de segurança.

## Histórico

| Data | Alteração | Motivo | Plano |
| --- | --- | --- | --- |
| 2026-12-22 | Criação do documento. Papel binário `STUDENT`/`ADMIN` substituído por três papéis (`ADMIN`/`ESTUDANTE_I`/`ESTUDANTE_II`); bootstrap do primeiro admin por e-mail; gate de modo `SIMULADO` por papel em `sync.ts`; `PATCH /admin/users/:id` passa a aceitar `role` | Pedido explícito do usuário: três tipos de usuário, com `phenriquemachado26@gmail.com` como primeiro administrador | `.claude/plans/PamellaApp-2026-12-22-18-08-tres-tipos-usuario.md` |
| 2026-12-22 | Gate de modo `SIMULADO` trocado de denylist para allow-list (nega por padrão papel legado/desconhecido) | Achado do Security Specialist na revisão independente | — |
| 2026-12-22 | MFA/TOTP removido do acesso administrativo (rota `/auth/mfa`, `verifyTotp`, `ADMIN_TOTP_SECRETS`, `Session.mfaAt` deixam de ser usados). `auth(req,true)` passa a exigir somente `role==='ADMIN'`. Item "Administração" adicionado ao menu web, visível só para `ADMIN` | Pedido explícito do usuário: e-mail Google autorizado como ADMIN já deve ser suficiente para acessar a área administrativa | — |
