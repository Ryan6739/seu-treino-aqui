# Especificação de UX/UI — Ritmo

Status: v5.3, design completo e aplicado no Figma (o que mudou está na seção 14). Telas de copiar treino e de marcar exercícios desenhadas na v5.3 (seção 11.3)
Base: `use-cases.md`, `app/src/lib/validacao.ts`, `app/src/lib/datas.ts`, `app/src/lib/codigo.ts`, `app/migracoes/001_init.sql`.
Estado atual do código: só existe a tela inicial placeholder ("Em construção.").
Nome do app: **Ritmo** (seção 8.5). Estado no Figma: seção 11.

Marcação usada neste documento:
- **[R4]** = decisão nova desta revisão (v4.0). Vale como padrão até alguém aprovar ou recusar. Para recusar, troque o item e registre na seção 14.

---

## 1. Princípios

1. **Aluno: uma tarefa por tela.** Ao abrir o app, o aluno vê o treino de hoje. Nada na frente disso.
2. **Personal: densidade e velocidade.** Montar e editar treinos precisa ser rápido; o personal vê tudo de relance.
3. **Mobile first para o aluno, desktop bem resolvido para o personal.** Ambos responsivos.
4. **Português brasileiro, direto, tratando por "você".**
5. **Toda ação destrutiva diz exatamente o que vai apagar.**
6. **Nunca depender só de cor.** Status tem ícone e texto (ex.: ✔ Concluído).
7. **[R4] Nunca perder o que a pessoa digitou.** Erro, sessão expirada ou falta de conexão não apagam formulários nem o treino em edição.
8. **[R4] Desfazer é melhor que confirmar.** Para ações que se recuperam fácil (remover exercício antes de salvar, concluir treino), usar "Desfazer" em vez de modal. Modal de confirmação fica só para o que não tem volta (seção 7.6).

---

## 2. Estrutura e navegação

| Perfil | Áreas |
|---|---|
| Visitante | Entrar, Cadastrar |
| Personal | Meus alunos (início), Meu código, Perfil |
| Aluno sem personal | Vincular personal, Perfil |
| Aluno com personal | Meu treino (início), Perfil |

- Em **celular**: barra de navegação inferior com as áreas do perfil.
- Em **desktop**: o personal tem menu lateral fixo; o aluno tem barra superior com navegação e coluna de conteúdo centralizada de 720 px (Entrar, Cadastrar e Vincular com 420 px).
- O site é **responsivo**: o personal tem versão completa para celular e para desktop, com as mesmas funções.
- "Treino do aluno" (visão do personal) não aparece no menu; abre a partir de "Meus alunos". No celular tem botão Voltar no cabeçalho; no desktop, trilha "Meus alunos › [usuário]".
- Logout fica em **Perfil** (UC03).

### 2.1 Pontos de quebra [R4]

| Largura da janela | Layout |
|---|---|
| até 767 px | Celular: navegação inferior, uma coluna, formulários em folha (sheet) que sobe de baixo |
| 768 a 1023 px | Tablet: layout de celular com a coluna limitada a 720 px e centralizada |
| 1024 px ou mais | Desktop: menu lateral (personal) ou barra superior (aluno); formulários em painel lateral |

As telas do Figma usam 390 × 844 (celular) e 1440 × 900 (desktop).

### 2.2 Como as pessoas são identificadas [R4]

O banco guarda só o **nome de usuário** (`usuario.username`); não existe campo de nome. Então, em toda tela onde o texto dizia "nome do personal" ou "[nome]", aparece o **nome de usuário**, exatamente como foi cadastrado (ex.: `carlos.lima`).
- Em textos corridos, sem arroba: "Vincular a carlos.lima?".
- Avatar: círculo com a primeira letra do usuário, em maiúscula, sobre `surface2`.
- Um campo de "nome de exibição" fica para uma versão futura (seção 12.3), porque exige mudança no banco e nos casos de uso.

### 2.3 Conteúdo do Perfil [R4]

De cima para baixo:
1. Avatar, nome de usuário e tipo da conta ("Personal" ou "Aluno").
2. Só aluno com personal: "Seu personal: [usuário]" e o botão **Desvincular do Personal** (secundário, texto em cor de perigo).
3. **Sair** (botão secundário).
4. No fim da tela, separada por espaço: a **zona de risco**, um cartão com contorno em cor de perigo, título "Excluir minha conta", uma frase com o efeito ("Seus treinos e conclusões serão apagados. Não há como recuperar a conta depois." para o aluno; "Alunos voltam para a tela de vincular e os treinos são apagados. Não há como recuperar." para o personal) e o botão **Excluir minha conta** (Perigo). (v4.1: troca o link previsto na v4.0 pelo padrão que já existia no Perfil do personal, que explica o efeito antes do clique.)

---

## 3. Fluxos

### F1 — Cadastro (UC01)
1. **[R4] Ordem dos campos:** primeiro o tipo, depois usuário, senha e confirmar senha. O tipo vem primeiro porque muda o contexto de tudo e o aviso de que não pode ser alterado fica junto da escolha.
2. Tipo em dois cartões grandes, lado a lado: **"Sou personal"** (monto treinos) e **"Sou aluno"** (recebo treinos). Não usar dropdown.
3. Logo abaixo dos cartões: "O tipo da conta não pode ser alterado depois."
4. Campo usuário mostra a regra antes do erro, como texto de ajuda: "3 a 30 caracteres: letras, números, ponto ou underline."
5. Campos de senha com botão mostrar/ocultar. **[R4]** Texto de ajuda: "Guarde sua senha: ainda não há recuperação por e-mail." (a recuperação está fora do escopo).
6. Validação ao sair do campo, e também ao enviar. Ao enviar com erro, o foco vai para o primeiro campo com erro.
7. Sucesso: vai direto para a área inicial do tipo escolhido, já logado.
8. Personal: a primeira tela é **Meu código**, com um título de boas-vindas ("Sua conta está pronta. Envie este código para seus alunos.") e os botões Compartilhar e Copiar. Nas visitas seguintes, o início é Meus alunos.
9. Aluno: a primeira tela é Vincular personal.

