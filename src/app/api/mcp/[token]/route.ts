import { atenderMCP, tokenDaRequisicao } from "@/lib/mcp/servidor";

/** Conector MCP com o token no endereço (para apps que só aceitam URL, como o conector do Claude). */
async function atender(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return atenderMCP(req, tokenDaRequisicao(req, token));
}
export { atender as GET, atender as POST, atender as DELETE };
