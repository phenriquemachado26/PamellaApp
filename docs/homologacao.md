# Homologação, implantação e pendências

## Ambiente e segurança

- Use banco MySQL privado, HTTPS, DNS, reverse proxy e supervisão dos processos Node. Na Hostinger confirme se o plano permite Node persistente e MySQL compatível; se não, utilize VPS ou adapte a infraestrutura. Não há hospedagem contratada/configurada nesta versão.
- Execute `npm ci`, `npm run db:generate`, `npm run db:migrate` e `npm run build` com as variáveis corretas. Inicie a API com `npm run start -w @pamella/api` e web com `npm run start -w @pamella/web`. Garanta `NODE_ENV=production`, segredos fortes, Google OAuth HTTPS, `NEXT_PUBLIC_ENABLE_DEMO=false`, `ENABLE_DEMO_SEED=false`, proxy e limites de requisições.
- Faça backups diários do MySQL, criptografados e fora do servidor, com retenção inicial de 30 dias. Exemplo de procedimento operacional: gerar `mysqldump --single-transaction` em infraestrutura controlada, criptografar com a chave de backup, guardar e verificar checksum. Restaurar somente em instância de homologação isolada; testar migrações, tentativas e pacotes. Não use senhas nos comandos ou logs. Configuração real depende do operador e do plano contratado.
- Formalizar aviso de privacidade, controlador, canal LGPD, retenção e política de exclusão antes da publicação. Verificar requisitos de Sign in with Apple e distribuição iOS/Android.
- Revalidar as referências do edital original e fontes das questões. A especificação é a fonte de regras utilizada nesta implementação.

## Validação realizada

- Motor: quatro exemplos CFS, zero, bloqueio com banco parcial, estratificação sem reposição, confirmação irreversível no estudo livre, expiração.
- Importação: gabarito inválido, duplicidade, reimportação e ida/volta XLSX com fórmula representada como texto.
- TypeScript: todos os workspaces.
- Build Next.js e validação/geração Prisma API.
- Playwright: estudo livre e correção, histórico persistido após reload, cobertura insuficiente, navegação e alternância de tema em viewport móvel. Os testes rodam com demonstração local.
- Migração SQL gerada pelo Prisma. Teste MySQL previsto na CI, não executado localmente sem servidor de banco configurado.

## Pendências de implementação e homologação

O esquema relacional inicial utiliza snapshots JSON para disciplinas, versões de questões/alternativas e tentativas, em vez de todas as tabelas normalizadas propostas. Precisam de evolução/testes: catálogo integral dos assuntos do edital; CRUD administrativo completo de matérias/assuntos e concursos; filtros e paginação ampliados; CSV/JSON de exportação; relatório de erros por célula; reversão visual auditada; análise de similaridade e carga de arquivos XLSX não confiáveis; proteção contra corrida de importação; cursor incremental, retentativa exponencial persistente, conflitos e recuperação de sincronização; política de expiração e alteração de relógio em dispositivos reais; monitoramento e backups; acessibilidade com leitores reais; integração e testes de Android/iOS, recuperação de conta e sessão, revogação e LGPD. O motor trata o crédito de questões anuladas em snapshots, mas a operação administrativa de anulação histórica ainda deve ser implementada.

O aplicativo não é antifraude nem é sistema oficial de provas. Não publique como produto final antes da homologação.
