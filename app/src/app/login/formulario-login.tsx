"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { entrarAction, type EstadoForm } from "../acoes-acesso";
import { CampoSenha } from "../componentes/campo-senha";

// Mesma janela do servidor (UC16): 15 minutos
const JANELA_BLOQUEIO_MS = 15 * 60 * 1000;

export function FormularioLogin({ voltar, aviso }: { voltar?: string; aviso?: string }) {
  const [estado, acao, enviando] = useActionState<EstadoForm, FormData>(entrarAction, null);
  const [bloqueado, setBloqueado] = useState(false);

  // Desabilita o botão durante a espera e libera de novo quando ela termina
  useEffect(() => {
    if (!estado?.bloqueado) return;
    setBloqueado(true);
    const relogio = setTimeout(() => setBloqueado(false), JANELA_BLOQUEIO_MS);
    return () => clearTimeout(relogio);
  }, [estado]);

  return (
    <form action={acao} className="formulario">
      {voltar && <input type="hidden" name="voltar" value={voltar} />}

      {aviso && !estado?.erro && <p role="status" className="aviso">{aviso}</p>}

      <div className="campo">
        <label htmlFor="username">Usuário</label>
        <input
          id="username"
          name="username"
          placeholder="seu.usuario"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={estado?.valores?.username ?? ""}
          required
        />
      </div>

      <CampoSenha id="senha" name="senha" rotulo="Senha" required />

      {estado?.erro && <p role="alert" className="erro">{estado.erro}</p>}

      <button type="submit" className="botao botao--primario" disabled={enviando || bloqueado}>
        {enviando ? "Entrando..." : "Entrar"}
      </button>

      <p className="rodape-formulario">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="link">Cadastre-se</Link>
      </p>
    </form>
  );
}
