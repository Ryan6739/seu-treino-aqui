# Arquitetura — App Personal Trainer & Alunos

> Base: [use-cases.md](use-cases.md). Este documento define **como** o sistema é construído.
> Princípio guia: **simples e funcional primeiro**. Custo zero de hospedagem e banco.

---

## 1. Escolhas principais

| Área | Escolha | Por quê |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | Páginas, formulários e lógica de servidor no mesmo projeto. TypeScript evita erros nos dados do treino. |
| Renderização | **Server Components** por padrão; Client Components só onde houver interação (ex.: botão copiar) | Menos JavaScript no navegador; bom desempenho no celular. |
| Mutações (escrita) | **Server Actions** | Formulários chamam funções no servidor sem API pública. Validação e autorização ficam no servidor. |
| Banco | **PostgreSQL** hospedado no **Neon** (plano gratuito) | Gratuito, sempre disponível, separado do site. Ver seção 10. |
| Driver | **`pg`** (node-postgres) | Biblioteca padrão e simples. |
| Acesso ao banco | SQL direto com repositórios (sem ORM) | Poucas tabelas; SQL explícito é fácil de auditar. |
| Migrações | Arquivos `.sql` numerados, aplicados na inicialização | Simples e versionado. |
| Sessão | **Sessão no banco** (`sessao`): cookie com token aleatório, guardado como hash SHA-256 | Logout e revogação reais (inclusive ao excluir conta). Sem JWT. |
| Hash de senha | **bcryptjs** (custo 12) | JavaScript puro: sem compilação nativa, roda em qualquer host. |
| Validação | **zod** | Valida todos os dados de formulário no servidor. |
| Estilo | **CSS próprio** (CSS Modules ou um `globals.css` enxuto) | Sem dependência extra; você escolheu CSS próprio. |
| Testes | **Vitest** (unidade e integração) + **Playwright** (fluxos principais, opcional) | Cobrem regras de negócio e autorização. |
| Container | **Docker**: imagem multi-stage com `output: 'standalone'` do Next | Mesmo ambiente em dev e produção; o Render roda a imagem direto. |
| Hospedagem do site | **Render** (plano gratuito, serviço web com imagem Docker) | Gratuito; deploy automático a partir do GitHub. Ver seção 10. |

### Alternativas descartadas

- **SQLite em arquivo**: exige disco persistente, que o plano gratuito do Render não tem. Por isso o banco foi para o Neon.
- **Supabase (gratuito)**: pausa projetos com pouca atividade no plano gratuito. Não garante o site sempre disponível.
- **Banco gratuito do próprio Render**: expira em 30 dias.
- **Vercel / Netlify**: são serverless. O site funcionaria, mas o banco fica no Neon de qualquer forma; a escolha entre eles é de preferência, e o Render foi escolhido por rodar Node.js de forma contínua.
- **Oracle Always Free (VPS)**: gratuito, mas exige administrar um servidor Linux inteiro (HTTPS, backups, atualizações). Descartado por você preferir não administrar.
- **Auth.js / NextAuth**: configuração maior do que o necessário para login por usuário e senha.
- **Express + EJS**: funcionaria, mas o Next já entrega páginas, formulários e build no mesmo projeto.

---

## 2. Contexto

```mermaid
flowchart LR
    P[Personal] -->|HTTPS| APP
    A[Aluno] -->|HTTPS| APP
    subgraph RENDER[Render - plano gratuito]
        NX[Next.js - Node.js]
    end
    APP[Site] --- NX
    NX -->|TLS| DB[(PostgreSQL\nNeon - plano gratuito)]
```

O personal e o aluno trocam o código de convite **fora do sistema** (WhatsApp). Não há integração externa obrigatória.

---

## 3. Arquitetura lógica

