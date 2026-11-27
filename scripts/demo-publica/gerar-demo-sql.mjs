// Gera os arquivos SQL da demonstração pública (rode depois de mudar migrations ou o seed de exemplo):
//   node scripts/demo-publica/gerar-demo-sql.mjs
// - supabase/demo-publica/demo-modo.sql   = demo-modo.modelo.sql com os dados de supabase/exemplo/seed-exemplo.sql dentro de demo_resetar()
// - supabase/demo-publica/instalar-demo.sql = todas as migrations + supabase/seed.sql + demo-modo.sql, para colar de uma vez no SQL Editor
import fs from "node:fs";
import path from "node:path";

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "..");
const ler = (...p) => fs.readFileSync(path.join(RAIZ, ...p), "utf8");

// corpo do seed sem begin/commit e sem o bloco de limpeza do fim
let seed = ler("supabase", "exemplo", "seed-exemplo.sql");
seed = seed.slice(0, seed.indexOf("-- ---------------------------------------------------------------- LIMPAR"));
seed = seed
  .split("\n")
  .filter((l) => !/^\s*(begin|commit);\s*$/i.test(l))
  .join("\n")
  .replace(/^select public\.gerar_cobrancas\(\);/m, "perform public.gerar_cobrancas();")
  .replace(/\$\$/g, "$x$");
if (seed.includes("$x$")) throw new Error("O seed usa $$; ajuste o gerador.");
const corpo = seed.split("\n").map((l) => (l ? `  ${l}` : l)).join("\n");

const modo = ler("supabase", "demo-publica", "demo-modo.modelo.sql").replace("__SEED__", corpo);
fs.writeFileSync(path.join(RAIZ, "supabase", "demo-publica", "demo-modo.sql"), modo);

const migrations = fs.readdirSync(path.join(RAIZ, "supabase", "migrations")).filter((f) => f.endsWith(".sql")).sort();
const partes = [
  "-- INSTALAÇÃO COMPLETA DA DEMONSTRAÇÃO PÚBLICA (gerado por scripts/demo-publica/gerar-demo-sql.mjs)",
  "-- Cole tudo no SQL Editor do projeto da demonstração e clique em Run.",
  "-- Projeto da demonstração: ubjhrrctnnvffyvfibak. Para usar em outro projeto, troque o ref na linha abaixo.",
  "",
  "select set_config('demo.ref', 'ubjhrrctnnvffyvfibak', false);",
  "",
  ...migrations.map((m) => `-- ===================== supabase/migrations/${m}\n${ler("supabase", "migrations", m)}`),
  `-- ===================== supabase/seed.sql\n${ler("supabase", "seed.sql")}`,
  `-- ===================== supabase/demo-publica/demo-modo.sql\n${modo.replace(/^select set_config\('demo\.ref'.*$/m, "-- (o ref já foi definido no topo deste arquivo)")}`,
];
fs.writeFileSync(path.join(RAIZ, "supabase", "demo-publica", "instalar-demo.sql"), partes.join("\n"));
console.log("ok: supabase/demo-publica/demo-modo.sql e instalar-demo.sql");