### F2 — Entrar (UC02)
1. Campos: usuário e senha (com mostrar/ocultar).
2. Erro genérico: "Usuário ou senha incorretos" (não revelar se o usuário existe). Mostrado acima do botão, não preso a um campo.
3. Sucesso: Personal → Meus alunos; Aluno → Meu treino (ou Vincular personal, se não houver vínculo). Se veio de sessão expirada, volta para a tela onde estava (UC15).
4. Link para Cadastrar abaixo do botão. Sem "Esqueci a senha" (fora do escopo).

### F3 — Vincular personal (UC10)
1. Campo de código, aceita com ou sem hífen e em minúsculas (ver `codigo.ts`).
2. **[R4] Campo de código:**
   - Converte para maiúsculas e insere o hífen sozinho depois do 4º caractere, enquanto a pessoa digita.
   - No máximo 9 caracteres (8 + hífen). Fonte monoespaçada. Placeholder "K7QM-4XB9".
   - Sem corretor e sem sugestões do teclado (`autocapitalize="characters"`, `autocomplete="off"`, `spellcheck="false"`).
   - Botão "Continuar" desabilitado até ter 8 caracteres válidos.
   - Se tiver letra que não existe no código (0, O, 1, I, L), avisa antes de enviar: "O código não usa 0, O, 1, I nem L. Confira o que seu personal enviou."
3. Ao validar, mostra o **usuário do personal** e pede confirmação: "Vincular a carlos.lima?" com os botões **Vincular** (primário) e **Não é esse** (volta ao campo, com o código ainda preenchido).
4. Sucesso: vai para Meu treino.

### F4 — Montar treino do aluno (UC08)
1. Personal abre o aluno. Seletor com os 7 dias (Seg a Dom), dia atual destacado.
1a. **[v5.3] Marcar exercícios (UC19):** em cada exercício do dia de hoje, botão "Marcar como feito" (vira "✔ Feito (desfazer)"). Acima da lista: "2 de 5 exercícios feitos". Marcar não conclui o dia: "Concluir treino" continua disponível sempre. As marcações são por data e somem no dia seguinte. Só no dia de hoje.
2. Acima do seletor, o resumo da semana atual (UC09): chips com ✔ nos dias concluídos e "X de Y dias". Link "Ver histórico" leva à tela Histórico do aluno.
3. Lista de exercícios do dia. Cada linha mostra: nome, séries × repetições, carga, descanso e o começo da observação.
4. Adicionar: botão fixo no fim da lista. Abre formulário (sheet no celular, painel no desktop).
5. **[R4] Formulário de exercício:**
   - Campos na ordem: Nome*, Séries*, Repetições*, Carga (kg), Descanso, Observação. Obrigatórios marcados com "*" e com a legenda "* obrigatório".
   - Séries: teclado numérico, valor inicial 3.
   - Repetições: teclado de texto (aceita "10-12" e "até a falha"), com atalhos em chips: "8-12", "10", "12", "15", "até a falha".
   - Carga: teclado decimal, aceita vírgula ("12,5"). Sufixo "kg" dentro do campo.
   - Descanso: atalhos em chips 30 s, 45 s, 60 s, 90 s, 2 min, mais campo livre em segundos.
   - Botões: **Salvar exercício** e **Salvar e adicionar outro** (mantém o formulário aberto e limpa os campos, para montar o dia em sequência).
6. Editar: toque na linha abre o mesmo formulário preenchido.
7. **[R4] Remover:** ação no menu da linha (⋯). Remove na hora e mostra "Exercício removido. **Desfazer**" por 6 segundos. Não usa modal, porque nada é apagado de verdade até salvar o treino.
8. Reordenar: arrastar pela alça (⠿), com alternativa por botões ↑ ↓ para teclado e toque.
8a. **[v5.2] Copiar dia (UC17):** botão "Copiar dia" no dia aberto (só se ele tiver exercícios). Abre "Copiar [dia] para" com os outros dias em caixas de marcar; dias que já têm exercícios mostram "(tem N exercícios)" e um aviso de que serão substituídos. Depois de copiar: mensagem curta "[dia] copiada para Quarta e Sexta." com **Desfazer**. Entra no rascunho, como as outras alterações.
8b. **[v5.2] Copiar semana de outro aluno (UC18):** botão no resumo da semana, só quando o personal tem outro aluno com treino. Abre a lista desses alunos (escolha única). Se o aluno atual já tem treino: "O treino atual de [usuário] será substituído pela semana escolhida. Nada muda até você salvar o treino." Depois: "Semana de [usuário] copiada. Revise e salve o treino." com **Desfazer**.
9. **[R4] Salvar o treino:**
   - As alterações valem para a semana toda: trocar de dia não perde o que foi feito.
   - Com alterações pendentes, aparece uma barra fixa no rodapé: "Alterações não salvas" + **Descartar** e **Salvar treino**. Os dias com alterações ganham um ponto no chip.
   - Ao sair da tela com alterações: "Sair sem salvar? As alterações deste treino serão perdidas." com **Continuar editando** (padrão) e **Sair sem salvar**.
   - Depois de salvar: "Treino salvo." em mensagem curta.
   - Se a sessão expirar ou a conexão cair durante a edição, o rascunho fica guardado no navegador e é oferecido de volta: "Você tem alterações não salvas no treino de [usuário]. Recuperar?"

