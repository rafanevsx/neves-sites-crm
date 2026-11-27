import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { cookies } from "next/headers";
import { AnimadorEntrada } from "@/components/movimento/AnimadorEntrada";
import { AnimadorIcones } from "@/components/movimento/AnimadorIcones";
import { Avisos } from "@/components/Avisos";
import { BoasVindas } from "@/components/demo/BoasVindas";
import { MODO_DEMO } from "@/lib/demo";
import { lerMarca } from "@/lib/marca";
import { corSobre } from "@/lib/tema";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const marca = await lerMarca();
  const base: Metadata = {
    title: { default: `Painel · ${marca.company_name}`, template: `%s · ${marca.company_name}` },
    description: "Painel de gestão: clientes, sites, mensalidades e vendas.",
    robots: { index: false, follow: false },
    icons: { icon: "/icon.svg" },
  };
  if (!MODO_DEMO) return base;

  // Demonstração pública: prévia do link (WhatsApp, X, etc.) e ícone do robô.
  const dominio = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const titulo = "Painel open source para quem vende sites";
  const descricao =
    "Clientes, sites no ar, mensalidades, cobrança no WhatsApp, funil de vendas e assistente de IA. Código aberto (MIT): teste a demonstração sem login.";
  return {
    ...base,
    metadataBase: dominio ? new URL(`https://${dominio}`) : undefined,
    title: { default: titulo, template: `%s · Painel open source` },
    description: descricao,
    icons: {
      icon: [
        { url: "/demo-assets/icone-32.png", sizes: "32x32", type: "image/png" },
        { url: "/demo-assets/icone-192.png", sizes: "192x192", type: "image/png" },
      ],
      apple: { url: "/demo-assets/apple-icon.png", sizes: "180x180" },
    },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: "Painel open source",
      title: titulo,
      description: descricao,
      images: [{ url: "/demo-assets/og.jpg", width: 1200, height: 630, alt: "Capa da demonstração do painel de gestão para quem vende sites" }],
    },
    twitter: { card: "summary_large_image", title: titulo, description: descricao, images: ["/demo-assets/og.jpg"], creator: "@devjuninho" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f6f8" },
    { media: "(prefers-color-scheme: dark)", color: "#121216" },
  ],
};

const SCRIPT_ANIMA = `try{if(!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.setAttribute("data-anima","")}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [marca, c] = await Promise.all([lerMarca(), cookies()]);
  const tema = c.get("tema")?.value;
  const dataTheme = tema === "escuro" ? "dark" : tema === "claro" ? "light" : undefined;
  const estilo = { "--brand": marca.primary_color, "--on-brand": corSobre(marca.primary_color) } as React.CSSProperties;

  return (
    <html lang="pt-BR" data-theme={dataTheme} style={estilo} className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <head>
        {/* liga as animações de entrada só com JavaScript e sem "reduzir movimento" (antes de pintar a tela) */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_ANIMA }} />
      </head>
      <body className="min-h-dvh">
        {children}
        <AnimadorEntrada />
        <AnimadorIcones />
        <Avisos />
        {MODO_DEMO && <BoasVindas />}
      </body>
    </html>
  );
}
