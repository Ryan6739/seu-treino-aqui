# Casos de Uso — App Personal Trainer & Alunos

## 1. Visão geral

Aplicação web simples que conecta **personal trainers** aos seus **alunos**.
O personal monta o treino de cada aluno por **dia da semana**, e o aluno acessa o treino do dia,
marcando quando concluiu.

### Atores

| Ator         | Descrição                                                                 |
|--------------|---------------------------------------------------------------------------|
| **Visitante** | Pessoa sem login. Pode se cadastrar ou entrar.                           |
| **Personal** | Cria e gerencia treinos dos seus alunos. Possui um código de convite.     |
| **Aluno**    | Vincula-se a um personal por código e consulta/conclui seus treinos.      |

### Decisões de escopo

- Login simples: **nome de usuário + senha + tipo de conta (personal ou aluno)**.
- O tipo de conta é escolhido no cadastro e **não pode ser alterado** depois.
- Um aluno tem **no máximo um personal** por vez.
- Um personal pode ter **vários alunos**.
- O treino é organizado **por dia da semana** (Segunda a Domingo) e **se repete toda semana**.
- Cada exercício tem: **nome, séries, repetições, carga (kg), descanso (segundos) e observação**.
- Dias sem exercícios são exibidos como **"Descanso"**.
- Códigos de convite **não expiram**; o personal só troca o código quando quiser.
- Datas e "dia de hoje" seguem o fuso de **São Paulo** (America/Sao_Paulo).
- O usuário pode **excluir a própria conta** (UC14); a exclusão é definitiva.
- O aluno pode **marcar os exercícios feitos** no dia de hoje (UC19). Marcar não conclui o dia: a conclusão continua sendo UC12.
- O personal pode **copiar um dia** para outros dias e **copiar a semana** de outro aluno seu (UC17 e UC18). Nada é gravado até salvar o treino.

---

## 2. Casos de uso — Acesso

### UC01 — Cadastrar conta
- **Ator:** Visitante
- **Fluxo principal:**
  1. Visitante acessa a tela de cadastro.
  2. Informa nome de usuário, senha, confirmação de senha e tipo (Personal ou Aluno).
  3. Sistema valida os dados e cria a conta.
  4. Se for **Personal**, o sistema gera automaticamente um **código de convite** único.
  5. Usuário é redirecionado para sua área inicial já logado.
- **Fluxos alternativos:**
  - Nome de usuário já existe → exibe erro "Usuário já cadastrado".
  - Senhas não conferem → exibe erro.
- **Regras:**
  - Nome de usuário de 3 a 30 caracteres: letras, números, ponto ou underline (sem espaços).
  - Nome de usuário único, sem diferenciar maiúsculas de minúsculas (`Ana` e `ana` são o mesmo usuário).
  - Senha com no mínimo 8 caracteres, armazenada com hash.

### UC02 — Fazer login
- **Ator:** Visitante
- **Fluxo principal:**
  1. Informa nome de usuário e senha.
  2. Sistema valida as credenciais.
  3. Redireciona para a área do **Personal** ou do **Aluno**, conforme o tipo da conta.
- **Fluxo alternativo:** credenciais inválidas → mensagem genérica "Usuário ou senha incorretos".

### UC03 — Sair (logout)
- **Ator:** Personal, Aluno
- **Fluxo:** usuário clica em "Sair", sessão é encerrada e volta para a tela de login.

---

## 3. Casos de uso — Personal

### UC04 — Ver e compartilhar código de convite
- **Ator:** Personal
- **Fluxo principal:**
  1. Personal acessa a área "Meu código".
  2. Sistema exibe o código (ex.: `K7QM-4XB9`, 8 caracteres) com botão **Copiar**.
  3. Personal envia o código ao aluno por fora do app (WhatsApp, etc.).

### UC05 — Gerar novo código de convite
- **Ator:** Personal
- **Fluxo principal:**
  1. Na área "Meu código", personal clica em "Gerar novo código".
  2. Sistema pede confirmação.
  3. Sistema gera um novo código; o anterior **deixa de funcionar**.
- **Regra:** alunos já vinculados **continuam vinculados**.

### UC06 — Listar alunos
- **Ator:** Personal
- **Fluxo principal:**
  1. Personal acessa "Meus alunos".
  2. Sistema lista os alunos vinculados com: nome de usuário e quantos treinos concluiu **na semana atual**
     (ex.: "3 de 4 dias").
  3. Personal clica em um aluno para montar/editar o treino (UC08).
- **Fluxo alternativo:** sem alunos → mensagem orientando a compartilhar o código.

### UC07 — Desvincular aluno
- **Ator:** Personal
- **Fluxo principal:**
  1. Na lista de alunos, personal clica em "Desvincular".
  2. Sistema pede confirmação.
  3. Vínculo é removido; o aluno perde acesso aos treinos e volta para a tela de vincular.
- **Regra:** os treinos e o histórico de conclusões daquele aluno são apagados junto com o vínculo.

