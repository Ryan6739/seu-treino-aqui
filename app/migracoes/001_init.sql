-- Esquema inicial (PostgreSQL)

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
  repeticoes     TEXT NOT NULL,
  carga_kg       NUMERIC(6,2),
  descanso_seg   INT,
  observacao     TEXT,
  -- A4 / ADR-17: adiável, para permitir reordenar exercícios em transação
  CONSTRAINT uq_exercicio_ordem UNIQUE (vinculo_id, dia_semana, ordem) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE conclusao (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  aluno_id     BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  data         DATE NOT NULL,
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (aluno_id, data)
);

CREATE TABLE sessao (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id   BIGINT NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  token_hash   TEXT NOT NULL UNIQUE,
  expira_em    TIMESTAMPTZ NOT NULL
);

CREATE TABLE tentativa_login (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chave        TEXT NOT NULL,
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_tentativa_chave ON tentativa_login (chave, criado_em);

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
