"use client";
/**
 * Menu de ações "⋮" (substitui as faixas que se abriam embaixo da linha).
 * Padrão WAI-ARIA "menu button": botão com aria-haspopup="menu" e lista role=menu com role=menuitem.
 * Teclado: setas, Home/End, Esc fecha e devolve o foco, Tab fica preso dentro do menu.
 * Em portal com position: fixed (não é cortado por overflow); no celular vira uma folha de ações embaixo.
 * Item perigoso pode pedir confirmação dentro do próprio menu.
 */
import Link from "next/link";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { avisar } from "./Avisos";
import { Icone, type NomeIcone } from "./Icone";

type Retorno = { erro?: string; ok?: string } | undefined | void;

export type ItemMenu = {
  rotulo: string;
  icone?: NomeIcone;
  href?: string;
  /** ação; se devolver { erro }, aparece num aviso; { ok } também vira aviso */
  acao?: () => Retorno | Promise<Retorno>;
  perigo?: boolean;
  /** pede confirmação antes (texto da pergunta) */
  confirmar?: string;
  /** texto do botão de confirmação (padrão: o próprio rótulo) */
  textoConfirmar?: string;
  desabilitado?: boolean;
};

export function MenuAcoes({ itens, rotulo = "Mais opções", className = "", titulo }: { itens: ItemMenu[]; rotulo?: string; className?: string; titulo?: string }) {
  const gerado = useId().replace(/:/g, "");
  const menuId = `menu-${gerado}`;
  const [aberto, setAberto] = useState(false);
  const [folha, setFolha] = useState(false);
  // dentro de um <dialog> modal o portal precisa ficar no próprio diálogo (fora dele, fica inerte)
  const [alvo, setAlvo] = useState<Element | null>(null);
  const [pos, setPos] = useState<{ top: number; right: number; cima: boolean } | null>(null);
  const [confirmando, setConfirmando] = useState<ItemMenu | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const caixa = useRef<HTMLDivElement>(null);

  const fechar = useCallback((devolver = true) => {
    setAberto(false);
    setConfirmando(null);
    if (devolver) botao.current?.focus();
  }, []);

  const abrir = () => {
    const b = botao.current?.getBoundingClientRect();
    if (!b) return;
    const altura = 56 + itens.length * 44;
    const cima = window.innerHeight - b.bottom < altura && b.top > altura;
    setPos({ top: cima ? b.top - 6 : b.bottom + 6, right: Math.max(8, window.innerWidth - b.right), cima });
    setFolha(window.matchMedia("(max-width: 639px)").matches);
    setAlvo(botao.current?.closest("dialog") ?? document.body);
    setConfirmando(null);
    setAberto(true);
  };

  const focaveis = () => Array.from(caixa.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? []);

  // foco no primeiro item ao abrir (e ao trocar para a confirmação)
  useLayoutEffect(() => {
    if (aberto) focaveis()[0]?.focus();
  }, [aberto, confirmando]);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      const t = e.target as Node;
      if (botao.current?.contains(t) || caixa.current?.contains(t)) return;
      fechar(false);
    };
    // fecha ao rolar a página (de verdade: ajustes pequenos, como o do teclado do celular, não contam)
    const y0 = window.scrollY;
    const rolou = (e: Event) => {
      if (Math.abs(window.scrollY - y0) < 24 && e.target === document) return;
      if (caixa.current?.contains(e.target as Node)) return;
      if (!folha) fechar(false);
    };
    document.addEventListener("pointerdown", fora, true);
    window.addEventListener("scroll", rolou, true);
    window.addEventListener("resize", () => fechar(false), { once: true });
    return () => {
      document.removeEventListener("pointerdown", fora, true);
      window.removeEventListener("scroll", rolou, true);
    };
  }, [aberto, fechar, folha]);

  const tecla = (e: React.KeyboardEvent) => {
    const els = focaveis();
    const i = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown" || (e.key === "Tab" && !e.shiftKey)) {
      e.preventDefault();
      els[(i + 1) % els.length]?.focus();
    } else if (e.key === "ArrowUp" || (e.key === "Tab" && e.shiftKey)) {
      e.preventDefault();
      els[(i - 1 + els.length) % els.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      els[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      els[els.length - 1]?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (confirmando) setConfirmando(null);
      else fechar();
    }
  };

  async function executar(item: ItemMenu) {
    if (item.confirmar && confirmando !== item) {
      setConfirmando(item);
      return;
    }
    if (!item.acao) return;
    setOcupado(true);
    try {
      const r = await item.acao();
      if (r?.erro) avisar(r.erro);
      else if (r?.ok) avisar(r.ok);
      fechar();
    } catch (e) {
      // redirect() de server action chega aqui como exceção especial: deixa seguir
      if (e && typeof e === "object" && "digest" in e && String((e as { digest?: string }).digest).startsWith("NEXT_REDIRECT")) throw e;
      avisar("Não deu certo. Tente de novo.");
    } finally {
      setOcupado(false);
    }
  }

  const classeItem = (perigo?: boolean) => `menu-item ${perigo ? "menu-perigo" : ""}`;

  const conteudo = confirmando ? (
    <>
      <p className="px-3 pb-2 pt-2.5 text-[13.5px] text-ink-2" id={`${menuId}-pergunta`}>
        {confirmando.confirmar}
      </p>
      <button type="button" role="menuitem" disabled={ocupado} className={classeItem(true)} onClick={() => executar(confirmando)}>
        <Icone nome={confirmando.icone ?? "alerta"} className="size-4" animado={false} />
        {ocupado ? "Aguarde..." : (confirmando.textoConfirmar ?? confirmando.rotulo)}
      </button>
      <button type="button" role="menuitem" className={classeItem()} onClick={() => setConfirmando(null)}>
        <Icone nome="voltar" className="size-4" animado={false} />
        Voltar
      </button>
    </>
  ) : (
    itens.map((it) =>
      it.href ? (
        <Link key={it.rotulo} href={it.href} role="menuitem" className={classeItem(it.perigo)} onClick={() => fechar(false)}>
          {it.icone && <Icone nome={it.icone} className="size-4" animado={false} />}
          {it.rotulo}
        </Link>
      ) : (
        <button key={it.rotulo} type="button" role="menuitem" aria-disabled={it.desabilitado || ocupado || undefined} disabled={it.desabilitado || ocupado} className={classeItem(it.perigo)} onClick={() => executar(it)}>
          {it.icone && <Icone nome={it.icone} className="size-4" animado={false} />}
          {it.rotulo}
        </button>
      ),
    )
  );

  return (
    <>
      <button
        ref={botao}
        type="button"
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls={aberto ? menuId : undefined}
        aria-label={rotulo}
        title={rotulo}
        onClick={() => (aberto ? fechar() : abrir())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            abrir();
          }
        }}
        className={`btn btn-ghost btn-sm btn-icon ${aberto ? "bg-surface-2" : ""} ${className}`}
      >
        <Icone nome="pontos" className="size-4" animado={false} />
      </button>
      {aberto &&
        pos &&
        createPortal(
          <>
            {folha && <div className="selecao-fundo" aria-hidden="true" onClick={() => fechar()} />}
            <div
              ref={caixa}
              id={menuId}
              role="menu"
              aria-label={titulo ?? rotulo}
              aria-describedby={confirmando ? `${menuId}-pergunta` : undefined}
              onKeyDown={tecla}
              className={`menu-pop ${folha ? "selecao-folha" : ""}`}
              style={folha ? undefined : { top: pos.cima ? undefined : pos.top, bottom: pos.cima ? window.innerHeight - pos.top : undefined, right: pos.right }}
            >
              {folha && titulo && !confirmando && <p className="border-b border-line px-4 py-3 text-[15px] font-semibold">{titulo}</p>}
              <div className={folha ? "p-2" : "p-1"}>{conteudo}</div>
              {folha && (
                <div className="border-t border-line p-2">
                  <button type="button" className="btn btn-secondary w-full" onClick={() => fechar()}>
                    Fechar
                  </button>
                </div>
              )}
            </div>
          </>,
          alvo ?? document.body,
        )}
    </>
  );
}
