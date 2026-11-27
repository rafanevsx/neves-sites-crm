import Link from "next/link";

/** Logo + nome do estúdio. Sem logo, mostra a inicial sobre a cor principal. */
export function Marca({ nome, logo, href = "/" }: { nome: string; logo: string | null; href?: string }) {
  return (
    <Link href={href} className="flex min-h-[44px] min-w-0 items-center gap-2.5 rounded-[10px]">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo do Storage
        <img src={logo} alt="" className="size-9 shrink-0 rounded-[9px] object-contain" />
      ) : (
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-[9px] bg-primary text-[15px] font-semibold text-on-primary">
          {nome.trim()[0]?.toUpperCase() ?? "P"}
        </span>
      )}
      <span className="truncate text-[15px] font-semibold tracking-[-0.01em]">{nome}</span>
    </Link>
  );
}
