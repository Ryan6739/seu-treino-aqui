-- UC19: exercícios marcados como feitos pelo aluno no dia (progresso, não conclusão).
-- Não há chave estrangeira para exercicio: se o personal mudar o exercício, a marcação é
-- validada na leitura (nome e posição devem bater). Assim o esquema não apaga marcações sozinho
-- quando o personal salva a semana inteira (ADR-18).
CREATE TABLE progresso_exercicio (
  aluno_id     BIGINT   NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  data         DATE     NOT NULL,
  dia_semana   SMALLINT NOT NULL CHECK (dia_semana BETWEEN 1 AND 7),
  ordem        INT      NOT NULL CHECK (ordem >= 1),
  nome         TEXT     NOT NULL,
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (aluno_id, data, dia_semana, ordem)
);
