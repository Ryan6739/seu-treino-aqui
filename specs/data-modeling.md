# Modelagem de dados — Personal & Alunos

Status: v3, em sincronia com o código (migrações `001_init.sql` e `002_progresso_exercicio.sql`)
Base: `use-cases.md` (o que o sistema faz), `architecturem.md` (seções 4, 5 e 7 e ADRs), `app/migracoes/` (implementação atual).

> Este documento é a visão de modelagem: conceitual, lógica e física, com a análise de integridade, desempenho, volume e retenção. Ele **não substitui** as migrações em `app/migracoes/`, que são a fonte de verdade do esquema. Mudanças propostas aqui só entram no banco por migração, depois de registradas como ADR em `architecturem.md`.

---

## 1. Modelo conceitual

### 1.1 Entidades

| Entidade | O que representa | Exemplo |
|---|---|---|
| **Usuário** | Qualquer pessoa com conta. É personal ou aluno, e o tipo não muda. | `ana.personal` (PERSONAL) |
| **Código de convite** | Chave que o personal entrega ao aluno para o vínculo. | `K7QM-4XB9` |
| **Vínculo** | Relação ativa entre um personal e um aluno. É o "contrato" que carrega o treino. | Personal Ana ↔ Aluno Bruno |
| **Exercício** | Item do treino de um dia da semana, dentro de um vínculo. | Supino, 4×10, 40 kg |
| **Conclusão** | Registro de que o aluno concluiu o treino em uma data. | Bruno, 21/12/2026 |
| **Sessão** | Login ativo de um usuário, identificado por um token. | Sessão de Bruno no celular |
| **Tentativa de login** | Registro de falha usado para o limite de tentativas. | `bruno` + IP, 20/12 14:02 |

### 1.2 Relações e cardinalidades

| Relação | Cardinalidade | Regra de negócio |
|---|---|---|
| Personal — Código de convite | 1 para 1 **ativo** (0..N no histórico) | Um personal tem um código ativo. Regenerar desativa o anterior (UC05). |
| Personal — Vínculo | 1 para N | Um personal tem muitos alunos (UC06). |
| Aluno — Vínculo | 1 para 0..1 | Um aluno tem no máximo um personal (UC10). |
| Vínculo — Exercício | 1 para N | O treino pertence ao par personal–aluno. |
| Aluno — Conclusão | 1 para N | Um registro por dia concluído, no máximo um por data (UC12). |
| Usuário — Sessão | 1 para N | Várias sessões por usuário (celular e computador). |

### 1.3 Decisões conceituais

- **O treino pertence ao vínculo, não ao aluno.** Assim, quando o vínculo acaba, o treino acaba junto, e um novo personal nunca herda o treino do anterior. Isso sustenta a regra de que o treino é apagado no desvínculo (UC07 e UC13).
- **Conclusão pertence ao aluno, não ao vínculo.** Foi a decisão tomada no ADR-9: o histórico é apagado no desvínculo, mas por uma regra explícita de transação, não por cascata de chave.
- **Data de conclusão é um dia civil, não um instante.** Por isso o tipo é `DATE`, calculado em São Paulo (ADR-14).

---

## 2. Modelo lógico

Para cada entidade: chave primária, atributos, obrigatoriedade e domínio. Os nomes seguem o `001_init.sql`.

### 2.1 Usuário

| Atributo | Tipo lógico | Obrigatório | Domínio / regra |
|---|---|---|---|
| `id` | identificador | sim | Chave primária, gerada pelo banco. |
| `username` | texto | sim | 3 a 30 caracteres; letras, números, ponto ou underline. Único sem diferenciar maiúsculas. |
| `senha_hash` | texto | sim | bcrypt, custo 12. Nunca a senha em texto. |
| `tipo` | enumeração | sim | `PERSONAL` ou `ALUNO`. **Imutável após o cadastro** (UC01). |
| `criado_em` | instante | sim | Preenchido pelo banco. |

