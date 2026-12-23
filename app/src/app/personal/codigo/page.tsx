import { exigirSessao } from "@/server/guardas";
import { obterCodigo } from "@/server/servicos/codigo";
import { BotaoComConfirmacao } from "../../componentes/botao-com-confirmacao";
import { CompartilharCodigo } from "../../componentes/compartilhar-codigo";
import { regenerarCodigoAction } from "../acoes";

export const metadata = { title: "Meu código · Ritmo" };

// UC04 e UC05: o código de convite e a opção de gerar outro
export default async function PaginaMeuCodigo({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  const personal = await exigirSessao("PERSONAL");
  const { novo } = await searchParams;
  const codigo = await obterCodigo(personal.id);

  return (
    <main>
      <h1>Meu código</h1>
      <p>Envie este código para seus alunos. Eles digitam o código para se vincular a você.</p>

      {novo && <p role="status">Novo código gerado.</p>}

      <p>
        <code style={{ fontFamily: "ui-monospace, monospace" }} aria-label={`Código ${codigo.split("").join(" ")}`}>
          {codigo}
        </code>
      </p>

      <CompartilharCodigo codigo={codigo} />

      <BotaoComConfirmacao
        rotulo="Gerar novo código"
        titulo="Gerar um novo código?"
        texto="O código atual deixará de funcionar. Alunos já vinculados continuam vinculados."
        rotuloConfirmar="Gerar novo código"
        acao={regenerarCodigoAction}
      />
    </main>
  );
}
