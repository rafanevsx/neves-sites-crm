"use client";
/**
 * Configurações > Inteligência artificial. A chave é guardada cifrada no Vault do Supabase e nunca volta
 * para o navegador: depois de salva, só aparecem os 4 últimos caracteres.
 */
import { useActionState, useState } from "react";
import { removerChaveIA, salvarIA, salvarNomeAssistente, testarConexaoIA } from "@/lib/actions/ia";
import { PROVEDORES, modeloPadrao, type Provedor } from "@/lib/ia/provedores";
import { BotaoConfirmar, BotaoEnviar, Formulario, Mensagem } from "../Formulario";
import { Icone } from "../Icone";
import { abrirAssistente } from "../ia/abrir";
import { Robo } from "../ia/Robo";

const SIGLAS: Record<Provedor, string> = { anthropic: "A", openai: "O", google: "G", deepseek: "D", openrouter: "OR" };
const CURTO: Record<Provedor, string> = { anthropic: "Claude", openai: "ChatGPT", google: "Gemini", deepseek: "DeepSeek", openrouter: "OpenRouter" };

export function ConfigIA({ provedor: inicial, modelo: modeloInicial, last4, demo, nome }: { provedor: Provedor; modelo: string; last4: string | null; demo: boolean; nome: string }) {
  const [provedor, setProvedor] = useState<Provedor>(inicial);
  const [modelo, setModelo] = useState(modeloInicial);
  const [verChave, setVerChave] = useState(false);
  const [teste, testar, testando] = useActionState(testarConexaoIA, undefined);
  const info = PROVEDORES.find((p) => p.id === provedor)!;

  return (
    <section id="ia" className="card min-w-0 scroll-mt-24 p-5 sm:p-6">
      {/* cabeçalho */}
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-primary-soft-2 text-primary-text">
          <Icone nome="brilho" className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold">Inteligência artificial</h2>
          <p className="mt-0.5 text-[14px] text-ink-2">Um assistente que conhece o seu painel e responde sobre clientes, cobranças e sites.</p>
        </div>
      </div>

      {/* nome do assistente */}
      <Formulario acao={salvarNomeAssistente} className="mt-5 border-t border-line pt-5">
        <label htmlFor="ia-nome" className="label">
          Nome do assistente
        </label>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Robo pose="acenando" className="size-11 shrink-0" />
            <input id="ia-nome" name="assistant_name" maxLength={30} required defaultValue={nome} className="input min-w-0 flex-1" aria-describedby="ia-nome-dica" />
          </div>
          <BotaoEnviar tipo="secondary" className="sm:w-auto">
            Salvar nome
          </BotaoEnviar>
        </div>
        <p id="ia-nome-dica" className="hint mt-1.5">
          Aparece no chat. Ex.: Bia, Max, Luna.
        </p>
      </Formulario>

      {demo ? (
        <div className="mt-5 border-t border-line pt-5">
          {/* prévia do chat */}
          <div className="rounded-[14px] bg-surface-2 p-4 ring-1 ring-inset ring-line">
            <div className="flex items-start gap-2.5">
              <Robo pose="acenando" className="size-9 shrink-0" />
              <div className="ia-balao !bg-surface text-[13.5px] leading-relaxed">
                Hoje há <strong>4 cobranças atrasadas</strong>, somando <strong>R$ 566,00</strong>. Quer que eu prepare a mensagem no WhatsApp?
              </div>
            </div>
          </div>
          <p className="mt-4 text-[14px] text-ink-2">Veja conversas de exemplo sem chave nenhuma, ou use a chave da sua conta de IA dentro do chat. Na demonstração ela fica só no seu navegador.</p>
          <div className="mt-4">
            <button type="button" className="btn btn-primary w-full sm:w-auto" onClick={() => abrirAssistente()}>
              <Icone nome="brilho" className="size-4" />
              Conversar com o assistente
            </button>
          </div>
        </div>
      ) : (
        <>
          <Formulario acao={salvarIA} className="mt-5 space-y-4 border-t border-line pt-5" limparAoSalvar>
            <fieldset>
              <legend className="label">Provedor</legend>
              <div className="flex flex-wrap gap-2">
                {PROVEDORES.map((p) => (
                  <label key={p.id} className="relative cursor-pointer">
                    <input
                      type="radio"
                      name="provider"
                      value={p.id}
                      checked={provedor === p.id}
                      onChange={() => {
                        setProvedor(p.id);
                        setModelo(modeloPadrao(p.id));
                      }}
                      className="peer sr-only"
                    />
                    <span className="flex min-h-[40px] items-center gap-2 rounded-full bg-surface py-1.5 pl-1.5 pr-3.5 text-[13.5px] font-medium text-ink-2 ring-1 ring-inset ring-line transition-colors peer-checked:bg-primary-soft peer-checked:text-primary-text peer-checked:ring-primary/40 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--brand)] hover:ring-line-2">
                      <span className="grid size-7 place-items-center rounded-full bg-surface-2 text-[11px] font-semibold ring-1 ring-inset ring-line" aria-hidden="true">
                        {SIGLAS[p.id]}
                      </span>
                      {CURTO[p.id]}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="ia-modelo" className="label">
                Modelo
              </label>
              <input id="ia-modelo" name="model" required maxLength={120} list="ia-modelos" className="input font-mono text-[14px]" value={modelo} onChange={(e) => setModelo(e.target.value)} />
              <datalist id="ia-modelos">
                {info.modelos.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
              <p className="hint mt-1.5">Sugestões na lista. Dá para digitar outro nome de modelo do provedor.</p>
            </div>

            <div>
              <label htmlFor="ia-chave" className="label">
                {last4 ? "Trocar a chave (opcional)" : "Chave da API"}
              </label>
              <div className="relative">
                <input
                  id="ia-chave"
                  name="chave"
                  type={verChave ? "text" : "password"}
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={400}
                  required={!last4}
                  placeholder={last4 ? "Deixe em branco para manter a atual" : `${info.prefixo ?? ""}...`}
                  className="input pr-12 font-mono text-[14px]"
                />
                <button type="button" onClick={() => setVerChave((v) => !v)} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-ink-3 hover:text-ink" aria-label={verChave ? "Esconder a chave" : "Mostrar a chave"} aria-pressed={verChave}>
                  <Icone nome={verChave ? "olhoFechado" : "olho"} className="size-4" animado={false} />
                </button>
              </div>
              <p className="hint mt-1.5">
                Pegue a sua em{" "}
                <a href={info.ondePegar} target="_blank" rel="noopener noreferrer" className="font-medium text-primary-text underline underline-offset-2">
                  {new URL(info.ondePegar).host}
                </a>
                . Fica cifrada no seu banco e não aparece de novo.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <BotaoEnviar className="sm:w-auto">Salvar</BotaoEnviar>
              {last4 && (
                <button type="submit" form="ia-testar" disabled={testando} className="btn btn-secondary sm:w-auto">
                  {testando ? (
                    <>
                      <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />
                      Testando...
                    </>
                  ) : (
                    "Testar conexão"
                  )}
                </button>
              )}
            </div>
          </Formulario>
          <form id="ia-testar" action={testar} hidden />

          {(teste?.ok || teste?.erro) && (
            <div className="mt-3">
              <Mensagem resposta={teste} />
            </div>
          )}

          {last4 && (
            <div className="mt-5 flex flex-wrap items-center gap-3 rounded-[12px] bg-surface-2 px-3.5 py-3 ring-1 ring-inset ring-line">
              <Icone nome="escudo" className="size-5 shrink-0 text-good" animado={false} />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-medium">Chave guardada no cofre</p>
                <p className="text-[12.5px] text-ink-3">
                  {CURTO[inicial]} · <span className="num font-mono">••••{last4}</span>
                </p>
              </div>
              <BotaoConfirmar acao={removerChaveIA} texto="Remover" pergunta="Remover a chave? O assistente para até você colocar outra." confirmar="Remover" />
            </div>
          )}
        </>
      )}
    </section>
  );
}
