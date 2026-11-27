"use client";
/**
 * Seleção acessível (substitui o <select> nativo em todo o painel).
 * Padrão WAI-ARIA "select-only combobox": botão com role=combobox + lista role=listbox.
 * Teclado: setas, Home/End, Enter/Espaço escolhem, Esc fecha, digitar pula para a opção (typeahead).
 * Lista em portal com position: fixed (não é cortada por overflow); no celular vira uma folha de baixo.
 * Formulário: um input escondido com `name` leva o valor para a server action; `required` usa a validação do navegador.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icone, type NomeIcone } from "./Icone";

export type OpcaoSelecao = { valor: string; rotulo: string; descricao?: string; icone?: NomeIcone; marcador?: string };

type Props = {
  opcoes: OpcaoSelecao[];
  id?: string;
  name?: string;
  /** controlado */
  valor?: string;
  /** não controlado */
  valorInicial?: string;
  aoMudar?: (valor: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  invalido?: boolean;
  /** campo de busca; por padrão aparece com mais de 8 opções */
  busca?: boolean;
  /** nome acessível quando não há <label htmlFor> */
  rotulo?: string;
  "aria-describedby"?: string;
  className?: string;
  compacto?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
};

const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

function usaFolha() {
  return typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches;
}

export function Selecao({ opcoes, id, name, valor, valorInicial, aoMudar, placeholder = "Escolha...", required, disabled, invalido, busca, rotulo, className = "", compacto, onFocus, onBlur, ...rest }: Props) {
  const gerado = useId();
  const baseId = id ?? `sel-${gerado.replace(/:/g, "")}`;
  const listaId = `${baseId}-lista`;
  const [interno, setInterno] = useState(valorInicial ?? "");
  const atual = valor ?? interno;
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const [filtro, setFiltro] = useState("");
  const [pos, setPos] = useState<{ top: number; left: number; width: number; cima: boolean } | null>(null);
  const [folha, setFolha] = useState(false);
  // dentro de um <dialog> modal o portal precisa ficar no próprio diálogo (fora dele, fica inerte)
  const [alvo, setAlvo] = useState<Element | null>(null);
  const [erroNativo, setErroNativo] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const campoBusca = useRef<HTMLInputElement>(null);
  const digitado = useRef({ texto: "", ate: 0 });

  const comBusca = busca ?? opcoes.length > 8;
  const visiveis = useMemo(() => (filtro ? opcoes.filter((o) => semAcento(`${o.rotulo} ${o.descricao ?? ""}`).includes(semAcento(filtro))) : opcoes), [opcoes, filtro]);
  const escolhida = opcoes.find((o) => o.valor === atual);

  const escolher = useCallback(
    (v: string) => {
      if (valor === undefined) setInterno(v);
      aoMudar?.(v);
      setErroNativo(false);
    },
    [valor, aoMudar],
  );

  const posicionar = useCallback(() => {
    const b = botao.current?.getBoundingClientRect();
    if (!b) return;
    const altura = Math.min(320, 48 + opcoes.length * 44);
    const cima = window.innerHeight - b.bottom < altura + 12 && b.top > altura + 12;
    setPos({ top: cima ? b.top - 6 : b.bottom + 6, left: b.left, width: Math.max(b.width, 220), cima });
  }, [opcoes.length]);

  const abrir = useCallback(() => {
    if (disabled) return;
    setFolha(usaFolha());
    setAlvo(botao.current?.closest("dialog") ?? document.body);
    posicionar();
    setFiltro("");
    const i = Math.max(0, opcoes.findIndex((o) => o.valor === atual));
    setAtivo(i);
    setAberto(true);
  }, [disabled, posicionar, opcoes, atual]);

  const fechar = useCallback((devolverFoco = true) => {
    setAberto(false);
    if (devolverFoco) botao.current?.focus();
  }, []);

  // foco dentro da lista ao abrir
  useLayoutEffect(() => {
    if (!aberto) return;
    if (comBusca) campoBusca.current?.focus();
    else lista.current?.focus();
  }, [aberto, comBusca]);

  // opção ativa sempre visível
  useEffect(() => {
    if (!aberto) return;
    lista.current?.querySelector<HTMLElement>(`[data-i="${ativo}"]`)?.scrollIntoView({ block: "nearest" });
  }, [ativo, aberto]);

  // fecha com clique fora, rolagem da página e mudança de tamanho
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      const t = e.target as Node;
      if (botao.current?.contains(t) || lista.current?.closest(".selecao-pop")?.contains(t)) return;
      fechar(false);
    };
    // fecha ao rolar a página (de verdade: ajustes pequenos, como o do teclado do celular, não contam)
    const y0 = window.scrollY;
    const rolou = (e: Event) => {
      if (Math.abs(window.scrollY - y0) < 24 && e.target === document) return;
      if (lista.current?.closest(".selecao-pop")?.contains(e.target as Node)) return;
      if (!folha) fechar(false);
    };
    const redim = () => fechar(false);
    document.addEventListener("pointerdown", fora, true);
    window.addEventListener("scroll", rolou, true);
    window.addEventListener("resize", redim);
    return () => {
      document.removeEventListener("pointerdown", fora, true);
      window.removeEventListener("scroll", rolou, true);
      window.removeEventListener("resize", redim);
    };
  }, [aberto, fechar, folha]);

  /** digitar pula para a primeira opção que começa com o texto (com o menu aberto ou fechado) */
  const typeahead = (tecla: string) => {
    const agora = Date.now();
    const d = digitado.current;
    d.texto = (agora < d.ate ? d.texto : "") + semAcento(tecla);
    d.ate = agora + 600;
    const alvo = opcoes.findIndex((o) => semAcento(o.rotulo).startsWith(d.texto));
    if (alvo < 0) return;
    if (aberto) setAtivo(alvo);
    else escolher(opcoes[alvo].valor);
  };

  const teclaBotao = (e: React.KeyboardEvent) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      abrir();
    } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      typeahead(e.key);
    }
  };

  const teclaLista = (e: React.KeyboardEvent) => {
    const n = visiveis.length;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setAtivo((a) => Math.min(n - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAtivo((a) => Math.max(0, a - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setAtivo(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setAtivo(n - 1);
    } else if (e.key === "Enter" || (e.key === " " && !comBusca)) {
      e.preventDefault();
      const o = visiveis[ativo];
      if (o) escolher(o.valor);
      fechar();
    } else if (e.key === "Escape") {
      e.preventDefault();
      fechar();
    } else if (e.key === "Tab") {
      const o = visiveis[ativo];
      if (o) escolher(o.valor);
      fechar(false);
    } else if (!comBusca && e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      typeahead(e.key);
    }
  };

  const opcaoId = (i: number) => `${baseId}-op-${i}`;

  const painel =
    aberto && pos
      ? createPortal(
          <>
            {folha && <div className="selecao-fundo" aria-hidden="true" />}
            <div
              className={`selecao-pop ${folha ? "selecao-folha" : ""}`}
              style={folha ? undefined : { top: pos.cima ? undefined : pos.top, bottom: pos.cima ? window.innerHeight - pos.top : undefined, left: Math.min(pos.left, window.innerWidth - pos.width - 8), width: pos.width }}
            >
              {folha && (
                <div className="flex items-center justify-between border-b border-line px-4 py-3">
                  <p className="text-[15px] font-semibold">{rotulo ?? placeholder}</p>
                  <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label="Fechar" onClick={() => fechar()}>
                    <Icone nome="x" className="size-4" animado={false} />
                  </button>
                </div>
              )}
              {comBusca && (
                <div className="border-b border-line p-2">
                  <input
                    ref={campoBusca}
                    type="text"
                    role="searchbox"
                    inputMode="search"
                    autoComplete="off"
                    value={filtro}
                    onChange={(e) => {
                      setFiltro(e.target.value);
                      setAtivo(0);
                    }}
                    onKeyDown={teclaLista}
                    placeholder="Buscar..."
                    aria-label="Buscar opção"
                    aria-controls={listaId}
                    aria-activedescendant={visiveis[ativo] ? opcaoId(ativo) : undefined}
                    className="input !min-h-[38px] !text-[14px]"
                  />
                </div>
              )}
              <ul
                ref={lista}
                id={listaId}
                role="listbox"
                tabIndex={-1}
                aria-label={rotulo ?? placeholder}
                aria-activedescendant={visiveis[ativo] ? opcaoId(ativo) : undefined}
                onKeyDown={comBusca ? undefined : teclaLista}
                className="selecao-lista"
              >
                {visiveis.length === 0 && <li className="px-3 py-3 text-[13.5px] text-ink-3">Nada encontrado.</li>}
                {visiveis.map((o, i) => {
                  const marcada = o.valor === atual;
                  return (
                    <li
                      key={o.valor}
                      id={opcaoId(i)}
                      data-i={i}
                      role="option"
                      aria-selected={marcada}
                      onPointerMove={() => setAtivo(i)}
                      onClick={() => {
                        escolher(o.valor);
                        fechar();
                      }}
                      className={`selecao-opcao ${i === ativo ? "selecao-ativa" : ""}`}
                    >
                      {o.marcador && <span className="size-2.5 shrink-0 rounded-full" style={{ background: o.marcador }} aria-hidden="true" />}
                      {o.icone && <Icone nome={o.icone} className="size-4 shrink-0 text-ink-3" animado={false} />}
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate ${marcada ? "font-medium text-ink" : ""}`}>{o.rotulo}</span>
                        {o.descricao && <span className="block text-[12.5px] leading-snug text-ink-3">{o.descricao}</span>}
                      </span>
                      <Icone nome="check" className={`size-4 shrink-0 text-primary-text ${marcada ? "" : "invisible"}`} animado={false} />
                    </li>
                  );
                })}
              </ul>
            </div>
          </>,
          alvo ?? document.body,
        )
      : null;

  return (
    <div className={`relative ${className}`}>
      <button
        ref={botao}
        id={baseId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-controls={listaId}
        aria-label={rotulo}
        aria-invalid={invalido || erroNativo || undefined}
        aria-required={required || undefined}
        aria-describedby={rest["aria-describedby"]}
        disabled={disabled}
        onClick={() => (aberto ? fechar() : abrir())}
        onKeyDown={teclaBotao}
        onFocus={onFocus}
        onBlur={onBlur}
        className={`input selecao-botao ${compacto ? "!min-h-[36px] !py-1 !text-[13px] pointer-coarse:!min-h-[44px]" : ""} ${invalido || erroNativo ? "!border-bad" : ""}`}
      >
        {escolhida?.marcador && <span className="size-2.5 shrink-0 rounded-full" style={{ background: escolhida.marcador }} aria-hidden="true" />}
        {escolhida?.icone && <Icone nome={escolhida.icone} className="size-4 shrink-0 text-ink-3" animado={false} />}
        <span className={`min-w-0 flex-1 truncate text-left ${escolhida ? "" : "text-ink-3"}`}>{escolhida?.rotulo ?? placeholder}</span>
        <Icone nome="baixo" className={`size-4 shrink-0 text-ink-3 transition-transform duration-150 ${aberto ? "rotate-180" : ""}`} animado={false} />
      </button>
      {name && (
        // leva o valor para o formulário; com required, o navegador avisa como num campo normal
        <input
          tabIndex={-1}
          aria-hidden="true"
          name={name}
          value={atual}
          required={required}
          disabled={disabled}
          onChange={() => {}}
          onInvalid={() => setErroNativo(true)}
          onFocus={() => botao.current?.focus()}
          className="selecao-nativa"
        />
      )}
      {painel}
    </div>
  );
}
