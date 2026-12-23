"use client";

import { useActionState } from "react";
import { concluirHojeAction, desfazerHojeAction, type EstadoConclusao } from "../acoes";

/** Botão Concluir (design 7.3): pendente, enviando, concluído com Desfazer, erro. */
export function BotaoConcluir({ concluido }: { concluido: boolean }) {
  const [estadoConcluir, concluir, concluindo] = useActionState<EstadoConclusao, FormData>(concluirHojeAction, null);
  const [estadoDesfazer, desfazer, desfazendo] = useActionState<EstadoConclusao, FormData>(desfazerHojeAction, null);

  if (concluido) {
    return (
      <form action={desfazer}>
        <p role="status">✔ Concluído hoje</p>
        <button type="submit" disabled={desfazendo}>
          {desfazendo ? "Desfazendo..." : "Desfazer"}
        </button>
        {estadoDesfazer?.erro && <p role="alert">{estadoDesfazer.erro}</p>}
      </form>
    );
  }

  return (
    <form action={concluir}>
      <button type="submit" disabled={concluindo}>
        {concluindo ? "Concluindo..." : "Concluir treino"}
      </button>
      {estadoConcluir?.erro && <p role="alert">{estadoConcluir.erro}</p>}
    </form>
  );
}
