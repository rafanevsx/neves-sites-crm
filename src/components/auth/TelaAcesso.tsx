import { Icone3D, type NomeIcone3D } from "../Icone3D";
import { Marca } from "../shell/Marca";

/** Moldura das telas de entrar e criar conta. */
export function TelaAcesso({ marca, titulo, texto, icone, children, rodape }: { marca: { company_name: string; logo_url: string | null }; titulo: string; texto: string; icone: NomeIcone3D; children: React.ReactNode; rodape?: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-6 flex justify-center">
          <Marca nome={marca.company_name} logo={marca.logo_url} href="/entrar" />
        </div>
        <div className="card p-6 sm:p-7">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <h1 className="text-[22px] font-semibold tracking-[-0.02em]">{titulo}</h1>
              <p className="mt-1 text-[14px] text-ink-2">{texto}</p>
            </div>
            <Icone3D nome={icone} tamanho={56} className="-mr-1 -mt-1" />
          </div>
          {children}
        </div>
        {rodape && <div className="mt-5 text-center text-[13.5px] text-ink-2">{rodape}</div>}
      </div>
    </main>
  );
}
