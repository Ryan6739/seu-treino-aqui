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
| Banco | **PostgreSQL 16** em container, na mesma VM do site (Coolify) | Sem limites de plano gratuito; banco na rede interna do Docker, sem exposição à internet. Ver seção 10. |
| Driver | **`pg`** (node-postgres) | Biblioteca padrão e simples. |
| Acesso ao banco | SQL direto com repositórios (sem ORM) | Poucas tabelas; SQL explícito é fácil de auditar. |
| Migrações | Arquivos `.sql` numerados, aplicados na inicialização | Simples e versionado. |
| Sessão | **Sessão no banco** (`sessao`): cookie com token aleatório, guardado como hash SHA-256 | Logout e revogação reais (inclusive ao excluir conta). Sem JWT. |
| Hash de senha | **bcryptjs** (custo 12) | JavaScript puro: sem compilação nativa, roda em qualquer host. |
| Validação | **zod** | Valida todos os dados de formulário no servidor. |
| Estilo | **CSS próprio** (CSS Modules ou um `globals.css` enxuto) | Sem dependência extra; você escolheu CSS próprio. |
| Testes | **Vitest** (unidade e integração) + **Playwright** (fluxos principais, opcional) | Cobrem regras de negócio e autorização. |
| Container | **Docker**: imagem multi-stage com `output: 'standalone'` do Next | Mesmo ambiente em dev e produção; o Coolify constrói e roda a imagem na VM. |
| Hospedagem | **VM do Azure** (Ubuntu) com **Coolify**, que faz deploy a partir do GitHub | VM já contratada; o site não dorme; site e banco no mesmo servidor. Ver seção 10 e ADR-19. |

### Alternativas descartadas

- **SQLite em arquivo**: exige disco persistente. Com o PostgreSQL no próprio servidor, ele não é necessário.
- **Render + Neon (gratuitos)**: foram a escolha inicial, mas o site dormia e o plano gratuito tinha limites de armazenamento e de restauração. Substituídos pela VM do Azure (ADR-19).
- **Vercel / Netlify**: são serverless e não hospedam o banco junto do site.
- **Azure Database for PostgreSQL (gerenciado)**: tem custo mensal próprio; o banco na VM atende ao porte atual.
- **Oracle Always Free (VPS)**: gratuito, mas exige administrar um servidor Linux inteiro (HTTPS, backups, atualizações). Descartado por você preferir não administrar.
- **Auth.js / NextAuth**: configuração maior do que o necessário para login por usuário e senha.
- **Express + EJS**: funcionaria, mas o Next já entrega páginas, formulários e build no mesmo projeto.

---

## 2. Contexto