Chaves candidatas: `id` (primária) e `lower(username)` (única).

### 2.2 Código de convite

| Atributo | Tipo lógico | Obrigatório | Domínio / regra |
|---|---|---|---|
| `id` | identificador | sim | Chave primária. |
| `personal_id` | referência a Usuário | sim | Deve ser um usuário do tipo PERSONAL. Apagado em cascata com o usuário. |
| `codigo` | texto | sim | 8 caracteres do alfabeto sem ambíguos, exibido como `XXXX-XXXX`. Único em toda a tabela. |
| `ativo` | booleano | sim | Padrão verdadeiro. Só um ativo por personal. |
| `criado_em` | instante | sim | — |

**Regra de uso:** a validação de um código em `vincularPersonal()` deve considerar **somente `ativo = true`**. Códigos antigos ficam na tabela como histórico, mas não podem vincular ninguém (ver seção 5, achado A3).

### 2.3 Vínculo

| Atributo | Tipo lógico | Obrigatório | Domínio / regra |
|---|---|---|---|
| `id` | identificador | sim | Chave primária. |
| `personal_id` | referência a Usuário | sim | Deve ser PERSONAL. |
| `aluno_id` | referência a Usuário | sim | Deve ser ALUNO. **Único:** um aluno tem no máximo um vínculo. |
| `criado_em` | instante | sim | — |

### 2.4 Exercício

| Atributo | Tipo lógico | Obrigatório | Domínio / regra |
|---|---|---|---|
| `id` | identificador | sim | Chave primária. |
| `vinculo_id` | referência a Vínculo | sim | Apagado em cascata com o vínculo. |
| `dia_semana` | inteiro | sim | 1 (segunda) a 7 (domingo). |
| `ordem` | inteiro | sim | ≥ 1. Única dentro do dia do vínculo. |
| `nome` | texto | sim | Não vazio após remover espaços. |
| `series` | inteiro | sim | > 0. |
| `repeticoes` | texto | sim | Livre e curto: `12`, `10-12`, `até a falha`. Não vazio. |
| `carga_kg` | decimal | não | ≥ 0, até 9999,99. Vazio significa "sem carga". |
| `descanso_seg` | inteiro | não | ≥ 0. |
| `observacao` | texto | não | Livre. |

**Por que `repeticoes` é texto:** o use case exige aceitar `10-12` e `até a falha`. Um campo numérico obrigaria a uma gambiarra. Se no futuro for preciso filtrar ou ordenar por repetições, a alternativa é um campo numérico extra, não trocar este.

### 2.5 Conclusão

| Atributo | Tipo lógico | Obrigatório | Domínio / regra |
|---|---|---|---|
| `id` | identificador | sim | Chave primária. |
| `aluno_id` | referência a Usuário | sim | Deve ser ALUNO. Apagado em cascata com o usuário. |
| `data` | data | sim | Dia civil de São Paulo, definido pelo servidor (ADR-6). Único por aluno. |
| `criado_em` | instante | sim | — |

Não há referência ao vínculo: o desvínculo apaga as conclusões do aluno na mesma transação (ADR-9).

### 2.6 Sessão

| Atributo | Tipo lógico | Obrigatório | Domínio / regra |
|---|---|---|---|
| `id` | identificador | sim | Chave primária. |
| `usuario_id` | referência a Usuário | sim | Apagado em cascata com o usuário. |
| `token_hash` | texto | sim | SHA-256 do token do cookie. Único. O token em claro nunca é guardado. |
| `expira_em` | instante | sim | Criação + 7 dias. |

### 2.7 Tentativa de login

| Atributo | Tipo lógico | Obrigatório | Domínio / regra |
|---|---|---|---|
| `id` | identificador | sim | Chave primária. |
| `chave` | texto | sim | `username` + IP, normalizados. |
| `criado_em` | instante | sim | Registros com mais de 1 dia são apagados. |

Esta tabela não tem relação com outras. Ela existe só para o limite de tentativas (UC16).

