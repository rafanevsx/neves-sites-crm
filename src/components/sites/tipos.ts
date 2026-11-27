/** Dados de cada coluna da visualização "Saúde dos sites". */
export type ColunaSite = { id: string; nome: string; cliente: string; status: "up" | "down" | null; ms: number | null; uptime30: number | null };

/** Altura de 0 a 1: o site mais lento da lista fica com a coluna mais alta. */
export const ALTURA_FORA = 0.5; // fora do ar: altura fixa e bem visível (não há tempo de resposta)
export const alturaColuna = (c: ColunaSite, maxMs: number) => (c.status === "down" ? ALTURA_FORA : c.ms == null ? 0.08 : Math.min(1, 0.2 + (c.ms / Math.max(maxMs, 1)) * 0.8));

/**
 * Ordem na grade (preenchida de trás para a frente): colunas mais altas no fundo,
 * mais baixas na frente e os sites FORA DO AR na fileira mais próxima da câmera. Assim nada importante fica escondido.
 */
export function ordenarColunas(colunas: ColunaSite[]) {
  const peso = (c: ColunaSite) => (c.status === "down" ? -1 : c.ms ?? 0);
  return [...colunas].sort((a, b) => peso(b) - peso(a));
}
export const maiorTempo = (colunas: ColunaSite[]) => Math.max(...colunas.map((c) => c.ms ?? 0), 300);

/** Cores fixas da cena (a cor de status do tema não é lida pelo WebGL). */
export const COR_STATUS = { up: "#2fb673", down: "#ec4f4f", nenhum: "#8b909a" } as const;
/** Fundo do rótulo "Fora do ar": vermelho mais escuro, para o texto branco ter contraste (cerca de 5:1). */
export const COR_ROTULO_FORA = "#c62f2f";
export const corColuna = (c: ColunaSite) => (c.status === "up" ? COR_STATUS.up : c.status === "down" ? COR_STATUS.down : COR_STATUS.nenhum);

/** Distribui as colunas numa grade quadrada. */
export function grade(n: number) {
  const lado = Math.max(1, Math.ceil(Math.sqrt(n)));
  return { lado, pos: (i: number) => ({ col: i % lado, lin: Math.floor(i / lado) }) };
}
