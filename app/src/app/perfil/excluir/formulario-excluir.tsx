"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { CampoSenha } from "../../componentes/campo-senha";
import { excluirContaAction, type EstadoExclusao } from "../acoes";

const confirmou = (texto: string) => texto.trim().toUpperCase() === "EXCLUIR";

/**
 * F7: senha atual + digitar EXCLUIR. O botão fica desabilitado até as duas condições,
 * e o texto de ajuda diz por quê (design seção 9). O servidor confere tudo de novo.
 */
export function FormularioExcluir() {
  const [estado, acao, enviando] = useActionState<EstadoExclusao, FormData>(excluirContaAction, null);
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const campos = estado?.campos ?? {};
  const pronto = senha.length > 0 && confirmou(confirmacao);

  return (
    <form action={acao} className="formulario">
      <CampoSenha
        id="senha"
        name="senha"
        rotulo="Senha atual"
        autoComplete="current-password"
        value={senha}
        onChange={(e) => setSenha(e.target.value)}
        erro={campos.senha}
        required
      />

      <div className="campo">
        <label htmlFor="confirmacao">Digite EXCLUIR para confirmar</label>
        <input
          id="confirmacao"
          name="confirmacao"
          value={confirmacao}
          onChange={(e) => setConfirmacao(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={campos.confirmacao ? true : undefined}
          aria-describedby="confirmacao-ajuda"
          required
        />
        {campos.confirmacao && <p role="alert" className="erro">{campos.confirmacao}</p>}
      </div>

      {estado?.erro && !campos.senha && !campos.confirmacao && <p role="alert" className="erro">{estado.erro}</p>}

      {!pronto && (
        <p id="confirmacao-ajuda" className="texto-ajuda">Para habilitar o botão, informe sua senha e digite EXCLUIR.</p>
      )}
      <button type="submit" className="botao botao--perigo" disabled={!pronto || enviando} data-perigo="">
        {enviando ? "Excluindo..." : "Excluir minha conta"}
      </button>
      <Link href="/perfil" className="botao botao--secundario">Cancelar</Link>
    </form>
  );
}