```mermaid
flowchart TB
    subgraph Rotas[Páginas - App Router]
        PG1[Públicas: login, cadastro]
        PG2[/personal/* - layout exige PERSONAL]
        PG3[/aluno/* - layout exige ALUNO]
        PG4[/perfil]
    end
    subgraph Acoes[Server Actions]
        SA[auth, codigo, vinculo, treino, conclusao, conta]
    end
    subgraph Servicos[Serviços - regras de negócio]
        S1[auth]
        S2[codigo-convite]
        S3[vinculo]
        S4[treino]
        S5[conclusao]
        S6[conta]
    end
    subgraph Base[Base]
        AUT[autorizacao.ts: sessão, papel, dono do vínculo]
        VAL[validacao.ts: zod]
        REPO[Repositórios SQL]
    end
    DB[(PostgreSQL)]

    PG1 --> SA
    PG2 --> AUT
    PG3 --> AUT
    PG4 --> AUT
    SA --> VAL --> AUT --> Servicos --> REPO --> DB
```

Regras:
- **Páginas e Server Actions nunca escrevem SQL.** Chamam serviços.
- **Toda Server Action começa pela autorização** (`autorizacao.ts`). Não existe mutação sem checagem.
- Leituras são feitas nos Server Components, também via serviços.

### Módulos e casos de uso

| Módulo | Responsabilidade | Casos de uso |
|---|---|---|
| `auth` | Cadastro, login, logout, sessão, rate limit de login, sessão expirada | UC01, UC02, UC03, UC15, UC16 |
| `codigo-convite` | Gerar e regenerar código do personal | UC04, UC05 |
| `vinculo` | Vincular, desvincular, listar alunos | UC06, UC07, UC10, UC13 |
| `treino` | Exercícios por dia da semana, edição, reordenação | UC08, UC11 |
| `conclusao` | Marcar/desmarcar treino do dia; histórico | UC09, UC12 |
| `conta` | Excluir conta | UC14 |

---

## 4. Modelo de dados

```mermaid
erDiagram
    USUARIO ||--o| CODIGO_CONVITE : "personal possui"
    USUARIO ||--o{ VINCULO : "personal tem"
    USUARIO ||--o| VINCULO : "aluno tem no máximo 1"
    VINCULO ||--o{ EXERCICIO : "contém"
    USUARIO ||--o{ CONCLUSAO : "aluno registra"
    USUARIO ||--o{ SESSAO : "tem"

    TENTATIVA_LOGIN {
        bigint id PK
        text chave "username + IP"
        timestamptz criado_em
    }

    USUARIO {
        bigint id PK
        text username "único, sem diferenciar maiúsculas"
        text senha_hash
        text tipo "PERSONAL | ALUNO"
        timestamptz criado_em
    }
    CODIGO_CONVITE {
        bigint id PK
        bigint personal_id FK
        text codigo UK
        boolean ativo
        timestamptz criado_em
    }
    VINCULO {
        bigint id PK
        bigint personal_id FK
        bigint aluno_id FK "UNIQUE"
        timestamptz criado_em
    }
    EXERCICIO {
        bigint id PK
        bigint vinculo_id FK
        smallint dia_semana "1=Seg ... 7=Dom"
        int ordem
        text nome
        int series
        text repeticoes
        numeric carga_kg "nullable"
        int descanso_seg "nullable"
        text observacao "nullable"
    }
    CONCLUSAO {
        bigint id PK
        bigint aluno_id FK
        date data
        timestamptz criado_em
    }
    SESSAO {
        bigint id PK
        bigint usuario_id FK
        text token_hash UK
        timestamptz expira_em
    }
```

### Definição SQL (migração `001_init.sql`)

