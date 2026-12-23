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
        <div className="campo" style={{ marginTop: 16 }}>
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
        <p className="texto-secundario" style={{ marginTop: 16 }}>Nenhum aluno encontrado para &quot;{busca.trim()}&quot;.</p>
      ) : (
        <ul className="lista-alunos">
          {visiveis.map((aluno) => (
            <li key={aluno.id} className="cartao aluno-linha">
              <span className="avatar avatar--pequeno" aria-hidden="true">{aluno.username.charAt(0).toUpperCase()}</span>
              <div className="aluno-linha__info">
                <strong className="aluno-linha__nome">{aluno.username}</strong>
                {aluno.diasComTreino > 0 ? (
                  <progress
                    value={progressoSemana(aluno.concluidos, aluno.diasComTreino)}
                    max={1}
                    aria-label={`Semana de ${aluno.username}`}
                  />
                ) : (
                  <span className="texto-secundario">Sem treino montado</span>
                )}
              </div>
              <span className="aluno-linha__resumo">{resumoSemana(aluno.concluidos, aluno.diasComTreino)}</span>
              <Link href={`/personal/alunos/${aluno.id}`} className="botao botao--secundario aluno-linha__abrir">
                Abrir treino
              </Link>
              <details className="menu">
                <summary aria-label={`Mais ações para ${aluno.username}`}>⋯</summary>
                <div className="menu__conteudo">
                  <BotaoComConfirmacao
                    rotulo="Desvincular"
                    titulo={`Desvincular ${aluno.username}?`}
                    texto={`Os treinos e o histórico de ${aluno.username} serão apagados. Essa ação não pode ser desfeita.`}
                    rotuloConfirmar="Desvincular"
                    acao={desvincularAlunoAction}
                    campos={{ alunoId: aluno.id }}
                    perigo
                    classeBotao="menu__item menu__item--perigo"
                  />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
