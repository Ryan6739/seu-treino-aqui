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
- [x] Escolha de hospedagem: VM do Azure com Coolify (site e banco) e domínio na GoDaddy (ADR-19)
- [x] Modelagem de dados (conceitual, lógica, física e integridade) em `specs/data-modeling.md`
- [x] Definir o design visual (telas e fluxo) em `specs/design-uxui.md` (v5.0 completo e aplicado no Figma: identidade Ritmo; decisões [R4] valem como padrão até alguém recusar)

---

## Fase 1 — Fundação do projeto

**Meta:** o projeto sobe, conecta no banco, roda migrações e empacota em Docker.

- [x] Projeto Next.js 16 + TypeScript em `app/`
- [x] Configuração: `output: 'standalone'`, cabeçalhos de segurança, aliases
- [x] Migração inicial `migracoes/001_init.sql` com todas as tabelas
- [x] Script `scripts/migrar.mjs` (migrações pendentes, transacional, com trava)
- [x] Helpers testados: código de convite e datas em São Paulo (testes em `tests/unit`)
- [x] `Dockerfile` (multi-stage) e `docker-compose.yml`
- [x] Build de produção passa
- [x] Subir o PostgreSQL local com `docker-compose` e aplicar a migração de verdade
- [x] Construir a imagem Docker e rodar o container localmente (página inicial responde HTTP 200)
- [x] Inicializar o repositório Git e criar o repositório no GitHub (`Ryan6739/seu-treino-aqui`)
- [x] Aplicar as correções A1, A2, A4, A5 e A6 no `001_init.sql`, antes da primeira aplicação (ADR-16 e ADR-17 aprovados)

**Definição de pronto:** `docker compose up` sobe app e banco, a migração aplica sem erro e a página inicial responde.

---

## Fase 2 — Acesso (UC01, UC02, UC03)

**Meta:** cadastro, login e logout seguros.

- [x] Repositório de usuários (`repositorios/usuarios.ts`)
- [x] Serviço `auth`: cadastro com bcrypt (custo 12) e validação zod
- [x] Criação de sessão: token aleatório, hash no banco, cookie `HttpOnly`/`Secure`/`SameSite=Lax`
- [x] Rate limit de login (5 tentativas em 15 min, por usuário+IP)
- [x] Tela de login: estado de bloqueio temporário (UC16), com botão desabilitado e mensagem "Muitas tentativas..."
- [x] Tela de cadastro e Server Action `cadastrar()`
- [x] Tela de login e Server Action `entrar()` (mensagem genérica de erro)
- [x] Logout (`sair()`) apagando a sessão e o cookie
- [x] Sessão expirada (UC15): leva para Entrar com "Sua sessão expirou. Entre novamente." e volta para a tela de origem após entrar
- [x] Proteção de rotas: `/personal/*` e `/aluno/*` por papel
- [x] Testes: cadastro duplicado, senha curta, senhas que não conferem, login errado, rate limit, acesso sem sessão, sessão expirada (`tests/integracao/acesso.test.ts`, executados no PostgreSQL de teste)
- [~] Job diário de limpeza: apagar `tentativa_login` com mais de 1 dia e sessões expiradas (`data-modeling.md`, seção 9). Script `npm run limpar` pronto; falta agendar no Coolify (tarefa de cron da aplicação), depois do primeiro deploy (fase 8)

**Definição de pronto:** um visitante cria conta, entra, sai, e não consegue abrir a área do outro papel.

---

## Fase 3 — Área do personal (UC04, UC05, UC06, UC07)

**Meta:** o personal compartilha o código, vê os alunos e remove vínculos.

- [x] Gerar código de convite ao cadastrar personal (`XXXX-XXXX`), na mesma transação do cadastro; guardado sem hífen
- [x] Tela "Meu código" com Copiar e Compartilhar (F9); conta antiga sem código ganha um ao abrir a tela
- [x] Regenerar código em transação (desativa o antigo), com confirmação (F8)
- [x] Lista de alunos com "X de Y dias" da semana (design 10.3), ordem alfabética e busca acima de 8 alunos
- [x] Desvincular aluno em transação (apaga vínculo, exercícios e conclusões), com confirmação
- [x] Testes de regra: um código ativo por personal (inclusive com regenerações simultâneas); desvincular apaga o histórico; IDOR ao desvincular (`tests/integracao/personal.test.ts`)

