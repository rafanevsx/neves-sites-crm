import { convertToModelMessages, createUIMessageStreamResponse, isStepCount, streamText, toUIMessageStream, type UIMessage } from "ai";
import { NextResponse, type NextRequest } from "next/server";
import { MODO_DEMO } from "@/lib/demo";
import { hojeISO, dataCurta } from "@/lib/format";
import { erroAmigavel } from "@/lib/ia/erros";
import { criarFerramentas } from "@/lib/ia/ferramentas";
import { criarModelo } from "@/lib/ia/modelo";
import { modeloValido, provedorValido, type Provedor } from "@/lib/ia/provedores";
import { instrucoes } from "@/lib/ia/sistema";
import { lerSettings } from "@/lib/marca";
import { assertAdmin } from "@/lib/supabase/admin-guard";

export const maxDuration = 60;

const MAX_MENSAGENS = 24;
const MAX_CARACTERES = 4000;

// demonstração: limite simples por IP (memória da instância; suficiente para conter abuso casual)
const janelas = new Map<string, { inicio: number; n: number }>();
function dentroDoLimite(ip: string) {
  const agora = Date.now();
  const j = janelas.get(ip);
  if (!j || agora - j.inicio > 10 * 60_000) {
    janelas.set(ip, { inicio: agora, n: 1 });
    return true;
  }
  j.n += 1;
  return j.n <= 20;
}

const erro = (texto: string, status: number) => NextResponse.json({ erro: texto }, { status });

export async function POST(req: NextRequest) {
  let supabase;
  try {
    supabase = await assertAdmin();
  } catch {
    return erro("Entre no painel primeiro.", 401);
  }

  let corpo: { messages?: UIMessage[] };
  try {
    corpo = await req.json();
  } catch {
    return erro("Requisição inválida.", 400);
  }
  const mensagens = (corpo.messages ?? []).slice(-MAX_MENSAGENS);
  if (!mensagens.length || JSON.stringify(mensagens).length > MAX_MENSAGENS * MAX_CARACTERES) return erro("Conversa grande demais. Comece uma nova.", 400);

  // de onde vem a chave
  let provedor: Provedor;
  let modelo: string;
  let chave: string | null;
  if (MODO_DEMO) {
    // a chave do visitante vem só nesta requisição; não é guardada nem registrada
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!dentroDoLimite(ip)) return erro("Muitas perguntas seguidas. Espere alguns minutos.", 429);
    const p = req.headers.get("x-ia-provedor") ?? "";
    const m = req.headers.get("x-ia-modelo") ?? "";
    chave = req.headers.get("x-ia-chave");
    if (!provedorValido(p) || !modeloValido(m) || !chave || chave.length > 400) return erro("Informe o provedor, o modelo e a sua chave.", 400);
    provedor = p;
    modelo = m;
  } else {
    const [{ data: cfg }, { data: segredo }] = await Promise.all([supabase.from("ia_config").select("provider, model").eq("id", 1).maybeSingle(), supabase.rpc("ia_ler_chave")]);
    if (!cfg || !segredo) return erro("Configure a sua chave de IA em Configurações > Inteligência artificial.", 400);
    provedor = cfg.provider as Provedor;
    modelo = cfg.model;
    chave = segredo as string;
  }

  const s = await lerSettings();
  const hoje = hojeISO();
  const resultado = streamText({
    model: criarModelo(provedor, chave, modelo),
    instructions: instrucoes(s.company_name, `${dataCurta(hoje)} (${hoje})`, s.assistant_name),
    messages: await convertToModelMessages(mensagens),
    tools: criarFerramentas(supabase, s),
    stopWhen: isStepCount(6),
    abortSignal: AbortSignal.any([req.signal, AbortSignal.timeout(55_000)]),
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: resultado.stream, onError: (e: unknown) => erroAmigavel(e) }),
  });
}