```sql
CREATE TABLE usuario (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username     TEXT NOT NULL,
  senha_hash   TEXT NOT NULL,
  tipo         TEXT NOT NULL CHECK (tipo IN ('PERSONAL','ALUNO')),
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Usuário único, sem diferenciar maiúsculas de minúsculas
CREATE UNIQUE INDEX uq_usuario_username ON usuario (lower(username));

CREATE TABLE codigo_convite (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  personal_id  BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  codigo       TEXT NOT NULL UNIQUE,
  ativo        BOOLEAN NOT NULL DEFAULT true,
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Um único código ativo por personal
CREATE UNIQUE INDEX uq_codigo_ativo ON codigo_convite (personal_id) WHERE ativo;

CREATE TABLE vinculo (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  personal_id  BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  aluno_id     BIGINT NOT NULL UNIQUE REFERENCES usuario(id) ON DELETE CASCADE,
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE exercicio (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  vinculo_id     BIGINT NOT NULL REFERENCES vinculo(id) ON DELETE CASCADE,
  dia_semana     SMALLINT NOT NULL CHECK (dia_semana BETWEEN 1 AND 7),
  ordem          INT NOT NULL,
  nome           TEXT NOT NULL,
  series         INT NOT NULL CHECK (series > 0),
  repeticoes     TEXT NOT NULL,            -- '12', '10-12', 'até a falha'
  carga_kg       NUMERIC(6,2),
  descanso_seg   INT,
  observacao     TEXT,
  UNIQUE (vinculo_id, dia_semana, ordem)
);

CREATE TABLE conclusao (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  aluno_id     BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  data         DATE NOT NULL,            -- dia civil em America/Sao_Paulo (calculado pela aplicação)
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (aluno_id, data)
);

CREATE TABLE sessao (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id   BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  token_hash   TEXT NOT NULL UNIQUE,     -- SHA-256 do token do cookie
  expira_em    TIMESTAMPTZ NOT NULL
);

CREATE TABLE tentativa_login (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chave        TEXT NOT NULL,            -- username + IP
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_tentativa_chave ON tentativa_login (chave, criado_em);
```

Notas:
- `exercicio` cai em cascata quando o `vinculo` é apagado (UC07, UC13).
- `conclusao` não tem FK para `vinculo`: o serviço de desvínculo apaga as conclusões do aluno **na mesma transação** (ADR-9).
- Excluir conta apaga o `usuario`; as cascatas removem código, vínculos, exercícios, conclusões e sessões.
- Datas de conclusão são o **dia civil de São Paulo**, calculado pela aplicação (`lib/datas.ts`). Não usar `now()` do banco para isso, porque ele está em UTC.
- A conexão usa TLS (`sslmode=require`), exigido pelo Neon.

---

## 5. Autenticação e autorização

### Login
1. Server Action `entrar(username, senha)` valida com zod.
2. **Rate limit**: mais de 5 tentativas em 15 min para a mesma chave (username + IP) bloqueia por 15 min. Registro em `tentativa_login`; registros com mais de 1 dia são apagados.
3. `bcrypt.compare` mesmo quando o usuário não existe (tempo de resposta parecido).
4. Gera token aleatório de 32 bytes (`crypto.randomBytes`), guarda o **hash** em `sessao` (validade 7 dias) e grava o cookie: `HttpOnly`, `Secure` (em produção), `SameSite=Lax`, `Path=/`.
5. Logout apaga a linha de `sessao` e o cookie.

### Proteção contra CSRF
Server Actions do Next.js comparam o cabeçalho `Origin` com o host e recusam requisições de outra origem. Não é preciso token CSRF próprio.

### Matriz de autorização

| Recurso | Regra |
|---|---|
| `/personal/*` | Sessão válida **e** `tipo = PERSONAL` (checado no layout **e** em cada Server Action) |
| `/aluno/*` | Sessão válida **e** `tipo = ALUNO` |
| Dados de um aluno (`/personal/alunos/[alunoId]`) | Existe `vinculo` com `personal_id` = usuário logado e `aluno_id` = alunoId |
| Exercício (`exercicio.id`) | Resolve o `vinculo` do exercício e confere o `personal_id` logado |
| Treino e conclusão do aluno | Só do **próprio** `usuario.id` da sessão. O aluno nunca envia o próprio id |

