"use client";

import { useActionState } from "react";
import { concluirHojeAction, desfazerHojeAction, type EstadoConclusao } from "../acoes";

/** Botão Concluir (design 7.3): pendente, enviando, concluído com Desfazer, erro. */
export function BotaoConcluir({ concluido }: { concluido: boolean }) {
  const [estadoConcluir, concluir, concluindo] = useActionState<EstadoConclusao, FormData>(concluirHojeAction, null);
  const [estadoDesfazer, desfazer, desfazendo] = useActionState<EstadoConclusao, FormData>(desfazerHojeAction, null);

  if (concluido) {
    return (
      <form action={desfazer} className="conclusao">
        <p role="status" className="conclusao__titulo">✔ Concluído hoje</p>
        <p className="texto-secundario">Você pode desfazer até o fim do dia.</p>
        <button type="submit" className="botao botao--secundario" disabled={desfazendo}>
          {desfazendo ? "Desfazendo..." : "Desfazer"}
        </button>
        {estadoDesfazer?.erro && <p role="alert" className="erro">{estadoDesfazer.erro}</p>}
      </form>
    );
  }

  return (
    <form action={concluir}>
      <button type="submit" className="botao botao--primario botao--grande" disabled={concluindo}>
        {concluindo ? "Concluindo..." : "Concluir treino"}
      </button>
      {estadoConcluir?.erro && <p role="alert" className="erro">{estadoConcluir.erro}</p>}
    </form>
  );
}