### F5 — Concluir treino (UC11, UC12)
1. Aluno abre no treino de hoje. Botão principal grande: **Concluir treino**.
2. **[R4]** No celular, o botão fica fixo no rodapé, acima da navegação, para ficar no alcance do polegar e não sumir quando a lista é longa.
3. Ao concluir: status muda para "✔ Concluído hoje", o chip do dia ganha ✔ e aparece a opção **Desfazer** (botão secundário) até o fim do dia.
4. Dia passado ou futuro: o botão não aparece; no lugar, o texto "Você só pode concluir o treino de hoje."
5. **[R4] Dia de descanso:** sem botão Concluir. Mostra "Dia de descanso" com uma frase curta ("Recuperação também faz parte do treino.").
6. Navegar para outros dias muda só a visualização, não o status de hoje. Um botão **Hoje** aparece no cabeçalho quando outro dia está aberto.
7. **[R4] Dias da semana que passaram sem conclusão** não recebem marca de "falta" (sem ✖ nem vermelho). Ficam no estado padrão. O objetivo é motivar, não cobrar.
8. **[R4]** Abaixo do botão, a semana do aluno: "Esta semana: 2 de 4 dias". A mesma conta usada pelo personal (seção 10.3).

### F6 — Desvincular (UC07, UC13)
- **[R4] Personal:** "Desvincular" fica no menu da linha do aluno (⋯), não como botão aparente, para não ser tocado por engano numa lista. Confirmação: "Desvincular [usuário]? Os treinos e o histórico de [usuário] serão apagados. Essa ação não pode ser desfeita." Botões **Cancelar** (padrão) e **Desvincular** (perigo).
- Aluno: "Desvincular do Personal" no Perfil. Confirmação: "Desvincular de [usuário]? Seus treinos e seu histórico serão apagados. Essa ação não pode ser desfeita."
- Depois: aluno volta para Vincular personal.

### F7 — Excluir conta (UC14)
1. Abre em tela própria (celular) ou modal (desktop), a partir do link no fim do Perfil.
2. Aviso no topo, específico por tipo:
   - Personal: "Seu código de convite e os treinos de todos os seus alunos serão apagados. Os alunos voltarão para a tela de vincular."
   - Aluno: "Seus treinos e conclusões serão apagados."
   - Para os dois: "Não há como recuperar a conta depois."
3. Pede a senha atual.
4. Pede digitar **EXCLUIR** para habilitar o botão final. **[R4]** Aceita maiúsculas ou minúsculas e ignora espaços nas pontas.
5. Botão final **Excluir minha conta** (perigo), desabilitado até as duas condições. Ao lado, **Cancelar**.
6. Senha errada: erro no campo de senha, "Senha incorreta". O texto EXCLUIR continua preenchido.
7. Depois de excluir: vai para Entrar com a mensagem "Sua conta foi excluída."

### F8 — Gerar novo código (UC05)
1. Em Meu código, botão "Gerar novo código" (secundário, abaixo do código) pede confirmação: "Gerar um novo código? O código atual deixará de funcionar. Alunos já vinculados continuam vinculados."
2. Depois de gerar, mostra o novo código com destaque breve e "Novo código gerado.", com os botões Compartilhar e Copiar.

### F9 — Compartilhar código [R4]
O UC04 diz que o código vai por fora do app (WhatsApp etc.). Para encurtar esse caminho:
- **Compartilhar** (botão primário no celular): abre o menu de compartilhamento do aparelho com o texto: "Use o código K7QM-4XB9 para se vincular a mim no [nome do app]: [link do site]".
- **Copiar** (secundário): copia só o código, e o botão vira "✔ Copiado" por 2 segundos.
- No desktop, ou se o navegador não tiver compartilhamento, aparece só Copiar como primário.

---

## 4. Estados por tela

Cada tela precisa de: **carregando**, **vazio**, **erro** e **normal**.

| Tela | Vazio | Erro | Observação |
|---|---|---|---|
| Entrar / Cadastrar | — | Campo inválido; "Usuário ou senha incorretos"; "Usuário já cadastrado"; bloqueio temporário (seção 5) | Ver F1 e F2 |
| Meus alunos | "Nenhum aluno ainda. Compartilhe seu código para começar." + botões Compartilhar e Copiar código | "Não foi possível carregar seus alunos." + botão Tentar de novo | Cada linha: avatar, usuário, "X de Y dias" com barra de progresso, menu ⋯. Ordem alfabética. **[R4]** Campo de busca quando houver mais de 8 alunos |
| Treino do aluno (personal) | "[usuário] ainda não tem treino. Adicione o primeiro exercício." | Falha ao salvar: aviso na barra de rodapé, "Não foi possível salvar. Tente de novo." O rascunho continua | Dias sem exercício mostram "Descanso" |
| Histórico do aluno (personal) | "Nenhuma conclusão nas semanas anteriores." | "Não foi possível carregar o histórico." + Tentar de novo | Semana atual dia a dia; semanas anteriores em lista com "X de Y dias" e as datas. **[R4]** Mostra 8 semanas e um botão "Carregar mais" |
| Meu código | Sempre tem código (criado no cadastro) | Ao gerar, falha mantém o código antigo: "Não foi possível gerar um novo código. O código atual continua valendo." | — |
| Vincular personal | "Digite o código que seu personal enviou." | "Código não encontrado." (no campo) | Opção oculta se já vinculado (UC10) |
| Meu treino (aluno) | Sem personal: vai para Vincular. Personal sem treino: "Seu personal ainda não montou seu treino." | "Não foi possível carregar seu treino." + Tentar de novo. Falha ao concluir: "Não foi possível concluir. Tente de novo." e o botão volta ao estado pendente | Dia sem exercício: "Dia de descanso" |
| Perfil | — | Erros de desvincular e excluir aparecem na própria confirmação | Ver seção 2.3 |