### 2.8 Progresso do exercício (UC19)

| Atributo | Tipo lógico | Obrigatório | Domínio / regra |
|---|---|---|---|
| `aluno_id` | referência a usuário | sim | Aluno que marcou. Apagado junto com a conta. |
| `data` | data | sim | Dia da marcação, definido pelo servidor (São Paulo). |
| `dia_semana` | inteiro | sim | 1 (segunda) a 7 (domingo). |
| `ordem` | inteiro | sim | Posição do exercício no dia (1 ou mais). |
| `nome` | texto | sim | Nome do exercício no momento da marcação. Usado para validar a marcação na leitura. |

A chave é `(aluno_id, data, dia_semana, ordem)`: um exercício marcado uma vez por dia. **Não há chave estrangeira para `exercicio`**, de propósito: salvar a semana apaga e recria os exercícios (ADR-18), e uma cascata apagaria todas as marcações. Em vez disso, a marcação só vale se o exercício na mesma posição ainda tiver o mesmo `nome` (ADR-21).

---

## 3. Modelo físico (estado atual)

O esquema físico está em `app/migracoes/` (001 e 002, aplicadas em ordem). Resumo das restrições por tabela:

| Tabela | Chave primária | Únicas | Estrangeiras (ação ao apagar) | Checks |
|---|---|---|---|---|
| `usuario` | `id` | `lower(username)` | — | `tipo IN ('PERSONAL','ALUNO')` |
| `codigo_convite` | `id` | `codigo`; `personal_id` **onde `ativo`** | `personal_id` → usuario (CASCADE) | — |
| `vinculo` | `id` | `aluno_id` | `personal_id` e `aluno_id` → usuario (CASCADE) | — |
| `exercicio` | `id` | `(vinculo_id, dia_semana, ordem)` | `vinculo_id` → vinculo (CASCADE) | `dia_semana` 1..7; `series > 0` |
| `conclusao` | `id` | `(aluno_id, data)` | `aluno_id` → usuario (CASCADE) | — |
| `sessao` | `id` | `token_hash` | `usuario_id` → usuario (CASCADE) | — |
| `tentativa_login` | `id` | — | — | — |
| `progresso_exercicio` (002) | `(aluno_id, data, dia_semana, ordem)` | — | `aluno_id` → usuario (CASCADE) | `dia_semana` 1..7; `ordem >= 1` |

Índices não únicos: `ix_tentativa_chave (chave, criado_em)`, e os índices de chave estrangeira e de limpeza da migração 001 (A6).

---

## 4. Integridade: onde cada regra é garantida

Uma regra de negócio precisa de uma garantia. Quanto mais perto do banco, mais forte ela é. A tabela mostra onde cada uma está hoje.

| Regra | Garantia atual | Força |
|---|---|---|
| Um aluno tem no máximo um personal | `UNIQUE (aluno_id)` em `vinculo` | Banco (forte) |
| Um personal tem um código ativo | Índice único parcial | Banco (forte) |
| Usuário único sem diferenciar maiúsculas | Índice único em `lower(username)` | Banco (forte) |
| Uma conclusão por aluno e dia | `UNIQUE (aluno_id, data)` | Banco (forte) |
| Dia da semana entre 1 e 7 | `CHECK` | Banco (forte) |
| Excluir usuário apaga os dados ligados a ele | Cascatas de chave estrangeira | Banco (forte) |
| Desvínculo apaga o histórico do aluno | Transação no serviço (ADR-9); inclui conclusões e marcações | Aplicação (depende do código) |
| Uma marcação por exercício por dia | Chave primária de `progresso_exercicio` | Banco (forte) |
| Marcação de exercício alterado deixa de valer | Validação na leitura (nome e posição, ADR-21) | Aplicação (de propósito, ver 2.8) |
| Data de conclusão nunca vem do cliente | Serviço calcula em SP (ADR-6) | Aplicação |
| Tipo da conta não pode mudar | Trigger no banco (ADR-16) | Forte (achado A1, aplicado no 001) |
| `vinculo.aluno_id` é ALUNO e `personal_id` é PERSONAL | Trigger no banco (ADR-16) | Forte (achado A2, aplicado no 001) |
| Código inativo não vincula ninguém | **Só na aplicação** | Fraca (ver achado A3) |
| Ordem de exercícios sem repetição no dia | `UNIQUE`, mas a troca de posição pode falhar (ver A4) | Banco, com problema |