**Definição de pronto:** personal gera código, aluno (simulado) usa o código, e o personal vê e remove o aluno.

---

## Fase 4 — Montagem do treino (UC08, UC09)

**Meta:** o personal monta a semana de cada aluno.

- [x] Tela "Treino do aluno" (visão do personal) com os 7 dias da semana, resumo da semana e rascunho guardado no navegador (F4)
- [x] Criar, editar, excluir exercícios de um dia (remover com Desfazer; "Salvar e adicionar outro")
- [x] Reordenar exercícios em transação (botões ↑ ↓; salvar troca a semana inteira, ADR-18; a restrição adiável do ADR-17 continua no banco). Arrastar pela alça fica para quando houver estilo visual
- [x] Validação: nome, séries e repetições obrigatórios; carga e descanso opcionais; os schemas zod cobrem os limites da modelagem (carga e descanso ≥ 0, ordem ≥ 1, textos não vazios; A5)
- [x] Histórico de conclusões do aluno (semana atual e anteriores, 8 semanas por vez com "Carregar mais")
- [x] Testes de autorização: personal não edita treino de aluno de outro personal (IDOR) (`tests/integracao/treino.test.ts`, com conflito de versão e salvamentos simultâneos)

**Definição de pronto:** personal monta uma semana completa e reordena os exercícios sem afetar outros dias.

---

## Fase 5 — Área do aluno (UC10, UC11, UC12, UC13)

**Meta:** o aluno vincula, vê o treino do dia e marca a conclusão.

- [x] Tela "Vincular personal" com código e confirmação do nome de usuário do personal (campo que formata sozinho; limite de 10 códigos errados em 15 min por aluno)
- [x] Vínculo único por aluno (teste de corrida: dois personais, um aluno)
- [x] Vincular aceita só códigos ativos (A3), com teste de regressão: código regenerado não vincula ninguém
- [x] Tela "Meu treino" abrindo direto no dia de hoje, com abas dos outros dias
- [x] "Concluir treino" e "Desfazer" só para o dia atual, com data definida pelo servidor (dia de descanso não tem Concluir)
- [x] Desvincular do personal (UC13), na página `/perfil`
- [x] Mensagens de estado: sem personal, sem treino, dia de descanso (testes em `tests/integracao/aluno.test.ts`)

**Definição de pronto:** aluno entra, vincula, vê o treino de hoje, marca como feito e desfaz no mesmo dia.

---

## Fase 6 — Conta e perfil (UC14)

**Meta:** o usuário controla os próprios dados.

- [x] Página `/perfil` com sair, desvincular e excluir conta (zona de risco leva à tela própria `/perfil/excluir`, design F7)
- [x] Exclusão exige senha atual e digitar "EXCLUIR" (aceita minúsculas e espaços nas pontas; 5 senhas erradas bloqueiam por um tempo)
- [x] Exclusão em transação; cascatas removem o restante (personal: as conclusões dos alunos dele são apagadas na mesma transação, porque não dependem do vínculo)
- [x] Teste: após excluir, a sessão deixa de valer e os dados somem do banco (`tests/integracao/conta.test.ts`)

**Definição de pronto:** a conta some por completo e nenhuma sessão antiga consegue acessar nada.

---

## Fase 7 — Qualidade e segurança

**Meta:** garantir que o sistema é seguro antes de abrir para usuários reais.

- [x] Suíte de testes de autorização cobrindo todas as rotas da seção 5 da arquitetura (`tests/e2e/autorizacao.spec.ts` por HTTP; `tests/unit/acoes-protegidas.test.ts` garante que toda ação confere a sessão)
- [x] Testes de integração dos triggers de tipo e de imutabilidade (A1, A2), mais cada `CHECK`, `UNIQUE`, a ordem adiável (A4) e as cascatas (`tests/integracao/esquema.test.ts`)
- [x] Testes end-to-end (Playwright) dos fluxos principais: cadastro → vínculo → treino → conclusão, no celular e no desktop (`npm run test:e2e`)
- [x] Revisão dos cabeçalhos de segurança e do cookie em produção (CSP, HSTS, sem `X-Powered-By`; cookie conferido em teste)
- [x] Revisão de logs: nenhuma senha ou token registrado (`server/log.ts`: erros e logins em JSON, sem `detail` do banco)
- [~] Revisão de acessibilidade (labels, contraste, teclado): axe sem violações nas 11 telas e teclado testado; contraste fica para quando as telas tiverem o visual do design
- [ ] Teste em celular real (o aluno usa majoritariamente o celular)