**Carregando:** toda tela mostra placeholders com a forma do conteúdo (blocos cinza em `surface2`) enquanto espera o servidor. Toda ação de envio troca o texto do botão por um indicador giratório, mantém a largura do botão e impede clique duplo. **[R4]** O placeholder só aparece se a espera passar de 300 ms, para não piscar em respostas rápidas.

---

## 5. Sessão, segurança e conexão

Estes casos estão em `use-cases.md` (UC15 e UC16), e o banco já prevê os dados que eles usam (`sessao`, `tentativa_login`).

- **Sessão expirada:** o usuário volta para Entrar com a mensagem "Sua sessão expirou. Entre novamente." Ao entrar de novo, volta para onde estava. O que estava sendo digitado fica guardado (princípio 7).
- **Muitas tentativas de login:** "Muitas tentativas. Aguarde alguns minutos e tente de novo." e o botão Entrar fica desabilitado durante a espera. Não revelar o número exato de tentativas nem o tempo exato. (O limite técnico é 5 tentativas em 15 minutos, no roadmap, fase 2.)
- Essas mensagens também valem para qualquer ação que exija login.
- **[R4] Sem conexão:** faixa no topo, "Sem conexão. Suas alterações não foram enviadas." Os botões que precisam do servidor ficam desabilitados; o que foi digitado continua na tela. Nada é marcado como feito sem confirmação do servidor (o aluno não pode achar que concluiu quando não concluiu). Quando a conexão volta, a faixa some e a tela recarrega os dados.

---

## 6. Textos

### 6.1 Mensagens de validação (já definidas em `validacao.ts`)

Usar exatamente estas, para manter o texto consistente:

- Usuário: "Use pelo menos 3 caracteres" / "Use no máximo 30 caracteres" / "Use apenas letras, números, ponto ou underline"
- Senha: "A senha deve ter no mínimo 8 caracteres"
- Confirmação: "As senhas não conferem"
- Tipo: "Escolha o tipo de conta"

### 6.2 Mensagens de validação do exercício [R4]

Já usadas no código (`app/src/lib/exercicio.ts`), no formulário e no servidor:
- Nome vazio: "Informe o nome do exercício"
- Séries vazia ou zero: "Informe quantas séries (1 ou mais)"
- Repetições vazia: "Informe as repetições, ex.: 12 ou 10-12"
- Carga negativa: "A carga não pode ser negativa"
- Descanso negativo: "O descanso não pode ser negativo"

### 6.3 Regras de escrita

- Botões dizem a ação com verbo: "Concluir treino", "Salvar treino", "Gerar novo código". Evitar "OK", "Sim" e "Confirmar".
- Na confirmação destrutiva, o botão de perigo repete o verbo do título ("Desvincular", "Excluir minha conta").
- Mensagens de erro dizem o que aconteceu e o que fazer: "Não foi possível carregar seus alunos." + "Tentar de novo".
- Sem ponto final em botões, rótulos e chips; com ponto final em frases completas.

---

## 7. Componentes

### 7.1 Seletor de dias
- 7 chips: Seg, Ter, Qua, Qui, Sex, Sáb, Dom (1 = segunda, como em `datas.ts`).
- Estados que se combinam: **Selecionado** (fundo `primary`), **Hoje** (sublinhado e texto "Hoje" para leitor de tela), **Concluído** (✔ na mesma linha do nome, "Ter ✔"), **Descanso** (texto `muted`), **Com alterações** (ponto, só na visão do personal).
- "Hoje" e "Selecionado" são estados diferentes: quando o aluno olha outro dia, o chip de hoje continua marcado.
- Funciona como abas: setas do teclado trocam de dia.

### 7.2 Item de exercício
- Nome em destaque; séries × repetições em número grande (algarismos de largura fixa); carga e descanso secundários.
- **[R4] Observação:** mostra a primeira linha cortada com "ver mais", em vez de esconder tudo. Observações costumam ser avisos importantes ("cuidado com o joelho").
- Na visão do personal: alça de arrastar à esquerda e, à direita, uma coluna com o menu ⋯ (Editar, Remover) e os botões ↑ ↓. No desktop, a tabela tem as mesmas três ações no fim de cada linha.

### 7.3 Botão Concluir
O maior elemento da tela do aluno. Estados: pendente, enviando, concluído (com Desfazer), erro.

### 7.4 Card de código
Código em fonte monoespaçada e grande, botões Compartilhar e Copiar (F9) e, abaixo, "Gerar novo código".

### 7.5 Barra de alterações não salvas
Fixa no rodapé da tela Treino do aluno: texto "Alterações não salvas", **Descartar** e **Salvar treino**. Estados: com alterações, salvando, erro ao salvar.