---

## 5. Achados da revisão

**Estado:** A1, A2, A4, A5 e A6 aplicados no 001. A3 corrigido no código e coberto por teste de regressão. A7 segue valendo até a primeira aplicação em produção.

Revisão do `001_init.sql` contra as regras de `use-cases.md`. Os achados são ordenados por gravidade.

### A1 — Tipo da conta pode mudar (alta)
Nada no banco impede um `UPDATE usuario SET tipo = ...`. A regra "não pode ser alterada" depende só do código.

**Correção proposta:** trigger que rejeita a troca de `tipo`.

### A2 — Vínculo e conclusão aceitam o tipo errado (alta)
`vinculo.personal_id` aceita um ALUNO, `vinculo.aluno_id` aceita um PERSONAL, e `conclusao.aluno_id` aceita um PERSONAL. Um bug no serviço criaria dados inválidos sem nenhum erro.

**Correção proposta:** trigger que valida o tipo nas três colunas. Uma chave estrangeira composta não resolve isso sem colunas extras.

### A3 — Código antigo ainda pode funcionar (alta)
`codigo_convite` guarda os códigos inativos. Se `vincularPersonal()` buscar só por `codigo`, um código regenerado ainda vincula alunos, o que contradiz UC05 e F8.

**Correção:** a consulta de vínculo filtra `ativo = true`. Teste de regressão obrigatório.

### A4 — Reordenar exercícios pode falhar (média)
`UNIQUE (vinculo_id, dia_semana, ordem)` não é adiável. Trocar `ordem` 1 e 2 com um único `UPDATE` pode violar a restrição no meio da operação, dependendo da ordem das linhas. O roadmap (fase 4) diz "reordenar em transação", e isso só funciona se a restrição for adiada até o commit.

**Correção proposta:** tornar a restrição `DEFERRABLE INITIALLY DEFERRED`.

**Decisão:** aplicada no `001_init.sql` (ADR-17 aprovado): `uq_exercicio_ordem` é `DEFERRABLE INITIALLY DEFERRED`. A reordenação troca as ordens dentro de uma transação, e a restrição é checada só no commit.

### A5 — Valores negativos e textos vazios aceitos (média)
Não há `CHECK` para `carga_kg ≥ 0`, `descanso_seg ≥ 0`, `ordem ≥ 1`, nem para `nome` e `repeticoes` não vazios. Hoje o `validacao.ts` tem schemas de cadastro, de login e de dia da semana (`diaSemanaSchema`); os schemas de exercício ainda não existem (roadmap, fase 4). Quando existirem, precisam cobrir estes casos, e o banco deve ser a última barreira de qualquer forma.

### A6 — Índices faltando para chaves estrangeiras (média)
O PostgreSQL não cria índice automaticamente nas colunas que referenciam outra tabela. Faltam índices em `vinculo.personal_id` (lista de alunos do personal, e cascata ao apagar um personal) e em `sessao.usuario_id` (cascata e encerramento de todas as sessões). A limpeza de `tentativa_login` e de sessões expiradas também precisa de índice por data.

### A7 — Migração ainda não aplicada em produção (informativo)
As migrações 001 e 002 foram aplicadas no PostgreSQL local e nos testes, mas ainda não no banco de produção (PostgreSQL no Coolify, na VM do Azure, fase 8). Enquanto isso for verdade, as correções podem entrar **dentro do 001**. Depois da primeira aplicação em produção, qualquer mudança vai em uma migração nova (`003_*.sql`), e as antigas nunca mais são editadas.

