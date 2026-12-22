# Infraestrutura — PamellaApp

> Consultar antes de alterar Docker, Compose, deploy, redes, volumes ou variáveis de ambiente.
> **Este arquivo registra apenas nomes e finalidades. Nunca valores de secrets.**

## Situação atual (2026-12-22)

Nenhuma hospedagem foi contratada/configurada ainda **para este projeto**, mas
o usuário já tem dois outros projetos em produção na mesma conta Hostinger
("Amigos do São Jerônimo" e "Meu Amigo José"), plano **"Hospedagem de Sites
para Empresas" (compartilhada/Business, hPanel)**. Os fatos abaixo vêm da
infraestrutura real desses dois projetos (não são suposição) e devem valer
também para o PamellaApp, salvo confirmação em contrário:

| Item confirmado nos projetos irmãos | Valor |
| --- | --- |
| Mecanismo de execução do Node.js | Recurso "Configurar app Node.js" do hPanel, baseado em **Phusion Passenger** (mesmo mecanismo do "Setup Node.js App" do cPanel) — processo Node persistente, não serverless |
| Deploy | Integração Git do hPanel — `git push` na branch `main` aciona build e implantação automáticos |
| GLIBC do ambiente de build | Antigo, incompatível com binários nativos pré-compilados — já quebrou o Turbopack do Next.js e o pacote `argon2` nativo nesses outros projetos |
| Versão do Node.js no build (confirmada em 2026-11-21) | `v20.20.2` |
| Docker | Não disponível nesse plano |
| MySQL | Incluso no plano, mas em **host separado** do servidor da aplicação (não é `localhost`) |

**Decisão tomada para o PamellaApp por causa disso:** `apps/api` foi migrado de
Prisma (motor nativo, mesma classe de risco do Turbopack/`argon2`) para
`mysql2/promise` com SQL parametrizado — ver `## Banco de dados` e a decisão
registrada no histórico deste arquivo. `apps/web` recebeu o mesmo cuidado de
build já aplicado nos projetos irmãos: `next.config.mjs` em vez de `.ts`, e um
`server.js` de entrada (com `scripts/preparar-deploy.mjs`) para rodar sob
Passenger com `output: 'standalone'` — **já criados e testados localmente**
(`npm run build -w @pamella/web && npm run start -w @pamella/web` responde
HTTP 200). Diferença em relação aos projetos irmãos: este projeto usa
Next.js `^15.5.9`, cuja `next build` já usa Webpack por padrão (a flag
`--webpack` dos projetos irmãos é específica do Next 16, onde o Turbopack
passou a ser o padrão do build — aqui essa flag nem existe no CLI, então não é
usada). Ainda assim, confirmar no primeiro build real da Hostinger se o
mesmo problema de GLIBC se repete com esta versão do Next.js.

Diferença real deste projeto em relação aos irmãos: eles são um único processo
Next.js full-stack; o PamellaApp tem **dois processos Node separados**
(`apps/api` Fastify e `apps/web` Next.js). O padrão esperado é configurar dois
"apps Node.js" no hPanel, cada um em um subdomínio (ex.: `api.seudominio.com.br`
e `seudominio.com.br`), com `apps/web` apontando `API_INTERNAL_URL` para a URL
pública HTTPS da API (não `localhost`) — **não verificado na prática ainda**,
confirmar no primeiro deploy real se o plano permite duas aplicações Node.js
simultâneas.

## Ambientes

| Ambiente | Finalidade | Onde roda | Branch | Observações |
| --- | --- | --- | --- | --- |
| Desenvolvimento | Dev local | Máquina do desenvolvedor, MySQL via `docker-compose.yml` | `main` (local, sem push) | `npm run dev:api` / `npm run dev:web` |
| Homologação | Validar antes de liberar a estudantes | A definir (mesma Hostinger, subdomínio de teste, ou outra instância) | `main` | Ver pendências em `docs/homologacao.md` |
| Produção | Uso real pelos estudantes | Hostinger (plano a confirmar) | `main` | Ainda não publicada |

