import Link from "next/link";
import { iniciais } from "@/lib/format";
import { Icone, type NomeIcone } from "./Icone";
import { Icone3D, type NomeIcone3D } from "./Icone3D";

/* Peças visuais sem estado, usadas em todas as telas. */

export function Cabecalho({ titulo, descricao, acoes, voltar }: { titulo: string; descricao?: React.ReactNode; acoes?: React.ReactNode; voltar?: { href: string; texto: string } }) {
  return (
    <header data-entra className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:mb-8">
      <div className="min-w-0">
        {voltar && (
          <Link href={voltar.href} className="-ml-1 mb-2 inline-flex min-h-[32px] items-center gap-1 rounded-md px-1 text-[13px] text-ink-3 hover:text-ink">
            <Icone nome="voltar" className="size-4" />
            {voltar.texto}
          </Link>
        )}
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] lg:text-[28px]">{titulo}</h1>
        {descricao && <div className="mt-1 max-w-[65ch] text-[14.5px] text-ink-2">{descricao}</div>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </header>
  );
}

/** Cartão com rótulo à esquerda e, se quiser, ícone 3D no canto direito. */
export function Cartao({ children, className = "", href, rotulo, icone, extra, id }: { children?: React.ReactNode; className?: string; href?: string; rotulo?: React.ReactNode; icone?: NomeIcone3D; extra?: React.ReactNode; id?: string }) {
  const topo = (rotulo || icone) && (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 pt-0.5">
        {rotulo && <h2 className="text-[13.5px] font-medium text-ink-2">{rotulo}</h2>}
        {extra}
      </div>
      {icone && <Icone3D nome={icone} tamanho={52} className="-mr-1 -mt-1 max-sm:!size-10" />}
    </div>
  );
  const cls = `card p-5 ${className}`;
  if (href)
    return (
      <Link href={href} id={id} className={cls} data-entra>
        {topo}
        {children}
      </Link>
    );
  return (
    <section id={id} className={cls} data-entra>
      {topo}
      {children}
    </section>
  );
}

export function Numero({ children, tom, tamanho = "g", className = "" }: { children: React.ReactNode; tom?: "bom" | "ruim" | "atencao"; tamanho?: "g" | "m" | "p"; className?: string }) {
  const cor = tom === "bom" ? "text-good" : tom === "ruim" ? "text-bad" : tom === "atencao" ? "text-warn" : "text-ink";
  const t = tamanho === "g" ? "text-[30px] sm:text-[34px]" : tamanho === "m" ? "text-[24px]" : "text-[18px]";
  return <p className={`num font-semibold leading-none ${t} ${cor} ${className}`}>{children}</p>;
}

export type Tom = "bom" | "ruim" | "atencao" | "neutro" | "destaque";

export function Selo({ tom = "neutro", children, ponto }: { tom?: Tom; children: React.ReactNode; ponto?: boolean }) {
  const c = {
    bom: "bg-good-bg text-good",
    ruim: "bg-bad-bg text-bad",
    atencao: "bg-warn-bg text-warn",
    destaque: "bg-primary-soft text-primary-text",
    neutro: "bg-surface-2 text-ink-2 ring-1 ring-inset ring-line",
  }[tom];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-medium leading-5 ${c}`}>
      {ponto && <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

/** Estado vazio: ensina o que fazer, nunca só "nada aqui". */
export function Vazio({ icone, titulo, texto, acao, compacto }: { icone: NomeIcone3D; titulo: string; texto: React.ReactNode; acao?: React.ReactNode; compacto?: boolean }) {
  return (
    <div className={`flex flex-col items-center text-center ${compacto ? "px-4 py-8" : "px-6 py-14"}`}>
      <Icone3D nome={icone} tamanho={compacto ? 56 : 80} />
      <h3 className={`mt-4 font-semibold ${compacto ? "text-[15px]" : "text-[17px]"}`}>{titulo}</h3>
      <p className="mt-1 max-w-[46ch] text-[14px] text-ink-2">{texto}</p>
      {acao && <div className="mt-5 flex flex-wrap justify-center gap-2">{acao}</div>}
    </div>
  );
}

export function Avatar({ nome, foto, tamanho = 40, className = "" }: { nome: string; foto?: string | null; tamanho?: number; className?: string }) {
  if (foto)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- foto pequena do Storage
      <img src={foto} alt="" width={tamanho} height={tamanho} className={`shrink-0 rounded-full object-cover ring-1 ring-line ${className}`} style={{ width: tamanho, height: tamanho }} />
    );
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-primary-soft-2 font-semibold text-primary-text ${className}`}
      style={{ width: tamanho, height: tamanho, fontSize: Math.round(tamanho * 0.36) }}
    >
      {iniciais(nome)}
    </span>
  );
}