---

## 6. Proposta de correção (aplicada)

SQL proposto para os achados A1 a A6. **Foi aplicado** no `001_init.sql`, com a mesma estrutura abaixo. O arquivo de migração é a versão final.

```sql
-- A4: permite trocar a ordem de exercícios dentro de uma transação
ALTER TABLE exercicio
  DROP CONSTRAINT exercicio_vinculo_id_dia_semana_ordem_key,
  ADD CONSTRAINT uq_exercicio_ordem UNIQUE (vinculo_id, dia_semana, ordem)
    DEFERRABLE INITIALLY DEFERRED;

-- A5: checagens de domínio
ALTER TABLE exercicio
  ADD CONSTRAINT ck_exercicio_ordem       CHECK (ordem >= 1),
  ADD CONSTRAINT ck_exercicio_carga       CHECK (carga_kg IS NULL OR carga_kg >= 0),
  ADD CONSTRAINT ck_exercicio_descanso    CHECK (descanso_seg IS NULL OR descanso_seg >= 0),
  ADD CONSTRAINT ck_exercicio_nome        CHECK (length(btrim(nome)) > 0),
  ADD CONSTRAINT ck_exercicio_repeticoes  CHECK (length(btrim(repeticoes)) > 0);

-- A6: índices para chaves estrangeiras e limpezas
CREATE INDEX ix_vinculo_personal ON vinculo (personal_id);
CREATE INDEX ix_sessao_usuario   ON sessao (usuario_id);
CREATE INDEX ix_sessao_expira    ON sessao (expira_em);
CREATE INDEX ix_tentativa_criado ON tentativa_login (criado_em);

-- A2: o tipo de cada lado do vínculo e da conclusão precisa ser o certo
CREATE FUNCTION checar_tipo_usuario() RETURNS trigger AS $$
BEGIN
  IF TG_TABLE_NAME = 'vinculo' THEN
    IF NOT EXISTS (SELECT 1 FROM usuario WHERE id = NEW.personal_id AND tipo = 'PERSONAL') THEN
      RAISE EXCEPTION 'vinculo.personal_id deve ser um usuário PERSONAL';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM usuario WHERE id = NEW.aluno_id AND tipo = 'ALUNO') THEN
      RAISE EXCEPTION 'vinculo.aluno_id deve ser um usuário ALUNO';
    END IF;
  ELSIF TG_TABLE_NAME = 'conclusao' THEN
    IF NOT EXISTS (SELECT 1 FROM usuario WHERE id = NEW.aluno_id AND tipo = 'ALUNO') THEN
      RAISE EXCEPTION 'conclusao.aluno_id deve ser um usuário ALUNO';
    END IF;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER trg_vinculo_tipo   BEFORE INSERT OR UPDATE ON vinculo
  FOR EACH ROW EXECUTE FUNCTION checar_tipo_usuario();
CREATE TRIGGER trg_conclusao_tipo BEFORE INSERT OR UPDATE ON conclusao
  FOR EACH ROW EXECUTE FUNCTION checar_tipo_usuario();

-- A1: o tipo da conta é imutável
CREATE FUNCTION impedir_troca_tipo() RETURNS trigger AS $$
BEGIN
  IF NEW.tipo <> OLD.tipo THEN
    RAISE EXCEPTION 'o tipo da conta não pode ser alterado';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER trg_usuario_tipo BEFORE UPDATE OF tipo ON usuario
  FOR EACH ROW EXECUTE FUNCTION impedir_troca_tipo();
```

**Custo dos triggers:** cada inserção em `vinculo` e `conclusao` faz uma consulta a mais em `usuario`, que é uma busca por chave primária. Para o volume previsto (seção 7), o custo é desprezível.

**Teste obrigatório:** para cada trigger, um teste de integração que tenta a violação e espera erro. Isso entra na suíte de integração da fase 7.

---

## 7. Padrões de acesso e índices

Consultas principais, o índice que as atende e a observação:

