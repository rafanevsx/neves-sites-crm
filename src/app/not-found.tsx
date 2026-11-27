import Link from "next/link";
import { Icone3D } from "@/components/Icone3D";

export default function NaoEncontrado() {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="flex max-w-md flex-col items-center text-center">
        <Icone3D nome="lupa" tamanho={80} />
        <h1 className="mt-4 text-[20px] font-semibold">Não encontramos esta página</h1>
        <p className="mt-1 text-[14px] text-ink-2">O item pode ter sido apagado ou o endereço está errado.</p>
        <Link href="/" className="btn btn-primary mt-5">
          Voltar para o painel
        </Link>
      </div>
    </main>
  );
}
