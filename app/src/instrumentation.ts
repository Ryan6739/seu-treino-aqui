// Roda uma vez quando o servidor sobe (Next.js instrumentation). O código de Node fica em
// instrumentation-node.ts, para não ser compilado para o Edge Runtime.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { agendarLimpeza } = await import("./instrumentation-node");
    agendarLimpeza();
  }
}
