# Plano: Documentação de variáveis e deploy na Hostinger

## Objetivo

Entregar documentação para o usuário criar o banco MySQL e configurar as
variáveis de ambiente na Hostinger (hPanel), e um passo a passo de deploy,
sem introduzir uma segunda camada de acesso a banco (mysql2) paralela ao
Prisma já existente em `apps/api/src/db.ts`.

## Contexto

- Decisão já confirmada com o usuário: manter só Prisma (não criar pool mysql2).
- Decisão já confirmada com o usuário: eu não tenho acesso ao hPanel/SSH da
  Hostinger — entrego documentação e passo a passo manual, não deploy automatizado.
- `README.md` e `docs/homologacao.md` já registram que a infraestrutura Hostinger
  **não foi contratada/configurada/homologada** nesta versão, e que é preciso
  confirmar se o plano suporta Node persistente e MySQL compatível.
- O projeto não possui `CLAUDE.md` local nem os documentos de governança
  permanentes (`docs/Arquitetura.md`, `Organograma.md`, `RAG.md`, `Harness.md`,
  `RegrasNegocio.md`, `Progresso.md`). Criar todos esses documentos foge do
  escopo pedido pelo usuário nesta tarefa; será criado apenas o mínimo exigido
  (`CLAUDE.md` local e `docs/Progresso.md`) e o documento diretamente
  disparado pelo gatilho desta tarefa (`docs/Infraestrutura.md`). A lacuna dos
  demais documentos permanentes será reportada ao usuário, com sugestão de
  rodar `/init-project`.

## Arquivos envolvidos

- `CLAUDE.md` (criar, raiz do projeto)
- `docs/Infraestrutura.md` (criar)
- `docs/Progresso.md` (criar)

## Etapas

1. Criar `CLAUDE.md` local mínimo, com stack confirmada pelo código existente
   (Fastify/Prisma/MySQL/Next.js/Expo), marcando como "a definir" apenas o que
   for genuinamente desconhecido.
2. Criar `docs/Infraestrutura.md` com: ambientes, variáveis de ambiente de
   `apps/api`, `apps/web` e `apps/mobile` necessárias em produção, passo a
   passo para criar o banco MySQL no hPanel, passo a passo de deploy (app
   Node.js hPanel ou VPS, cobrindo as duas possibilidades de plano), build,
   rollback e backup. Sem valores reais de secrets.
3. Criar `docs/Progresso.md` registrando esta tarefa.
4. Revisar os documentos quanto a segurança (nenhum segredo real, apenas
   nomes e instruções) antes de entregar.
5. Resumo final com a tabela de sincronização de documentação preenchida.

## Sincronização de documentação

| Documento                | Previsto         | Motivo                                                             |
| ------------------------ | ----------------- | ------------------------------------------------------------------- |
| `docs/RegrasNegocio.md`  | sem alteração     | nenhuma regra de negócio/tela mudou                                 |
| `docs/Arquitetura.md`    | sem alteração     | nenhuma camada/padrão/dependência mudou (documento ainda não existe; fora do escopo desta tarefa) |
| `docs/Organograma.md`    | sem alteração     | nenhum fluxo/módulo mudou (documento ainda não existe; fora do escopo) |
| `docs/Infraestrutura.md` | criado            | deploy, variáveis de ambiente e banco Hostinger são o objeto da tarefa |
| `docs/API.md`            | n/a               | nenhum contrato de rota mudou                                       |
| `docs/Frontend.md`       | n/a               | nenhuma tela/componente mudou                                       |
| `docs/Auth.md`           | n/a               | nenhuma regra de authn/authz mudou                                  |
| `docs/RAG.md`            | sem alteração     | nenhuma fonte/corpus mudou (documento ainda não existe; fora do escopo) |
| `docs/Progresso.md`      | criado            | documento não existia; sempre atualizado                            |
| `docs/Memoria.md`        | sem alteração     | nenhum aprendizado novo registrável nesta sessão (fora do escopo)    |
| `docs/Harness.md`        | sem alteração     | nenhum papel/agente do harness mudou (documento ainda não existe; fora do escopo) |

## Validação

- [ ] Validator aprovou.
- [ ] Tester aprovou (N/A para conteúdo — documentação, sem código executável; checagem de consistência manual).
- [ ] Security Specialist aprovou (sem segredos reais nos arquivos).
- [ ] Tabela de sincronização conferida contra o diff real.
- [ ] `docs/Progresso.md` atualizado.

## Riscos e decisões pendentes

- Não sei qual plano Hostinger o usuário contratou (compartilhado com Node.js
  via hPanel, Business, Cloud ou VPS) — a documentação cobre os dois cenários
  mais prováveis e pede confirmação do plano antes do deploy real.
- Projeto carece dos documentos de governança permanentes
  (`Arquitetura.md`, `Organograma.md`, `RAG.md`, `Harness.md`,
  `RegrasNegocio.md`) — recomendar `/init-project` ao usuário, fora desta tarefa.
