# Especificação de UX/UI — Personal & Alunos

Status: rascunho v3.4 (telas e componentes no Figma; ver seção 10)
Base: `use-cases.md`, `app/src/lib/validacao.ts`, `app/src/lib/datas.ts`, `app/src/lib/codigo.ts`, `app/migracoes/001_init.sql`.
Estado atual do código: só existe a tela inicial placeholder ("Em construção.").

---

## 1. Princípios

1. **Aluno: uma tarefa por tela.** Ao abrir o app, o aluno vê o treino de hoje. Nada na frente disso.
2. **Personal: densidade e velocidade.** Montar e editar treinos precisa ser rápido; o personal vê tudo de relance.
3. **Mobile first para o aluno, desktop bem resolvido para o personal.** Ambos responsivos.
4. **Português brasileiro, direto, tratando por "você".**
5. **Toda ação destrutiva diz exatamente o que vai apagar.**
6. **Nunca depender só de cor.** Status tem ícone e texto (ex.: ✔ Concluído).

---

## 2. Estrutura e navegação

| Perfil | Áreas |
|---|---|
| Visitante | Entrar, Cadastrar |
| Personal | Meus alunos (início), Meu código, Perfil |
| Aluno sem personal | Vincular personal, Perfil |
| Aluno com personal | Meu treino (início), Perfil |

- Em **celular**: barra de navegação inferior com as áreas do perfil.
- Em **desktop**: menu lateral com as mesmas áreas.
- O site é **responsivo**: o personal tem versão completa para celular e para desktop, com as mesmas funções. Telas do aluno são mobile first e também têm versão desktop: barra superior com navegação e coluna de conteúdo centralizada de 720 px (Entrar e Vincular de 420 px).
- "Treino do aluno" (visão do personal) não aparece no menu; abre a partir de "Meus alunos".
- Logout fica em **Perfil** (UC03).

---

## 3. Fluxos

### F1 — Cadastro (UC01)
1. Campos: usuário, senha, confirmar senha, tipo (Personal ou Aluno, escolha em botões, não em dropdown).
2. Validação ao sair do campo, e também ao enviar.
3. Sucesso: vai direto para a área inicial do tipo escolhido, já logado.
4. Se for Personal, a primeira tela mostra o código de convite com destaque (tela Meu código; a regeneração está em F8).
5. Aviso antes de enviar: "O tipo da conta não pode ser alterado depois."

### F2 — Entrar (UC02)
1. Campos: usuário e senha.
2. Erro genérico: "Usuário ou senha incorretos" (não revelar se o usuário existe).
3. Sucesso: Personal → Meus alunos; Aluno → Meu treino (ou Vincular personal, se não houver vínculo).

### F3 — Vincular personal (UC10)
1. Campo de código, aceita com ou sem hífen e em minúsculas (ver `codigo.ts`).
2. Ao validar, mostra o **nome do personal** e pede confirmação ("Vincular a Carlos?").
3. Sucesso: vai para Meu treino.

### F4 — Montar treino do aluno (UC08)
1. Personal abre o aluno. Seletor com os 7 dias (Seg a Dom), dia atual destacado.
2. Lista de exercícios do dia. Cada linha mostra: nome, séries × repetições, carga, descanso.
3. Adicionar: botão fixo no fim da lista. Abre formulário (sheet no celular, painel no desktop).
4. Editar: toque na linha. Remover: ação na linha, com confirmação leve.
5. Reordenar: arrastar (com alternativa por botões ↑ ↓ para teclado e toque).
6. Salvar: botão visível; indicar quando há alterações não salvas.

### F5 — Concluir treino (UC11, UC12)
1. Aluno abre no treino de hoje. Botão principal grande: **Concluir treino**.
2. Ao concluir: status muda para "✔ Concluído hoje" e aparece a opção **Desfazer** no mesmo dia.
3. Dia passado ou futuro: o botão não aparece; no lugar, texto explicando que só se conclui o treino de hoje.
4. Navegar para outros dias muda só a visualização, não o status de hoje.

### F6 — Desvincular (UC07, UC13)
- Personal: "Desvincular" na lista de alunos → confirmação diz: "Os treinos e o histórico de [nome] serão apagados. Essa ação não pode ser desfeita."
- Aluno: "Desvincular do Personal" no Perfil → confirmação com o mesmo tipo de aviso.
- Depois: aluno volta para Vincular personal.

### F7 — Excluir conta (UC14)
1. Pede senha atual.
2. Pede digitar **EXCLUIR** para habilitar o botão final.
3. Aviso específico por tipo:
   - Personal: "Alunos vinculados perderão os treinos e voltarão para a tela de vincular."
   - Aluno: "Seus treinos e conclusões serão apagados."
4. Sem recuperação. Mostrar isso no aviso.

