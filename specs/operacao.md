# Operação — rotina do Ritmo em produção (fase 9)

> Para quem mantém o site no ar depois do deploy (`deploy.md`). Base: `architecturem.md`, seções 11 e 12, e ADR-20.
> Rotina: **backup todo dia (automático)**, **checagem e restauração uma vez por mês (à mão, ~30 min)**, **incidentes quando houver**.

---

## 1. Backup diário no Cloudflare R2 (configurar uma vez)

O Coolify faz o `pg_dump` sozinho, todo dia, e envia para o R2. Nada roda por cron na VM.

### 1.1 Cloudflare (painel da Cloudflare)
1. *R2 Object Storage* → **Create bucket** → nome `ritmo-backups`, localização automática. O bucket é privado por padrão: **não** ative acesso público nem domínio público.
2. *R2* → *Manage R2 API Tokens* → **Create API token**:
   - Permissão: **Object Read & Write**, aplicada **só ao bucket `ritmo-backups`**.
   - Guarde o **Access Key ID**, o **Secret Access Key** e o **endpoint** (`https://<ID-DA-CONTA>.r2.cloudflarestorage.com`). O segredo só aparece uma vez.

### 1.2 Coolify
1. *Storages* (ou *S3 Storages*) → **Add**: endpoint do R2, região `auto`, bucket `ritmo-backups`, as duas chaves. Use **Validate** para testar a conexão.
2. Banco PostgreSQL → *Backups* → **Scheduled backup**:
   - Frequência: **03:00 de São Paulo** (horário de pouco uso). O Coolify usa o fuso definido em *Settings* (o padrão é UTC): em UTC, `0 6 * * *`; se você mudar o fuso para `America/Sao_Paulo`, `0 3 * * *`.
   - Destino: **S3 storage** = o R2 do passo anterior.
   - Retenção: **14** cópias no S3 (equivale a 14 dias); na VM, guarde só as 2 últimas para não encher o disco.
3. Clique em **Backup now** e confira que o arquivo aparece no bucket.

### 1.3 Backup manual antes de mexer
Antes de atualizar o Coolify, o Ubuntu ou o PostgreSQL: Banco → *Backups* → **Backup now**, e só continue depois de ver o arquivo no R2.

> Custo: 10 GB e as operações de um backup por dia cabem no plano gratuito do R2. Banco de ~10.000 alunos fica na casa de dezenas de MB por cópia (`data-modeling.md`, seção 8).

---

## 2. Teste de restauração (mensal)

Um backup só vale se volta. Uma vez por mês, no seu computador (precisa do Docker):

1. Painel da Cloudflare → bucket `ritmo-backups` → baixe o **arquivo mais recente**.
2. Na pasta do projeto:
   ```bash
   bash infra/testar-restauracao.sh ~/Downloads/NOME-DO-ARQUIVO
   ```
   O script sobe um PostgreSQL 16 **descartável**, restaura, confere as 9 tabelas, as migrações 001 e 002 registradas, os triggers (A1, A2), a ordem adiável (A4) e o índice de código ativo, e mostra as quantidades. No fim, o container é apagado.
3. Resultado esperado: `RESULTADO: restauração ok`. Compare as quantidades com o que você espera da produção.
4. **Apague o arquivo baixado** depois (ele tem dados pessoais e hashes de senha).
5. Anote no registro (seção 6). Se falhar, abra um incidente (seção 5).

Nunca restaure em cima do banco de produção para testar.

---

## 3. Checagem mensal (~20 min)

Na VM (o script só lê, não muda nada; algumas linhas usam `sudo` para consultar o Docker):
```bash
ssh SEU_USUARIO@20.115.60.80
bash checagem-mensal.sh          # copie de infra/checagem-mensal.sh na primeira vez (scp)
```

| O quê | Onde | Ok quando |
|---|---|---|
| Disco | saída do script | abaixo de 80%. Acima: `sudo docker image prune -a` (imagens antigas de deploy) ou aumentar o disco no Azure |
| Reinício pendente | saída do script | sem "pede reinício". Se pedir: backup manual e `sudo reboot` em horário de pouco uso |
| Atualizações automáticas | saída do script | último registro com menos de 2 dias |
| Containers | saída do script | todos `Up`, nenhum `unhealthy` |
| Versão do PostgreSQL | saída do script | 16.x com a correção mais recente (atualizar a imagem do banco no Coolify, com backup antes) |
| Versão do Coolify | painel do Coolify | sem aviso de atualização pendente; atualizar com backup antes |
| Custo da VM | Azure → *Gerenciamento de Custos* | dentro do orçamento; nenhum alerta disparado |
| Backups | Cloudflare → bucket | 14 arquivos, o mais recente com a data de hoje ou ontem |
| HTTPS | navegador, cadeado do site | certificado válido (o Coolify renova sozinho) |
| Erros | Coolify → aplicação → *Logs* | poucas linhas `"nivel":"erro"`; investigar se alguma se repete |
| Fumaça | `FUMACA_URL=https://seudominio.com.br npm run test:fumaca` | passa |

---

## 4. Dependências e vulnerabilidades

Automático, pelo GitHub:
- **Dependabot** (`.github/dependabot.yml`) abre pull requests **uma vez por mês**: pacotes npm (correções e versões menores juntas; versões maiores separadas), imagem Docker do Node e actions do GitHub.
- **Auditoria** (`npm audit`, job "Vulnerabilidades" do CI): roda em todo push e pull request e **toda segunda às 9h**, mesmo sem commits. Falha com vulnerabilidade alta ou crítica nas dependências de produção.

À mão, na checagem mensal:
1. Abra os pull requests do Dependabot. Se o CI passou, faça o merge (o Coolify publica). Versão maior (ex.: Next 17): leia as notas de mudança antes e teste localmente.
2. Se a auditoria semanal falhou: rode `npm audit` na pasta `app`, atualize o pacote indicado (`npm update NOME` ou a versão sugerida), rode os testes e abra um pull request. Se não houver correção ainda, registre em `incidentes.md` e acompanhe.
3. Uma vez por ano: Node LTS novo (troque `node:24-alpine` no `Dockerfile` e a versão no `ci.yml`).

---

## 5. Incidentes

Qualquer coisa que tirou o site do ar, perdeu ou expôs dados, ou exigiu correção às pressas: registre em [incidentes.md](incidentes.md), mesmo que pequena. O formato está no próprio arquivo.

Primeiros passos quando o site cair:
1. `https://seudominio.com.br/api/saude`: `503` = banco fora; sem resposta = site ou VM fora.
2. Coolify → aplicação e banco: status e logs.
3. Azure → VM: ligada? disco cheio? (`deploy.md`, "Se algo der errado").
4. Dados perdidos: **primeiro** faça um backup do estado atual; depois restaure o arquivo mais recente do R2 no banco do Coolify (pela importação de backup do próprio Coolify, se a versão instalada tiver, ou com `pg_restore --clean --no-owner` dentro do container do banco). Teste o passo a passo no teste de restauração mensal, para não aprender na hora do problema.

---

## 6. Registro das checagens

| Data | Checagem mensal | Restauração | Observações |
|---|---|---|---|
| — | — | — | Primeira checagem: um mês depois do deploy |
