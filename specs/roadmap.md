# Roadmap — App Personal Trainer & Alunos

> Documentos de referência: [use-cases.md](use-cases.md) (o que o sistema faz) e [architecturem.md](architecturem.md) (como é construído).
> Este arquivo diz **em que ordem** fazer e **como acompanhar**.
> Legenda: `[x]` feito · `[ ]` pendente · `[~]` em andamento

---

## 0. Como usar este roadmap

- Cada fase tem uma **meta** e uma lista de tarefas. Uma fase só começa quando a anterior estiver com a **Definição de pronto** cumprida.
- Ao concluir uma tarefa, marque `[x]` aqui **no mesmo commit** que implementa a tarefa.
- Se uma decisão mudar, atualize primeiro o `use-cases.md` ou o `architecturem.md` (com o ADR novo) e só depois o código.
- Revisão semanal (sugestão: domingo): ver o que foi feito, o que travou e ajustar a próxima semana.

---

## Fase 0 — Planejamento

**Meta:** definir o escopo e a arquitetura antes de codar.

- [x] Casos de uso (UC01 a UC16) em `specs/use-cases.md`
- [x] Arquitetura, modelo de dados e rotas em `specs/architecturem.md`
- [x] Escolha de stack: Next.js + TypeScript, PostgreSQL, Docker
- [x] Escolha de hospedagem gratuita: Render (site) + Neon (banco)
- [x] Modelagem de dados (conceitual, lógica, física e integridade) em `specs/data-modeling.md`
- [~] Definir o design visual (telas e fluxo) em `specs/design-uxui.md` (rascunho v3.4; pendências na seção 10)

---

## Fase 1 — Fundação do projeto

**Meta:** o projeto sobe, conecta no banco, roda migrações e empacota em Docker.

- [x] Projeto Next.js 16 + TypeScript em `app/`
- [x] Configuração: `output: 'standalone'`, cabeçalhos de segurança, aliases
- [x] Migração inicial `migracoes/001_init.sql` com todas as tabelas
- [x] Script `scripts/migrar.mjs` (migrações pendentes, transacional, com trava)
- [x] Helpers testados: código de convite e datas em São Paulo (7 testes)
- [x] `Dockerfile` (multi-stage) e `docker-compose.yml`
- [x] Build de produção passa
- [ ] Subir o PostgreSQL local com `docker-compose` e aplicar a migração de verdade
- [ ] Construir a imagem Docker e rodar o container localmente
- [x] Inicializar o repositório Git e criar o repositório no GitHub (`Ryan6739/seu-treino-aqui`)
- [ ] Criar o banco no Neon e guardar a `DATABASE_URL` só no `.env` local
- [x] Aplicar as correções A1, A2, A5 e A6 no `001_init.sql`, antes da primeira aplicação (ADR-16 aprovado; A4 não aplicada, pois o ADR-17 não foi aprovado)
- [ ] Testar o esquema em PostgreSQL local: cada `CHECK`, `UNIQUE` e trigger com uma violação que deve falhar

**Definição de pronto:** `docker compose up` sobe app e banco, a migração aplica sem erro e a página inicial responde.

---

## Fase 2 — Acesso (UC01, UC02, UC03)

**Meta:** cadastro, login e logout seguros.

- [ ] Repositório de usuários (`repositorios/usuarios.ts`)
- [ ] Serviço `auth`: cadastro com bcrypt (custo 12) e validação zod
- [ ] Criação de sessão: token aleatório, hash no banco, cookie `HttpOnly`/`Secure`/`SameSite=Lax`
- [ ] Rate limit de login (5 tentativas em 15 min, por usuário+IP)
- [ ] Tela de login: estado de bloqueio temporário (UC16), com botão desabilitado e mensagem "Muitas tentativas..."
- [ ] Tela de cadastro e Server Action `cadastrar()`
- [ ] Tela de login e Server Action `entrar()` (mensagem genérica de erro)
- [ ] Logout (`sair()`) apagando a sessão e o cookie
- [ ] Sessão expirada (UC15): leva para Entrar com "Sua sessão expirou. Entre novamente." e volta para a tela de origem após entrar
- [ ] Proteção de rotas: `/personal/*` e `/aluno/*` por papel
- [ ] Testes: cadastro duplicado, senha curta, senhas que não conferem, login errado, rate limit, acesso sem sessão, sessão expirada
- [ ] Job diário de limpeza: apagar `tentativa_login` com mais de 1 dia e sessões expiradas (`data-modeling.md`, seção 9)

