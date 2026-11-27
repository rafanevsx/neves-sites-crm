"use client";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CidadeIsometrica } from "./CidadeIsometrica";
import type { ColunaSite } from "./tipos";

// Three.js só baixa nesta tela e só quando o navegador suporta WebGL
const Cidade3D = dynamic(() => import("./Cidade3D"), { ssr: false });

function temWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function SaudeSites({ colunas }: { colunas: ColunaSite[] }) {
  const router = useRouter();
  const [modo, setModo] = useState<"svg" | "3d">("svg");
  const [parado, setParado] = useState(false);
  const [escuro, setEscuro] = useState(false);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    const reduzir = matchMedia("(prefers-reduced-motion: reduce)");
    const html = document.documentElement;
    const lerTema = () => setEscuro(html.dataset.theme === "dark" || (!html.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches));
    const t = setTimeout(() => {
      setParado(reduzir.matches);
      lerTema();
      if (colunas.length && temWebGL()) setModo("3d");
    }, 0);
    const mo = new MutationObserver(lerTema);
    mo.observe(html, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      clearTimeout(t);
      mo.disconnect();
    };
  }, [colunas.length]);

  return (
    <div className="relative h-[260px] sm:h-[320px]">
      {/* o desenho estático fica até a cena 3D estar pronta (ou para sempre, sem WebGL) */}
      {!pronto && (
        <div className="absolute inset-0">
          <CidadeIsometrica colunas={colunas} />
        </div>
      )}
      {modo === "3d" && (
        <div className={`absolute inset-0 transition-opacity duration-500 ${pronto ? "opacity-100" : "opacity-0"}`}>
          <Cidade3D colunas={colunas} parado={parado} escuro={escuro} aoPronto={() => setPronto(true)} aoAbrir={(c) => router.push(`/sites/${c.id}`)} />
        </div>
      )}
    </div>
  );
}