## Docker

| Item | Valor |
| --- | --- |
| Docker no desenvolvimento | Sim, apenas para o MySQL local (`docker-compose.yml`) |
| Docker nos testes | Não (testes de integração usam as variáveis `MYSQL_*` apontando para um MySQL já disponível, local ou CI) |
| Docker no deploy | Não neste momento. Hostinger compartilhado não usa Docker; se migrar para VPS, Docker pode ser reavaliado |
| Orquestração | Nenhuma |
| Deploy via Portainer | Não |
| Proxy reverso | Gerenciado pela própria Hostinger (hPanel/LiteSpeed) no plano compartilhado. Em VPS, a definir (Nginx recomendado) |

### Serviços (apenas desenvolvimento local)

| Serviço | Imagem | Portas expostas | Depende de | Healthcheck |
| --- | --- | --- | --- | --- |
| mysql | `mysql:8.4` | `127.0.0.1:3306` (somente localhost) | nenhum | não configurado |

Regra: banco de dados não deve ser exposto publicamente em produção. Na
Hostinger, o MySQL gerenciado só aceita conexões locais ao servidor por
padrão — mantenha assim; não habilite acesso remoto sem necessidade.

### Volumes (desenvolvimento local)

| Volume | Tipo | Conteúdo | Persistente | Backup |
| --- | --- | --- | --- | --- |
| `pamella_db` | Nomeado (Docker) | Dados do MySQL de desenvolvimento | Sim | Nenhum (ambiente descartável) |

## Secrets

**Somente nomes e origem. Nenhum valor real neste arquivo, em commits ou em logs.**

| Nome | Finalidade | Origem | Ambientes |
| --- | --- | --- | --- |
| `MYSQL_PASSWORD` | Senha do usuário `pamella` no MySQL local (Docker) | Variável de ambiente (`.env` raiz, não versionado) | Desenvolvimento |
| `MYSQL_ROOT_PASSWORD` | Senha root do MySQL local (Docker) | Variável de ambiente (`.env` raiz, não versionado) | Desenvolvimento |
| `MYSQL_PASSWORD` (apps/api) | Senha do usuário MySQL do banco da aplicação | Variável de ambiente da hospedagem (hPanel → app Node.js → variáveis) | Homologação, Produção |
| `COOKIE_SECRET` | Assinatura dos cookies de sessão (Fastify `@fastify/cookie`) | Variável de ambiente da hospedagem | Homologação, Produção |
| `GOOGLE_CLIENT_SECRET` | OAuth Google | Variável de ambiente da hospedagem | Homologação, Produção |
| `ADMIN_TOTP_SECRETS` | Segredos TOTP (Base32) por UUID de admin, em JSON | Variável de ambiente da hospedagem | Homologação, Produção |

- Rotação: sem política formal ainda definida — ao trocar `COOKIE_SECRET`, todas as sessões ativas são invalidadas (aceitável, pois força novo login).
- Nunca em `Dockerfile`, nunca em `docker-compose.yml` versionado, nunca em `ARG`, nunca em commits.

## Banco de dados

Criado em 2026-12-22 no hPanel. Só os identificadores abaixo — a senha fica
exclusivamente na variável de ambiente `MYSQL_PASSWORD` (hPanel em produção,
`apps/api/.env` em desenvolvimento, não versionado).

| Item | Valor |
| --- | --- |
| Motor | MySQL (incluso no plano de hospedagem da Hostinger, mesmo padrão dos projetos irmãos) |
| Nome do banco | `u353819224_PamellaApp` |
| Usuário | `u353819224_PamellaApp` (mesmo valor do nome do banco, confirmado pelo usuário) |
| Host | `srv1056.hstgr.io` (mesmo host dos projetos irmãos "Amigos do São Jerônimo" e "Meu Amigo José", mesma conta Hostinger) — servidor de banco separado do servidor da aplicação, não é `localhost` |
| Schema | `apps/api/db/schema.sql` — ainda não aplicado neste banco (ver "Passo a passo: criar o banco MySQL" abaixo) |