### F8 — Gerar novo código (UC05)
1. Em Meu código, botão "Gerar novo código" pede confirmação: "O código atual deixará de funcionar. Alunos já vinculados continuam vinculados."
2. Depois de gerar, mostra o novo código e o botão Copiar.

---

## 4. Estados por tela

Cada tela precisa de: **carregando**, **vazio**, **erro** e **normal**.

| Tela | Vazio | Erro | Observação |
|---|---|---|---|
| Entrar / Cadastrar | — | Campo inválido; "Usuário ou senha incorretos"; "Usuário já cadastrado"; bloqueio (ver seção 5, botão desabilitado) | Ver F2 e limite de tentativas abaixo |
| Meus alunos | "Nenhum aluno ainda. Compartilhe seu código para começar." + botão Copiar código | "Não foi possível carregar seus alunos. Tentar de novo." | Mostrar "X de Y dias" na semana atual |
| Treino do aluno (personal) | "[Nome] ainda não tem treino. Adicione o primeiro exercício." | Aviso inline; não perder o que foi digitado | Dias sem exercício mostram "Descanso" |
| Meu código | Sempre tem código (criado no cadastro) | Ao gerar, falha mantém o código antigo | — |
| Vincular personal | "Digite o código que seu personal enviou." | "Código não encontrado." | Ocultar a opção se já vinculado (UC10) |
| Meu treino (aluno) | Sem personal: vai para Vincular. Personal sem treino: "Seu personal ainda não montou seu treino." | "Não foi possível carregar seu treino." | Dia sem exercício: "Dia de descanso" |
| Histórico do aluno (personal, dentro de Treino do aluno) | "Nenhuma conclusão nas semanas anteriores." | — | Lista simples por semana (UC09) |
| Perfil | — | — | Sair e Excluir conta ficam separados, com espaço entre eles |

Estado **carregando** (exigido pelo caso de uso e pela regra acima): toda tela e toda ação de envio mostram um indicador de progresso ou um placeholder do conteúdo enquanto espera o servidor. Não aparece na tabela para não repetir a mesma coluna em todas as linhas.

---

## 5. Estados de sessão e segurança (lacunas identificadas)

Estes casos estão em `use-cases.md` (UC15 e UC16), e o banco já prevê os dados que eles usam (`sessao`, `tentativa_login`).

- **Sessão expirada:** ao expirar, o usuário volta para Entrar com a mensagem "Sua sessão expirou. Entre novamente." Ao entrar de novo, volta para onde estava.
- **Muitas tentativas de login:** após várias falhas, mostrar "Muitas tentativas. Aguarde alguns minutos e tente de novo." e desabilitar o botão durante a espera. Não revelar o número exato de tentativas.
- Essas mensagens também valem para qualquer ação que exija login.

---

## 6. Mensagens de validação (já definidas em `validacao.ts`)

Usar exatamente estas, para manter o texto consistente:

- Usuário: "Use pelo menos 3 caracteres" / "Use no máximo 30 caracteres" / "Use apenas letras, números, ponto ou underline"
- Senha: "A senha deve ter no mínimo 8 caracteres"
- Confirmação: "As senhas não conferem"
- Tipo: "Escolha o tipo de conta"

---

## 7. Componentes principais

- **Seletor de dias:** 7 itens. Atual destacado, concluídos com ✔, ícone + texto + cor.
- **Item de exercício:** nome em destaque; séries × repetições em número grande; carga e descanso secundários; observação recolhida.
- **Botão Concluir:** o maior elemento da tela do aluno. Estados: pendente, concluído, desfazer.
- **Card de código:** código em fonte monoespaçada, botão Copiar com confirmação visual ("Copiado").
- **Confirmação destrutiva:** modal com título, texto do efeito e dois botões. O botão destrutivo nunca é o padrão.

---

## 8. Acessibilidade

- Alvo de toque mínimo de **44 × 44 px**.
- Contraste mínimo **4.5:1** em texto; **3:1** em ícones e bordas de campo.
- Foco visível em todos os elementos interativos.
- Campos com rótulo visível (não só placeholder).
- Mensagens de erro anunciadas para leitor de tela.
- Respeitar a preferência de movimento reduzido.

---

## 9. Tempo e datas

- "Hoje" segue o fuso de São Paulo (`datas.ts`).
- Se a virada do dia acontecer com o app aberto, a tela atualiza sozinha ou ao voltar ao foco.
- Texto de data sempre em português (ex.: "Segunda, 21/12").

---

## 10. Estado no Figma e decisões