### 7.6 Confirmação destrutiva
- Modal no desktop; folha que sobe de baixo no celular.
- Título em pergunta, texto do efeito e dois botões. O botão destrutivo nunca é o padrão; o foco começa em Cancelar.
- Usada só para: desvincular (F6), excluir conta (F7), gerar novo código (F8) e sair sem salvar (F4).

### 7.7 Mensagem curta (toast) [R4]
Aparece embaixo, acima da navegação, por 4 segundos (6 se tiver ação). Para "Treino salvo.", "✔ Copiado", "Exercício removido. Desfazer". Lida pelo leitor de tela sem tirar o foco do lugar.

### 7.8 Navegação
Barra inferior no celular (ícone + texto em cada item), menu lateral no desktop do personal, barra superior no desktop do aluno. O item atual tem fundo `surface2`, texto `text` e indicação para leitor de tela.

---

## 8. Fundamentos visuais

### 8.1 Cores (modo "Ritmo", definitivo)

| Variável | Valor | Uso |
|---|---|---|
| bg | `#0A0A0B` | Fundo da página |
| surface | `#141417` | Cartões, folhas, menu |
| surface2 | `#1E1E23` | Campos, placeholders, item ativo |
| border | `#2A2A31` | Divisórias e contornos decorativos |
| text | `#F5F5F7` | Texto principal |
| muted | `#A1A1AA` | Texto secundário |
| primary | `#C6F432` | Ação principal, seleção, foco |
| onPrimary | `#0A0A0B` | Texto sobre primary |
| danger | `#FF6B6B` | Ações e erros destrutivos |

**[R4] Variáveis que faltam:**

| Variável | Valor | Por quê |
|---|---|---|
| borderField | `#71717A` | O contorno de campos e chips precisa de 3:1 (seção 9). O `border` atual (`#2A2A31`) dá cerca de 1,3:1 sobre `surface`, o que não basta para mostrar onde está o campo. `#71717A` dá cerca de 3,8:1 sobre `surface` e 4,1:1 sobre `bg` |
| onDanger | `#0A0A0B` | Texto sobre botão de perigo. Branco sobre `#FF6B6B` dá cerca de 2,8:1 e falha; o escuro dá cerca de 7:1 |
| focus | igual a `primary` | Contorno de foco (seção 9) |
| overlay | `#000000` com 60% de opacidade | Fundo atrás de modais e folhas |

O mesmo problema de contorno existe no modo da v1 (`border` `#2E3440`).

### 8.2 Tipografia [R4]
- Fontes: **Space Grotesk** em títulos de tela, títulos de cartão e números grandes (Bold; Medium no título de cartão), para dar o tom esportivo; **Inter** no corpo, rótulos, botões e campos, para leitura. O código de vínculo usa fonte monoespaçada (diferencia 0/O e 1/I). Números de exercício com algarismos de largura fixa (`font-variant-numeric: tabular-nums`), para as colunas alinharem.
- Escala (tamanho / altura da linha): 12/16 legenda · 14/20 secundário · 16/24 corpo · 20/28 título de cartão · 24/32 título de tela · 32/40 número grande (séries × reps, código).
- Pesos: 400 corpo, 500 rótulos e botões, 600 títulos.
- Corpo nunca abaixo de 16 px no celular (evita o zoom automático do iPhone ao focar campos).

### 8.3 Espaçamento, cantos e alturas [R4]
- Espaçamento em múltiplos de 4: 4, 8, 12, 16, 24, 32, 48.
- Margem lateral: 24 px no celular (como nas telas do Figma), 32 px no desktop.
- Cantos: 8 px em chips de atalho, 12 px em chips de dia e botões de ícone, 14 px em botões e campos (valor já usado no Figma), 16–20 px em cartões, 24 px no topo das folhas.
- Alturas: botões e campos com 48 px (Botão Médio), botão Concluir com 56 px (Botão Grande), chips de dia e botões de ícone com 44 px.

### 8.4 Ícones
**[R4] Lucide**, já aplicada no Figma (seção 11.2) (traço de 2 px, licença livre, tem todos os ícones necessários: setas, alça, menu ⋯, copiar, compartilhar, check, olho para senha).

### 8.5 Marca
- Nome: **Ritmo**. Fala de constância na semana, que é o centro do produto ("X de Y dias").
- Logo: a palavra `ritmo.` em minúsculas, Space Grotesk Bold, espaçamento entre letras de -3%, cor `text`, com o ponto final na cor `primary`. O ponto é o único elemento de cor da marca.
- Tamanhos (componente Logo): Grande 32 px (Entrar no desktop), Médio 28 px (Entrar no celular), Pequeno 20 px (menu lateral do desktop).
- Tom dos textos: direto e encorajador, sem cobrar (princípio de não marcar falta, F6). Ex.: "Recuperação também faz parte do treino."
- No navegador, o título da aba é "Ritmo" (ou "[tela] · Ritmo").

---

## 9. Acessibilidade

- Alvo de toque mínimo de **44 × 44 px**, inclusive nos botões de ícone (↑ ↓, ⋯, mostrar senha).
- Contraste mínimo **4.5:1** em texto; **3:1** em ícones e bordas de campo (ver `borderField`, seção 8.1).
- Foco visível em todos os elementos interativos. **[R4]** Contorno de 2 px na cor `focus`, afastado 2 px do elemento, só ao navegar por teclado (`:focus-visible`).
- Campos com rótulo visível (não só placeholder). Texto de ajuda e erro ligados ao campo para o leitor de tela.
- Mensagens de erro anunciadas para leitor de tela.
- Respeitar a preferência de movimento reduzido: sem animação de entrada de folhas e toasts.
- **[R4]** Ordem de leitura igual à ordem visual; arrastar sempre tem alternativa por botões; botão desabilitado diz por quê (ex.: texto de ajuda abaixo do botão Excluir).
- **[R4]** O site permite zoom de até 200% sem cortar conteúdo.