**Definição de pronto:** um visitante cria conta, entra, sai, e não consegue abrir a área do outro papel.

---

## Fase 3 — Área do personal (UC04, UC05, UC06, UC07)

**Meta:** o personal compartilha o código, vê os alunos e remove vínculos.

- [ ] Gerar código de convite ao cadastrar personal (`XXXX-XXXX`)
- [ ] Tela "Meu código" com botão copiar
- [ ] Regenerar código em transação (desativa o antigo)
- [ ] Lista de alunos com dias concluídos na semana
- [ ] Desvincular aluno em transação (apaga vínculo, exercícios e conclusões)
- [ ] Testes de regra: um código ativo por personal; desvincular apaga o histórico

**Definição de pronto:** personal gera código, aluno (simulado) usa o código, e o personal vê e remove o aluno.

---

## Fase 4 — Montagem do treino (UC08, UC09)

**Meta:** o personal monta a semana de cada aluno.

- [ ] Tela "Treino do aluno" (visão do personal) com os 7 dias da semana
- [ ] Criar, editar, excluir exercícios de um dia
- [ ] Reordenar exercícios em transação, com trocas em 3 passos usando valor temporário (ADR-17 não aprovado; ver `data-modeling.md`, seção 11)
- [ ] Validação: nome, séries e repetições obrigatórios; carga e descanso opcionais; os schemas zod cobrem os limites da modelagem (carga e descanso ≥ 0, ordem ≥ 1, textos não vazios; A5)
- [ ] Histórico de conclusões do aluno (semana atual e anteriores)
- [ ] Testes de autorização: personal não edita treino de aluno de outro personal (IDOR)

**Definição de pronto:** personal monta uma semana completa e reordena os exercícios sem afetar outros dias.

---

## Fase 5 — Área do aluno (UC10, UC11, UC12, UC13)

**Meta:** o aluno vincula, vê o treino do dia e marca a conclusão.

- [ ] Tela "Vincular personal" com código e confirmação do nome do personal
- [ ] Vínculo único por aluno (teste de corrida: dois personais, um aluno)
- [ ] Vincular aceita só códigos ativos (A3), com teste de regressão: código regenerado não vincula ninguém
- [ ] Tela "Meu treino" abrindo direto no dia de hoje, com abas dos outros dias
- [ ] "Concluir treino" e "Desfazer" só para o dia atual, com data definida pelo servidor
- [ ] Desvincular do personal (UC13)
- [ ] Mensagens de estado: sem personal, sem treino, dia de descanso

**Definição de pronto:** aluno entra, vincula, vê o treino de hoje, marca como feito e desfaz no mesmo dia.

---

## Fase 6 — Conta e perfil (UC14)

**Meta:** o usuário controla os próprios dados.

- [ ] Página `/perfil` com sair, desvincular e excluir conta
- [ ] Exclusão exige senha atual e digitar "EXCLUIR"
- [ ] Exclusão em transação; cascatas removem o restante
- [ ] Teste: após excluir, a sessão deixa de valer e os dados somem do banco

**Definição de pronto:** a conta some por completo e nenhuma sessão antiga consegue acessar nada.

---

## Fase 7 — Qualidade e segurança

**Meta:** garantir que o sistema é seguro antes de abrir para usuários reais.

- [ ] Suíte de testes de autorização cobrindo todas as rotas da seção 5 da arquitetura
- [ ] Testes de integração dos triggers de tipo e de imutabilidade (A1, A2)
- [ ] Testes end-to-end (Playwright) dos fluxos principais: cadastro → vínculo → treino → conclusão
- [ ] Revisão dos cabeçalhos de segurança e do cookie em produção
- [ ] Revisão de logs: nenhuma senha ou token registrado
- [ ] Revisão de acessibilidade (labels, contraste, teclado)
- [ ] Teste em celular real (o aluno usa majoritariamente o celular)

**Definição de pronto:** todos os testes passam e a lista de riscos da seção 12 da arquitetura foi revisada.

---

## Fase 8 — Deploy

**Meta:** o sistema rodando na internet, de graça.

- [ ] Pipeline: push na branch principal → testes → build da imagem → deploy
- [ ] Criar o Web Service no Render (ambiente Docker, plano Free) apontando para o GitHub
- [ ] Configurar no Render: `DATABASE_URL` (Neon, com `sslmode=require`), `NODE_ENV`, `TZ`
- [ ] Primeiro deploy e teste de fumaça (cadastro, login, logout)
- [ ] Confirmar o limite gratuito de armazenamento do Neon e a janela de restauração
- [ ] Comunicar aos usuários que a primeira visita pode demorar cerca de 1 minuto