```mermaid
flowchart LR
    P[Personal] -->|HTTPS| APP
    A[Aluno] -->|HTTPS| APP
    APP[Domínio na GoDaddy] --- NX
    subgraph VM[VM do Azure - Ubuntu com Coolify]
        NX[Next.js - container]
        DB[(PostgreSQL 16 - container)]
    end
    NX -->|rede interna do Docker| DB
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
| `treino` | Exercícios por dia da semana, edição, reordenação, copiar dia e copiar semana de outro aluno | UC08, UC11, UC17, UC18 |
| `conclusao` | Concluir e desfazer o treino do dia; marcar exercícios feitos; histórico | UC09, UC12, UC19 |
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
    USUARIO ||--o{ PROGRESSO_EXERCICIO : "aluno marca (UC19)"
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

### Definição SQL

A fonte de verdade do esquema são os arquivos em `app/migracoes/`, aplicados em ordem: `001_init.sql` (tabelas, triggers, restrições e índices, com as correções A1 a A6 de `data-modeling.md`) e `002_progresso_exercicio.sql` (marcações de exercício, UC19). Não copiamos o SQL aqui, para não haver duas versões.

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
| Página | `/login` | Visitante | UC02, UC15, UC16 (mensagens de sessão expirada e conta excluída) |
| Ação | `cadastrarAction`, `entrarAction`, `sairAction` | Visitante / todos | UC01, UC02, UC03 — em `app/src/app/acoes-acesso.ts` |
| Página | `/personal/alunos` | Personal | UC06 — lista com "X de Y dias" e busca acima de 8 alunos |
| Página | `/personal/codigo` | Personal | UC04 |
| Ação | `regenerarCodigoAction` | Personal | UC05 — transação |
| Ação | `desvincularAlunoAction` | Personal | UC07 — transação |
| Página | `/personal/alunos/[alunoId]` | Personal | UC08, UC17, UC18 — editor da semana (rascunho) |
| Ação | `salvarTreinoAction` | Personal | UC08 — semana inteira em transação, com conferência de versão (ADR-18) |
| Ação | `semanaParaCopiarAction` | Personal | UC18 — só lê a semana de outro aluno do mesmo personal; a gravação é `salvarTreinoAction`. UC17 acontece só no navegador |
| Página | `/personal/alunos/[alunoId]/historico` | Personal | UC09 — semana atual e anteriores, 8 por vez |
| Página | `/aluno/vincular` | Aluno | UC10 |
| Ação | `consultarCodigoAction`, `vincularAction` | Aluno | UC10 — consulta o personal, pede confirmação, cria o vínculo |
| Página | `/aluno/treino?dia=N` | Aluno | UC11 — padrão: hoje |
| Ação | `concluirHojeAction`, `desfazerHojeAction` | Aluno | UC12 — data sempre do servidor |
| Ação | `marcarExercicioAction` | Aluno | UC19 — marca ou desmarca um exercício de hoje; não conclui o dia |
| Página | `/perfil` | Ambos | UC03, UC13, UC14 |
| Ação | `desvincularPersonalAction` | Aluno | UC13 — transação |
| Página | `/perfil/excluir` | Ambos | UC14 |
| Ação | `excluirContaAction` | Ambos | UC14 — exige senha e texto "EXCLUIR" |
| API | `/api/saude` | — | Checagem de saúde para o Docker e o Coolify (fase 8) |

As ações ficam no arquivo da área a que pertencem (`acoes.ts`), e cada uma confere a sessão antes de qualquer coisa. `app/tests/unit/acoes-protegidas.test.ts` falha se alguma esquecer essa checagem.

---

## 7. Regras de negócio críticas

- **Data "hoje"**: calculada pela aplicação no fuso `America/Sao_Paulo`. A conclusão nunca aceita data vinda do cliente (ADR-6).
- **Concluir só hoje**: `concluirHoje()` não recebe data.
- **Código de convite**: 8 caracteres do alfabeto `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, gerado com `crypto.randomInt`, exibido como `XXXX-XXXX`. **Não expira**; muda só por regeneração (UC05).
- **Regenerar código**: transação — desativa o ativo e insere o novo. O índice parcial garante um único ativo.
- **Vincular com limite**: mais de 10 códigos errados em 15 minutos bloqueiam o aluno por um tempo (registro em `tentativa_login` com chave `vincular|<alunoId>`), para ninguém descobrir códigos e nomes de personal no chute.
- **Concluir exige treino no dia**: sem exercício no dia de hoje (descanso) não há conclusão; a conclusão trava o vínculo (`FOR SHARE`) para não ficar órfã se o aluno desvincular ao mesmo tempo.
- **Vínculo único por aluno**: `UNIQUE` em `vinculo.aluno_id`. Dois personais aceitando o mesmo aluno ao mesmo tempo não criam dois vínculos.
- **Desvincular (UC07/UC13)**: transação — apaga `vinculo` (cascata apaga `exercicio`) e as `conclusao` do aluno.
- **Excluir conta (UC14)**: exige senha atual e digitação de "EXCLUIR" (5 senhas erradas em 15 min bloqueiam, chave `excluir|<id>`). Transação — apaga o `usuario`; cascatas removem o resto, inclusive sessões. Se for personal, as conclusões dos alunos dele são apagadas antes, na mesma transação: elas apontam para o aluno, não para o vínculo, e a cascata sozinha não as levaria (ADR-9).
- **Reordenar exercícios**: troca `ordem` em transação.
- **Semana**: segunda a domingo; "semana atual" = segunda 00:00 até domingo 23:59 (fuso de SP).

---

## 8. Estrutura de pastas

Estrutura real do projeto (conferida em 23/12/2026):

