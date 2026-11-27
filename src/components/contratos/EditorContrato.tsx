"use client";
/**
 * Gerador de contrato: formulário em etapas + contrato em "papel" preenchendo ao vivo.
 * O texto vem de src/lib/contrato/modelo.ts (mesma fonte do PDF).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { salvarContrato } from "@/lib/actions/contratos";
import {
  FORMAS_PAGAMENTO,
  ITENS_ESCOPO,
  ITENS_OBJETO,
  TIPOS_PROJETO,
  dadosVazios,
  dataPorExtenso,
  estadoDosCampos,
  formatarReais,
  mascararDocumento,
  montarContrato,
  nomeDoArquivo,
  numeroPorExtenso,
  progresso,
  soDigitos,
  textoDoContrato,
  valorPorExtenso,
  type CampoId,
  type DadosContrato,
  type Etapa,
  type Pessoa,
  type UnidadePrazo,
} from "@/lib/contrato/modelo";
import { avisar } from "../Avisos";
import { Icone } from "../Icone";
import { Robo } from "../ia/Robo";
import { PapelContrato } from "./PapelContrato";
import { Selecao } from "../Selecao";

export type ClienteContrato = { id: string; name: string; company: string; document: string; person_type: Pessoa; address: string; representative: string };

const ETAPAS: { id: Etapa; titulo: string }[] = [
  { id: "contratante", titulo: "Contratante" },
  { id: "contratado", titulo: "Contratado" },
  { id: "projeto", titulo: "Projeto" },
  { id: "pagamento", titulo: "Prazo e pagamento" },
  { id: "foro", titulo: "Foro, local e data" },
];

const limparItem = (s: string) => s.replace(/[;.]$/, "");
const movimentoReduzido = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

type Props = { inicial: DadosContrato; id: string | null; clienteId: string | null; clientes: ClienteContrato[]; hoje: string; padraoContratado: Partial<DadosContrato> };

export function EditorContrato({ inicial, id: idInicial, clienteId: clienteInicial, clientes, hoje, padraoContratado }: Props) {
  const [d, setD] = useState<DadosContrato>(inicial);
  const [id, setId] = useState(idInicial);
  const [clienteId, setClienteId] = useState(clienteInicial);
  const [etapa, setEtapa] = useState<Etapa>("contratante");
  const [ativo, setAtivo] = useState<CampoId | null>(null);
  const [acesos, setAcesos] = useState<Set<CampoId>>(new Set());
  const [salvando, setSalvando] = useState(false);
  const [salvoEm, setSalvoEm] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);
  const [confirmaLimpar, setConfirmaLimpar] = useState(false);
  const [extra, setExtra] = useState("");
  const papelRef = useRef<HTMLDivElement>(null);
  const folhaRef = useRef<HTMLDialogElement>(null);
  const folhaPapelRef = useRef<HTMLDivElement>(null);

  const contrato = useMemo(() => montarContrato(d), [d]);
  const prog = useMemo(() => progresso(d), [d]);
  const estado = useMemo(() => new Map(estadoDosCampos(d).map((c) => [c.id, c])), [d]);
  const pct = Math.round((prog.ok / prog.total) * 100);

  /** Atualiza os dados; se o campo acabou de ficar completo, ele acende no papel. */
  const mudar = (patch: Partial<DadosContrato>, campos: CampoId[] = []) => {
    const antes = new Map(estadoDosCampos(d).map((c) => [c.id, c.vazio]));
    const novo = { ...d, ...patch };
    setD(novo);
    const depois = new Map(estadoDosCampos(novo).map((c) => [c.id, c.vazio]));
    const recem = campos.filter((c) => antes.get(c) !== false && depois.get(c) === false);
    if (recem.length) {
      setAcesos((s) => new Set([...s, ...recem]));
      setTimeout(() => setAcesos((s) => new Set([...s].filter((c) => !recem.includes(c)))), 1100);
    }
  };

  // ao focar um campo, o papel rola até onde ele aparece
  useEffect(() => {
    if (!ativo) return;
    for (const cont of [papelRef.current, folhaPapelRef.current]) {
      if (!cont || !cont.offsetParent) continue;
      const alvo = cont.querySelector<HTMLElement>(`[data-campo="${ativo}"]`);
      if (!alvo) continue;
      const topo = alvo.getBoundingClientRect().top - cont.getBoundingClientRect().top + cont.scrollTop - cont.clientHeight / 3;
      cont.scrollTo({ top: Math.max(0, topo), behavior: movimentoReduzido() ? "auto" : "smooth" });
    }
  }, [ativo]);

  /** Clique numa lacuna do papel (ou na lista do que falta): abre a etapa e foca o campo. */
  const irPara = (campo: CampoId) => {
    const e = estado.get(campo)?.etapa;
    if (e) setEtapa(e);
    if (folhaRef.current?.open) folhaRef.current.close();
    setTimeout(() => {
      const el = document.getElementById(`ct-${campo}`);
      el?.scrollIntoView({ block: "center", behavior: movimentoReduzido() ? "auto" : "smooth" });
      el?.focus({ preventScroll: true });
    }, 60);
  };

  const foco = (campo: CampoId) => ({ onFocus: () => setAtivo(campo), onBlur: () => setAtivo((a) => (a === campo ? null : a)) });
  const erro = (campo: CampoId) => (ativo !== campo ? estado.get(campo)?.erro : undefined);

  async function salvar(silencioso = false) {
    setSalvando(true);
    const r = await salvarContrato({ id, clienteId, dados: d });
    setSalvando(false);
    if (r.erro) {
      avisar(r.erro);
      return false;
    }
    if (r.id && r.id !== id) {
      setId(r.id);
      window.history.replaceState(null, "", `/contratos?id=${r.id}`);
    }
    setSalvoEm(new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
    if (!silencioso) avisar(prog.completo ? "Contrato salvo." : "Rascunho salvo.");
    return true;
  }

  async function baixar() {
    if (!prog.completo || gerando) return;
    setGerando(true);
    try {
      await salvar(true);
      const { baixarPdf } = await import("./ContratoPdf");
      await baixarPdf(contrato, nomeDoArquivo(d));
      avisar("PDF baixado.");
    } catch {
      avisar("Não foi possível gerar o PDF. Tente de novo.");
    } finally {
      setGerando(false);
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoDoContrato(contrato));
      avisar(prog.completo ? "Texto do contrato copiado." : "Copiado. Os campos vazios aparecem entre colchetes.");
    } catch {
      avisar("Não deu para copiar. Tente pelo PDF.");
    }
  }

  function limpar() {
    setD({ ...dadosVazios(hoje), ...padraoContratado });
    setId(null);
    setClienteId(null);
    setSalvoEm(null);
    setConfirmaLimpar(false);
    setEtapa("contratante");
    window.history.replaceState(null, "", "/contratos");
  }

  function puxarCliente(cid: string) {
    const c = clientes.find((x) => x.id === cid);
    if (!c) return;
    const pj = c.person_type === "pj";
    setClienteId(c.id);
    mudar(
      {
        contratante_tipo: c.person_type,
        contratante_nome: pj ? c.company || c.name : c.name,
        contratante_documento: soDigitos(c.document),
        contratante_endereco: c.address,
        contratante_representante: pj ? c.representative || c.name : "",
      },
      ["contratante_nome", "contratante_documento", "contratante_endereco", "contratante_representante"],
    );
  }

  const tipoPreset = TIPOS_PROJETO.find((t) => t.nome === d.tipo_projeto);
  const contagem = (e: Etapa) => {
    const cs = prog.campos.filter((c) => c.etapa === e);
    return { ok: cs.filter((c) => c.ok).length, total: cs.length };
  };
  const faltando = prog.campos.filter((c) => !c.ok);

  /* ---------------------------------------------------------------- peças do formulário */

  const texto = ({ campo, rotulo, valor, onChange, dica, ...rest }: { campo: CampoId; rotulo: string; valor: string; onChange: (v: string) => void; dica?: React.ReactNode } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) => {
    const e = erro(campo);
    return (
      <div>
        <label htmlFor={`ct-${campo}`} className="label">
          {rotulo}
        </label>
        <input id={`ct-${campo}`} value={valor} onChange={(ev) => onChange(ev.target.value)} aria-invalid={!!e} aria-describedby={e || dica ? `ct-${campo}-dica` : undefined} className={`input ${e ? "!border-bad" : ""}`} autoComplete="off" {...foco(campo)} {...rest} />
        {(e || dica) && (
          <p id={`ct-${campo}-dica`} className={`mt-1.5 text-[12.5px] ${e ? "text-bad" : "text-ink-3"}`}>
            {e ?? dica}
          </p>
        )}
      </div>
    );
  };

  const reais = ({ campo, rotulo, centavos, onChange, dica }: { campo: CampoId; rotulo: string; centavos: number | null; onChange: (c: number | null) => void; dica?: React.ReactNode }) =>
    texto({
      campo,
      rotulo,
      valor: centavos == null ? "" : formatarReais(centavos),
      onChange: (v) => {
        const dig = soDigitos(v).slice(0, 11);
        onChange(dig ? Number(dig) : null);
      },
      inputMode: "numeric",
      placeholder: "R$ 0,00",
      className: "input num",
      dica: dica ?? (centavos ? valorPorExtenso(centavos) : undefined),
    });

  const pessoas = ({ valor, onChange, nome }: { valor: Pessoa; onChange: (p: Pessoa) => void; nome: string }) => (
    <fieldset>
      <legend className="sr-only">Tipo de pessoa</legend>
      <div className="inline-flex rounded-[10px] bg-surface-2 p-1 ring-1 ring-inset ring-line">
        {(["pf", "pj"] as const).map((t) => (
          <label key={t} className="cursor-pointer">
            <input type="radio" name={nome} value={t} checked={valor === t} onChange={() => onChange(t)} className="peer sr-only" />
            <span className="block min-h-[36px] rounded-[8px] px-3 py-1.5 text-[13.5px] font-medium text-ink-3 transition-colors peer-checked:bg-surface peer-checked:text-ink peer-checked:shadow-[0_1px_2px_rgb(0_0_0/0.08)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--brand)]">
              {t === "pf" ? "Pessoa física" : "Empresa (CNPJ)"}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );

  const itens = ({ titulo, todos, marcados, onChange }: { titulo: string; todos: readonly string[]; marcados: string[]; onChange: (v: string[]) => void }) => (
    <fieldset className="rounded-[12px] ring-1 ring-inset ring-line">
      <div className="flex items-center justify-between gap-3 border-b border-line px-3.5 py-2.5">
        <legend className="float-left text-[13.5px] font-semibold">{titulo}</legend>
        <button type="button" className="text-[12.5px] font-medium text-primary-text hover:underline" onClick={() => onChange(marcados.length === todos.length ? [] : [...todos])}>
          {marcados.length === todos.length ? "Desmarcar todos" : "Marcar todos"}
        </button>
      </div>
      <div className="grid gap-px p-1.5 sm:grid-cols-2">
        {todos.map((i) => (
          <label key={i} className="flex min-h-[40px] cursor-pointer items-start gap-2.5 rounded-[8px] px-2 py-2 text-[13.5px] text-ink-2 hover:bg-surface-2">
            <input type="checkbox" className="check mt-0.5" checked={marcados.includes(i)} onChange={(e) => onChange(e.target.checked ? [...marcados, i] : marcados.filter((x) => x !== i))} />
            <span>{limparItem(i)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );

  const corpoEtapa: Record<Etapa, React.ReactNode> = {
    contratante: (
      <div className="space-y-4">
        {clientes.length > 0 && (
          <div>
            <label htmlFor="ct-cliente" className="label">
              Puxar de um cliente
            </label>
            <Selecao id="ct-cliente" valor={clienteId ?? ""} aoMudar={(v) => (v ? puxarCliente(v) : setClienteId(null))} rotulo="Puxar de um cliente" placeholder="Escolha um cliente (opcional)" opcoes={[{ valor: "", rotulo: "Nenhum (preencher à mão)" }, ...clientes.map((c) => ({ valor: c.id, rotulo: c.name, descricao: c.company || undefined }))]} />
          </div>
        )}
        {pessoas({ nome: "ct-contratante-tipo", valor: d.contratante_tipo, onChange: (t) => mudar({ contratante_tipo: t, contratante_documento: "" }) })}
        {texto({ campo: "contratante_nome", rotulo: d.contratante_tipo === "pj" ? "Razão social" : "Nome completo", valor: d.contratante_nome, onChange: (v) => mudar({ contratante_nome: v }, ["contratante_nome"]), maxLength: 160 })}
        {texto({
          campo: "contratante_documento",
          rotulo: d.contratante_tipo === "pj" ? "CNPJ" : "CPF",
          valor: mascararDocumento(d.contratante_tipo, d.contratante_documento),
          onChange: (v) => mudar({ contratante_documento: soDigitos(v).slice(0, d.contratante_tipo === "pj" ? 14 : 11) }, ["contratante_documento"]),
          inputMode: "numeric",
          placeholder: d.contratante_tipo === "pj" ? "00.000.000/0000-00" : "000.000.000-00",
          className: "input num",
        })}
        {texto({ campo: "contratante_endereco", rotulo: d.contratante_tipo === "pj" ? "Endereço da sede" : "Endereço completo", valor: d.contratante_endereco, onChange: (v) => mudar({ contratante_endereco: v }, ["contratante_endereco"]), maxLength: 300, dica: "Rua, número, bairro, cidade e UF." })}
        {d.contratante_tipo === "pj" && texto({ campo: "contratante_representante", rotulo: "Representante", valor: d.contratante_representante, onChange: (v) => mudar({ contratante_representante: v }, ["contratante_representante"]), maxLength: 160, dica: "Quem assina pela empresa. Ex.: Ana Souza, sócia-administradora." })}
      </div>
    ),
    contratado: (
      <div className="space-y-4">
        <p className="text-[13px] text-ink-3">
          Você. Estes dados vêm de <a href="/configuracoes#contrato" className="font-medium text-primary-text underline underline-offset-2">Configurações</a>; mudar aqui vale só para este contrato.
        </p>
        {pessoas({ nome: "ct-contratado-tipo", valor: d.contratado_tipo, onChange: (t) => mudar({ contratado_tipo: t, contratado_documento: "" }) })}
        {texto({ campo: "contratado_nome", rotulo: d.contratado_tipo === "pj" ? "Razão social" : "Nome completo", valor: d.contratado_nome, onChange: (v) => mudar({ contratado_nome: v }, ["contratado_nome"]), maxLength: 160 })}
        {texto({
          campo: "contratado_documento",
          rotulo: d.contratado_tipo === "pj" ? "CNPJ" : "CPF",
          valor: mascararDocumento(d.contratado_tipo, d.contratado_documento),
          onChange: (v) => mudar({ contratado_documento: soDigitos(v).slice(0, d.contratado_tipo === "pj" ? 14 : 11) }, ["contratado_documento"]),
          inputMode: "numeric",
          placeholder: d.contratado_tipo === "pj" ? "00.000.000/0000-00" : "000.000.000-00",
          className: "input num",
        })}
        {texto({ campo: "contratado_endereco", rotulo: "Endereço completo", valor: d.contratado_endereco, onChange: (v) => mudar({ contratado_endereco: v }, ["contratado_endereco"]), maxLength: 300 })}
        {texto({ campo: "contratado_email", rotulo: "E-mail", valor: d.contratado_email, onChange: (v) => mudar({ contratado_email: v }, ["contratado_email"]), type: "email", maxLength: 160 })}
      </div>
    ),
    projeto: (
      <div className="space-y-4">
        <div>
          <label htmlFor="ct-tipo_projeto" className="label">
            Tipo de projeto
          </label>
          <Selecao
            id="ct-tipo_projeto"
            rotulo="Tipo de projeto"
            valor={tipoPreset ? tipoPreset.nome : "__outro"}
            {...foco("tipo_projeto")}
            aoMudar={(v) => {
              const t = TIPOS_PROJETO.find((x) => x.nome === v);
              mudar(t ? { tipo_projeto: t.nome, tipo_projeto_genero: t.genero } : { tipo_projeto: "", tipo_projeto_genero: "m" }, ["tipo_projeto"]);
            }}
            opcoes={[...TIPOS_PROJETO.map((t) => ({ valor: t.nome, rotulo: t.nome.charAt(0).toUpperCase() + t.nome.slice(1) })), { valor: "__outro", rotulo: "Outro (digitar)", descricao: "Você escreve o tipo e escolhe um/uma" }]}
          />
        </div>
        {!tipoPreset && (
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            {texto({ campo: "tipo_projeto", rotulo: "Qual?", valor: d.tipo_projeto, onChange: (v) => mudar({ tipo_projeto: v.toLowerCase() }, ["tipo_projeto"]), maxLength: 60, placeholder: "ex.: aplicativo de agendamento", id: "ct-tipo_projeto_outro" })}
            <fieldset className="pb-0.5">
              <legend className="label">No texto</legend>
              <div className="flex gap-3 text-[13.5px]">
                {(["m", "f"] as const).map((g) => (
                  <label key={g} className="flex min-h-[40px] items-center gap-1.5">
                    <input type="radio" name="ct-genero" checked={d.tipo_projeto_genero === g} onChange={() => mudar({ tipo_projeto_genero: g })} />
                    {g === "m" ? "um / do" : "uma / da"}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        )}
        {itens({ titulo: "Cláusula 1 · o projeto poderá contemplar", todos: ITENS_OBJETO, marcados: d.itens_objeto, onChange: (v) => mudar({ itens_objeto: v }) })}
        <div>
          <label htmlFor="ct-extra" className="label">
            Itens a mais (cláusula 1)
          </label>
          <div className="flex gap-2">
            <input
              id="ct-extra"
              className="input min-w-0 flex-1"
              value={extra}
              maxLength={160}
              placeholder="Ex.: Integração com o Instagram"
              onChange={(e) => setExtra(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (extra.trim()) mudar({ itens_extras: [...d.itens_extras, extra.trim()] });
                  setExtra("");
                }
              }}
            />
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!extra.trim()}
              onClick={() => {
                mudar({ itens_extras: [...d.itens_extras, extra.trim()] });
                setExtra("");
              }}
            >
              <Icone nome="mais" className="size-4" />
              Adicionar
            </button>
          </div>
          {d.itens_extras.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {d.itens_extras.map((x, i) => (
                <li key={`${x}-${i}`} className="flex items-center gap-1 rounded-full bg-primary-soft py-1 pl-3 pr-1 text-[13px] text-primary-text">
                  {x}
                  <button type="button" aria-label={`Tirar ${x}`} className="grid size-7 place-items-center rounded-full hover:bg-primary-soft-2" onClick={() => mudar({ itens_extras: d.itens_extras.filter((_, j) => j !== i) })}>
                    <Icone nome="x" className="size-3.5" animado={false} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {itens({ titulo: "Cláusula 2 · poderão fazer parte", todos: ITENS_ESCOPO, marcados: d.itens_escopo, onChange: (v) => mudar({ itens_escopo: v }) })}
      </div>
    ),
    pagamento: (
      <div className="space-y-4">
        <div>
          <label htmlFor="ct-prazo" className="label">
            Prazo de entrega
          </label>
          <div className="flex gap-2">
            <input
              id="ct-prazo"
              className={`input num w-28 ${erro("prazo") ? "!border-bad" : ""}`}
              inputMode="numeric"
              value={d.prazo_quantidade ?? ""}
              placeholder="30"
              {...foco("prazo")}
              onChange={(e) => {
                const v = soDigitos(e.target.value).slice(0, 3);
                mudar({ prazo_quantidade: v ? Number(v) : null }, ["prazo"]);
              }}
            />
            <Selecao className="min-w-0 flex-1" rotulo="Unidade do prazo" valor={d.prazo_unidade} aoMudar={(v) => mudar({ prazo_unidade: v as UnidadePrazo })} opcoes={(["dias corridos", "dias úteis", "semanas", "meses"] as const).map((u) => ({ valor: u, rotulo: u }))} />
          </div>
          {d.prazo_quantidade ? <p className="mt-1.5 text-[12.5px] text-ink-3">{numeroPorExtenso(d.prazo_quantidade, d.prazo_unidade === "semanas" ? "f" : "m")}</p> : null}
        </div>
        {reais({ campo: "valor_total", rotulo: "Valor total", centavos: d.valor_total_centavos, onChange: (c) => mudar({ valor_total_centavos: c }, ["valor_total"]) })}
        <div>
          {texto({ campo: "forma_pagamento", rotulo: "Forma de pagamento", valor: d.forma_pagamento, onChange: (v) => mudar({ forma_pagamento: v }, ["forma_pagamento"]), maxLength: 160, placeholder: "Ex.: Pix" })}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {FORMAS_PAGAMENTO.map((f) => (
              <button key={f} type="button" onClick={() => mudar({ forma_pagamento: f }, ["forma_pagamento"])} className={`min-h-[32px] rounded-full px-3 text-[12.5px] ring-1 ring-inset transition-colors ${d.forma_pagamento === f ? "bg-primary-soft text-primary-text ring-primary/30" : "text-ink-2 ring-line hover:bg-surface-2"}`}>
                {f}
              </button>
            ))}
          </div>
        </div>
        <fieldset>
          <legend className="label">Como paga</legend>
          <div className="grid grid-cols-2 gap-1 rounded-[10px] bg-surface-2 p-1 ring-1 ring-inset ring-line">
            {(
              [
                ["avista", "À vista"],
                ["entrada", "Entrada + saldo"],
              ] as const
            ).map(([v, r]) => (
              <label key={v} className="cursor-pointer">
                <input type="radio" name="ct-modo" checked={d.pagamento_modo === v} onChange={() => mudar({ pagamento_modo: v })} className="peer sr-only" />
                <span className="block min-h-[36px] rounded-[8px] px-3 py-1.5 text-center text-[13.5px] font-medium text-ink-3 transition-colors peer-checked:bg-surface peer-checked:text-ink peer-checked:shadow-[0_1px_2px_rgb(0_0_0/0.08)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--brand)]">
                  {r}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {d.pagamento_modo === "entrada" && (
          <div className="aparece space-y-4 rounded-[12px] bg-surface-2 p-3.5 ring-1 ring-inset ring-line">
            {reais({ campo: "entrada", rotulo: "Entrada (pagamento inicial)", centavos: d.entrada_centavos, onChange: (c) => mudar({ entrada_centavos: c }, ["entrada"]) })}
            <p className="text-[13.5px] text-ink-2">
              Saldo: <span className="num font-semibold text-ink">{d.valor_total_centavos != null && d.entrada_centavos != null && d.valor_total_centavos > d.entrada_centavos ? formatarReais(d.valor_total_centavos - d.entrada_centavos) : "—"}</span>
            </p>
            {texto({ campo: "saldo_condicao", rotulo: "Quando o saldo é pago", valor: d.saldo_condicao, onChange: (v) => mudar({ saldo_condicao: v }, ["saldo_condicao"]), maxLength: 160, placeholder: "na entrega do projeto" })}
          </div>
        )}
        <div>
          <label htmlFor="ct-numero_revisoes" className="label">
            Rodadas de revisão
          </label>
          <input
            id="ct-numero_revisoes"
            className={`input num w-28 ${erro("numero_revisoes") ? "!border-bad" : ""}`}
            inputMode="numeric"
            value={d.numero_revisoes ?? ""}
            {...foco("numero_revisoes")}
            onChange={(e) => {
              const v = soDigitos(e.target.value).slice(0, 2);
              mudar({ numero_revisoes: v ? Number(v) : null }, ["numero_revisoes"]);
            }}
          />
          <p className={`mt-1.5 text-[12.5px] ${erro("numero_revisoes") ? "text-bad" : "text-ink-3"}`}>{erro("numero_revisoes") ?? (d.numero_revisoes ? `${numeroPorExtenso(d.numero_revisoes, "f")} ${d.numero_revisoes === 1 ? "rodada" : "rodadas"}` : "Quantas vezes o cliente pode pedir ajustes.")}</p>
        </div>
      </div>
    ),
    foro: (
      <div className="space-y-4">
        {texto({ campo: "foro_cidade_uf", rotulo: "Foro (cidade/UF)", valor: d.foro_cidade_uf, onChange: (v) => mudar({ foro_cidade_uf: v }, ["foro_cidade_uf"]), maxLength: 80, placeholder: "Ex.: Porto Alegre/RS", dica: "A comarca onde um eventual processo correria." })}
        {texto({ campo: "local_assinatura", rotulo: "Local da assinatura", valor: d.local_assinatura, onChange: (v) => mudar({ local_assinatura: v }, ["local_assinatura"]), maxLength: 80, placeholder: "Ex.: Porto Alegre" })}
        {texto({ campo: "data", rotulo: "Data", valor: d.data, onChange: (v) => mudar({ data: v }, ["data"]), type: "date", dica: dataPorExtenso(d.data) ?? undefined })}
      </div>
    ),
  };

  /* ---------------------------------------------------------------- tela */

  const barraAcoes = (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={baixar} disabled={!prog.completo || gerando} aria-describedby="ct-faltam" className="btn btn-primary">
        {gerando ? <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" /> : <Icone nome="baixar" className="size-4" />}
        {gerando ? "Gerando..." : "Baixar PDF"}
      </button>
      <button type="button" onClick={copiar} className="btn btn-secondary">
        <Icone nome="copiar" className="size-4" animado={false} />
        Copiar texto
      </button>
      <button type="button" onClick={() => salvar()} disabled={salvando} className="btn btn-ghost">
        {salvando ? "Salvando..." : "Salvar"}
      </button>
      {confirmaLimpar ? (
        <span className="aparece flex items-center gap-1.5 rounded-[10px] bg-bad-bg px-2 py-1 text-[13px] text-bad">
          Apagar tudo?
          <button type="button" className="btn btn-danger btn-sm" onClick={limpar}>
            Limpar
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmaLimpar(false)}>
            Não
          </button>
        </span>
      ) : (
        <button type="button" onClick={() => setConfirmaLimpar(true)} className="btn btn-ghost">
          Limpar
        </button>
      )}
    </div>
  );

  const painelProgresso = (
    <section aria-label="Andamento do contrato" className={`card p-4 sm:p-5 ${prog.completo ? "ct-completo" : ""}`}>
      {prog.completo ? (
        <div className="flex items-center gap-3" role="status">
          <Robo pose="feliz" className="size-12 shrink-0" />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[16px] font-semibold text-good">
              <Icone nome="check" className="size-5" tocar />
              Contrato completo
            </p>
            <p className="text-[13.5px] text-ink-2">Todos os {prog.total} campos preenchidos. Já dá para baixar o PDF.</p>
          </div>
        </div>
      ) : (
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[15px] font-semibold">
              <span className="num">{prog.ok}</span> de <span className="num">{prog.total}</span> campos
            </p>
            <p className="num text-[13px] text-ink-3">{pct}%</p>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2 ring-1 ring-inset ring-line" role="progressbar" aria-valuemin={0} aria-valuemax={prog.total} aria-valuenow={prog.ok} aria-label="Campos preenchidos">
            <div className="ct-barra h-full rounded-full bg-primary" style={{ transform: `scaleX(${prog.ok / prog.total})` }} />
          </div>
          <p id="ct-faltam" className="mt-2.5 text-[13px] text-ink-2">
            {prog.faltam === 1 ? "Falta 1 campo para liberar o PDF: " : `Faltam ${prog.faltam} campos para liberar o PDF: `}
            {faltando.slice(0, 4).map((c, i) => (
              <span key={c.id}>
                {i > 0 && ", "}
                <button type="button" onClick={() => irPara(c.id)} className="font-medium text-primary-text underline decoration-primary/40 underline-offset-2 hover:decoration-primary">
                  {c.erro ?? c.rotulo}
                </button>
              </span>
            ))}
            {faltando.length > 4 && ` e mais ${faltando.length - 4}`}.
          </p>
        </div>
      )}
      <div className="mt-4 border-t border-line pt-4">{barraAcoes}</div>
      {salvoEm && <p className="mt-2 text-[12px] text-ink-3">Salvo às {salvoEm}{prog.completo ? "" : " (rascunho)"}.</p>}
    </section>
  );

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:items-start lg:gap-6">
      {/* formulário */}
      <div className="min-w-0 space-y-3 pb-24 lg:pb-0">
        {painelProgresso}
        <ol className="space-y-2.5">
          {ETAPAS.map((e, i) => {
            const aberta = etapa === e.id;
            const c = contagem(e.id);
            const pronta = c.ok === c.total && c.total > 0;
            return (
              <li key={e.id} className="card overflow-hidden">
                <h2>
                  <button type="button" aria-expanded={aberta} aria-controls={`ct-etapa-${e.id}`} onClick={() => setEtapa(e.id)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left sm:px-5">
                    <span className={`grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-semibold transition-colors ${pronta ? "bg-good text-white" : aberta ? "bg-primary text-on-primary" : "bg-surface-2 text-ink-2 ring-1 ring-inset ring-line"}`}>
                      {pronta ? <Icone nome="check" className="size-4" animado={false} /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold">{e.titulo}</span>
                      {!aberta && <span className="block truncate text-[12.5px] text-ink-3">{pronta ? "Pronto" : `${c.ok} de ${c.total} preenchidos`}</span>}
                    </span>
                    <Icone nome="baixo" className={`size-4 text-ink-3 transition-transform duration-200 ${aberta ? "rotate-180" : ""}`} animado={false} />
                  </button>
                </h2>
                {aberta && (
                  <div id={`ct-etapa-${e.id}`} className="aparece border-t border-line px-4 pb-5 pt-4 sm:px-5">
                    {corpoEtapa[e.id]}
                    {i < ETAPAS.length - 1 && (
                      <div className="mt-5 flex justify-end">
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEtapa(ETAPAS[i + 1].id)}>
                          Próxima: {ETAPAS[i + 1].titulo}
                          <Icone nome="seta" className="size-4" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <p className="flex items-start gap-2 px-1 text-[12.5px] text-ink-3">
          <Icone nome="escudo" className="mt-px size-3.5 shrink-0" animado={false} />
          Modelo de referência. Para casos específicos, consulte um advogado.
        </p>
      </div>

      {/* papel (computador) */}
      <div className="hidden lg:sticky lg:top-6 lg:block">
        <div ref={papelRef} className="papel-mesa h-[calc(100dvh-3rem)] overflow-y-auto rounded-[16px]">
          <PapelContrato contrato={contrato} ativo={ativo} acesos={acesos} aoEscolher={irPara} />
        </div>
      </div>

      {/* celular: botão fixo e folha com o papel */}
      <div className="ct-barra-celular lg:hidden">
        <button type="button" onClick={() => folhaRef.current?.showModal()} className={`btn w-full justify-between shadow-[var(--shadow-pop)] ${prog.completo ? "btn-primary" : "btn-secondary"}`}>
          <span className="flex items-center gap-2">
            <Icone nome="contrato" className="size-4" />
            Ver contrato
          </span>
          <span className="num text-[13px] opacity-80">{prog.completo ? "completo" : `${prog.ok}/${prog.total}`}</span>
        </button>
      </div>
      <dialog ref={folhaRef} className="folha-contrato" aria-label="Contrato" onClick={(e) => e.target === e.currentTarget && folhaRef.current?.close()}>
        <div className="flex h-full flex-col">
          <header className="flex items-center gap-3 border-b border-line px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold">Contrato</p>
              <p className="text-[12px] text-ink-3">{prog.completo ? "Completo" : `${prog.ok} de ${prog.total} campos · toque num campo vazio para preencher`}</p>
            </div>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label="Fechar contrato" onClick={() => folhaRef.current?.close()}>
              <Icone nome="x" className="size-4" />
            </button>
          </header>
          <div ref={folhaPapelRef} className="papel-mesa min-h-0 flex-1 overflow-y-auto">
            <PapelContrato contrato={contrato} ativo={ativo} acesos={acesos} aoEscolher={irPara} />
          </div>
          <div className="border-t border-line px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            <button type="button" onClick={baixar} disabled={!prog.completo || gerando} className="btn btn-primary w-full">
              <Icone nome="baixar" className="size-4" />
              {gerando ? "Gerando..." : prog.completo ? "Baixar PDF" : `Faltam ${prog.faltam} campos`}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