---

## 10. Tempo, datas e formatos

### 10.1 Datas
- "Hoje" segue o fuso de São Paulo (`datas.ts`).
- Se a virada do dia acontecer com o app aberto, a tela atualiza sozinha ou ao voltar ao foco.
- Texto de data sempre em português (ex.: "Segunda, 21/12").
- A semana vai de segunda a domingo (`inicioDaSemana` em `datas.ts`).

### 10.2 Formatos dos dados do exercício [R4]

| Dado | Como mostrar | Exemplo |
|---|---|---|
| Séries × repetições | número, "×", texto das repetições | 3 × 10-12 |
| Carga | vírgula decimal, sem zeros sobrando, " kg"; vazio não aparece | 12,5 kg · 20 kg |
| Descanso | menos de 60 s em segundos; a partir de 60 s em minutos | 45 s · 1 min · 1 min 30 s |
| Observação | texto livre, primeira linha no item (7.2) | — |

### 10.3 "X de Y dias" [R4]
- **X** = dias da semana atual com conclusão.
- **Y** = dias da semana atual que têm pelo menos um exercício (dias de descanso não contam).
- Se o personal ainda não montou nada (Y = 0), mostrar "Sem treino montado" em vez de "0 de 0 dias".

---

## 11. Estado no Figma

Arquivo: `2VyEEvc1g9phKtbR9Kk9da`, páginas "Page 1" (telas) e "Componentes". Conferido no arquivo em 22/12/2026, depois de aplicar a v4.0.
Versões salvas no histórico do arquivo: "v3.4 — antes da revisão v4.0" (para voltar), "v4.0 — especificação de UX/UI aplicada", "v4.2 — pendências da seção 13 feitas" "v5.0 — identidade visual Ritmo" e "v5.1 — limpeza de repetições e itens sem uso".

### 11.1 Variáveis e estilos
Coleção **Tema** com dois modos:
- **Ritmo** (antes chamado "Proposta"; padrão, aplicado a todas as telas e à página Componentes): valores da seção 8.1, incluindo as quatro variáveis novas (`borderField`, `onDanger`, `focus`, `overlay`).
- **v1 Verde** (antes chamado "Escuro"; é a paleta original da v1): bg `#0F1115`, surface `#1A1D24`, surface2 `#242933`, border `#2E3440`, text `#F2F4F7`, muted `#9AA4B2`, primary `#22C55E`, onPrimary `#0F1115`, danger `#F87171`, borderField `#707A8A` (3,9:1 sobre surface), onDanger `#0F1115`. Para voltar a ela, troque o modo das telas em Variáveis → Tema.

Estilos de texto: em Inter, Texto/Legenda 12/16, Texto/Secundário 14/20, Texto/Corpo 16/24, Texto/Rótulo 14/20 Medium, Texto/Botão 16/24 Semi Bold; em Space Grotesk, Texto/Título de cartão 20/28 Medium, Texto/Título de tela 24/32 Bold (celular), Texto/Título de tela (desktop) 32/40 Bold, Texto/Número grande 32/40 Bold. Todos os títulos das telas estão ligados a esses estilos (antes havia títulos soltos em 24, 28 e 32 px).

Componente **Logo** (página Componentes, propriedade Tamanho: Grande, Médio, Pequeno) no lugar do texto "Personal & Alunos" em todas as telas.

O quadro **Paleta de cores — modo Ritmo** mostra as 13 cores ligadas às variáveis.

### 11.2 Componentes (página "Componentes", organizada em grupos)
- **Base:** Botão (Tipo × Tamanho × Estado: Padrão, Foco, Desabilitado, Carregando; Médio 48 px para os três tipos; Grande 56 px só no Primário, que é o botão Concluir; 16 variantes) e Botão de ícone (44 × 44, com ou sem fundo, ícone trocável).
- **Formulário:** Campo (Normal, Foco, Erro, Desabilitado; contorno `borderField`; texto de ajuda opcional; botão mostrar senha opcional), Chip de atalho e Cartão de tipo de conta.
- **Treino:** Chip de dia (Padrão, Selecionado, Concluído, Descanso; marcas opcionais "Hoje" e "Com alterações"; 44 px de altura), Cartão de exercício (visão Aluno e Personal) e Barra de alterações (com alterações, salvando, erro).
- **Navegação e feedback:** Navegação inferior (Aluno, Aluno sem personal, Personal), Item de navegação, Mensagem curta (neutra e erro), Faixa de aviso (sem conexão, erro, informação) e Esqueleto de cartão.
- **Diálogos e código:** Confirmação destrutiva (folha e modal), Card de código (com e sem "✔ Copiado"), Menu de ações (exercício e aluno) e Item de menu.
- **Identidade:** Avatar (pequeno e médio) com a primeira letra do usuário.
- **Marca:** Logo (grande, médio e pequeno).
- A Barra de alterações tem também o formato Desktop.
- **Ícones (Lucide):** 19 ícones de 24 px, cor ligada à variável `text`. Os links de voltar usam o ícone Voltar. Copiar, Compartilhar, Buscar e Mais ainda não aparecem nas telas: ficam para quando o Botão e o Campo ganharem espaço para ícone.

### 11.3 Telas

