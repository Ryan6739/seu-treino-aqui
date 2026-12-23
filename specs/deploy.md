# Deploy — passo a passo (fase 8)

> Para quem vai publicar o Ritmo na VM do Azure com Coolify. Base: `architecturem.md`, seção 10 (ADR-19).
> Cada passo diz **onde** fazer (portal do Azure, terminal, Coolify, GoDaddy, GitHub) e **como conferir** que deu certo.
> Troque `seudominio.com.br` pelo domínio comprado na GoDaddy. IP da VM: `20.115.60.80`.

O que já está pronto no código:
- `app/Dockerfile`: imagem de produção (Node 24, só dependências de produção, usuário sem root, migrações ao subir, checagem de saúde).
- `app/src/app/api/saude`: responde `{"ok":true}` quando o site e o banco estão de pé (`503` se o banco cair).
- `.github/workflows/ci.yml`: a cada push e pull request roda typecheck, testes de unidade, integração (PostgreSQL 16), ponta a ponta (Playwright) e constrói a imagem Docker.
- `infra/preparar-vm.sh`: atualizações automáticas, SSH só por chave e swap.
- `npm run test:fumaca`: teste de fumaça contra o domínio (cria uma conta descartável e a exclui no fim).

---

## 1. Azure: IP estático, portas e orçamento (portal do Azure)

1. **IP estático.** Recursos → o IP público da VM → *Configuração* → Atribuição: **Estática** → Salvar.
   Conferir: o IP continua `20.115.60.80` (se mudar, use o novo em todos os passos).
2. **Grupo de segurança de rede** da VM (*Rede* → *Regras de porta de entrada*). Descubra seu IP em https://ifconfig.me.

   | Porta | Origem | Para quê |
   |---|---|---|
   | 22 | **só o seu IP** | SSH |
   | 8000 | **só o seu IP** | painel do Coolify |
   | 80, 443 | Qualquer | o site (HTTP vira HTTPS) |
   | 5432 | — | **não criar regra** (banco nunca exposto) |

   Apague regras antigas que abram 22 para "Qualquer".
3. **Alerta de orçamento.** *Gerenciamento de Custos* → *Orçamentos* → Adicionar: valor mensal esperado da VM, alertas em 80% e 100% para o seu e-mail.

> Se o seu IP de casa mudar, o SSH e o painel param de responder: atualize a origem das regras 22 e 8000.

## 2. Chave SSH (no seu computador)

```bash
ssh-keygen -t ed25519 -C "admin-ritmo"     # Enter para o caminho padrão; use uma frase-senha
cat ~/.ssh/id_ed25519.pub                  # copie esta linha (a chave PÚBLICA)
```

No portal: VM → *Ajuda* → *Redefinir senha* → modo **Adicionar chave pública SSH** → seu usuário administrador + a linha copiada.

Conferir: `ssh SEU_USUARIO@20.115.60.80` entra sem pedir a senha da VM.

## 3. Preparar a VM (terminal, via SSH)

```bash
scp infra/preparar-vm.sh SEU_USUARIO@20.115.60.80:~
ssh SEU_USUARIO@20.115.60.80
sudo bash preparar-vm.sh
```

O script se recusa a desligar o login por senha se a sua chave não estiver cadastrada.
**Antes de fechar a sessão**, abra outra janela e confirme que `ssh SEU_USUARIO@20.115.60.80` ainda entra.

## 4. Instalar o Coolify (na VM)

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | sudo bash
```

Abra `http://20.115.60.80:8000` (só funciona do seu IP) e crie a conta de administrador com **senha forte** e, se o Coolify oferecer, **autenticação em dois fatores**.

## 5. Banco PostgreSQL 16 (Coolify)

*Projects* → novo projeto "Ritmo" → *Add resource* → **PostgreSQL 16**.
- Nome do banco: `personal_trainer`; senha: a gerada pelo Coolify.
- **Não** marque *Make it publicly available*.
- Inicie o banco e copie a **URL interna** (algo como `postgres://postgres:SENHA@NOME-INTERNO:5432/personal_trainer`).

## 6. Aplicação (Coolify)

