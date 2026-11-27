import { NextResponse, type NextRequest } from "next/server";
import { hojeISO } from "@/lib/format";
import { AVISOS_DEMO, MODO_DEMO } from "@/lib/demo";
import { createClient } from "@/lib/supabase/server";

/**
 * Exporta os dados do painel. Só para o admin (conferido aqui e de novo pela RLS em cada tabela).
 * ?formato=json        -> tudo num arquivo só
 * ?formato=csv&tabela= -> uma tabela, pronta para abrir no Excel / Planilhas Google
 */
const TABELAS = {
  clientes: "clients",
  sites: "sites",
  mensalidades: "contracts",
  cobrancas: "charges",
  vendas: "leads",
  anotacoes: "client_notes",
  incidentes: "site_incidents",
  contratos: "contratos_gerados",
} as const;

type Nome = keyof typeof TABELAS;

function csv(linhas: Record<string, unknown>[]) {
  if (!linhas.length) return "";
  const colunas = Object.keys(linhas[0]);
  const cel = (v: unknown) => {
    if (v == null) return "";
    const t = typeof v === "object" ? JSON.stringify(v) : String(v);
    // evita fórmula sendo executada ao abrir no Excel (=, +, -, @)
    const seguro = /^[=+\-@]/.test(t) ? `'${t}` : t;
    return /[";\n\r]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
  };
  return [colunas.join(";"), ...linhas.map((l) => colunas.map((c) => cel(l[c])).join(";"))].join("\r\n");
}

export async function GET(req: NextRequest) {
  if (MODO_DEMO) return NextResponse.json({ erro: AVISOS_DEMO.exportar }, { status: 403 });
  const supabase = await createClient();
  const { data: admin } = await supabase.rpc("is_admin");
  if (admin !== true) return NextResponse.json({ erro: "Sem permissão." }, { status: 401 });

  const formato = req.nextUrl.searchParams.get("formato") === "csv" ? "csv" : "json";
  const dia = hojeISO();

  if (formato === "csv") {
    const nome = req.nextUrl.searchParams.get("tabela") as Nome;
    if (!(nome in TABELAS)) return NextResponse.json({ erro: "Tabela inválida." }, { status: 400 });
    const { data, error } = await supabase.from(TABELAS[nome]).select("*").limit(50000);
    if (error) return NextResponse.json({ erro: "Não foi possível exportar." }, { status: 500 });
    return new NextResponse(`﻿${csv(data ?? [])}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="painel-${nome}-${dia}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const saida: Record<string, unknown> = { exportado_em: new Date().toISOString() };
  const { data: settings } = await supabase.from("settings").select("*").eq("id", 1).maybeSingle();
  saida.configuracoes = settings;
  for (const [nome, tabela] of Object.entries(TABELAS)) {
    const { data } = await supabase.from(tabela).select("*").limit(50000);
    saida[nome] = data ?? [];
  }
  return new NextResponse(JSON.stringify(saida, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="painel-backup-${dia}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