**Definição de pronto:** todos os testes passam e a lista de riscos da seção 12 da arquitetura foi revisada.

---

## Fase 8 — Deploy

**Meta:** o sistema rodando na internet, no domínio próprio, com HTTPS.

- [x] Domínio comprado na GoDaddy
- [x] VM do Azure criada e ligada (Ubuntu, IP `20.115.60.80`)
- [ ] IP público estático na VM (Azure)
- [ ] Acesso SSH à VM confirmado (porta 22 liberada para o IP do administrador)
- [ ] Grupo de segurança de rede: 22 e 8000 só para o IP do administrador; 80 e 443 públicas; 5432 fechada
- [ ] Atualizações automáticas de segurança do Ubuntu, e SSH só por chave (script pronto: `infra/preparar-vm.sh`)
- [ ] Instalar o Coolify na VM e criar a conta de administrador
- [ ] Criar o PostgreSQL 16 no Coolify, sem porta pública
- [ ] Criar a aplicação no Coolify a partir do GitHub (diretório `app`, Dockerfile) com `DATABASE_URL`, `NODE_ENV` e `TZ`
- [ ] Apontar o domínio no GoDaddy (registros A de `@` e `www`) e ativar o HTTPS no Coolify
- [ ] Deploy automático a cada push na `main` (webhook do GitHub)
- [~] Testes unitários e de integração passam antes de cada publicação (manual ou GitHub Actions): `.github/workflows/ci.yml` pronto (unidade, integração, ponta a ponta e imagem Docker); falta enviar ao GitHub e proteger a `main` (`specs/deploy.md`, passo 8)
- [ ] Primeiro deploy e teste de fumaça pelo domínio (cadastro, login, logout) (teste pronto: `npm run test:fumaca`, validado localmente)
- [ ] Alerta de orçamento no Azure para a VM

Passo a passo completo: [deploy.md](deploy.md).

**Definição de pronto:** a URL do domínio funciona com HTTPS e o fluxo de cadastro a logout passa em produção.

---

## Fase 9 — Operação

**Meta:** manter o sistema funcionando sem surpresas.

- [~] Exportação diária do banco (`pg_dump`) guardada fora da VM, com retenção de 14 dias: Cloudflare R2 pelo backup agendado do Coolify (ADR-20); configurar depois do deploy (`specs/operacao.md`, seção 1)
- [~] Teste de restauração mensal, em um projeto de teste: script `infra/testar-restauracao.sh` pronto (PostgreSQL 16 descartável no Docker); primeiro teste depois do primeiro backup
- [~] Checagem mensal: disco e custo da VM no Azure, e versões do Ubuntu, Coolify e PostgreSQL: script `infra/checagem-mensal.sh` e roteiro em `specs/operacao.md`, seção 3
- [x] Checklist de atualização de dependências (mensal) e de vulnerabilidades (`npm audit`): Dependabot mensal, auditoria em todo push e toda segunda no CI, roteiro em `specs/operacao.md`, seção 4
- [x] Registro de incidentes simples em `specs/incidentes.md` (quando houver): arquivo criado com o modelo

---

## Fase 10 — Próximas versões (fora do escopo atual)

Itens que já foram deixados para depois. Só entram depois da fase 9.

- [x] Copiar o treino de um dia para outros dias (UC17) e a semana de um aluno para outro (UC18), no rascunho do editor, com Desfazer; testes de unidade e de ponta a ponta (`tests/e2e/copiar-treino.spec.ts`). Falta desenhar no Figma
- [x] Marcar exercícios feitos durante o treino de hoje (UC19): progresso por data, sem concluir o dia; a marcação some se o personal trocar o exercício (`app/tests/integracao/progresso.test.ts`, `app/tests/e2e/progresso.spec.ts`). Falta desenhar no Figma