Se a aplicação e o banco estiverem em hosts diferentes (que é o caso aqui) e a
conexão falhar com erro de acesso negado, verificar em **Bancos de Dados →
MySQL Remoto** se é preciso liberar acesso remoto para o host `%` — já foi
necessário nos dois projetos irmãos, mesma hospedagem.

## Variáveis de ambiente

### `apps/api/.env` (Fastify, backend)

| Variável | Finalidade | Obrigatória | Origem | Valor padrão |
| --- | --- | --- | --- | --- |
| `NODE_ENV` | Modo de execução | Sim | hPanel/VPS | `production` em produção |
| `PORT` | Porta em que o Fastify escuta (`0.0.0.0`) | Não | hPanel/VPS | `4000` |
| `MYSQL_HOST` | Host do MySQL. Na Hostinger normalmente **não é `localhost`** — é um servidor de banco separado (ex.: `srv1056.hstgr.io`, mesmo padrão dos projetos irmãos) | Sim | hPanel (Bancos de Dados MySQL) | sem padrão |
| `MYSQL_PORT` | Porta do MySQL | Não | hPanel | `3306` |
| `MYSQL_DATABASE` | Nome do banco | Sim | hPanel | sem padrão |
| `MYSQL_USER` | Usuário do banco | Sim | hPanel | sem padrão |
| `MYSQL_PASSWORD` | Senha do usuário do banco | Sim | hPanel | sem padrão |
| `WEB_ORIGIN` | Origem HTTPS do site web, usada para validar CORS/CSRF nas rotas de auth | Sim | hPanel/VPS | sem padrão |
| `PUBLIC_API_URL` | URL pública da API, usada no fluxo OAuth | Sim | hPanel/VPS | sem padrão |
| `GOOGLE_CLIENT_ID` | Client ID OAuth Google | Sim | Google Cloud Console | sem padrão |
| `GOOGLE_CLIENT_SECRET` | Client Secret OAuth Google | Sim | Google Cloud Console | sem padrão |
| `COOKIE_SECRET` | Chave de assinatura dos cookies — gerar com `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` | Sim, mínimo 32 caracteres | Gerado localmente, colado na hospedagem | sem padrão |
| `MOBILE_REDIRECT` | Deep link de retorno do OAuth mobile | Sim, se o app mobile for publicado | Fixo no app | `pamellaapp://auth` |
| `ADMIN_TOTP_SECRETS` | JSON `{"UUID_DO_ADMIN":"SEGREDO_TOTP_BASE32"}` | Sim, para acessar `/admin` | Gerado por admin (ex.: com um gerador TOTP) | `{}` |
| `ENABLE_DEMO_SEED` | Permite rodar `npm run db:seed` com dados de demonstração | Não | — | `false`. **Nunca `true` em produção** |

### `apps/web/.env` (Next.js, frontend)

| Variável | Finalidade | Obrigatória | Origem | Valor padrão |
| --- | --- | --- | --- | --- |
| `API_INTERNAL_URL` | URL interna da API usada pelo proxy `/api/v1` do Next.js | Sim | hPanel/VPS (geralmente `http://127.0.0.1:4000` se API e web estiverem no mesmo servidor) | sem padrão |
| `NEXT_PUBLIC_ENABLE_DEMO` | Habilita o modo de demonstração local sem backend | Não | — | **`false` obrigatório no build de produção** |

### `apps/mobile/.env` (Expo — só relevante se publicar o app)

| Variável | Finalidade | Obrigatória | Origem | Valor padrão |
| --- | --- | --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | URL HTTPS pública da API, alcançável pelo dispositivo | Sim | — | `https://app.seudominio.com.br/api/v1` |
| `EXPO_PUBLIC_ENABLE_DEMO` | Habilita demonstração local no app | Não | — | `false` em produção |

