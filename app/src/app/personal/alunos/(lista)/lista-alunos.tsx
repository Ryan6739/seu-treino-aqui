"use client";

import { useState } from "react";
import Link from "next/link";
import { progressoSemana, resumoSemana } from "@/lib/semana";
import { BotaoComConfirmacao } from "../../../componentes/botao-com-confirmacao";
import { desvincularAlunoAction } from "../../acoes";

type Aluno = { id: string; username: string; concluidos: number; diasComTreino: number };

// Busca aparece só com mais de 8 alunos (design-uxui.md, seção 4)
const LIMITE_SEM_BUSCA = 8;

export function ListaAlunos({ alunos }: { alunos: Aluno[] }) {
  const [busca, setBusca] = useState("");
  const termo = busca.trim().toLowerCase();
  const visiveis = termo ? alunos.filter((a) => a.username.toLowerCase().includes(termo)) : alunos;

  return (
    <>
      {alunos.length > LIMITE_SEM_BUSCA && (
        <div>
          <label htmlFor="busca-aluno">Buscar aluno</label>
          <input
            id="busca-aluno"
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            autoCapitalize="none"
            spellCheck={false}
          />
        </div>
      )}

      {visiveis.length === 0 ? (
        <p>Nenhum aluno encontrado para &quot;{busca.trim()}&quot;.</p>
      ) : (
        <ul>
          {visiveis.map((aluno) => (
            <li key={aluno.id}>
              <span aria-hidden="true">{aluno.username.charAt(0).toUpperCase()}</span>
              <strong>{aluno.username}</strong>
              <span>{resumoSemana(aluno.concluidos, aluno.diasComTreino)}</span>
              {aluno.diasComTreino > 0 && (
                <progress
                  value={progressoSemana(aluno.concluidos, aluno.diasComTreino)}
                  max={1}
                  aria-label={`Semana de ${aluno.username}`}
                />
              )}
              <Link href={`/personal/alunos/${aluno.id}`}>Abrir treino</Link>
              <BotaoComConfirmacao
                rotulo="Desvincular"
                titulo={`Desvincular ${aluno.username}?`}
                texto={`Os treinos e o histórico de ${aluno.username} serão apagados. Essa ação não pode ser desfeita.`}
                rotuloConfirmar="Desvincular"
                acao={desvincularAlunoAction}
                campos={{ alunoId: aluno.id }}
                perigo
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
