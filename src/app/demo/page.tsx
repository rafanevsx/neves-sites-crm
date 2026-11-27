import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { LinkSobreDemo } from "@/components/demo/BoasVindas";
import { KitMarca } from "@/components/demo/KitMarca";
import { BotaoTema } from "@/components/shell/BotaoTema";
import { LogoGitHub, LogoX } from "@/components/demo/MarcasSvg";
import { AUTOR, MODO_DEMO, REPO_URL } from "@/lib/demo";
import { lerMarca } from "@/lib/marca";
import "./capa.css";

export const metadata = { title: "Demonstração", description: "Experimente o painel de gestão para quem vende sites. Código aberto (MIT)." };

const TELAS: [string, string, string][] = [
  ["/", "grafico", "Visão geral"],
  ["/clientes", "clientes", "Clientes"],
  ["/clientes/c0000000-0000-4000-8000-000000000001", "cliente", "Ficha do cliente"],
  ["/sites", "globo", "Sites"],
  ["/sites/50000000-0000-4000-8000-000000000009", "alerta", "Site fora do ar"],
  ["/financeiro", "moedas", "Financeiro"],
  ["/financeiro?ver=agenda", "calendario", "Agenda"],
  ["/vendas", "funil", "Vendas"],
];

const entrar = (para: string) => `/demo/entrar?para=${encodeURIComponent(para)}`;

export default async function CapaDemo({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  if (!MODO_DEMO) notFound();
  const [{ erro }, marca, c] = await Promise.all([searchParams, lerMarca(), cookies()]);
  const tema = (c.get("tema")?.value ?? "sistema") as "claro" | "escuro" | "sistema";

  return (
    <div className="capa">
      <div className="capa-moldura">
        <header className="capa-topo">
          <div className="capa-marca">
            <span className="slot slot-logo slot-mini">
              {/* eslint-disable-next-line @next/next/no-img-element -- substituída pela imagem escolhida no kit */}
              <img alt="" data-alvo="logo" hidden />
              <span className="slot-vazio" aria-hidden="true">
                S
              </span>
            </span>
            <span className="capa-marca-nome" data-alvo="nome">
              Seu Estúdio
            </span>
          </div>
          <p className="capa-aviso">
            <span className="capa-aviso-ponto" aria-hidden="true" />
            <span className="aviso-longo">Demonstração aberta: os dados voltam ao exemplo a cada hora.</span>
            <span className="aviso-curto">Demonstração: os dados voltam a cada hora</span>
          </p>
          <div className="capa-topo-acoes">
            <div className="w-[132px]">
              <BotaoTema atual={tema} />
            </div>
            <a className="capa-git" href={REPO_URL} target="_blank" rel="noopener noreferrer">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2" />
              </svg>
              <span>GitHub</span>
            </a>
          </div>
        </header>

        <main className="capa-meio">
          <section className="capa-texto" aria-labelledby="titulo">
            <a className="capa-autor" href={AUTOR.url} target="_blank" rel="noopener noreferrer">
              <span className="capa-autor-x">
                <LogoX />
              </span>
              <span>
                Feito por <strong>{AUTOR.nome}</strong>
              </span>
            </a>
            <h1 id="titulo" className="capa-titulo">
              O painel de gestão do{" "}
              <span className="capa-titulo-marca" data-alvo="nome">
                Seu Estúdio
              </span>
              .
            </h1>
            <p className="capa-sub">Clientes, sites no ar, mensalidades que se cobram sozinhas e o funil de vendas, num lugar só. É um molde: a logo, a foto, o nome e a cor são seus.</p>
            <KitMarca corInicial={marca.primary_color} />
            <div className="capa-acoes">
              <Link className="btn btn-primary capa-cta" href={entrar("/")} prefetch={false}>
                Abrir o painel
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
              <a className="btn capa-baixar" href={REPO_URL} target="_blank" rel="noopener noreferrer">
                <LogoGitHub />
                Baixar o projeto open source
              </a>
              <div className="capa-links">
                <span className="capa-mit">Código aberto (MIT)</span>
                <LinkSobreDemo className="capa-mit min-h-[32px] underline underline-offset-2" />
              </div>
            </div>
            {erro && (
              <p className="capa-erro mt-3" role="alert">
                {erro === "muitos" ? "Muita gente entrando agora. Espere um minuto e tente de novo." : "Não foi possível abrir a demonstração agora. Tente de novo em instantes."}
              </p>
            )}
          </section>

          <div className="palco" aria-hidden="true">
            <div className="palco-fundo" />
            {/* eslint-disable @next/next/no-img-element -- composição decorativa com capturas estáticas */}
            <img className="tela tela-tras so-escuro" src="/capa/sites-escuro.webp" alt="" />
            <img className="tela tela-tras so-claro" src="/capa/sites-claro.webp" alt="" />
            <img className="tela tela-frente so-claro" src="/capa/visao-geral-claro.webp" alt="" />
            <img className="tela tela-frente so-escuro" src="/capa/visao-geral-escuro.webp" alt="" />
            <img className="tela tela-cel" src="/capa/celular-unico.webp" alt="" />
            <img className="flutua f1" src="/icones-3d/moedas.webp" alt="" />
            <img className="flutua f2" src="/icones-3d/globo.webp" alt="" />
            <img className="flutua f3" src="/icones-3d/sino.webp" alt="" />
            <img className="flutua f4" src="/icones-3d/foguete.webp" alt="" />
            {/* eslint-enable @next/next/no-img-element */}
          </div>
        </main>

        <nav className="telas" aria-label="Telas do painel">
          <p className="telas-titulo">Ou escolha uma tela</p>
          <ul>
            {TELAS.map(([para, icone, nome]) => (
              <li key={para}>
                <Link href={entrar(para)} prefetch={false}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- ícone 3D pequeno */}
                  <img src={`/icones-3d/${icone}.webp`} alt="" />
                  {nome}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