Telas novas da v5.3 (fase 10), na fileira de celular em y = 11000 e de desktop em y = 12200:
- **P3f Copiar dia (mobile):** folha sobre o treino do aluno, com a lista de dias em caixas de marcar, a nota de cada dia ("tem 1 exercício", "descanso") e o aviso de substituição. Botões Cancelar e Copiar.
- **P3g Copiar semana de outro aluno (mobile):** folha com os alunos de origem em escolha única, e o aviso de que o treino atual será substituído. Botões Cancelar e Copiar semana.
- **04f Meu treino — marcar exercícios (mobile):** progresso "1 de 3 exercícios feitos" acima da lista; botão "Marcar como feito" depois de cada exercício de hoje, e "✔ Feito (desfazer)" no exercício marcado. A tela rola, como a P4.
- **D6b Copiar dia (desktop)** e **D6c Copiar semana de outro aluno (desktop):** as mesmas janelas, centralizadas sobre o treino do personal.

As caixas e as bolinhas das janelas de copiar são desenhadas direto (sem componente), porque ainda não há componente de caixa de marcar. Se virar padrão, vira componente na página Componentes.
Telas existentes, atualizadas na v4.0:
- **Navegação inferior** trocada pelo componente em todas as telas de celular que tinham navegação; Vincular personal (07 e 08) ganhou a navegação do aluno sem personal.
- **03 Cadastrar:** tipo em cartões primeiro, aviso, textos de ajuda e botão mostrar senha.
- **04 Meu treino:** cartões de exercício novos, marca de "Hoje", "Esta semana: 0 de 4 dias" e botão Concluir Grande.
- **05, 17:** marca de "Hoje" corrigida e cartões novos.
- **09 Perfil (aluno):** Desvincular em cor de perigo e zona de risco igual à do personal.
- **12 e P3 Treino do aluno:** ações ↑ ↓ ⋯ com botões de ícone; P3 ganhou o resumo da semana e perdeu o botão Salvar fixo (agora vem na barra de alterações).
- **P1 Meus alunos:** barra de progresso e menu ⋯ em cada aluno.
- **P4 Adicionar exercício:** campos obrigatórios marcados, chips de atalho e "Salvar e adicionar outro" (o quadro mostra a rolagem completa, 987 px).
- **P5 Meu código:** Card de código com Compartilhar e Copiar.
- **18 e 20:** refeitas como folha de confirmação sobre a tela de origem (Perfil e Meu código).
- **Desktop do aluno (D3, D7, D8):** dias da semana trocados pelo componente Chip de dia.
- **v4.2:** avatar em Meus alunos e nos cartões de Perfil; campo de código monoespaçado com texto de ajuda em 07, 08 e D4; 19 e 19b refeitas como tela própria; Meus alunos vazio (P2) com Compartilhar como ação principal; desktop 10 com avatar, progresso, menu ⋯ e "Abrir treino" secundário; 13 com código monoespaçado; D3 e 21 com o Cartão de exercício; D5 com Desvincular em cor de perigo.
- **Correções de conteúdo:** "Carlos Lima" virou "carlos.lima" (seção 2.2); a terça aparecia como concluída numa segunda-feira, o que a regra não permite, e foi corrigida.

Telas novas, na fileira "v4.0 — telas novas":
- **Celular:** 01b sessão expirada, 01c muitas tentativas, 01d conta excluída, 04b outro dia (botão Hoje), 04c erro ao concluir, 04d carregando, 04e sem conexão, P1b confirmar desvincular aluno, P3b alterações não salvas (com Desfazer), P3c sair sem salvar, P3d recuperar rascunho, P5b boas-vindas após o cadastro, P5c novo código gerado, 07b confirmar vínculo, 19b senha incorreta.
- **Desktop:** D6 painel de novo exercício, D7 descanso, D8 sem treino montado.
- **v4.2, celular:** P1c busca (mais de 8 alunos), P1d carregando, P1e menu do aluno, P3e menu do exercício, P4b editar exercício (abaixo de P4), 08b letra que não existe no código.
- **v4.2, desktop:** D9 alterações não salvas.

---

## 12. Decisões

### 12.1 Ainda em aberto
Nada. As decisões marcadas **[R4]** valem como padrão até alguém recusar.

### 12.2 Decidido
- **[v5.2] Copiar treino** (UC17 e UC18, F4 itens 8a e 8b): a cópia substitui o destino e vai para o rascunho, com Desfazer; nada é gravado até "Salvar treino". Ainda não desenhado no Figma.
- **Tema escuro único na primeira versão.** Academias costumam ser escuras, o que favorece o tema escuro para o aluno. O contraste da seção 9 vale para os dois modos do Figma.
- **Modo claro fora da primeira versão.**
- **Identidade visual (v5.0):** nome Ritmo, logo `ritmo.` (seção 8.5), Space Grotesk + Inter (seção 8.2), paleta lima no escuro como definitiva.
- Cor primária: lima (modo Ritmo). O verde da v1 continua guardado no modo "v1 Verde" do Figma, se quiserem voltar.
- Layout do personal em desktop: **telas separadas** (Meus alunos e Treino do aluno são telas diferentes, não lista e detalhe lado a lado), com menu lateral fixo.
- Personal no celular: **versão completa**, com as mesmas funções do desktop.
- Site **responsivo** (uma base que se adapta a celular e desktop; pontos de quebra na seção 2.1).
- Rótulo do botão do aluno: **"Desvincular do Personal"** (antes "Sair do personal").
- Teclado das repetições: **texto**, porque o campo aceita "10-12" e "até a falha"; os chips de atalho (F4) compensam a digitação. Séries com teclado numérico, carga com decimal.
- **[R4] Ícones: Lucide**, já aplicados no Figma.
- **Treino do aluno no desktop continua em tabela** (colunas Séries, Carga, Descanso, Observação), com as ações ↑ ↓ ⋯ no fim da linha. O Cartão de exercício é para o celular e para o aluno; no desktop do personal a tabela compara melhor os exercícios.
- **Meu código no desktop** mantém o cartão largo próprio, com Copiar como ação principal (F9), em vez do Card de código do celular.
- **Uma ação primária por lista:** em listas com botão por linha (ex.: "Abrir treino"), o botão é secundário.
- Todas as decisões marcadas **[R4]** neste documento, até que alguém as recuse.

