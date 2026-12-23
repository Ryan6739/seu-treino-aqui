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
    <main className="pagina pagina--com-nav pagina--largo">
      <h1 className="titulo-tela">Meu código</h1>

      {novo && (
        <p role="status" className="aviso" style={{ marginTop: 16 }}>
          Novo código gerado.
        </p>
      )}

      <section className="cartao codigo-cartao" aria-labelledby="titulo-codigo">
        <h2 id="titulo-codigo" className="titulo-cartao">Código de convite</h2>
        <p className="codigo-convite" aria-label={`Código ${codigo.split("").join(" ")}`}>
          {codigo}
        </p>
        <p className="texto-secundario">Envie por fora do app. Não expira.</p>
        <CompartilharCodigo codigo={codigo} />
      </section>

      <p className="texto-secundario" style={{ marginTop: 16 }}>
        Seus alunos digitam este código para se vincular a você.
      </p>

      <div style={{ marginTop: 24 }}>
        <BotaoComConfirmacao
          rotulo="Gerar novo código"
          titulo="Gerar um novo código?"
          texto="O código atual deixará de funcionar. Alunos já vinculados continuam vinculados."
          rotuloConfirmar="Gerar novo código"
          acao={regenerarCodigoAction}
          classeBotao="botao botao--secundario botao--largo"
        />
      </div>
    </main>
  );
}
