#!/usr/bin/env bash
# Teste de restauração mensal (roadmap, fase 9). Nunca toca o banco de produção:
# sobe um PostgreSQL 16 descartável no Docker, restaura o backup e confere se o esquema e os dados voltaram.
#
# Uso (no seu computador, com Docker):
#   bash infra/testar-restauracao.sh caminho/do/backup
# Aceita o formato do Coolify (pg_dump --format=custom) e também .sql ou .sql.gz.
set -euo pipefail

ARQUIVO="${1:-}"
if [ -z "$ARQUIVO" ] || [ ! -f "$ARQUIVO" ]; then
  echo "Uso: bash $0 caminho/do/backup" >&2
  exit 1
fi
command -v docker >/dev/null || { echo "Precisa do Docker instalado e ligado." >&2; exit 1; }

NOME="ritmo-restauracao-$$"
PASTA="$(cd "$(dirname "$ARQUIVO")" && pwd)"
BASE="$(basename "$ARQUIVO")"
trap 'docker rm -f "$NOME" >/dev/null 2>&1 || true' EXIT

echo "== Subindo PostgreSQL 16 descartável"
docker run -d --name "$NOME" -e POSTGRES_PASSWORD=restauracao -e POSTGRES_DB=restauracao \
  -v "$PASTA:/backup:ro" postgres:16-alpine >/dev/null
for _ in $(seq 1 30); do
  docker exec "$NOME" pg_isready -U postgres -d restauracao >/dev/null 2>&1 && break
  sleep 1
done

sql() { docker exec "$NOME" psql -U postgres -d restauracao -v ON_ERROR_STOP=1 -tAc "$1"; }

echo "== Restaurando $BASE"
INICIO=$(date +%s)
if docker exec "$NOME" pg_restore --list "/backup/$BASE" >/dev/null 2>&1; then
  docker exec "$NOME" pg_restore -U postgres -d restauracao --no-owner --no-acl --exit-on-error "/backup/$BASE"
elif [[ "$BASE" == *.gz ]]; then
  docker exec "$NOME" sh -c "gunzip -c '/backup/$BASE' | psql -U postgres -d restauracao -v ON_ERROR_STOP=1 -q"
else
  docker exec "$NOME" psql -U postgres -d restauracao -v ON_ERROR_STOP=1 -q -f "/backup/$BASE"
fi
echo "Restaurado em $(( $(date +%s) - INICIO )) s"

echo "== Conferindo"
FALHAS=0
confere() { # descrição, consulta, valor esperado
  local obtido; obtido="$(sql "$2")"
  if [ "$obtido" = "$3" ]; then echo "  ok    $1"; else echo "  FALHA $1 (esperado '$3', veio '$obtido')"; FALHAS=$((FALHAS + 1)); fi
}
for t in usuario codigo_convite vinculo exercicio conclusao sessao tentativa_login progresso_exercicio migracao; do
  confere "tabela $t" "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name='$t'" 1
done
confere "migração 001 registrada" "SELECT count(*) FROM migracao WHERE nome LIKE '001%'" 1
confere "migração 002 registrada" "SELECT count(*) FROM migracao WHERE nome LIKE '002%'" 1
confere "triggers de tipo e imutabilidade (A1, A2)" \
  "SELECT count(*) FROM pg_trigger WHERE tgname IN ('trg_vinculo_tipo','trg_conclusao_tipo','trg_usuario_tipo')" 3
confere "ordem dos exercícios adiável (A4)" \
  "SELECT condeferrable::text FROM pg_constraint WHERE conname='uq_exercicio_ordem'" true
confere "um código ativo por personal" \
  "SELECT count(*) FROM pg_indexes WHERE indexname='uq_codigo_ativo'" 1

echo "== Quantidades (compare com a produção no dia do backup)"
for t in usuario vinculo exercicio conclusao codigo_convite; do
  printf "  %-15s %s\n" "$t" "$(sql "SELECT count(*) FROM $t")"
done
printf "  %-15s %s\n" "conclusão mais recente" "$(sql "SELECT coalesce(max(data)::text, '-') FROM conclusao")"

if [ "$FALHAS" -gt 0 ]; then
  echo "RESULTADO: $FALHAS conferência(s) falharam. Registre em specs/incidentes.md." >&2
  exit 1
fi
echo "RESULTADO: restauração ok. Anote a data em specs/operacao.md (registro das checagens)."
