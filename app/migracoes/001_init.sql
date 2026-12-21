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
  UNIQUE (vinculo_id, dia_semana, ordem)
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
