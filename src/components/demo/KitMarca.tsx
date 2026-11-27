"use client";
import { useEffect, useState } from "react";
import { corSobre } from "@/lib/tema";

const CORES = [
  ["#4a47d6", "Índigo"],
  ["#2563eb", "Azul"],
  ["#0f766e", "Verde-azulado"],
  ["#c2410c", "Laranja"],
  ["#be123c", "Vinho"],
  ["#27272a", "Grafite"],
] as const;

/**
 * "Experimente com a sua marca" da capa: tudo acontece só neste navegador (nada vai para o servidor).
 * O nome digitado aparece no título; a imagem escolhida aparece no lugar da logo/foto; a cor recolore a página.
 */
export function KitMarca({ corInicial }: { corInicial: string }) {
  const [cor, setCor] = useState(corInicial);
  const [imagens, setImagens] = useState<{ logo?: string; foto?: string }>({});

  useEffect(() => {
    document.documentElement.style.setProperty("--brand", cor);
    document.documentElement.style.setProperty("--on-brand", corSobre(cor));
  }, [cor]);

  const escolher = (slot: "logo" | "foto") => (e: React.ChangeEvent<HTMLInputElement>) => {
    const arq = e.target.files?.[0];
    if (!arq) return;
    const leitor = new FileReader();
    leitor.onload = () => {
      setImagens((i) => ({ ...i, [slot]: String(leitor.result) }));
      if (slot === "logo") document.querySelectorAll<HTMLImageElement>("[data-alvo='logo']").forEach((img) => ((img.src = String(leitor.result)), (img.hidden = false), img.nextElementSibling?.setAttribute("hidden", "")));
    };
    leitor.readAsDataURL(arq);
  };

  const trocarNome = (v: string) => document.querySelectorAll("[data-alvo='nome']").forEach((el) => (el.textContent = v.trim() || "Seu Estúdio"));

  return (
    <div className="kit">
      <p className="kit-titulo">Experimente com a sua marca</p>
      <div className="kit-linha">
        <Slot slot="logo" rotulo="Sua logo" icone="M12 16V5M7 10l5-5 5 5M5 19h14" imagem={imagens.logo} aoEscolher={escolher("logo")} />
        <Slot slot="foto" rotulo="Sua foto" icone="M18 20v-1.5a4 4 0 0 0-4-4h-4a4 4 0 0 0-4 4V20M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7" imagem={imagens.foto} aoEscolher={escolher("foto")} />
        <label className="kit-nome">
          <span className="slot-rotulo">Seu nome</span>
          <input type="text" maxLength={28} placeholder="Seu Estúdio" autoComplete="off" onChange={(e) => trocarNome(e.target.value)} />
        </label>
      </div>
      <div className="kit-cores" role="radiogroup" aria-label="Sua cor">
        <span className="slot-rotulo">Sua cor</span>
        {CORES.map(([c, nome]) => (
          <button key={c} type="button" role="radio" aria-checked={cor === c} aria-label={nome} style={{ "--c": c } as React.CSSProperties} onClick={() => setCor(c)} />
        ))}
      </div>
    </div>
  );
}

function Slot({ slot, rotulo, icone, imagem, aoEscolher }: { slot: "logo" | "foto"; rotulo: string; icone: string; imagem?: string; aoEscolher: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <label className={`slot slot-${slot}`} title={`Escolher a imagem: ${rotulo.toLowerCase()}`}>
      <input type="file" accept="image/*" className="sr-only" onChange={aoEscolher} />
      {imagem ? (
        // eslint-disable-next-line @next/next/no-img-element -- prévia local da imagem escolhida
        <img src={imagem} alt="" />
      ) : (
        <span className="slot-vazio" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d={icone} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )}
      <span className="slot-rotulo">{rotulo}</span>
    </label>
  );
}