### UC08 — Montar treino semanal do aluno
- **Ator:** Personal
- **Pré-condição:** aluno vinculado ao personal.
- **Fluxo principal:**
  1. Personal abre o aluno e vê os 7 dias da semana.
  2. Seleciona um dia (ex.: Segunda).
  3. Adiciona exercícios informando: nome, séries, repetições, carga (kg), descanso (s) e observação.
  4. Pode **editar**, **remover** e **reordenar** exercícios do dia.
  5. Salva o treino.
- **Regras:**
  - Nome, séries e repetições são obrigatórios; carga, descanso e observação são opcionais.
  - Repetições aceitam texto curto (ex.: `12`, `10-12`, `até a falha`).

### UC09 — Ver histórico de conclusão do aluno
- **Ator:** Personal
- **Fluxo principal:**
  1. Dentro do aluno, personal vê quais dias da semana atual foram marcados como concluídos.
  2. Pode ver as semanas anteriores (lista simples por data).

### UC17 — Copiar o treino de um dia para outros dias
- **Ator:** Personal
- **Pré-condição:** aluno vinculado ao personal; o dia de origem tem pelo menos um exercício.
- **Fluxo principal:**
  1. No treino do aluno (UC08), personal abre o dia de origem e escolhe "Copiar dia".
  2. Marca um ou mais dias de destino.
  3. Os exercícios dos dias de destino são **substituídos** pelos do dia de origem, na mesma ordem.
  4. A cópia entra no rascunho, como qualquer outra alteração, e só vale depois de "Salvar treino".
- **Regras:**
  - Dia de origem sem exercícios não pode ser copiado.
  - Se algum destino já tinha exercícios, o sistema avisa que eles serão substituídos.
  - Pode desfazer na hora ("Desfazer") ou descartar o rascunho inteiro.

### UC18 — Copiar a semana de outro aluno
- **Ator:** Personal
- **Pré-condição:** o personal tem outro aluno vinculado com treino montado.
- **Fluxo principal:**
  1. No treino do aluno de destino (UC08), personal escolhe "Copiar semana de outro aluno".
  2. Escolhe o aluno de origem entre os **seus** alunos que têm treino.
  3. A semana inteira do aluno de destino é **substituída** pela do aluno de origem, no rascunho.
  4. Personal ajusta o que quiser e salva com "Salvar treino".
- **Regras:**
  - Só alunos vinculados ao mesmo personal aparecem como origem (o servidor confere o dono, como em UC08).
  - O treino do aluno de origem não muda; conclusões e histórico nunca são copiados.
  - Se o aluno de destino já tinha exercícios, o sistema pede confirmação antes de substituir.

---

## 4. Casos de uso — Aluno

### UC10 — Vincular-se a um personal
- **Ator:** Aluno
- **Pré-condição:** aluno sem personal vinculado.
- **Fluxo principal:**
  1. Ao entrar, aluno sem vínculo vê a tela "Vincular personal".
  2. Digita o código recebido.
  3. Sistema valida e mostra o nome de usuário do personal para confirmação (não existe campo de nome).
  4. Aluno confirma e o vínculo é criado.
- **Fluxos alternativos:**
  - Código inválido → "Código não encontrado".
  - Aluno já vinculado → opção de vincular fica oculta (precisa desvincular antes, UC13).

### UC11 — Ver treino da semana / do dia
- **Ator:** Aluno
- **Pré-condição:** aluno vinculado.
- **Fluxo principal:**
  1. Ao entrar, o sistema abre direto o **treino de hoje**.
  2. Aluno vê a lista de exercícios com séries, repetições, carga, descanso e observações.
  3. Pode navegar pelos outros dias da semana (abas Seg, Ter, Qua…).
- **Fluxos alternativos:**
  - Dia sem exercícios → mostra "Dia de descanso".
  - Personal ainda não montou nada → "Seu personal ainda não montou seu treino".

### UC12 — Marcar treino como concluído
- **Ator:** Aluno
- **Fluxo principal:**
  1. No treino do dia, aluno clica em "Concluir treino".
  2. Sistema registra a conclusão com a data.
  3. O dia aparece marcado como ✔ na semana.
- **Regras:**
  - Só é possível concluir o treino do **dia atual** (não marca dias passados/futuros).
  - Aluno pode **desfazer** a conclusão no mesmo dia.
  - A marcação é por data: na semana seguinte o dia volta a aparecer como pendente.

### UC19 — Marcar exercícios feitos durante o treino
- **Ator:** Aluno
- **Pré-condição:** aluno vinculado; o dia aberto é o de hoje e tem exercícios.
- **Fluxo principal:**
  1. Na lista do treino de hoje, aluno marca cada exercício que já fez ("Feito").
  2. A tela mostra o progresso do dia: "3 de 5 exercícios feitos".
  3. Aluno pode desmarcar um exercício (ex.: marcou sem querer).
  4. Ao sair da tela e voltar, as marcações continuam.