- Arquivos de exemplo: `.env.example` (raiz, Docker), `apps/api/.env.example`, `apps/web/.env.example`, `apps/mobile/.env.example`.
- `.env` **deve** estar no `.gitignore` (já está).

## Passo a passo: criar o banco MySQL na Hostinger (hPanel)

1. Acesse o hPanel da Hostinger → **Bancos de dados → Bancos de dados MySQL**.
2. Clique em **Criar novo banco de dados MySQL**. Defina um nome (ex.:
   `u000000000_pamella` — a Hostinger prefixa com o ID da conta).
3. Crie um usuário MySQL com senha forte e vincule-o ao banco criado, com
   todas as permissões.
4. Anote **host**, **nome do banco**, **usuário** e **senha**. Nos projetos
   irmãos, o host do banco é um servidor separado do servidor da aplicação
   (ex.: `srv1056.hstgr.io`) — **não assuma `localhost`**, confirme o host
   exibido pelo próprio hPanel ao criar o banco.
5. Cadastre `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER` e
   `MYSQL_PASSWORD` diretamente no painel de variáveis de ambiente da
   hospedagem (nunca em chat, commit ou arquivo versionado).
6. Se a aplicação (app Node.js) e o banco estiverem em hosts diferentes e a
   conexão falhar com erro de acesso negado, verifique em **Bancos de Dados →
   MySQL Remoto** se é preciso liberar acesso remoto para o host `%` (qualquer
   IP) — isso já foi necessário nos outros dois projetos nessa mesma
   hospedagem.
7. Aplique o schema com `npm run db:migrate -w @pamella/api` (lê
   `apps/api/db/schema.sql`) **uma única vez, em banco vazio** — o script não é
   idempotente (mesmo modelo manual usado nos projetos irmãos, que aplicam o
   schema colando o SQL no phpMyAdmin). Alternativa equivalente: colar o
   conteúdo de `apps/api/db/schema.sql` na aba **SQL** do phpMyAdmin do hPanel.

## Passo a passo: publicar a aplicação

### Opção A — hPanel com suporte a Node.js (hospedagem compartilhada/Business) — confirmada nos dois projetos irmãos

1. hPanel → **Avançado → Node.js** → criar uma aplicação para `apps/api` e,
   se o plano permitir, uma segunda para `apps/web`. **Ainda não confirmado
   na prática** se o plano permite duas aplicações Node.js simultâneas —
   testar no primeiro deploy real.
2. Preset de build: Next.js para `apps/web` (usa os scripts do
   `package.json`); para `apps/api`, aplicação Node.js genérica.
3. `apps/web` já tem `server.js` (entrada Phusion Passenger, `output:'standalone'`
   do Next.js) e `scripts/preparar-deploy.mjs`, testados localmente com
   `npm run build -w @pamella/web && npm run start -w @pamella/web` (HTTP 200).
   O "Arquivo de inicialização" no painel deve apontar para `apps/web/server.js`.
4. Este projeto usa Next.js `^15.5.9`, cuja `next build` já gera saída Webpack
   por padrão (sem precisar de flag — `--webpack` é específico do Next 16 dos
   projetos irmãos, não existe no CLI desta versão). Mesmo assim, o risco de
   GLIBC do ambiente de build da Hostinger (que já quebrou o Turbopack e o
   `argon2` nativo nos projetos irmãos) ainda não foi testado com esta versão
   do Next.js — confirmar no primeiro build real.
5. Confirme que não existe nenhum `next.config.ts` em `apps/web` (já
   corrigido neste projeto — `apps/web/next.config.mjs`). **Nunca reintroduzir
   `next.config.ts`.**
6. Defina o **comando de inicialização**: para a API,
   `npm run start -w @pamella/api`; para a web, `node server.js` (dentro de
   `apps/web`).
