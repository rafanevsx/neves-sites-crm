"use client";
/**
 * Configurações > Conectar ao Claude / ChatGPT / Cursor (MCP).
 * Cada conexão tem um código próprio (só o hash fica no banco). Ele aparece uma vez e pode ser revogado.
 * Pelo conector a IA só LÊ: nada é alterado no painel.
 */
import { useActionState, useEffect, useRef, useState } from "react";
import { criarTokenMCP, revogarTokenMCP } from "@/lib/actions/ia";
import { dataHora } from "@/lib/format";
import { BotaoEnviar, Mensagem } from "../Formulario";
import { Icone } from "../Icone";
import { avisar } from "../Avisos";
import { MenuAcoes } from "../MenuAcoes";

export type TokenMCP = { id: string; nome: string; last4: string; created_at: string; last_used_at: string | null };

const APPS = ["Claude", "Claude Code", "ChatGPT", "Cursor"] as const;
type App = (typeof APPS)[number];
const MARCADOR = "SEU_CODIGO";

function useCopiar() {
  const [copiado, setCopiado] = useState(false);
  const copiar = async (texto: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1600);
    } catch {
      avisar("Não deu para copiar. Selecione o texto e copie manualmente.");
    }
  };
  return { copiado, copiar };
}

/** Mostra o código com o token destacado (o marcador vira uma etiqueta; o código real aparece abreviado). */
function ComToken({ texto, token }: { texto: string; token: string }) {
  if (!token) return <>{texto}</>;
  const partes = texto.split(token);
  const rotulo = token === MARCADOR ? MARCADOR : `${token.slice(0, 9)}…${token.slice(-4)}`;
  return (
    <>
      {partes.map((p, i) => (
        <span key={i}>
          {p}
          {i < partes.length - 1 && <span className={`rounded-[5px] px-1 py-px font-semibold ${token === MARCADOR ? "bg-warn-bg text-warn" : "bg-primary-soft text-primary-text"}`}>{rotulo}</span>}
        </span>
      ))}
    </>
  );
}

