"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone, type NomeIcone } from "../Icone";

export const ITENS: { href: string; nome: string; curto: string; icone: NomeIcone }[] = [
  { href: "/", nome: "Visão geral", curto: "Início", icone: "inicio" },
  { href: "/clientes", nome: "Clientes", curto: "Clientes", icone: "clientes" },
  { href: "/sites", nome: "Sites", curto: "Sites", icone: "sites" },
  { href: "/financeiro", nome: "Financeiro", curto: "Financeiro", icone: "financeiro" },
  { href: "/vendas", nome: "Vendas", curto: "Vendas", icone: "vendas" },
  { href: "/contratos", nome: "Contratos", curto: "Contratos", icone: "contrato" },
];

const ativo = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

export function NavLateral({ alertas }: { alertas: Partial<Record<string, number>> }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu principal" className="flex flex-col gap-0.5">
      {[...ITENS, { href: "/configuracoes", nome: "Configurações", curto: "Ajustes", icone: "config" as NomeIcone }].map((i) => {
        const on = ativo(pathname, i.href);
        const n = alertas[i.href];
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={on ? "page" : undefined}
            className={`group flex min-h-[40px] items-center gap-3 rounded-[10px] px-3 text-[14px] transition-colors duration-150 ${
              on ? "bg-surface font-medium text-ink shadow-[var(--shadow-pop)] ring-1 ring-line" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
            }`}
          >
            <Icone nome={i.icone} tocar={on} className={`size-[18px] ${on ? "text-primary-text" : "text-ink-3 group-hover:text-ink-2"}`} />
            <span className="flex-1">{i.nome}</span>
            {!!n && (
              <span className="num grid h-5 min-w-5 place-items-center rounded-full bg-bad px-1.5 text-[11px] font-semibold text-white" aria-label={`${n} pedem atenção`}>
                {n}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function NavInferior({ alertas }: { alertas: Partial<Record<string, number>> }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu principal" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
      <ul className="grid grid-cols-6">
        {ITENS.map((i) => {
          const on = ativo(pathname, i.href);
          const n = alertas[i.href];
          return (
            <li key={i.href}>
              <Link href={i.href} aria-current={on ? "page" : undefined} className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10.5px] tracking-[-0.01em] ${on ? "font-medium text-primary-text" : "text-ink-3"}`}>
                <span className={`grid h-7 w-11 place-items-center rounded-full transition-colors duration-150 ${on ? "bg-primary-soft-2" : ""}`}>
                  <Icone nome={i.icone} tocar={on} className="size-[19px]" />
                </span>
                {i.curto}
                {!!n && <span className="absolute right-[calc(50%-22px)] top-2 size-2 rounded-full bg-bad ring-2 ring-surface" aria-label={`${n} pedem atenção`} />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