```
.github/
├── workflows/ci.yml             # testes, auditoria, imagem Docker e publicação (fase 8 e 9)
└── dependabot.yml               # atualizações mensais de dependências
infra/
├── preparar-vm.sh               # atualizações, SSH só por chave e swap na VM
├── testar-restauracao.sh        # teste de restauração mensal (PostgreSQL descartável)
└── checagem-mensal.sh           # checagem da VM (só leitura)
specs/                           # documentação (esta pasta)
app/
├── src/
│   ├── app/                     # App Router: páginas e ações, por área
│   │   ├── acoes-acesso.ts      # cadastrar, entrar, sair
│   │   ├── api/saude/route.ts   # checagem de saúde
│   │   ├── cadastro/, login/    # telas de acesso
│   │   ├── perfil/              # Perfil, acoes.ts, excluir/ (zona de risco)
│   │   ├── personal/            # layout exige PERSONAL; acoes.ts
│   │   │   ├── alunos/(lista)/  # Meus alunos (route group: carregamento só aqui)
│   │   │   ├── alunos/[alunoId]/# editor do treino, histórico, copiar-treino.tsx
│   │   │   └── codigo/          # Meu código
│   │   ├── aluno/               # layout exige ALUNO; acoes.ts
│   │   │   ├── vincular/        # Vincular personal
│   │   │   └── treino/          # Meu treino e botão Concluir
│   │   └── componentes/         # componentes visuais reutilizáveis
│   ├── lib/                     # regras puras, sem banco (testáveis)
│   │   ├── codigo.ts            # gerar, normalizar e formatar o código
│   │   ├── datas.ts             # hoje (SP), dia da semana, início e fim da semana
│   │   ├── exercicio.ts         # validação, formatos e copiar dia
│   │   ├── semana.ts            # "X de Y dias"
│   │   ├── navegacao.ts         # caminho seguro para voltar depois do login
│   │   └── validacao.ts         # schemas zod de cadastro e login
│   ├── server/                  # só no servidor (server-only)
│   │   ├── db/                  # pool e transações (emTransacao, ehDuplicado)
│   │   ├── repositorios/        # SQL: acesso, codigos, conclusoes, exercicios, progresso, usuarios, vinculos
│   │   ├── servicos/            # regras: auth, codigo, vinculo, treino, conclusao, conta
│   │   ├── guardas.ts           # exigirSessao (sessão e tipo de conta)
│   │   ├── log.ts               # logs em JSON, sem dados sensíveis
│   │   └── sessao.ts            # token, hash e duração da sessão
│   └── proxy.ts                 # guarda o caminho pedido (UC15)
├── migracoes/
│   ├── 001_init.sql             # esquema inicial, com as correções A1 a A6
│   └── 002_progresso_exercicio.sql  # marcações de exercício (UC19)
├── scripts/
│   ├── migrar.mjs               # aplica migrações pendentes (com trava)
│   └── limpar.mjs               # limpeza diária de sessões e tentativas
├── tests/
│   ├── unit/                    # regras puras e guarda das ações
│   ├── integracao/              # serviços contra PostgreSQL de teste (inclui o esquema)
│   ├── e2e/                     # Playwright: fluxos, autorização por HTTP, acessibilidade
│   ├── fumaca/                  # teste contra o domínio publicado
│   └── stubs/                   # substitutos de pacotes só-servidor nos testes
├── next.config.ts               # output standalone, CSP, HSTS e cabeçalhos
├── Dockerfile                   # imagem de produção (Node 24, 3 estágios)
├── docker-compose.yml           # desenvolvimento local (portas só em 127.0.0.1)
├── playwright.config.ts         # ponta a ponta
├── playwright.fumaca.config.ts  # fumaça em produção
├── vitest.config.mts            # unidade
└── vitest.integracao.config.mts # integração
```

Os caminhos `src/server/*` nunca são importados por Client Components (o `server-only` do Next garante isso em build).

Para testes de integração e ponta a ponta, use um banco separado com "teste" no nome (ou um PostgreSQL local). Os testes apagam as tabelas: nunca o banco de produção.

---

## 9. Requisitos não funcionais

| Tema | Requisito |
|---|---|
| **Desempenho** | Páginas comuns respondem em < 500 ms quando o site está acordado |
| **Disponibilidade** | A VM fica ligada 24 horas, sem o site dormir. Ela é um ponto único de falha: se cair, o site cai junto. Aceito para o porte; o risco está na seção 12 |
| **Capacidade** | ~1.000 personais e ~10.000 alunos cabem com folga no disco da VM. O histórico de conclusões é o que mais cresce; acompanhar o uso de disco (ver `data-modeling.md`, seção 8) |
| **Segurança** | HTTPS; bcrypt; cookie HttpOnly; rate limit no login; zod em toda entrada; banco sem porta pública; headers de segurança em `next.config.ts`; escape automático do React |
| **Privacidade (LGPD)** | Coletar o mínimo (usuário, senha, treino). Sem e-mail/CPF no MVP. Exclusão definitiva (UC14) |
| **Acessibilidade** | Labels em formulários, contraste adequado, navegação por teclado |
| **Responsividade** | Mobile-first: o aluno usa majoritariamente o celular |
| **Observabilidade** | Logs estruturados de erro e de login; nunca logar senha ou token |
| **Qualidade** | Testes nas regras de negócio (seção 7) e nas checagens de autorização (seção 5) |

