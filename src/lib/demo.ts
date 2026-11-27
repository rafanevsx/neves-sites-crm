/**
 * Modo demonstração (painel público para testar no celular). Só liga com NEXT_PUBLIC_MODO_DEMO=1.
 * Instalação normal de aluno: deixe a variável vazia e nada disto acontece.
 *
 * No modo demonstração:
 * - quem chega em "/" vê a capa (/demo); "Abrir o painel" entra direto, sem tela de login
 *   (o servidor entra com DEMO_EMAIL / DEMO_SENHA, variáveis só do servidor, nunca no repositório);
 * - envio de imagens, verificação em duas etapas, exportação e mudanças de conta ficam bloqueados
 *   (na tela e no servidor); o resto funciona de verdade;
 * - os dados voltam ao exemplo a cada hora (supabase/demo-publica/demo-modo.sql, fora das migrations normais).
 */
export const MODO_DEMO = process.env.NEXT_PUBLIC_MODO_DEMO === "1";

export const REPO_URL = "https://github.com/d1g4odev/painel-crm-sites";

/** Crédito do autor (só na demonstração e na prévia; o painel do aluno não mostra). */
export const AUTOR = { nome: "@devjuninho", url: "https://x.com/devjuninho" } as const;

export const AVISOS_DEMO = {
  upload: "Na demonstração o envio de imagens fica desligado. No seu painel você envia a sua logo e a sua foto.",
  mfa: "Na demonstração a verificação em duas etapas fica desligada, porque a conta é compartilhada. No seu painel ela funciona normalmente.",
  exportar: "Na demonstração a exportação fica desligada. No seu painel você baixa tudo em JSON ou planilha.",
  conta: "Na demonstração a conta é compartilhada e não pode ser alterada.",
} as const;