- [ ] Recuperação de senha por e-mail
- [ ] Login com Google (exige atualizar `use-cases.md` e registrar ADR antes do código)
- [ ] Mensagens entre personal e aluno
- [ ] Vídeos de exercícios, fotos e avaliação física
- [ ] Aluno com mais de um personal
- [ ] ~~Migração para um banco pago, se o uso crescer além do plano gratuito~~ — não se aplica desde o ADR-19 (o banco roda na VM, sem plano gratuito); se o uso crescer, o que muda é o tamanho da VM ou do disco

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
- **Disco e custo da VM** (checagem mensal).
- **Queda da VM** (ponto único de falha): backup fora dela e passo a passo de restauração escrito.
- **Perda de dados**: confirmar que a exportação diária está rodando.
- **Mudança de preço** da VM ou do domínio: revisar a hospedagem se o custo sair do previsto.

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
| 2026-12-22 | ADR-17 aprovado: restrição `uq_exercicio_ordem` adiável aplicada no `001_init.sql` (A4); tarefa de reordenação da fase 4 atualizada |
| 2026-12-22 | Design atualizado para v4.0 (revisão completa de UX/UI) |
| 2026-12-22 | Design v4.0 aplicado no Figma; documento de design em v4.1 |
| 2026-12-22 | Design v5.0: identidade visual definida (nome Ritmo, Space Grotesk + Inter, paleta lima); design completo |
| 2026-12-22 | Fase 3 implementada: código de convite, Meu código, Meus alunos e desvincular; 13 testes de integração novos passando em PostgreSQL local temporário |
| 2026-12-22 | Fase 4 implementada: treino do aluno (salvar semana inteira, ADR-18), validação dos exercícios e histórico; 16 testes de integração novos |
| 2026-12-22 | Fase 5 implementada: vincular (com limite de tentativas), meu treino, concluir e desfazer, desvincular do personal e página `/perfil` (sem excluir conta); 22 testes de integração novos |
| 2026-12-22 | Fase 6 implementada: excluir conta com senha e "EXCLUIR", zona de risco no Perfil e aviso "Sua conta foi excluída."; 9 testes de integração novos |
| 2026-12-22 | Hospedagem trocada para a VM do Azure com Coolify (ADR-19): Render e Neon saem do plano; Fase 8 reescrita. Retirados da fase 1 os itens de criar o banco no Neon e de testar o esquema |
| 2026-12-22 | Fase 7: testes do esquema, matriz de autorização por HTTP, Playwright (fluxos e acessibilidade), CSP e HSTS, logs estruturados sem dados sensíveis; aluno de outro personal agora recebe 404 de verdade. Faltam contraste (depende do visual) e teste em celular real |
| 2026-12-22 | Fase 8 (parte do código): Dockerfile em Node 24 só com dependências de produção e checagem de saúde (`/api/saude`), CI no GitHub Actions, script de preparo da VM, teste de fumaça e `specs/deploy.md`. A parte da VM, Coolify e domínio depende de acesso do administrador |
| 2026-12-22 | Fase 9 preparada: backup no Cloudflare R2 pelo Coolify (ADR-20), scripts de teste de restauração e de checagem mensal, Dependabot, auditoria semanal no CI, `specs/operacao.md` e `specs/incidentes.md`. Backup, restauração e checagem começam depois do deploy (fase 8) |
| 2026-12-22 | Fase 10: copiar dia e copiar semana de outro aluno (UC17, UC18); item de banco pago marcado como fora de uso desde o ADR-19 |
| 2026-12-23 | Fase 10: marcar exercícios feitos no treino de hoje (UC19), com migração 002 (`progresso_exercicio`); 12 testes de integração e 6 de ponta a ponta |
| 2026-12-23 | Specs atualizadas para o estado real: fase 2 com testes executados; modelo de dados v3 (`progresso_exercicio`, ADR-21); arquitetura com ações, pastas reais e ADR-21; casos de uso com UC19 e o escopo; design v5.3 com as telas pendentes de UC17 a UC19 |