### 12.3 Ideias para versões futuras (fora do escopo atual)
Precisam de mudança em `use-cases.md` antes de entrar.
- **Nome de exibição** além do nome de usuário (seção 2.2).
- **Aviso ao aluno desvinculado**: hoje ele só cai em Vincular personal, sem saber o motivo. Exigiria guardar o motivo no banco.
- **Marcar exercício por exercício** durante o treino (hoje só existe concluir o treino inteiro).
- **Modo claro.**

---

## 13. Faltando no desenho

Nada falta. As telas de copiar treino (UC17, UC18) e de marcar exercícios (UC19) estão desenhadas na v5.3 (seção 11.3).

Para quem continuar:
- O estado **carregando** está desenhado em Meu treino (04d) e Meus alunos (P1d). As outras telas seguem o mesmo padrão com o componente Esqueleto de cartão; não é preciso desenhar uma por uma.
- Para mudar cores ou fontes no futuro, altere as variáveis do modo Ritmo e os estilos de texto: as telas acompanham.

---

## 14. Histórico de versões

| Versão | O que mudou |
|---|---|
| v1 | Paleta escura com verde; primeiras telas no Figma |
| v2 | Telas de aluno (390 × 844) e personal (1440 × 900). Correção: a tela de descanso mostrava "Domingo, 26/12", que é sábado; corrigido para "Domingo, 27/12" |
| v3 | Modo "Proposta" (lima) aplicado a todas as telas; v1 preservada no modo "Escuro"; aluno em desktop e personal em celular |
| v3.2 | Telas 17 a 20: treino concluído com Desfazer, confirmações de desvincular, excluir conta e gerar novo código |
| v3.3 | Telas 21 a 23 (concluído em desktop, histórico do aluno). "Ter ✔" na mesma linha; setas ↑ ↓ vetoriais; "Alunos" virou "Meus alunos"; botões do desktop com cerca de 44 px |
| v3.4 | Componentes Botão, Chip de dia e Campo na página "Componentes" |
| v3.5 | Lista de pendências de desenho |
| v4.0 | Revisão completa de UX/UI (decisões marcadas **[R4]**). Principais mudanças: identificação pelo nome de usuário (não existe campo de nome); pontos de quebra; conteúdo do Perfil; cadastro com tipo primeiro e aviso de que não há recuperação de senha; campo de código com formatação automática; formulário de exercício com atalhos e "Salvar e adicionar outro"; remover com Desfazer em vez de modal; regras de salvar o treino e de rascunho; botão Concluir fixo e sem Concluir em dia de descanso; desvincular aluno no menu ⋯; botão Compartilhar código; estados sem conexão e servidor acordando; catálogo de textos e mensagens de validação do exercício; correção de contraste (`borderField`, `onDanger`); tipografia, espaçamento e alturas; formatos de carga e descanso; definição de "X de Y dias"; decisão sobre o teclado das repetições; seção 10 dividida em Estado no Figma, Decisões, Tarefas e Histórico |
| v4.1 | v4.0 aplicada no Figma (seção 11). Ajustes no texto para bater com o arquivo: margem de 24 px no celular, cantos e alturas reais, zona de risco no Perfil no lugar do link, layout do cartão de exercício do personal, exemplos com `carlos.lima`, ícones Lucide decididos, modo "v1 Verde". Seção 13 reduzida ao que ainda falta |
| v4.2 | Pendências da seção 13 feitas no Figma: Menu de ações, Avatar, barra de alterações no desktop, busca e carregando em Meus alunos, editar exercício, campo de código monoespaçado, excluir conta como tela própria, desktop do personal e do aluno atualizados. Decisões: tabela no desktop do personal, cartão próprio de Meu código no desktop, uma ação primária por lista |
| v5.0 | Identidade visual definida: nome **Ritmo**, componente Logo (`ritmo.` com ponto lima) em todas as telas, títulos e números em Space Grotesk com corpo em Inter, paleta lima definitiva (modo "Proposta" renomeado para "Ritmo"). Design completo, sem pendências |
| v5.1 | Limpeza no Figma: D9 estava na página Componentes e voltou para as telas; P4b estava em cima de telas desktop; removidas 9 variantes sem uso (Botão Secundário e Perigo Grande, Avatar Grande); títulos soltos ligados aos estilos, com estilo novo para título de desktop; setas "←" digitadas trocadas pelo ícone Voltar |
| v5.2 | Copiar dia e copiar a semana de outro aluno (UC17, UC18) no fluxo F4; saem das ideias futuras (12.3). Implementado no código; telas desenhadas na v5.3 |
| v5.3 | Marcar exercícios feitos durante o treino de hoje (UC19), no fluxo F5; não conclui o dia. Telas de UC17, UC18 e UC19 desenhadas no Figma (seção 11.3), versão salva "v5.3 — copiar treino e marcar exercícios" |
