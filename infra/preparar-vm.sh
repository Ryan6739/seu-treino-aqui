#!/usr/bin/env bash
# Prepara a VM Ubuntu do Azure antes do Coolify (roadmap, fase 8):
#   1. atualizações de segurança automáticas (unattended-upgrades);
#   2. SSH só por chave, sem login de root;
#   3. 2 GB de swap, se a VM não tiver (o build do Next usa bastante memória).
# Rodar na VM, com o usuário administrador:  sudo bash preparar-vm.sh
# Pode rodar de novo sem problema.
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Rode com sudo: sudo bash $0" >&2
  exit 1
fi

ADMIN="${SUDO_USER:-}"
if [ -z "$ADMIN" ] || [ "$ADMIN" = "root" ]; then
  echo "Rode com sudo a partir do seu usuário administrador (não como root direto)." >&2
  exit 1
fi

echo "== 1/3 Atualizações de segurança automáticas"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get upgrade -y -q
apt-get install -y -q unattended-upgrades
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'CONF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
CONF
systemctl enable --now unattended-upgrades

echo "== 2/3 SSH só por chave"
# Trava de segurança: sem chave cadastrada, desligar a senha trancaria você para fora da VM
CHAVES="/home/$ADMIN/.ssh/authorized_keys"
if [ ! -s "$CHAVES" ]; then
  echo "ERRO: $CHAVES está vazio ou não existe. Cadastre sua chave SSH antes (ver specs/deploy.md, passo 2)." >&2
  echo "Nada foi alterado no SSH." >&2
  exit 1
fi
# O SSH usa o PRIMEIRO valor que encontra. O Azure costuma criar 50-cloud-init.conf com
# PasswordAuthentication yes; um arquivo 00-* é lido antes e vence.
cat > /etc/ssh/sshd_config.d/00-ritmo.conf <<'CONF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
PubkeyAuthentication yes
CONF
sshd -t  # confere a configuração antes de aplicar; se falhar, o script para aqui
systemctl reload ssh 2>/dev/null || systemctl reload sshd
echo "SSH: login por senha desligado. Antes de fechar esta sessão, abra OUTRA janela e confirme que entra com a chave."

echo "== 3/3 Swap"
if swapon --show | grep -q .; then
  echo "A VM já tem swap; nada a fazer."
else
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo "Swap de 2 GB criado."
fi

echo
echo "Pronto. Próximo passo: instalar o Coolify (specs/deploy.md, passo 4)."