| Consulta | Caso de uso | Índice que atende | Observação |
|---|---|---|---|
| Usuário pelo nome (login) | UC02 | `lower(username)` único | — |
| Sessão pelo hash do token | Toda ação logada | `token_hash` único | Executada em toda requisição. |
| Vínculo do aluno | UC10, UC13 | `aluno_id` único | — |
| Alunos de um personal | UC06 | `ix_vinculo_personal` (proposto) | Sem ele, varredura completa. |
| Código ativo de um personal | UC04, UC05 | Índice parcial | — |
| Validar código para vincular | UC10 | `codigo` único, com filtro `ativo` | Ver A3. |
| Exercícios de um dia | UC08, UC11 | `(vinculo_id, dia_semana, ordem)` | Prefixo do índice único. |
| Dias concluídos na semana | UC06, UC11, UC12 | `(aluno_id, data)` | Faixa de datas, usa o índice. |
| Histórico do aluno | UC09 | `(aluno_id, data)` | Ordenado por data, sem ordenação extra. |
| Marcações de exercícios de hoje | UC19 | Chave primária `(aluno_id, data, …)` | Faixa de uma data e um aluno. |
| Tentativas recentes por chave | UC16 | `(chave, criado_em)` | — |
| Limpeza de tentativas antigas | UC16 | `criado_em` (proposto) | Executada periodicamente. |
| Limpeza de sessões expiradas | UC15 | `expira_em` (proposto) | Executada periodicamente. |

---

## 8. Volume e crescimento

Estimativas para o teto de capacidade de `use-cases` e `architecturem.md` seção 9: ~1.000 personais e ~10.000 alunos. Os números são aproximados, para dimensionar o banco, não medidos.

| Tabela | Linhas no teto | Crescimento | Observação |
|---|---|---|---|
| `usuario` | ~11.000 | Estável | — |
| `vinculo` | ~10.000 | Estável | No máximo uma por aluno. |
| `exercicio` | ~560.000 | Cresce com edição | Assumindo ~8 exercícios por dia para cada aluno. Maior tabela de dados de treino. |
| `conclusao` | até ~3,6 milhões por ano | Cresce sempre | Pior caso: todos concluem todos os dias. Um cenário realista (4 de 7 dias) dá ~2 milhões por ano. |
| `sessao` | Poucas por usuário | Limpa-se ao expirar | Precisa da limpeza (seção 9). |
| `tentativa_login` | Pequena | Limpa-se a cada dia | Precisa da limpeza. |

**Estimativa de espaço:** cada conclusão ocupa, com o índice, algo perto de 100 bytes. No pior caso, `conclusao` gasta cerca de 350 MB por ano, o que ultrapassa 1 GB em três anos. Com o cenário realista, o crescimento cabe com folga no disco da VM por muitos anos.

**Conclusão de capacidade:** o gargalo é o histórico de conclusões, não o treino. Vale checar o uso mensalmente (já previsto no roadmap, fase 9). Se o crescimento se confirmar, a saída é particionar `conclusao` por ano, o que pode ser feito sem mudar o modelo lógico.

---

## 9. Ciclo de vida, retenção e LGPD

| Dado | Quando é apagado | Como |
|---|---|---|
| Usuário | Exclusão de conta (UC14) | Transação; cascatas removem o resto. |
| Vínculo, exercícios | Desvínculo (UC07, UC13) ou exclusão de conta | Cascata; histórico apagado na mesma transação. |
| Marcações de exercício (`progresso_exercicio`, UC19) | Desvínculo, exclusão de conta do aluno ou do personal | Apagadas junto com as conclusões. Sem chave para `exercicio`: a marcação é validada na leitura (nome e posição devem bater), para que salvar a semana não apague o progresso dos exercícios que não mudaram. |
| Conclusões | Desvínculo ou exclusão de conta | Transação (desvínculo); cascata (conta do aluno); apagadas na mesma transação quando a conta excluída é do personal, porque não dependem do vínculo. |
| Códigos antigos | Nunca apagados automaticamente | Mantidos como histórico; não funcionam mais (A3). |
| Sessões | Ao expirar ou ao sair | Job de limpeza diário, a criar (proposto). |
| Tentativas de login | Após 1 dia | Job de limpeza diário, a criar (proposto). |
| Cópias de segurança (`pg_dump`) | Após 14 dias | Retenção das exportações (`architecturem.md` seção 11). |