---

## 10. Hospedagem e banco

### Componentes

| Componente | Serviço | Observação |
|---|---|---|
| Servidor | **Máquina virtual no Azure** (Ubuntu) | Já contratada. Precisa de **IP público estático**: sem ele, o IP pode mudar quando a VM for parada |
| Painel de deploy | **Coolify**, instalado na VM | Código aberto e gratuito. Puxa o código do GitHub, constrói a imagem Docker, sobe o site e o banco e emite o HTTPS automaticamente |
| Site (Next.js) | Container gerenciado pelo Coolify | Não grava nada no disco do container: os dados ficam no banco |
| Banco (PostgreSQL 16) | Container gerenciado pelo Coolify, na rede interna do Docker | Dados em volume no disco da VM. **Sem porta pública** |
| Domínio | GoDaddy (já comprado) | Registro **A** apontando para o IP da VM |

### Por que assim
- Sem as limitações do plano gratuito: o site não dorme e o banco não tem teto de armazenamento nem janela curta de restauração.
- Site e banco ficam na mesma máquina e na mesma rede: a conexão do banco não passa pela internet.
- A VM já está paga. Coolify e Docker são gratuitos.
- Contrapartida: a administração é nossa. Atualizações do sistema, backups, segurança e monitoramento estão descritos nas seções 11 e 12 e na fase 9 do roadmap.

### Docker

A imagem de produção está em `app/Dockerfile` (multi-stage). Pontos importantes:
- **Plataforma `linux/amd64`**: a VM Ubuntu de x86_64 atende.
- **Sem segredos na imagem**: `DATABASE_URL` entra só como variável de ambiente no Coolify, nunca com `COPY .env`. O `.dockerignore` bloqueia `.env*`.
- **Usuário não-root** (`USER node`).
- **Nada é gravado no container**: arquivos e dados ficam no banco.
- **Migrações no início**: o `CMD` roda `scripts/migrar.mjs` antes de subir o servidor. A trava `pg_advisory_lock` impede duas instâncias migrando ao mesmo tempo.
- **Node 24 (LTS)** e só dependências de produção na imagem final (o Node 20 saiu do suporte em abril de 2026).
- **Checagem de saúde**: `HEALTHCHECK` chama `/api/saude`, que responde `{"ok":true}` com o banco de pé e `503` sem ele.

**Desenvolvimento** (`app/docker-compose.yml`): sobe o app e um PostgreSQL local, para testar antes de publicar. Os testes de integração usam esse banco local.

### Deploy no Coolify
1. Instalar o Coolify na VM, pelo instalador oficial, e criar a conta de administrador com senha forte.
2. Criar o **banco**: recurso PostgreSQL 16 no Coolify, com senha gerada e forte. **Não publicar porta.**
3. Criar a **aplicação**: fonte GitHub (`Ryan6739/seu-treino-aqui`), build pelo `Dockerfile`, diretório base `app`, porta `3000`.
4. Variáveis de ambiente da aplicação:
   - `DATABASE_URL=postgres://<usuario>:<senha>@<nome-interno-do-banco>:5432/personal_trainer?sslmode=disable` (o nome interno aparece nas configurações do banco no Coolify)
   - `NODE_ENV=production`
   - `TZ=America/Sao_Paulo`
5. Domínio: no GoDaddy, registros **A** de `@` e `www` apontando para `20.115.60.80`. No Coolify, colocar o domínio na aplicação e ativar o HTTPS.
6. Deploy automático: webhook do GitHub, para publicar a cada push na branch `main`.
7. Teste de fumaça pelo domínio: cadastro, login e logout (`npm run test:fumaca`).

Passo a passo detalhado, com o que conferir em cada etapa: `specs/deploy.md`. Os testes rodam no GitHub Actions (`.github/workflows/ci.yml`) a cada push e pull request.