> Principal risco: **IDOR** (um personal editando treino de aluno de outro personal, ou um aluno lendo dados alheios). Toda escrita e leitura confere o dono **no servidor**, usando o id da sessão.

---

## 6. Páginas e ações

| Tipo | Caminho | Ator | Caso de uso |
|---|---|---|---|
| Página | `/` | — | Redireciona conforme a sessão |
| Página | `/cadastro` | Visitante | UC01 |
| Página | `/login` | Visitante | UC02 |
| Ação | `cadastrar()` | Visitante | UC01 — se PERSONAL, gera código |
| Ação | `entrar()` | Visitante | UC02 |
| Ação | `sair()` | Todos | UC03 |
| Página | `/personal/codigo` | Personal | UC04 |
| Ação | `regenerarCodigo()` | Personal | UC05 — transação |
| Página | `/personal/alunos` | Personal | UC06 — inclui dias concluídos na semana |
| Ação | `desvincularAluno(alunoId)` | Personal | UC07 — transação |
| Página | `/personal/alunos/[alunoId]` | Personal | UC08, UC09 — grade dos 7 dias e histórico |
| Ação | `criarExercicio()`, `editarExercicio()`, `excluirExercicio()`, `moverExercicio()` | Personal | UC08 |
| Página | `/aluno/vincular` | Aluno | UC10 |
| Ação | `vincularPersonal(codigo)` | Aluno | UC10 — pede confirmação e cria vínculo |
| Página | `/aluno/treino?dia=N` | Aluno | UC11 — padrão: hoje |
| Ação | `concluirHoje()`, `desfazerHoje()` | Aluno | UC12 — data sempre do servidor |
| Ação | `desvincularPersonal()` | Aluno | UC13 — transação |
| Página | `/perfil` | Ambos | UC03, UC13, UC14 |
| Ação | `excluirConta(senha, confirmacao)` | Ambos | UC14 — exige senha e texto "EXCLUIR" |

---

## 7. Regras de negócio críticas