**Definição de pronto:** a URL pública funciona e o fluxo de cadastro a logout passa em produção.

---

## Fase 9 — Operação

**Meta:** manter o sistema funcionando sem surpresas.

- [ ] Exportação diária do banco (`pg_dump`) guardada fora do Neon, com retenção de 14 dias
- [ ] Teste de restauração mensal, em um projeto de teste
- [ ] Checagem mensal do uso dentro dos limites gratuitos (Neon e Render)
- [ ] Checklist de atualização de dependências (mensal) e de vulnerabilidades (`npm audit`)
- [ ] Registro de incidentes simples em `specs/incidentes.md` (quando houver)

---

## Fase 10 — Próximas versões (fora do escopo atual)

Itens que já foram deixados para depois. Só entram depois da fase 9.

- [ ] Recuperação de senha por e-mail
- [ ] Login com Google (exige atualizar `use-cases.md` e registrar ADR antes do código)
- [ ] Mensagens entre personal e aluno
- [ ] Vídeos de exercícios, fotos e avaliação física
- [ ] Aluno com mais de um personal
- [ ] Migração para um banco pago, se o uso crescer além do plano gratuito

---

## Processos de trabalho

### Branches e commits
- Trabalhar sempre em branch própria por caso de uso (ex.: `uc01-cadastro`), nunca direto na `main`.
- Commits pequenos, com mensagem no imperativo: `Adiciona rate limit no login`.
- Cada commit que conclui uma tarefa marca o item correspondente neste roadmap.

### Pull request
- Descrição com: caso de uso atendido, o que mudou, como testar.
- Checklist obrigatório antes de abrir:
  - [ ] Testes passam (`npm test`)
  - [ ] Tipos sem erro (`npm run typecheck`)
  - [ ] Build passa (`npm run build`)
  - [ ] Regras de autorização testadas, se a mudança toca dados
  - [ ] Nenhum segredo no código (`.env` fora do Git)

### Definição de pronto (vale para todo caso de uso)
1. Comportamento igual ao descrito em `use-cases.md`.
2. Testes das regras e da autorização escritos e passando.
3. Documentação atualizada se alguma decisão mudou (ADR novo no `architecturem.md`).
4. Roadmap marcado.

### Decisões
- Mudança de decisão técnica: registrar um ADR novo em `architecturem.md`, sem apagar o antigo. Marcar o antigo como "substituído por ADR-N".
- Mudança de regra de negócio: atualizar `use-cases.md` antes do código.

### Riscos a acompanhar
- **Limite gratuito** do Neon e do Render (checagem mensal).
- **Site dormindo** e a percepção de lentidão pelos usuários.
- **Perda de dados**: confirmar que a exportação diária está rodando.
- **Mudança nos planos gratuitos** de terceiros: revisar a hospedagem se algum deixar de ser gratuito.

---

## Histórico de revisões

| Data | O que mudou |
|---|---|
| 2026-12-18 | Versão inicial do roadmap |
| 2026-12-20 | Tarefas da modelagem adicionadas às fases 1, 2, 4, 5 e 7; as que alteram o esquema ficam condicionadas à aprovação dos ADR-16 e ADR-17 |
| 2026-12-20 | Nova revisão de todos os documentos: esboço do Dockerfile alinhado ao real (sem `public`); status de design e modelagem atualizados |
| 2026-12-20 | Modelagem de dados (`data-modeling.md`); repositório no GitHub criado e projeto enviado; nova revisão cruzada dos documentos (alinhamento de versões, capacidade e checagem de uso mensal) |
| 2026-12-20 | Revisão cruzada dos documentos: UC15/UC16 incluídos na arquitetura e nas tarefas da fase 2; design visual marcado como em andamento; regra de usuário sem diferenciar maiúsculas incluída no UC01 |
| 2026-12-21 | Revisão do roadmap: removido `COPY public` do Dockerfile (a pasta não existe); casos de uso ajustados para UC01 a UC16; versão do design corrigida para v3.4 |
| 2026-12-21 | ADR-16 aprovado (triggers de tipo); ADR-17 não aprovado (reordenação em 3 passos); correções A1, A2, A5 e A6 aplicadas no `001_init.sql` |
