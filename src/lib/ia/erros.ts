import { APICallError, RetryError } from "ai";

/** Erro do provedor em português, sem nunca repetir a chave ou detalhes internos. */
export function erroAmigavel(erro: unknown): string {
  const base = RetryError.isInstance(erro) ? erro.lastError : erro;
  if (APICallError.isInstance(base)) {
    const s = base.statusCode ?? 0;
    const corpo = (base.responseBody ?? "").toLowerCase();
    if (s === 401 || s === 403) return "A chave de IA foi recusada pelo provedor. Confira se ela está certa e ativa.";
    if (s === 402 || /quota|insufficient|credit|billing|saldo/.test(corpo)) return "A conta do provedor está sem saldo ou cota. Confira o painel do provedor.";
    if (s === 429) return "O provedor pediu uma pausa (limite de uso). Espere um pouco e tente de novo.";
    if (s === 404 || /model/.test(corpo)) return "O provedor não reconheceu o modelo escolhido. Confira o nome do modelo.";
    if (s >= 500) return "O provedor de IA está instável agora. Tente de novo em instantes.";
  }
  if (erro instanceof Error && /abort|timeout/i.test(erro.name + erro.message)) return "A resposta demorou demais e foi interrompida. Tente uma pergunta mais curta.";
  return "Não foi possível falar com a IA agora. Tente de novo em instantes.";
}