No mesmo projeto → *Add resource* → aplicação a partir do GitHub (`Ryan6739/seu-treino-aqui`; se o repositório for privado, conecte pelo *GitHub App* do Coolify).
- Branch: `main` · Build pack: **Dockerfile** · Base directory: **`/app`** · Porta: **3000**
- Health check: caminho **`/api/saude`**
- Variáveis de ambiente (marque `DATABASE_URL` como segredo):
  - `DATABASE_URL` = URL interna do passo 5, com `?sslmode=disable` no fim (a conexão não sai da rede interna do Docker)
  - `NODE_ENV` = `production`
  - `TZ` = `America/Sao_Paulo`

## 7. Domínio e HTTPS (GoDaddy + Coolify)

1. GoDaddy → *DNS* do domínio: registros **A** `@` → `20.115.60.80` e `www` → `20.115.60.80` (apague outros registros A/CNAME de `@` e `www`, como o "Parked").
   Conferir: `nslookup seudominio.com.br` responde `20.115.60.80` (pode levar de minutos a algumas horas).
2. Coolify → aplicação → *Domains*: `https://seudominio.com.br,https://www.seudominio.com.br`. O Coolify emite o certificado (Let's Encrypt) e redireciona HTTP para HTTPS.

## 8. Publicar só com os testes passando (GitHub + Coolify)

**Recomendado — o painel do Coolify continua fechado:**
1. Coolify → aplicação → *Automatic deployment* **ligado** (publica a cada mudança na `main`).
2. GitHub → *Settings* → *Branches* (ou *Rules*) → regra para `main`: **exigir pull request** e **exigir que o check "Testes (unidade, integração e ponta a ponta)" e "Imagem Docker" passem**; bloquear push direto.
   Assim, nada chega à `main` (e ao site) sem passar pelo CI, que é o processo do roadmap (branch por caso de uso + PR).

> Em repositório **privado** no plano gratuito do GitHub, regras de branch podem não estar disponíveis. Nesse caso, use a alternativa abaixo.

**Alternativa — o GitHub chama o Coolify depois dos testes:** exige o painel do Coolify acessível pela internet por HTTPS (ex.: `painel.seudominio.com.br`, em *Settings* do Coolify), com senha forte e dois fatores.
1. Coolify → *Keys & Tokens* → token de API com permissão de deploy; aplicação → *Webhooks* → copie a **Deploy Webhook URL**; desligue o *Automatic deployment*.
2. GitHub → *Settings* → *Secrets and variables* → *Actions*: `COOLIFY_WEBHOOK` (a URL) e `COOLIFY_TOKEN` (o token).
O job "Publicar no Coolify" do `ci.yml` passa a chamar o webhook só quando testes e imagem passam na `main`.

## 9. Primeiro deploy e teste de fumaça

1. Coolify → aplicação → **Deploy**. Nos logs, deve aparecer `Migrações em dia.` e o servidor subindo; o status fica *Healthy*.
2. `https://seudominio.com.br/api/saude` responde `{"ok":true}`.
3. No seu computador, na pasta `app`:
   ```bash
   FUMACA_URL=https://seudominio.com.br npm run test:fumaca          # Git Bash
   ```
   ```powershell
   $env:FUMACA_URL="https://seudominio.com.br"; npm run test:fumaca  # PowerShell
   ```
   Confere saúde, HTTPS, redirecionamento de HTTP, cabeçalhos de segurança, cookie seguro e o fluxo cadastro → sair → entrar. A conta de teste é excluída no fim.

Pronto quando os três passos acima passam (definição de pronto da fase 8).

## Se algo der errado

| Sintoma | Onde olhar |
|---|---|
| Build falha no Coolify | Logs do deploy. O mesmo build roda no job "Imagem Docker" do GitHub; se lá passa e aqui não, falta memória (confira o swap do passo 3) |
| Status *Unhealthy* | `DATABASE_URL` errada ou banco parado: `/api/saude` dá `503`; os logs da aplicação têm uma linha `"evento":"saude"` com o código do erro |
| Certificado não sai | DNS ainda não aponta para a VM (`nslookup`) ou portas 80/443 fechadas no grupo de segurança |
| SSH parou de responder | Seu IP mudou: atualize a regra da porta 22 no Azure |
| Tela de erro para todos | Logs da aplicação (linhas JSON com `"nivel":"erro"`). Nunca aparecem senha, token ou dados do banco |

Backup, teste de restauração e rotina mensal: [operacao.md](operacao.md). Arquitetura do backup: `architecturem.md`, seção 11 e ADR-20.
