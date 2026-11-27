"use client";
import { useEffect, useRef } from "react";
import { AUTOR, REPO_URL } from "@/lib/demo";
import { LogoGitHub } from "./MarcasSvg";
import { Icone3D } from "../Icone3D";

const CHAVE = "boas-vindas-demo";

/** Reabre o pop-up (link "Sobre esta demonstração"). */
export function abrirBoasVindas() {
  window.dispatchEvent(new Event("abrir-boas-vindas"));
}

/**
 * Pop-up de boas-vindas do modo demonstração. Aparece na primeira visita (uma vez por navegador).
 * <dialog> nativo: prende o foco, fecha com Esc, com o botão de fechar ou clicando fora.
 */
export function BoasVindas() {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const abrir = () => !d.open && d.showModal();
    let jaViu = false;
    try {
      jaViu = localStorage.getItem(CHAVE) === "1";
    } catch {}
    const t = jaViu ? undefined : setTimeout(abrir, 350);
    window.addEventListener("abrir-boas-vindas", abrir);
    return () => {
      clearTimeout(t);
      window.removeEventListener("abrir-boas-vindas", abrir);
    };
  }, []);

  const fechar = () => {
    try {
      localStorage.setItem(CHAVE, "1");
    } catch {}
    ref.current?.close();
  };

  return (
    <dialog
      ref={ref}
      className="boas-vindas"
      aria-labelledby="bv-titulo"
      aria-describedby="bv-texto"
      onClose={fechar}
      onClick={(e) => e.target === e.currentTarget && fechar()}
    >
      <div className="bv-corpo">
        <button type="button" className="bv-fechar" aria-label="Fechar" onClick={fechar}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          </svg>
        </button>
        <Icone3D nome="foguete" tamanho={64} className="bv-icone" />
        <h2 id="bv-titulo" className="bv-titulo">
          Boas-vindas à demonstração
        </h2>
        <div id="bv-texto" className="bv-texto">
          <p>Este é um projeto de código aberto: um painel de gestão para quem vende sites.</p>
          <p>Aqui você vê como ele funciona na prática: clientes, mensalidades, sites no ar, cobranças e o funil de vendas.</p>
          <p>Os dados são fictícios e voltam ao exemplo a cada hora. Pode mexer à vontade.</p>
          <p>Quer usar com os seus clientes? O código está no GitHub, é só baixar.</p>
        </div>
        <div className="bv-acoes">
          <button type="button" className="btn btn-primary" onClick={fechar} autoFocus>
            Explorar a demonstração
          </button>
          <a className="btn capa-baixar" href={REPO_URL} target="_blank" rel="noopener noreferrer">
            <LogoGitHub />
            Baixar o projeto open source
          </a>
        </div>
        <p className="bv-autor">
          Feito por{" "}
          <a href={AUTOR.url} target="_blank" rel="noopener noreferrer">
            {AUTOR.nome}
          </a>
        </p>
      </div>
    </dialog>
  );
}

/** Link discreto que reabre o pop-up. */
export function LinkSobreDemo({ className = "" }: { className?: string }) {
  return (
    <button type="button" onClick={abrirBoasVindas} className={className}>
      Sobre esta demonstração
    </button>
  );
}
