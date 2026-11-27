import "server-only";

/**
 * Checagem do botão "Testar agora". Mesma regra da Edge Function (supabase/functions/monitorar):
 * até 10 s de espera, segue redirecionamentos, HTTP abaixo de 400 = no ar.
 */
const TIMEOUT_MS = 10_000;

export type ResultadoChecagem = { ok: boolean; http_status: number | null; response_ms: number | null; error: string | null };

function traduzirErro(e: unknown): string {
  const nome = e instanceof Error ? e.name : "";
  const texto = e instanceof Error ? `${e.message} ${String((e as { cause?: unknown }).cause ?? "")}` : String(e);
  if (nome === "TimeoutError" || nome === "AbortError") return `Sem resposta em ${TIMEOUT_MS / 1000} s`;
  if (/dns|ENOTFOUND|getaddrinfo|lookup address/i.test(texto)) return "Endereço não encontrado (DNS)";
  if (/certificate|cert|ssl|tls/i.test(texto)) return "Certificado de segurança (SSL) inválido";
  if (/refused|ECONNREFUSED/i.test(texto)) return "Conexão recusada pelo servidor";
  if (/reset|ECONNRESET|closed/i.test(texto)) return "Conexão interrompida";
  return `Falha de conexão: ${texto}`.slice(0, 300);
}

export async function checarSite(url: string): Promise<ResultadoChecagem> {
  const inicio = performance.now();
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "User-Agent": "PainelMonitor/1.0 (+checagem de disponibilidade)", Accept: "text/html,*/*" },
    });
    const ms = Math.round(performance.now() - inicio);
    await res.body?.cancel();
    return { ok: res.status < 400, http_status: res.status, response_ms: ms, error: res.status < 400 ? null : `HTTP ${res.status}` };
  } catch (e) {
    return { ok: false, http_status: null, response_ms: null, error: traduzirErro(e) };
  }
}