**Ponto que precisa de decisão jurídica:** uma conta excluída some do banco na hora, mas continua nas cópias de segurança por até 14 dias. Isso é o comportamento normal de backup, mas precisa estar descrito na política de privacidade antes do lançamento.

**Dados pessoais armazenados:** nome de usuário, hash da senha, treinos e histórico de conclusões. Não há e-mail, CPF ou dados de saúde (decisão de `architecturem.md`, seção 9). A carga e as repetições de exercícios são dados de treino; vale confirmar com um advogado se isso chega a dado sensível.

---

## 10. Convenções do modelo

- Chaves primárias: `id BIGINT GENERATED ALWAYS AS IDENTITY`. Nunca reutilizadas.
- Nomes de tabelas e colunas em português, no singular (`usuario`, `vinculo`), como no `001_init.sql`.
- Instantes: `TIMESTAMPTZ`, preenchidos pelo banco com `now()`. Exceção: a data de conclusão, que é `DATE` calculado no servidor (ADR-14).
- Restrições e índices com prefixo: `uq_` (único), `ck_` (check), `ix_` (índice), `trg_` (trigger).
- Exclusão: cascata de chave estrangeira para dados que pertencem a outro dado. Nunca exclusão lógica (ADR-7).
- Toda entrada de texto é validada no zod antes de chegar ao banco. O banco também checa o que puder (seção 4).

---

## 11. Decisões a registrar

As propostas abaixo mudam o modelo. Pelo processo do roadmap, cada uma vira ADR em `architecturem.md` antes do código.

| Proposta | Rascunho de ADR |
|---|---|
| Tipo da conta imutável e tipos de vínculo e conclusão validados no banco | **Aprovado e aplicado no 001.** ADR-16: validar o tipo dos usuários com triggers, além do zod. Motivo: regras de tipo não podem depender só do código. |
| Restrição de ordem adiável | **Aprovado e aplicado no 001.** ADR-17: `uq_exercicio_ordem` adiável, para permitir reordenar em transação. |
| Consulta de vínculo só com códigos ativos | Sem ADR: é correção de comportamento, já previsto em UC05. Entra como teste. |
| Marcações de exercício sem chave estrangeira, validadas por nome e posição | **Aprovado e aplicado no 002.** ADR-21: a cascata apagaria o progresso a cada salvamento da semana (ADR-18). |
| Particionar `conclusao` por ano | Adiado. Só entra se o uso ultrapassar 60% do limite gratuito. |

---

## 12. Histórico de revisões

| Data | O que mudou |
|---|---|
| 2026-12-20 | Versão inicial: modelos conceitual, lógico e físico; achados A1 a A7; proposta de correção não aplicada. |
| 2026-12-20 | v2: revisão cruzada com os demais documentos. Correções: zod de exercício ainda não existe (fase 4); treino apagado por UC07/UC13 (não ADR-9); checagem de uso mensal (não semestral). |
| 2026-12-21 | Decisões: ADR-16 aprovado e aplicado no 001 (A1, A2); A4 não aplicada, pois o ADR-17 não foi aprovado; A5 e A6 aplicadas no 001 |
| 2026-12-22 | ADR-17 aprovado: A4 aplicada no 001 (`uq_exercicio_ordem` DEFERRABLE INITIALLY DEFERRED) |
| 2026-12-23 | v3: tabela `progresso_exercicio` (002, UC19) nos modelos lógico e físico; ADR-21; estado dos achados atualizado (A1, A2, A4, A5 e A6 aplicados; A3 coberto por teste) |
