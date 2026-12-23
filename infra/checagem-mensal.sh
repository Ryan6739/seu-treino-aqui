#!/usr/bin/env bash
# Checagem mensal da VM (roadmap, fase 9). Só lê, não muda nada.
# Rodar na VM:  bash checagem-mensal.sh
# Copie a saída para o registro de checagens em specs/operacao.md.
set -uo pipefail

alerta() { echo "  ATENÇÃO: $1"; }
echo "Checagem mensal — $(date '+%d/%m/%Y %H:%M')"

echo "== Sistema"
echo "  Ubuntu:      $(lsb_release -ds 2>/dev/null || grep PRETTY_NAME /etc/os-release | cut -d= -f2)"
echo "  Ligada há:   $(uptime -p)"
[ -f /var/run/reboot-required ] && alerta "atualização pede reinício (sudo reboot, em horário de pouco uso)"
ULTIMA=$(ls -t /var/log/unattended-upgrades/unattended-upgrades.log* 2>/dev/null | head -1)
if [ -n "$ULTIMA" ]; then
  echo "  Atualizações automáticas: último registro em $(date -r "$ULTIMA" '+%d/%m/%Y')"
else
  alerta "sem registro de atualizações automáticas (rodou o infra/preparar-vm.sh?)"
fi

echo "== Disco"
USO=$(df --output=pcent / | tail -1 | tr -dc '0-9')
df -h / | tail -1 | awk '{print "  Disco /:     "$3" usados de "$2" ("$5")"}'
[ "$USO" -ge 80 ] && alerta "disco acima de 80%: limpe imagens antigas (docker image prune) ou aumente o disco"
if command -v docker >/dev/null; then
  echo "  Docker:"
  sudo docker system df 2>/dev/null | sed 's/^/    /'
fi

echo "== Memória"
free -h | awk '/Mem:/{print "  RAM:         "$3" usados de "$2} /Swap:/{print "  Swap:        "$3" usados de "$2}'

echo "== Containers"
if command -v docker >/dev/null; then
  sudo docker ps --format '  {{.Names}}  {{.Image}}  {{.Status}}' 2>/dev/null
  sudo docker ps --format '{{.Status}}' 2>/dev/null | grep -qi unhealthy && alerta "há container unhealthy"
  PG=$(sudo docker ps --format '{{.Names}} {{.Image}}' 2>/dev/null | awk '/postgres/{print $1; exit}')
  if [ -n "$PG" ]; then
    echo "  PostgreSQL:  $(sudo docker exec "$PG" psql -U postgres -tAc 'SHOW server_version' 2>/dev/null || echo 'não consegui consultar')"
    echo "  Tamanho do banco: $(sudo docker exec "$PG" psql -U postgres -d personal_trainer -tAc "SELECT pg_size_pretty(pg_database_size('personal_trainer'))" 2>/dev/null || echo '?')"
  fi
else
  alerta "Docker não encontrado"
fi

echo
echo "Fora da VM (fazer à mão): custo no Azure, versão do Coolify no painel, 14 backups no Cloudflare R2,"
echo "pull requests do Dependabot e o resultado da auditoria semanal no GitHub Actions. Ver specs/operacao.md."
