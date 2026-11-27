"use client";
/**
 * O assistente (chat, IA, markdown) só é baixado quando alguém abre: botão, atalho Ctrl/Cmd + J
 * ou abrirAssistente(). Assim as telas do painel não ficam mais pesadas por causa dele.
 */
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const Assistente = dynamic(() => import("./Assistente").then((m) => m.Assistente), { ssr: false });

type Props = { demo: boolean; configurado: boolean; provedorNome: string; nome: string };

export function CarregarAssistente(props: Props) {
  const [inicio, setInicio] = useState<{ pergunta?: string } | null>(null);

  useEffect(() => {
    if (inicio) return; // depois de carregado, o próprio assistente escuta os eventos
    const abrir = (e: Event) => setInicio({ pergunta: (e as CustomEvent<string | undefined>).detail });
    const atalho = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setInicio({});
      }
    };
    window.addEventListener("abrir-assistente", abrir);
    window.addEventListener("keydown", atalho);
    return () => {
      window.removeEventListener("abrir-assistente", abrir);
      window.removeEventListener("keydown", atalho);
    };
  }, [inicio]);

  return inicio ? <Assistente {...props} abrirAoMontar perguntaInicial={inicio.pergunta} /> : null;
}
