# PamellaApp

**Sua jornada rumo à aprovação.** Plataforma independente de estudo por questões, sem vínculo oficial com PMESP ou VUNESP.

Versão inicial de desenvolvimento (0.1.0). O escopo funcional e técnico de referência está em [docs/especificacao.txt](docs/especificacao.txt).

## Estrutura

- `apps/web`: Next.js, interface responsiva em pt-BR, PWA, IndexedDB, painel administrativo.
- `apps/mobile`: Expo Router / React Native, Android e iOS, SQLite, SecureStore e integração com biometria.
- `apps/api`: Fastify, Google OAuth, sessões rotativas, MySQL via `mysql2`, administração, importação e sincronização.
- `packages/domain`: sorteio, tentativas, pontuação, resultados e eventos.
- `packages/contracts`: validações Zod e tipos.
- `packages/design`: tokens de identidade visual.
- `packages/test-fixtures`: 10 questões autorais de demonstração e configuração CFS/2027.

## Instalação no Windows

Instale Git, Node.js 22 LTS (22.17 ou superior), npm e MySQL 8.4 (ou Docker Desktop para o ambiente local). No PowerShell:

```powershell
cd 'C:\Users\phmachado\Desktop\Paulo Henrique\Particular\Projetos_Definitivos'
git clone https://github.com/phenriquemachado26/PamellaApp.git
cd PamellaApp
npm ci
```

Se a pasta já for um clone deste repositório e não houver alterações locais, execute `git pull --ff-only origin main` dentro dela em vez de clonar novamente.

## Primeiro teste: demonstração web local

```powershell
Copy-Item apps/web/.env.example apps/web/.env.local
npm run dev:web
```

Acesse http://localhost:3000 e selecione **Explorar demonstração local**. A demonstração não depende de banco, Google ou API, usa 10 perguntas autorais e salva os estudos no navegador. Não é um modo de produção; desabilite `NEXT_PUBLIC_ENABLE_DEMO` antes do build de publicação.

## Configurar banco e API

1. Copie `.env.example` para `.env`. Defina senhas fortes e distintas. Se usar Docker local, rode `docker compose up -d`.
2. Copie `apps/api/.env.example` para `apps/api/.env`. Ajuste `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER` e `MYSQL_PASSWORD` com o banco, usuário, senha e host corretos. Gere `COOKIE_SECRET` com `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.
3. Para login Google, configure um cliente OAuth **Aplicativo Web** no Google Cloud, tela de consentimento e URI de redirecionamento `http://localhost:3000/api/v1/auth/google/callback`; em homologação/produção use as URLs HTTPS correspondentes. Preencha `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `WEB_ORIGIN` e `PUBLIC_API_URL`.
4. Execute `npm run db:migrate`. Para popular a demonstração, defina `ENABLE_DEMO_SEED=true` no .env da API e execute `npm run db:seed`. Em produção essa opção é proibida.
5. Em dois terminais, execute `npm run dev:api` e `npm run dev:web`. A web faz proxy de `/api/v1` para o Fastify. A API local responde em `http://localhost:4000/health`; documentação Swagger de desenvolvimento em `http://localhost:4000/docs`.

Não compartilhe arquivos .env. O Google somente funciona após configurar o cliente e redirecionamento. A validação biométrica web não é prometida.

## Aplicativo mobile

```powershell
Copy-Item apps/mobile/.env.example apps/mobile/.env
npm run dev:mobile
```

Defina `EXPO_PUBLIC_API_URL` para um endereço HTTPS alcançável pelo dispositivo. O OAuth mobile usa a sessão de navegador e um código de troca de uso único protegido por PKCE. Configure `MOBILE_REDIRECT=pamellaapp://auth` na API; use um build de desenvolvimento, pois o Expo Go não oferece a mesma configuração nativa. Para compilar localmente, a partir de `apps/mobile`, use `npx expo run:android` (Android SDK instalado) ou `npx expo run:ios` (macOS e Xcode). Os perfis `eas.json` permitem builds EAS mediante conta e configuração do projeto. Não há APK/IPA assinado nesta entrega.

## Administrador

Após criar a conta Google pelo fluxo normal, o operador autorizado deve atribuir o papel ADMIN no banco utilizando o UUID da conta, nunca pelo cliente. Configure um segredo TOTP Base32 individual em `ADMIN_TOTP_SECRETS` no ambiente protegido da API e provisione o mesmo segredo no autenticador do administrador. Acesse `/admin` e valide o MFA.

No painel, baixe modelo XLSX, importe XLSX/CSV UTF-8 separado por ponto e vírgula/JSON, confira o relatório do staging e confirme a aplicação como rascunho. Revise e publique as questões individualmente; gere um pacote após publicar. Não envie material restrito sem autorização.

## Testes e build

```powershell
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Para o teste MySQL: configure uma base de **teste**, aplique `npm run db:migrate -w @pamella/api`, faça seed e execute `npm run test:integration` com `MYSQL_HOST`/`MYSQL_PORT`/`MYSQL_DATABASE`/`MYSQL_USER`/`MYSQL_PASSWORD` definidos no ambiente. A CI provisiona esse banco e executa a suite.

## Situação da entrega

O projeto é um primeiro incremento funcional para homologação. Foram executados os testes unitários de pontuação e importação, verificação TypeScript, build web/API e os testes Playwright do estudo local e tema móvel responsivo. Não foram homologados login Google real, integração com banco de produção, sincronização entre dispositivos reais, biometria nativa, publicação em lojas, carga ou infraestrutura Hostinger. Consulte [docs/homologacao.md](docs/homologacao.md) antes de disponibilizar a estudantes.

**Demonstração:** 3 questões de LP, 3 de MAT e 4 de CP. O simulado completo fica bloqueado até que existam 20 por matéria. A demonstração reduzida não equivale ao concurso nem certifica aprovação.