/** Campo de uma linha, monoespaçado, com rolagem lateral e o botão Copiar grudado à direita. */
function CampoCodigo({ texto, token, rotulo }: { texto: string; token: string; rotulo: string }) {
  const { copiado, copiar } = useCopiar();
  const ref = useRef<HTMLElement>(null);
  // o que importa (o código) fica no fim: já abre rolado até lá
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [texto]);
  return (
    <div className="flex min-w-0 items-stretch overflow-hidden rounded-[10px] border border-line bg-surface-2">
      <code ref={ref} aria-label={rotulo} tabIndex={0} title={texto} className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap px-3 py-2.5 font-mono text-[12.5px] leading-6 text-ink [scrollbar-width:none]">
        <ComToken texto={texto.replace(/^https?:\/\//, "")} token={token} />
      </code>
      <button type="button" onClick={() => copiar(texto)} className="flex shrink-0 items-center gap-1.5 border-l border-line bg-surface px-3 text-[13px] font-medium text-ink-2 transition-colors hover:text-ink">
        <Icone nome={copiado ? "check" : "copiar"} className={`size-4 ${copiado ? "text-good" : ""}`} animado={false} />
        {copiado ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}

/** Bloco de várias linhas (o JSON do Cursor), com Copiar no canto. */
function BlocoCodigo({ texto, token, rotulo }: { texto: string; token: string; rotulo: string }) {
  const { copiado, copiar } = useCopiar();
  return (
    <div className="relative min-w-0 rounded-[10px] border border-line bg-surface-2">
      <pre aria-label={rotulo} tabIndex={0} className="overflow-x-auto px-3 py-2.5 pr-24 font-mono text-[12.5px] leading-6 text-ink">
        <ComToken texto={texto} token={token} />
      </pre>
      <button type="button" onClick={() => copiar(texto)} className="btn btn-secondary btn-sm absolute right-2 top-2">
        <Icone nome={copiado ? "check" : "copiar"} className={`size-4 ${copiado ? "text-good" : ""}`} animado={false} />
        {copiado ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}

export function ConfigConector({ tokens, demo }: { tokens: TokenMCP[]; demo: boolean }) {
  const [site, setSite] = useState("https://seu-painel.vercel.app");
  const [app, setApp] = useState<App>("Claude");
  const [resposta, criar] = useActionState(criarTokenMCP, undefined);
  useEffect(() => {
    const t = setTimeout(() => setSite(window.location.origin), 0);
    return () => clearTimeout(t);
  }, []);

  const token = resposta?.token ?? MARCADOR;
  const url = `${site}/api/mcp/${token}`;
  const instrucoes: Record<App, { passos: string[]; codigo: string; bloco?: boolean }> = {
    Claude: {
      passos: ["No Claude (site ou app), abra Configurações > Conectores.", "Clique em \"Adicionar conector personalizado\".", "Dê um nome (ex.: Meu painel) e cole a URL abaixo."],
      codigo: url,
    },
    "Claude Code": {
      passos: ["Abra o terminal e rode o comando abaixo uma vez.", "Pergunte no Claude Code: \"quem está me devendo?\""],
      codigo: `claude mcp add --transport http painel ${site}/api/mcp --header "Authorization: Bearer ${token}"`,
    },
    ChatGPT: {
      passos: ["Em Configurações > Aplicativos e conectores > Avançado, ligue o modo desenvolvedor.", "Em Conectores, clique em Criar e cole a URL abaixo.", "Em autenticação, escolha \"Nenhuma\" (o código já vai na URL)."],
      codigo: url,
    },
    Cursor: {
      passos: ["Abra Settings > MCP > Add new MCP server (ou o arquivo .cursor/mcp.json).", "Cole o trecho abaixo e salve."],
      codigo: JSON.stringify({ mcpServers: { painel: { url: `${site}/api/mcp`, headers: { Authorization: `Bearer ${token}` } } } }, null, 2),
      bloco: true,
    },
  };
  const atual = instrucoes[app];

  return (
    <section id="conector" className="card min-w-0 scroll-mt-24 p-5 sm:p-6">
      {/* cabeçalho */}
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-surface-2 text-ink-2 ring-1 ring-inset ring-line">
          <Icone nome="plugue" className="size-5" animado={false} />
        </span>
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold">Conectar ao Claude, ChatGPT ou Cursor</h2>
          <p className="mt-0.5 text-[14px] text-ink-2">Pergunte sobre o painel direto do app de IA que você já usa. Por lá, a IA só lê.</p>
        </div>
      </div>

      {/* criar conexão */}
      <div className="mt-5 border-t border-line pt-5">
        {demo ? (
          <p className="flex items-start gap-2 text-[13.5px] text-ink-3">
            <Icone nome="escudo" className="mt-0.5 size-4 shrink-0" animado={false} />
            Na demonstração, criar conexões fica desligado (os dados são de todos os visitantes). No seu painel, é um clique aqui.
          </p>
        ) : (
          <form action={criar}>
            <label htmlFor="mcp-nome" className="label">
              Nova conexão
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input id="mcp-nome" name="nome" maxLength={60} placeholder="Ex.: Claude do notebook" className="input min-w-0 flex-1" />
              <BotaoEnviar pendente="Criando..." className="sm:w-auto">
                Criar conexão
              </BotaoEnviar>
            </div>
          </form>
        )}

        {resposta?.token && (
          <div className="aparece mt-4 space-y-2 rounded-[12px] bg-good-bg p-3.5">
            <p className="flex items-center gap-1.5 text-[13.5px] font-medium text-good">
              <Icone nome="alerta" className="size-4" animado={false} />
              Copie agora: este código não aparece de novo.
            </p>
            <CampoCodigo texto={resposta.token} token="" rotulo="Código da conexão" />
          </div>
        )}
        {resposta?.erro && (
          <div className="mt-4">
            <Mensagem resposta={resposta} />
          </div>
        )}

        {tokens.length > 0 && (
          <ul className="mt-4 divide-y divide-line rounded-[12px] ring-1 ring-inset ring-line">
            {tokens.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium">{t.nome}</p>
                  <p className="text-[12.5px] text-ink-3">
                    <span className="font-mono">pcrm_••••{t.last4}</span> · {t.last_used_at ? `usada em ${dataHora(t.last_used_at)}` : "ainda não usada"}
                  </p>
                </div>
                <MenuAcoes rotulo={`Opções da conexão ${t.nome}`} titulo={t.nome} itens={[{ rotulo: "Revogar acesso", icone: "x", perigo: true, confirmar: "Revogar? O app perde o acesso na hora.", textoConfirmar: "Sim, revogar", acao: () => revogarTokenMCP(t.id) }]} />
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* como conectar */}
      <div className="mt-5 border-t border-line pt-5">
        <p className="label">Como conectar</p>
        <div role="tablist" aria-label="Aplicativo" className="grid grid-cols-2 gap-1 rounded-[12px] bg-surface-2 p-1 ring-1 ring-inset ring-line sm:grid-cols-4">
          {APPS.map((a) => (
            <button
              key={a}
              type="button"
              role="tab"
              id={`aba-${a}`}
              aria-selected={app === a}
              aria-controls="painel-conexao"
              onClick={() => setApp(a)}
              className={`min-h-[36px] rounded-[9px] px-2 text-[13px] font-medium transition-colors ${app === a ? "bg-surface text-ink shadow-[0_1px_2px_rgb(0_0_0/0.08)] ring-1 ring-inset ring-line" : "text-ink-3 hover:text-ink"}`}
            >
              {a}
            </button>
          ))}
        </div>

        <div role="tabpanel" id="painel-conexao" aria-labelledby={`aba-${app}`} className="mt-4">
          <ol className="space-y-3">
            {atual.passos.map((p, i) => (
              <li key={p} className="flex gap-3 text-[14px] text-ink-2">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-[12px] font-semibold text-primary-text" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="pt-0.5">{p}</span>
              </li>
            ))}
          </ol>
          <div className="mt-4 sm:pl-9">{atual.bloco ? <BlocoCodigo texto={atual.codigo} token={token} rotulo={`Configuração para ${app}`} /> : <CampoCodigo texto={atual.codigo} token={token} rotulo={`Endereço para ${app}`} />}</div>
        </div>

        <ul className="mt-5 space-y-1.5 text-[12.5px] text-ink-3">
          {!resposta?.token && (
            <li className="flex items-start gap-2">
              <Icone nome="editar" className="mt-px size-3.5 shrink-0" animado={false} />
              Troque {MARCADOR} pelo código da conexão que você criar.
            </li>
          )}
          <li className="flex items-start gap-2">
            <Icone nome="escudo" className="mt-px size-3.5 shrink-0" animado={false} />
            Guarde o código como uma senha. Se vazar, revogue aqui e crie outro.
          </li>
        </ul>
      </div>
    </section>
  );
}
