"use client";
import Link from "next/link";
import { Icone3D } from "@/components/Icone3D";

export default function Erro({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card mx-auto flex max-w-lg flex-col items-center px-6 py-14 text-center">
      <Icone3D nome="alerta" tamanho={72} />
      <h1 className="mt-4 text-[18px] font-semibold">Algo deu errado ao carregar esta tela</h1>
      <p className="mt-1 max-w-[44ch] text-[14px] text-ink-2">Pode ser a internet ou o banco de dados fora do ar por um instante. Seus dados estão seguros.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={reset} className="btn btn-primary">
          Tentar de novo
        </button>
        <Link href="/" className="btn btn-secondary">
          Ir para a visão geral
        </Link>
      </div>
    </div>
  );
}