Arquivo: `2VyEEvc1g9phKtbR9Kk9da` (página "Page 1").
Coleção de variáveis **Tema**, modo **Escuro**: bg `#0F1115`, surface `#1A1D24`, surface2 `#242933`, border `#2E3440`, text `#F2F4F7`, muted `#9AA4B2`, primary `#22C55E`, onPrimary `#0F1115`, danger `#F87171`.
Telas construídas (v2, histórico): aluno em 390×844 (Entrar, Entrar — erro, Cadastrar, Meu treino hoje/descanso/sem treino, Vincular, Vincular — código inválido, Perfil com Sair e Excluir) e personal em 1440×900 (Meus alunos, vazio, Treino do aluno, Meu código, Perfil).
**Versão 3 (atual):** coleção **Tema** com dois modos:
- **Proposta** (padrão atual, aplicado a todas as telas): bg `#0A0A0B`, surface `#141417`, surface2 `#1E1E23`, border `#2A2A31`, text `#F5F5F7`, muted `#A1A1AA`, primary `#C6F432` (lima), onPrimary `#0A0A0B`, danger `#FF6B6B`. Cantos de cartões 16–20 px.
- **Escuro** (original v1, preservado): os valores da v1 listados acima. Para voltar, troque o modo das telas para "Escuro" em Variáveis → Tema.

Telas da v3: aluno em celular (9 telas, incluindo Perfil com **Desvincular do Personal**); aluno em desktop (Entrar, Cadastrar, Meu treino de hoje, Vincular personal, Perfil); personal em celular (Meus alunos, vazio, Treino do aluno, Adicionar exercício, Meu código, Perfil); personal em desktop (Meus alunos, vazio, Treino do aluno com colunas Séries, Carga, Descanso e Observação, Meu código, Perfil). Quadro **Paleta de cores — modo Proposta** com amostras ligadas às variáveis.

Adicionado na v3.2 (Figma, celular): **17** Meu treino concluído (status "✔ Concluído hoje" com Desfazer, conforme F5); **18** confirmação de desvincular do personal (texto da F6); **19** confirmação de excluir conta, com senha e campo EXCLUIR, botão final desabilitado até digitar (F7); **20** confirmação de gerar novo código (F8). As confirmações 18 a 20 são mostradas como folha de confirmação sobre a tela.

Adicionado na v3.3: **21** Meu treino concluído em desktop; **22** Histórico do aluno em celular e **23** em desktop (UC09: semana atual dia a dia e semanas anteriores). Ajustes: o ✔ dos dias aparece na mesma linha do nome ("Ter ✔"); setas ↑ ↓ viraram ícones vetoriais ligados à cor de texto; "Alunos" virou "Meus alunos" no menu do celular; botões do desktop com cerca de 44 px de altura.
Correção v2: a tela de descanso mostrava "Domingo, 26/12", que é sábado. Corrigido para "Domingo, 27/12".

**Componentes (v3.4, página "Componentes" no Figma):**
- **Botão** — propriedades: Tipo (Primário, Secundário, Perigo), Tamanho (Médio, Grande), texto editável "Rótulo".
- **Chip de dia** — Estado (Padrão, Selecionado, Concluído), texto editável "Rótulo".
- **Campo** — Estado (Normal, Erro), textos editáveis "Rótulo", "Placeholder" e "Mensagem" (a mensagem só aparece no estado Erro).
- As telas usam instâncias desses componentes: 40 botões, 49 chips e 17 campos foram trocados. Os botões de ícone (↑ ↓) continuam como quadros comuns, porque o componente aceita só texto.
- Os cartões de exercício e os quadros de cabeçalho ainda não são componentes.

**Padrões provisórios (para revisão):** Inter e sidebar fixa no desktop do personal. A cor primária atual é o lima da Proposta (v3); o verde da v1 foi mantido no modo Escuro. Podem ser trocados.

**Ainda pendentes (lista única; a versão anterior tinha duas listas repetidas):**
1. **Identidade visual:** paleta e tipografia definitivas, e o tom da marca. Hoje a Proposta (v3) é provisória.
2. **Ícones:** hoje usamos setas de texto (↑ ↓); falta escolher a biblioteca.
3. **Teclado no celular para repetições:** numérico ou texto livre? O campo aceita "10-12" e "até a falha", então o texto livre é necessário de qualquer forma; a dúvida é só o teclado padrão.
4. **Modo claro:** não previsto por enquanto.

**Decidido:**
- Modo escuro terá na primeira versão (a Figma já usa o modo Escuro). Academias costumam ser escuras, o que favorece o modo escuro para o aluno. Os estados de contraste da seção 8 valem para os dois temas.
- Layout do personal em desktop: **telas separadas** (Meus alunos e Treino do aluno são telas diferentes, não lista e detalhe lado a lado).
- Personal no celular: **versão completa**, com as mesmas funções do desktop.
- Site **responsivo** (uma base que se adapta a celular e desktop).
- Cor primária: verde original mantido como modo "Escuro"; a proposta nova usa lima. Se não gostar, volta-se ao modo "Escuro".
- Rótulo do botão do aluno: **"Desvincular do Personal"** (antes "Sair do personal").
