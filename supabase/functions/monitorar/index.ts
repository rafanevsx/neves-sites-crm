// Edge Function "monitorar": abre cada site com monitoramento ligado, mede o tempo de resposta
// e grava o resultado em site_checks. Quem chama a cada 5 minutos é o pg_cron (via pg_net).
//
// Segurança:
// - A função é publicada com verify_jwt = false (o pg_cron não tem login). Em troca, toda chamada
//   precisa do cabeçalho x-monitor-secret, conferido contra o segredo "monitor_secret" do Vault.
// - A chave secreta (service role) só existe aqui dentro, no servidor do Supabase. Nunca no navegador.
// - O token do Telegram é um segredo da função (supabase secrets set), não fica no banco.
//
// Sem bibliotecas: só fetch. Roda no Deno da Supabase.

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const TELEGRAM_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const TELEGRAM_CHAT = Deno.env.get("TELEGRAM_CHAT_ID") ?? "";

const TIMEOUT_MS = 10_000; // site que não responde em 10 s conta como fora do ar
const SIMULTANEOS = 15; // quantos sites são abertos ao mesmo tempo

type Site = { id: string; name: string; url: string; last_status: "up" | "down" | null; status_changed_at: string | null };
type Resultado = { ok: boolean; http_status: number | null; response_ms: number | null; error: string | null };

const rest = (path: string, init: RequestInit = {}) =>
  fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });

async function checarUmaVez(url: string): Promise<Resultado> {
  const inicio = performance.now();
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "User-Agent": "PainelMonitor/1.0 (+checagem de disponibilidade)", Accept: "text/html,*/*" },
    });
    const ms = Math.round(performance.now() - inicio);
    await res.body?.cancel(); // não precisamos do conteúdo, só do código e do tempo
    return { ok: res.status < 400, http_status: res.status, response_ms: ms, error: res.status < 400 ? null : `HTTP ${res.status}` };
  } catch (e) {
    return { ok: false, http_status: null, response_ms: null, error: traduzirErro(e) };
  }
}

// Mesmas mensagens usadas no botão "Testar agora" do painel (src/lib/monitor.ts).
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

// Antes de dizer que caiu, tenta de novo uma vez (evita alarme falso por um soluço de rede).
async function checar(url: string): Promise<Resultado> {
  const primeira = await checarUmaVez(url);
  if (primeira.ok) return primeira;
  await new Promise((r) => setTimeout(r, 2000));
  return checarUmaVez(url);
}

async function emLotes<T, R>(itens: T[], tamanho: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const saida: R[] = [];
  for (let i = 0; i < itens.length; i += tamanho) saida.push(...(await Promise.all(itens.slice(i, i + tamanho).map(fn))));
  return saida;
}

async function avisarTelegram(texto: string) {
  if (!TELEGRAM_TOKEN || !TELEGRAM_CHAT) return;
  try {
    await fetch(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: TELEGRAM_CHAT, text: texto, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    // aviso que falhou não pode derrubar a checagem
  }
}

function duracao(desde: string | null) {
  if (!desde) return "";
  const min = Math.max(1, Math.round((Date.now() - new Date(desde).getTime()) / 60000));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Use POST.", { status: 405 });

  const segredo = req.headers.get("x-monitor-secret") ?? "";
  const conf = await rest("rpc/monitor_segredo_confere", { method: "POST", body: JSON.stringify({ p_segredo: segredo }) });
  if (!conf.ok || (await conf.json()) !== true) return new Response("Não autorizado.", { status: 401 });

  const lista = await rest("sites?select=id,name,url,last_status,status_changed_at&monitor=eq.true&order=name");
  if (!lista.ok) return new Response(`Erro ao ler os sites: ${await lista.text()}`, { status: 500 });
  const sites = (await lista.json()) as Site[];

  const agora = new Date().toISOString();
  const resultados = await emLotes(sites, SIMULTANEOS, async (s) => ({ site: s, r: await checar(s.url) }));

  if (resultados.length) {
    const grava = await rest("site_checks", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(resultados.map(({ site, r }) => ({ site_id: site.id, checked_at: agora, source: "cron", ...r }))),
    });
    if (!grava.ok) return new Response(`Erro ao gravar: ${await grava.text()}`, { status: 500 });
  }

  // avisos só quando o estado muda (caiu / voltou), para não mandar mensagem a cada 5 minutos
  for (const { site, r } of resultados) {
    if (!r.ok && site.last_status !== "down") {
      await avisarTelegram(`Fora do ar: ${site.name}\n${site.url}\n${r.error ?? "sem resposta"}`);
    } else if (r.ok && site.last_status === "down") {
      await avisarTelegram(`Voltou ao ar: ${site.name}\n${site.url}\nFicou fora por ${duracao(site.status_changed_at)}. Resposta em ${r.response_ms} ms.`);
    }
  }

  const fora = resultados.filter(({ r }) => !r.ok).length;
  return Response.json({ checados: resultados.length, no_ar: resultados.length - fora, fora_do_ar: fora });
});
