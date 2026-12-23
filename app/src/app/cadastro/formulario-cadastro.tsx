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
    <form action={acao}>
      {voltar && <input type="hidden" name="voltar" value={voltar} />}

      <fieldset>
        <legend>Tipo de conta (não pode ser alterado depois)</legend>
        <label>
          <input type="radio" name="tipo" value="PERSONAL" defaultChecked={tipoEscolhido === "PERSONAL"} required />
          Sou personal (monto treinos)
        </label>
        <label>
          <input type="radio" name="tipo" value="ALUNO" defaultChecked={tipoEscolhido === "ALUNO"} />
          Sou aluno (recebo treinos)
        </label>
      </fieldset>

      <div>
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
        <p id="username-ajuda">3 a 30 caracteres: letras, números, ponto ou underline.</p>
        {campos.username && <p role="alert">{campos.username}</p>}
      </div>

      <CampoSenha
        id="senha"
        name="senha"
        rotulo="Senha"
        autoComplete="new-password"
        erro={campos.senha}
        required
      />
      <p>Guarde sua senha: ainda não há recuperação por e-mail.</p>

      <CampoSenha
        id="confirmarSenha"
        name="confirmarSenha"
        rotulo="Confirmar senha"
        autoComplete="new-password"
        erro={campos.confirmarSenha}
        required
      />

      {estado?.erro && !campos.username && <p role="alert">{estado.erro}</p>}

      <button type="submit" disabled={enviando}>
        {enviando ? "Criando conta..." : "Criar conta"}
      </button>

      <p>
        Já tem conta? <Link href="/login">Entrar</Link>
      </p>
    </form>
  );
}