### Segurança da VM
- **Grupo de segurança de rede (Azure)**:
  - porta 22 (SSH) e porta 8000 (painel do Coolify): só para o IP do administrador;
  - portas 80 e 443: abertas ao público;
  - porta 5432 (banco): **nunca** aberta.
- **SSH somente por chave**, sem login por senha.
- **Atualizações de segurança automáticas** do Ubuntu (`unattended-upgrades`).
- **IP público estático** no Azure.

### Custo
- **VM**: cobrança mensal do Azure, que depende do tamanho da máquina e de ela estar ligada. Conferir no painel de custos e criar um alerta de orçamento.
- **Domínio**: cobrança anual na GoDaddy.
- **Coolify, Docker, PostgreSQL, Next.js e GitHub**: gratuitos neste uso.

---

## 11. Backup

- **Não há mais histórico de restauração de terceiros.** O backup é responsabilidade do projeto.
- **Exportação diária** com o backup agendado do Coolify (`pg_dump`), às 03:00 de São Paulo, enviada para um bucket **privado** no **Cloudflare R2** (ADR-20), fora da VM e do Azure. O token do R2 só lê e grava nesse bucket.
- **Retenção** de 14 exportações (equivale a 14 dias, pois a exportação é diária).
- **Teste de restauração mensal** com `infra/testar-restauracao.sh`: restaura num PostgreSQL 16 descartável e confere tabelas, triggers e restrições. Nunca no banco de produção.
- Passo a passo, checagem mensal e registro: `specs/operacao.md`. Incidentes: `specs/incidentes.md`.
- **Backup manual antes de atualizar** o Coolify, o Ubuntu ou o PostgreSQL.

---

## 12. Riscos e mitigação

| Risco | Impacto | Mitigação |
|---|---|---|
| IDOR (acesso a dados de outro usuário) | Alto | Checagem de dono em toda ação e página (seção 5); testes de autorização |
| Força bruta no login | Médio | Rate limit por usuário+IP; senha mínima de 8 |
| Código de convite vazado | Médio | Regeneração (UC05); 8 caracteres aleatórios |
| Perda de dados no banco | Alto | Exportação diária guardada fora da VM e teste de restauração mensal (seção 11) |
| Disco da VM cheio | Médio | Acompanhar o uso de disco na checagem mensal (fase 9 do roadmap) |
| Falha da VM (parar ou o disco quebrar) | Alto | Backup fora da VM; o Coolify refaz o site a partir do GitHub; o banco precisa ser restaurado do backup |
| Acesso indevido ao SSH ou ao painel do Coolify | Alto | Portas restritas ao IP do administrador; SSH só por chave; senha forte no Coolify |
| Atualização que derruba o site | Médio | Backup antes de atualizar; atualizar em horário de pouco uso |
| Custo da VM acima do previsto | Médio | Alerta de orçamento no Azure e conferência mensal |
| XSS e clickjacking | Alto | React escapa o que exibe; CSP (`object-src 'none'`, `frame-ancestors 'none'`, `form-action 'self'`); HSTS em produção. Melhoria futura: CSP com nonce no lugar de `'unsafe-inline'` |
| Descobrir códigos ou senhas no chute fora do login | Médio | Limite de 10 códigos errados por aluno (vincular) e de 5 senhas erradas ao excluir a conta |
| Log vazando dados | Médio | `server/log.ts`: uma linha JSON por evento, sem senha, token, cookie, hash nem o `detail` do PostgreSQL (que traz a linha inteira) |

**Revisão da fase 7 (22/12/2026):** os riscos do aplicativo (IDOR, força bruta, código vazado e os três acima) têm mitigação no código e testes automáticos. Os riscos de infraestrutura (perda de dados, disco, falha da VM, acesso ao SSH e ao Coolify, atualização, custo) dependem do servidor e são revisados no deploy (fases 8 e 9).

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
| Banco | **PostgreSQL 16 em container, na VM do Azure**. |
| Estilo | **CSS próprio**. |
| Hospedagem | **VM do Azure com Coolify**, rodando a imagem Docker. |
| Custo | **Custo da VM (já contratada) e do domínio**. Coolify, Docker e PostgreSQL são gratuitos. |

---

## 14. Decisões registradas (ADR)