- **Data "hoje"**: calculada pela aplicação no fuso `America/Sao_Paulo`. A conclusão nunca aceita data vinda do cliente (ADR-6).
- **Concluir só hoje**: `concluirHoje()` não recebe data.
- **Código de convite**: 8 caracteres do alfabeto `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, gerado com `crypto.randomInt`, exibido como `XXXX-XXXX`. **Não expira**; muda só por regeneração (UC05).
- **Regenerar código**: transação — desativa o ativo e insere o novo. O índice parcial garante um único ativo.
- **Vínculo único por aluno**: `UNIQUE` em `vinculo.aluno_id`. Dois personais aceitando o mesmo aluno ao mesmo tempo não criam dois vínculos.
- **Desvincular (UC07/UC13)**: transação — apaga `vinculo` (cascata apaga `exercicio`) e as `conclusao` do aluno.
- **Excluir conta (UC14)**: exige senha atual e digitação de "EXCLUIR". Transação — apaga o `usuario`; cascatas removem o resto, inclusive sessões.
- **Reordenar exercícios**: troca `ordem` em transação.
- **Semana**: segunda a domingo; "semana atual" = segunda 00:00 até domingo 23:59 (fuso de SP).

---

## 8. Estrutura de pastas

```
app/
├── src/
│   ├── app/                          # App Router
│   │   ├── layout.tsx
│   │   ├── page.tsx                  # redireciona conforme sessão
│   │   ├── cadastro/page.tsx
│   │   ├── login/page.tsx
│   │   ├── personal/
│   │   │   ├── layout.tsx            # exige PERSONAL
│   │   │   ├── codigo/page.tsx
│   │   │   └── alunos/
│   │   │       ├── page.tsx
│   │   │       └── [alunoId]/page.tsx
│   │   ├── aluno/
│   │   │   ├── layout.tsx            # exige ALUNO
│   │   │   ├── vincular/page.tsx
│   │   │   └── treino/page.tsx
│   │   └── perfil/page.tsx
│   ├── actions/                      # Server Actions (só orquestram)
│   │   ├── auth.ts
│   │   ├── codigo.ts
│   │   ├── vinculo.ts
│   │   ├── treino.ts
│   │   ├── conclusao.ts
│   │   └── conta.ts
│   ├── server/
│   │   ├── db/
│   │   │   ├── pool.ts               # pg.Pool com DATABASE_URL (TLS)
│   │   ├── sessao.ts                 # criar, validar, encerrar sessão
│   │   ├── autorizacao.ts            # exigirUsuario, exigirPapel, exigirVinculo
│   │   ├── repositorios/             # SQL: usuarios, codigos, vinculos, exercicios, conclusoes, sessoes
│   │   └── servicos/                 # regras: auth, codigo, vinculo, treino, conclusao, conta
│   ├── lib/
│   │   ├── codigo.ts                 # gerador de código
│   │   ├── datas.ts                  # hoje (SP), dia da semana, início da semana
│   │   └── validacao.ts              # schemas zod
│   └── components/                   # componentes visuais reutilizáveis
├── tests/
│   ├── unit/                         # datas, código, validação
│   ├── integracao/                   # serviços contra um PostgreSQL de teste
│   └── e2e/                          # Playwright (fluxos principais)
├── next.config.ts                    # output: 'standalone', headers de segurança
├── migracoes/
│   └── 001_init.sql                  # esquema inicial (PostgreSQL)
├── scripts/
│   └── migrar.mjs                    # aplica migrações pendentes (JS puro, sem compilar)
├── Dockerfile                        # imagem de produção (multi-stage)
├── docker-compose.yml                # desenvolvimento: app + PostgreSQL local
├── .dockerignore                     # ignora node_modules, .env, .next
├── .env.example                      # DATABASE_URL, NODE_ENV
├── tsconfig.json
└── package.json
```

Os caminhos `src/server/*` nunca são importados por Client Components (o `server-only` do Next garante isso em build).

Para testes de integração, use um projeto de banco separado no Neon (ou um PostgreSQL local via Docker), nunca o de produção.

---

## 9. Requisitos não funcionais

| Tema | Requisito |
|---|---|
| **Desempenho** | Páginas comuns respondem em < 500 ms quando o site está acordado |
| **Disponibilidade** | Plano gratuito: o site "dorme" após 15 min sem acesso e leva cerca de 1 min para acordar na primeira requisição. Aceito para o porte, mas precisa ser comunicado aos usuários |
| **Capacidade** | ~1.000 personais e ~10.000 alunos; 1 GB por projeto no Neon é suficiente para o texto dos treinos (confirmar o limite atual). O histórico de conclusões é o que mais cresce e pode passar desse limite em alguns anos (ver `data-modeling.md`, seção 8) |
| **Segurança** | HTTPS; bcrypt; cookie HttpOnly; rate limit no login; zod em toda entrada; TLS no banco; headers de segurança em `next.config.ts`; escape automático do React |
| **Privacidade (LGPD)** | Coletar o mínimo (usuário, senha, treino). Sem e-mail/CPF no MVP. Exclusão definitiva (UC14) |
| **Acessibilidade** | Labels em formulários, contraste adequado, navegação por teclado |
| **Responsividade** | Mobile-first: o aluno usa majoritariamente o celular |
| **Observabilidade** | Logs estruturados de erro e de login; nunca logar senha ou token |
| **Qualidade** | Testes nas regras de negócio (seção 7) e nas checagens de autorização (seção 5) |

---

## 10. Hospedagem e banco (custo zero)

### Componentes

| Componente | Serviço | Plano | Observação |
|---|---|---|---|
| Site (Next.js em Docker) | **Render** | Gratuito (serviço web com imagem Docker) | Dorme após 15 min sem acesso; não tem disco, então **nada fica salvo no servidor** |
| Banco (PostgreSQL) | **Neon** | Gratuito | 1 GB por projeto na documentação consultada (há fontes antigas com 0,5 GB); a conta tem teto de armazenamento total. Confirmar em neon.com/pricing |

### Por que não os outros

| Opção | Motivo de descarte |
|---|---|
| **SQLite no Render** | Precisa de disco persistente, que o plano gratuito não oferece |
| **Banco gratuito do Render** | Expira em 30 dias e é apagado após 14 dias de carência |
| **Supabase** (gratuito) | Pausa projetos com pouca atividade no plano gratuito |
| **Railway** (gratuito) | Crédito mensal de uso (US$ 5 na documentação de dez/2026, com informações conflitantes); os serviços param quando o crédito acaba |
| **Oracle Always Free (VPS)** | Gratuito, mas você administra o servidor inteiro |
| **Vercel / Netlify** | Ótimos para o site, mas a escolha do banco é independente; mantemos o site no Render por rodar Node.js de forma contínua |

### Docker

**Imagem de produção** (`Dockerfile`, multi-stage, esboço):

```dockerfile
# Estágio 1: instalar dependências e gerar o build
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Estágio 2: imagem final enxuta, só com o necessário para rodar
FROM node:20-alpine AS run
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/migracoes ./migracoes
COPY --from=build /app/scripts ./scripts
USER node
EXPOSE 3000
# Aplica as migrações pendentes e sobe o servidor
CMD ["sh", "-c", "node scripts/migrar.mjs && node server.js"]
```

Pontos da imagem:
- **Plataforma `linux/amd64`**: é o que o Render exige.
- **Sem segredos na imagem**: `DATABASE_URL` entra só como variável de ambiente, nunca com `COPY .env`. O `.dockerignore` bloqueia `.env*`.
- **Usuário não-root** (`USER node`).
- Nenhum arquivo é gravado no container: tudo que importa fica no Neon.

**Desenvolvimento** (`docker-compose.yml`): sobe o app e um PostgreSQL local, para testar sem depender do Neon. Os testes de integração usam esse banco local.

### Deploy no Render
- Criar um **Web Service** a partir do repositório GitHub, escolhendo *Docker* como ambiente e o plano **Free**. O Render constrói a imagem pelo `Dockerfile`.
- Variáveis de ambiente no painel: `DATABASE_URL` (string do Neon com `sslmode=require`), `NODE_ENV=production`, `TZ=America/Sao_Paulo`.
- Pipeline: push na branch principal → testes → build da imagem → deploy automático pelo Render.
- Migrações rodam no start do container (ver `CMD` acima). Como o banco é externo, rodar a migração a cada start é seguro, porque ela só aplica o que ainda não foi aplicado.

### Custo esperado
- Render (gratuito) + Neon (gratuito): **R$ 0** dentro dos limites gratuitos.
- Se os limites forem ultrapassados, o plano pago mais barato do Render passa a ser necessário. Não ativar cobrança sem conferir.

---

## 11. Backup

- O Neon mantém histórico de restauração no plano gratuito; **confirmar a janela de restauração** em neon.com antes de depender disso.
- Complemento: exportação diária com `pg_dump`, guardada fora do Neon (ex.: GitHub Actions agendado, com o arquivo em armazenamento privado). Ver roadmap, fase 9.
- Retenção de 14 exportações (equivale a 14 dias, pois a exportação é diária).
- Teste de restauração mensal, em um projeto de teste.

---

## 12. Riscos e mitigação

| Risco | Impacto | Mitigação |
|---|---|---|
| IDOR (acesso a dados de outro usuário) | Alto | Checagem de dono em toda ação e página (seção 5); testes de autorização |
| Força bruta no login | Médio | Rate limit por usuário+IP; senha mínima de 8 |
| Código de convite vazado | Médio | Regeneração (UC05); 8 caracteres aleatórios |
| Perda de dados no banco | Alto | Histórico do Neon + exportação diária externa (seção 11) |
| Limite gratuito atingido | Médio | Monitorar uso no painel do Neon e do Render; sem cobrança automática |
| Site "dormindo" | Baixo | Primeira requisição demora ~1 min; informar os usuários |
| Mudança nos planos gratuitos | Médio | Arquitetura separa site e banco: trocar um não obriga a trocar o outro |

---

## 13. Decisões validadas

| Ponto | Decisão |
|---|---|
| Código de convite expira? | **Não.** Só muda por regeneração (UC05). |
| Formato do código | **8 caracteres** (`XXXX-XXXX`). |
| Histórico de conclusões ao desvincular | **Apagado** junto com o vínculo (UC07/UC13). |
| Exclusão de conta (LGPD) | **Sim**, UC14, definitiva. |
| Fuso horário | **America/Sao_Paulo**. |
| Senha mínima | **8 caracteres**. |
| Framework | **Next.js (App Router) + TypeScript**. |
| Banco | **PostgreSQL no Neon (gratuito)**. |
| Estilo | **CSS próprio**. |
| Hospedagem | **Render (gratuito)**, rodando uma imagem Docker. |
| Custo | **Zero**, dentro dos limites gratuitos. |

---

## 14. Decisões registradas (ADR)

| # | Decisão | Alternativa rejeitada | Motivo |
|---|---|---|---|
| ADR-1 | Monolito modular | Microsserviços | Escopo pequeno |
| ADR-2 | Next.js App Router + Server Actions | Express + EJS; SPA + API separada | Um projeto só; formulários sem API pública |
| ADR-3 | PostgreSQL no Neon | SQLite em arquivo (exige disco persistente, que o Render gratuito não tem) | Banco sempre disponível e fora do servidor do site |
| ADR-4 | Sessão guardada no banco (hash do token) | JWT; iron-session | Logout e revogação reais |
| ADR-5 | Vínculo único por `UNIQUE` no banco | Checagem só na aplicação | Evita condição de corrida |
| ADR-6 | Data de conclusão definida no servidor | Data enviada pelo cliente | Impede marcar dia errado |
| ADR-7 | Exclusão definitiva com cascata de FK | Soft delete | Simples e alinhado à LGPD |
| ADR-8 | Código de convite sem expiração | Código com validade | Evita fricção; regeneração quando necessário |
| ADR-9 | Histórico apagado no desvínculo | Manter com o aluno | Decisão de produto validada |
| ADR-10 | Site no Render (gratuito) | Railway; Fly.io; VPS; Vercel | Gratuito e sem administrar servidor |
| ADR-11 | bcryptjs | bcrypt nativo | Sem compilação nativa; roda em qualquer host |
| ADR-12 | Repositórios com SQL direto, sem ORM | Prisma / Drizzle | Poucas tabelas; SQL explícito é mais fácil de auditar |
| ADR-13 | Driver `pg` | postgres.js | Biblioteca padrão e amplamente conhecida |
| ADR-14 | Datas de conclusão calculadas pela aplicação em SP | `now()` do banco (UTC) | Evita marcar o dia errado perto da meia-noite |
| ADR-15 | Docker para build e execução, com Render rodando a imagem | Build nativo do Render sem Docker | Mesmo ambiente em dev e produção; troca de host fica fácil |
| ADR-16 | Tipo da conta imutável, e tipos de vínculo e conclusão validados por triggers no banco, além do zod | Validação só no código | Regras de tipo não podem depender só do código (achados A1 e A2 de `data-modeling.md`) |
| ADR-17 | **Não adotado.** Reordenação de exercícios em 3 passos com valor temporário, dentro de transação | Restrição `UNIQUE` adiável (`DEFERRABLE`) | Funciona sem mudar a restrição do banco (achado A4 de `data-modeling.md`) |