export function StatusSite({ status, compacto }: { status: "up" | "down" | null; compacto?: boolean }) {
  if (status === "up") return <Selo tom="bom" ponto>{compacto ? "No ar" : "No ar"}</Selo>;
  if (status === "down") return <Selo tom="ruim" ponto>Fora do ar</Selo>;
  return <Selo ponto>Sem checagem</Selo>;
}

export function Aviso({ tom = "atencao", icone = "alerta", children, acao }: { tom?: "atencao" | "ruim" | "bom" | "info"; icone?: NomeIcone; children: React.ReactNode; acao?: React.ReactNode }) {
  const c = { atencao: "bg-warn-bg text-warn", ruim: "bg-bad-bg text-bad", bom: "bg-good-bg text-good", info: "bg-primary-soft text-primary-text" }[tom];
  return (
    <div role={tom === "ruim" ? "alert" : "status"} className={`flex flex-col gap-3 rounded-[var(--radius)] px-4 py-3 text-[14px] sm:flex-row sm:items-center ${c}`}>
      <Icone nome={icone} className="hidden size-5 shrink-0 sm:block" />
      <div className="min-w-0 flex-1 [&_a]:font-medium [&_a]:underline [&_a]:underline-offset-2">{children}</div>
      {acao}
    </div>
  );
}

/** Abas por link (?ver=...). Sem JavaScript, funcionam com voltar/avançar do navegador. */
export function Abas({ itens, rotulo }: { itens: { href: string; nome: string; ativo: boolean; n?: number }[]; rotulo: string }) {
  return (
    <nav aria-label={rotulo} className="rola-x -mx-4 px-4 sm:mx-0 sm:px-0">
      <div className="inline-flex gap-1 rounded-[12px] bg-bg-2 p-1 ring-1 ring-inset ring-line">
        {itens.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            scroll={false}
            aria-current={i.ativo ? "page" : undefined}
            className={`inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 text-[13.5px] transition-colors duration-150 ${
              i.ativo ? "bg-surface font-medium text-ink shadow-[var(--shadow-pop)]" : "text-ink-2 hover:text-ink"
            }`}
          >
            {i.nome}
            {i.n != null && <span className={`num text-[12px] ${i.ativo ? "text-ink-3" : "text-ink-3"}`}>{i.n}</span>}
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function Campo({ rotulo, nome, dica, children, className = "" }: { rotulo: string; nome?: string; dica?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={nome} className="label">
        {rotulo}
      </label>
      {children}
      {dica && <p className="hint">{dica}</p>}
    </div>
  );
}

export function LinkBotao({ href, children, tipo = "secondary", className = "", externo }: { href: string; children: React.ReactNode; tipo?: "primary" | "secondary" | "ghost" | "whatsapp"; className?: string; externo?: boolean }) {
  if (externo)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={`btn btn-${tipo} ${className}`}>
        {children}
      </a>
    );
  return (
    <Link href={href} className={`btn btn-${tipo} ${className}`}>
      {children}
    </Link>
  );
}