| # | Decisão | Alternativa rejeitada | Motivo |
|---|---|---|---|
| ADR-1 | Monolito modular | Microsserviços | Escopo pequeno |
| ADR-2 | Next.js App Router + Server Actions | Express + EJS; SPA + API separada | Um projeto só; formulários sem API pública |
| ADR-3 | PostgreSQL no Neon *(substituída pela ADR-19)* | SQLite em arquivo (exige disco persistente) | Banco sempre disponível e fora do servidor do site |
| ADR-4 | Sessão guardada no banco (hash do token) | JWT; iron-session | Logout e revogação reais |
| ADR-5 | Vínculo único por `UNIQUE` no banco | Checagem só na aplicação | Evita condição de corrida |
| ADR-6 | Data de conclusão definida no servidor | Data enviada pelo cliente | Impede marcar dia errado |
| ADR-7 | Exclusão definitiva com cascata de FK | Soft delete | Simples e alinhado à LGPD |
| ADR-8 | Código de convite sem expiração | Código com validade | Evita fricção; regeneração quando necessário |
| ADR-9 | Histórico apagado no desvínculo | Manter com o aluno | Decisão de produto validada |
| ADR-10 | Site no Render (gratuito) *(substituída pela ADR-19)* | Railway; Fly.io; VPS; Vercel | Gratuito e sem administrar servidor |
| ADR-11 | bcryptjs | bcrypt nativo | Sem compilação nativa; roda em qualquer host |
| ADR-12 | Repositórios com SQL direto, sem ORM | Prisma / Drizzle | Poucas tabelas; SQL explícito é mais fácil de auditar |
| ADR-13 | Driver `pg` | postgres.js | Biblioteca padrão e amplamente conhecida |
| ADR-14 | Datas de conclusão calculadas pela aplicação em SP | `now()` do banco (UTC) | Evita marcar o dia errado perto da meia-noite |
| ADR-15 | Docker para build e execução, com o Coolify rodando a imagem na VM | Build nativo sem Docker | Mesmo ambiente em dev e produção; troca de host fica fácil |
| ADR-16 | Tipo da conta imutável, e tipos de vínculo e conclusão validados por triggers no banco, além do zod | Validação só no código | Regras de tipo não podem depender só do código (achados A1 e A2 de `data-modeling.md`) |
| ADR-17 | Restrição `uq_exercicio_ordem` adiável (`DEFERRABLE INITIALLY DEFERRED`), e reordenação de exercícios em transação | Reordenação em 3 passos com valor temporário | Troca de ordem sem valor temporário no código e sem risco de violar a restrição no meio da operação (achado A4 de `data-modeling.md`) |
| ADR-18 | O treino é salvo semana inteira de uma vez: `salvarTreino(alunoId, semana, versao)` troca os exercícios do vínculo numa transação, com `ordem` = posição na lista, e recusa se a versão mudou desde que a tela abriu | Uma ação por operação (`criarExercicio`, `editarExercicio`, `excluirExercicio`, `moverExercicio`) | O design (F4) edita em rascunho e salva tudo em "Salvar treino"; reordenar vira só mudar a posição, nunca toca outros dias nem alunos; a versão impede que uma aba apague o que outra salvou |
| ADR-19 | Hospedagem na VM do Azure com Coolify: site e PostgreSQL em containers na mesma VM, com domínio da GoDaddy | Render + Neon (gratuitos, substituídos); Azure Database for PostgreSQL (custo mensal extra); VPS de outro provedor | A VM já está contratada; o site não dorme; o banco fica na rede interna, sem porta pública. Custo: administração, backup e segurança passam a ser responsabilidade do projeto (seções 10 a 12) |
| ADR-20 | Backup diário pelo agendamento do Coolify, enviado para o Cloudflare R2 (compatível com S3), com retenção de 14 cópias | Azure Blob Storage com script e cron na VM; Backblaze B2 | O Coolify envia direto para armazenamento S3, sem script para manter; o R2 tem 10 GB grátis e não cobra para baixar (o teste de restauração mensal baixa o arquivo); fica fora do Azure, então uma falha na conta ou na região não leva o backup junto |
| ADR-21 | Marcações de exercício (UC19) sem chave estrangeira para `exercicio`; a marcação só vale se o exercício na mesma posição ainda tem o mesmo nome | Cascata de chave estrangeira com `exercicio` | Salvar a semana apaga e recria os exercícios (ADR-18); com cascata, cada salvamento apagaria o progresso do dia. A validação na leitura mantém a marcação dos exercícios que não mudaram e descarta a dos que mudaram |