7. Defina as variáveis de ambiente de cada aplicação na própria interface do
   hPanel (seção "Variáveis de ambiente" da aplicação Node.js), usando as
   tabelas acima. Não use arquivo `.env` versionado.
8. O deploy acontece via integração Git do hPanel (`git push` na branch
   `main` builda e implanta automaticamente) — não é necessário rodar
   `npm ci`/`npm run build` manualmente, a não ser para depurar localmente
   antes de publicar.
9. Rode `npm run db:migrate -w @pamella/api` uma vez (terminal do hPanel, se
   disponível, ou aplicando `apps/api/db/schema.sql` via phpMyAdmin).
10. Configure o domínio/subdomínio apontando para cada aplicação, com HTTPS
    (Hostinger emite certificado gratuito via Let's Encrypt no hPanel).
11. Teste `https://SEU_DOMINIO_API/health` (API) e a home da web.

### Opção B — VPS Hostinger (KVM)

Não é o plano confirmado atualmente (os projetos irmãos usam o plano
compartilhado). Mantida como alternativa caso o plano mude:

1. Acesse via SSH com a chave/senha fornecida pela Hostinger.
2. Instale Node.js 20 LTS (ou a versão confirmada em uso), e MySQL 8.4 (ou
   aponte para o MySQL gerenciado do hPanel, se o VPS e o hPanel forem da
   mesma conta e a rede permitir).
3. Clone o repositório, rode `npm ci`.
4. Crie os arquivos `.env` de cada app (não versionados) com as variáveis das
   tabelas acima, ou configure-as como variáveis do serviço (systemd/PM2).
5. Rode:
   ```bash
   npm run db:migrate -w @pamella/api
   npm run build
   ```
6. Inicie os processos com um gerenciador persistente (PM2, systemd ou
   `pm2 start npm --name pamella-api -- run start -w @pamella/api`, e
   equivalente para a web).
7. Configure um proxy reverso (Nginx) com HTTPS (Let's Encrypt/Certbot) para
   expor as portas 4000 (API) e 3000 (web) via domínio.

## Build

```bash
npm ci
npm run typecheck
npm run build
```

Node confirmado no ambiente de build da Hostinger (2026-11-21, projetos
irmãos): `v20.20.2`. `package.json` raiz exige `node >=20.9.0` — compatível.

## Deploy

### Procedimento

1. Confirmar backup do banco atual (se já houver dados em produção).
2. Definir/atualizar variáveis de ambiente na hospedagem (tabelas acima).
3. `git push` na branch `main` (deploy automático via integração Git do
   hPanel). `npm run db:migrate -w @pamella/api` só precisa rodar quando o
   schema mudar.
4. Reiniciar os processos (`apps/api` e `apps/web`) pelo hPanel.
5. Validar `GET /health` da API e a home da web.
6. Confirmar que `NEXT_PUBLIC_ENABLE_DEMO=false` e `ENABLE_DEMO_SEED=false`.

### Rollback

1. Reverter a aplicação para o deploy anterior (reimplantar o commit/pacote anterior).
2. Se a migração de banco for incompatível, restaurar o backup mais recente em uma instância isolada antes de decidir reverter o schema em produção.

- Tempo estimado de rollback: a definir (depende do plano Hostinger contratado).
- Responsável: operador do projeto (Paulo Henrique).

## Observabilidade

| Item | Solução | Onde consultar |
| --- | --- | --- |
| Logs | Logger padrão do Fastify (`pino`), com redact de `authorization`/`cookie` já configurado em `apps/api/src/server.ts` | Terminal da aplicação Node.js no hPanel, ou arquivo de log configurado em VPS |
| Métricas | Não configurado | — |
| Alertas | Não configurado | — |

Regra: logs não podem conter credenciais, tokens nem dados pessoais
desnecessários. O redact de headers sensíveis já está no código; não
remover.

## Backup e recuperação

| Item | Frequência | Retenção | Local | Restauração testada em |
| --- | --- | --- | --- | --- |
| MySQL produção | Diária (recomendado em `docs/homologacao.md`) | 30 dias | Fora do servidor de produção, criptografado | Nunca testada |

Procedimento de referência (já descrito em `docs/homologacao.md`): gerar
`mysqldump --single-transaction`, criptografar, armazenar fora do servidor e
verificar checksum. Restaurar apenas em instância de homologação isolada
antes de qualquer restauração em produção. Nunca incluir senha no comando
(usar arquivo de opções do MySQL ou variável de ambiente local ao script).

## Regras de alteração

1. Consultar este arquivo antes de mexer em Docker, deploy, variáveis de ambiente ou banco de produção.
2. Alterações de infraestrutura exigem confirmação do usuário antes de executar.
3. Nunca alterar redes, volumes ou secrets de produção sem autorização explícita.
4. Implementar.
5. Atualizar este arquivo.
6. Executar revisão de segurança — infraestrutura **sempre** exige essa revisão.

## Histórico

| Data | Alteração | Ambiente | Motivo | Plano |
| --- | --- | --- | --- | --- |
| 2026-12-22 | Criação do documento: variáveis de ambiente e passo a passo de deploy/banco na Hostinger | Produção (planejamento) | Usuário pediu documentação para configurar variáveis e banco na Hostinger | `.claude/plans/PamellaApp-2026-12-22-15-26-doc-deploy-hostinger.md` |
| 2026-12-22 | Documento revisado com fatos reais da Hostinger (Phusion Passenger, deploy via Git, GLIBC antigo, Node 20.20.2, MySQL em host separado) extraídos dos projetos irmãos "Amigos do São Jerônimo" e "Meu Amigo José", mesma conta/plano, já em produção | Produção (planejamento) | Usuário indicou que já tinha outros projetos na mesma Hostinger para consultar | — |
| 2026-12-22 | `apps/api` migrado de Prisma (motor nativo) para `mysql2/promise` com SQL parametrizado, para eliminar o mesmo risco de incompatibilidade de binário nativo (GLIBC) que já quebrou o Turbopack e o `argon2` nativo nos projetos irmãos. Variáveis `DATABASE_URL` substituídas por `MYSQL_HOST`/`MYSQL_PORT`/`MYSQL_DATABASE`/`MYSQL_USER`/`MYSQL_PASSWORD`. `apps/web/next.config.ts` substituído por `next.config.mjs` (mesma correção já aplicada nos projetos irmãos) | Desenvolvimento (implementado); Produção (pendente de deploy real) | Decisão do usuário após o risco ser apontado | `.claude/plans/PamellaApp-2026-12-22-16-10-migracao-prisma-para-mysql2.md` |
| 2026-12-22 | `apps/web` recebeu `server.js` (entrada Passenger) e `scripts/preparar-deploy.mjs`, com `output:'standalone'` no `next.config.mjs`; build e start testados localmente (HTTP 200). Banco MySQL `u353819224_PamellaApp` criado no hPanel (usuário igual ao nome do banco, host `srv1056.hstgr.io`, mesmo da infraestrutura dos projetos irmãos) — senha não registrada aqui | Desenvolvimento (implementado); Produção (banco criado, schema ainda não aplicado) | Usuário criou o banco no hPanel durante a sessão | — |
| 2026-12-22 | Correção de falha no job `Validar PamellaApp` (`.github/workflows/ci.yml`): `npm run db:migrate` falhava com "Server requested authentication using caching_sha2_password, which needs the server's RSA public key" — o serviço `mysql:8.4` do CI usa esse plugin por padrão e o `mysql2` recusa buscar a chave sem TLS por segurança. Adicionado `allowPublicKeyRetrieval:true` às conexões de `apps/api/src/db.ts` e `apps/api/src/migrate.ts` | CI (GitHub Actions) | Pipeline de CI quebrado, relatado pelo usuário | — |
