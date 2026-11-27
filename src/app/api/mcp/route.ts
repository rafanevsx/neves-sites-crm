import { atenderMCP, tokenDaRequisicao } from "@/lib/mcp/servidor";

/** Conector MCP com o token no cabeçalho: Authorization: Bearer pcrm_... */
const atender = (req: Request) => atenderMCP(req, tokenDaRequisicao(req));
export { atender as GET, atender as POST, atender as DELETE };
