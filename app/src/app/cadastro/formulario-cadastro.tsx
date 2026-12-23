"use client";

import { useActionState } from "react";
import Link from "next/link";
import { cadastrarAction, type EstadoForm } from "../acoes-acesso";
import { CampoSenha } from "../componentes/campo-senha";

export function FormularioCadastro({ voltar }: { voltar?: string }) {
  const [estado, acao, enviando] = useActionState<EstadoForm, FormData>(cadastrarAction, null);
  const campos = estado?.campos ?? {};
  const tipoEscolhido = estado?.valores?.tipo;

  return (
    <form action={acao} className="formulario">
      {voltar && <input type="hidden" name="voltar" value={voltar} />}

      <fieldset className="grupo-tipo">
        <legend className="campo-legenda">Tipo de conta</legend>
        <div className="cartoes-tipo">
          <label className="cartao-tipo">
            <input type="radio" name="tipo" value="PERSONAL" defaultChecked={tipoEscolhido === "PERSONAL"} required />
            <span className="cartao-tipo__titulo">Sou personal</span>
            <span className="cartao-tipo__texto">Monto treinos para meus alunos</span>
          </label>
          <label className="cartao-tipo">
            <input type="radio" name="tipo" value="ALUNO" defaultChecked={tipoEscolhido === "ALUNO"} />
            <span className="cartao-tipo__titulo">Sou aluno</span>
            <span className="cartao-tipo__texto">Recebo treinos do meu personal</span>
          </label>
        </div>
        <p className="texto-ajuda">O tipo da conta não pode ser alterado depois.</p>
      </fieldset>

      <div className="campo">
        <label htmlFor="username">Usuário</label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={estado?.valores?.username ?? ""}
          aria-invalid={campos.username ? true : undefined}
          aria-describedby="username-ajuda"
          required
        />
        <p id="username-ajuda" className="texto-ajuda">
          3 a 30 caracteres: letras, números, ponto ou underline.
        </p>
        {campos.username && <p role="alert" className="erro">{campos.username}</p>}
      </div>

      <CampoSenha
        id="senha"
        name="senha"
        rotulo="Senha"
        autoComplete="new-password"
        erro={campos.senha}
        required
      />
      <p className="texto-ajuda">
        Mínimo de 8 caracteres. Guarde sua senha: ainda não há recuperação por e-mail.
      </p>

      <CampoSenha
        id="confirmarSenha"
        name="confirmarSenha"
        rotulo="Confirmar senha"
        autoComplete="new-password"
        erro={campos.confirmarSenha}
        required
      />

      {estado?.erro && !campos.username && <p role="alert" className="erro">{estado.erro}</p>}

      <button type="submit" className="botao botao--primario" disabled={enviando}>
        {enviando ? "Criando conta..." : "Criar conta"}
      </button>

      <p className="rodape-formulario">
        Já tem conta?{" "}
        <Link href="/login" className="link">Entrar</Link>
      </p>
    </form>
  );
}