- **Regras:**
  - Só é possível marcar exercícios do **dia atual**, com a data definida pelo servidor (como UC12).
  - Marcar exercícios é só progresso: **não conclui o dia**. A conclusão continua sendo UC12 ("Concluir treino"), e o aluno pode concluir mesmo sem marcar tudo.
  - As marcações são apagadas automaticamente no dia seguinte (são por data).
  - Se o personal alterar um exercício (nome ou posição) enquanto o aluno marca, a marcação daquele exercício deixa de valer: o exercício volta para "não feito". Exercícios que não mudaram mantêm a marcação.
  - Desvincular, ou o personal excluir a conta, apaga as marcações do aluno (mesma regra de UC07, UC13 e UC14).

### UC13 — Desvincular do personal
- **Ator:** Aluno
- **Fluxo principal:**
  1. No perfil, aluno clica em "Desvincular do Personal".
  2. Sistema pede confirmação.
  3. Vínculo, treinos e histórico de conclusões são apagados; aluno volta para a tela de vincular (UC10).

### UC14 — Excluir minha conta
- **Ator:** Personal, Aluno
- **Fluxo principal:**
  1. No perfil, o usuário clica em "Excluir minha conta".
  2. Sistema pede a senha atual e uma confirmação explícita (digitar "EXCLUIR").
  3. Sistema apaga a conta e todos os dados associados.
- **Efeitos:**
  - **Personal:** código de convite, vínculos e treinos dos alunos são apagados; os alunos voltam para a tela de vincular.
  - **Aluno:** vínculo, treinos e conclusões são apagados.
- **Regra:** a exclusão é definitiva (não há recuperação).

---

## 5. Modelo de dados (rascunho)

Resumo. O modelo completo (conceitual, lógico, físico, integridade e volume) está em `data-modeling.md`. O esquema real está em `app/migracoes/` (001 e 002).

```
Usuario       (id, username, senha_hash, tipo[PERSONAL|ALUNO], criado_em)
CodigoConvite (id, personal_id, codigo, ativo, criado_em)
Vinculo       (id, personal_id, aluno_id, criado_em)        -- aluno_id único
Exercicio     (id, vinculo_id, dia_semana[1-7], ordem, nome, series,
               repeticoes, carga_kg?, descanso_seg?, observacao?)
Conclusao     (id, aluno_id, data, criado_em)               -- (aluno_id, data) único
ProgressoExercicio (aluno_id, data, dia_semana, ordem, nome, criado_em)  -- UC19; chave (aluno_id, data, dia_semana, ordem)
```

## 6. Mapa de telas

Ver a seção 8.1: é o mapa completo, com os estados de cada tela e os casos de uso adicionais (UC15, UC16).

## 7. Fora do escopo (por enquanto)

- Recuperação de senha por e-mail.
- Chat/mensagens entre personal e aluno.
- Vídeos de exercícios, fotos e avaliação física.
- Pagamentos e planos.
- Aluno com mais de um personal.
- App mobile nativo (será web responsivo).

A lista completa, com a ordem de prioridade, está na fase 10 do `roadmap.md`. Copiar treino (UC17, UC18) e marcar exercícios feitos (UC19) já saíram desta lista.

---

## 8. Lista de telas e casos de uso adicionais

Detalhes de fluxo, estados e textos estão em `design-uxui.md`.

### 8.1 Telas do mapa (com estados previstos)

| Tela | Quem vê | Casos de uso | Estados obrigatórios |
|---|---|---|---|
| Entrar / Cadastrar | Visitante | UC01, UC02, UC15, UC16 | normal, erro, carregando, bloqueio temporário |
| Meus alunos | Personal | UC06, UC07 | normal, vazio, erro |
| Treino do aluno | Personal | UC08, UC09, UC17, UC18 | normal, vazio, erro |
| Meu código | Personal | UC04, UC05 | normal, erro |
| Vincular personal | Aluno | UC10 | normal, código inválido, erro |
| Meu treino | Aluno | UC11, UC12, UC19 | normal, descanso, sem personal, sem treino montado, erro |
| Perfil | Ambos | UC03, UC13, UC14 | normal |

### 8.2 Casos de uso adicionais

Identificados ao cruzar os casos de uso com o esquema do banco (`app/migracoes/001_init.sql`).

### UC15 — Sessão expirada
- **Ator:** Personal, Aluno
- **Fluxo principal:**
  1. Ao expirar a sessão (`sessao.expira_em`), a próxima ação leva o usuário para Entrar.
  2. Sistema mostra: "Sua sessão expirou. Entre novamente."
  3. Após entrar, o usuário volta para a tela onde estava.

### UC16 — Limite de tentativas de login
- **Ator:** Visitante
- **Fluxo principal:**
  1. Após várias falhas de login (`tentativa_login`), o sistema bloqueia novas tentativas por um tempo.
  2. Sistema mostra: "Muitas tentativas. Aguarde alguns minutos e tente de novo."
  3. Botão de entrar fica desabilitado durante a espera.
- **Regra:** a mensagem não revela o número exato de tentativas.
