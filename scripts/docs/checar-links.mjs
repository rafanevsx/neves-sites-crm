// Confere links e imagens dos .md (e do docs/llms.txt): arquivo existe? âncora (#titulo) existe?
// Links do próprio repositório no GitHub (raw ou blob/main) também são conferidos no disco. Rode: npm run links
import { execSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "..");
const REPO = /^https:\/\/(?:raw\.githubusercontent\.com\/d1g4odev\/painel-crm-sites\/main|github\.com\/d1g4odev\/painel-crm-sites\/(?:blob|tree)\/main)\/(.*)$/;
const arquivos = execSync("git ls-files --cached --others --exclude-standard '*.md' docs/llms.txt", { cwd: RAIZ, encoding: "utf8" }).split("\n").filter(Boolean).filter((f) => existsSync(path.join(RAIZ, f)));

// slug igual ao do GitHub
function ancoras(arq) {
  const vistos = new Map();
  const out = new Set();
  let cerca = false;
  for (const l of readFileSync(arq, "utf8").split("\n")) {
    if (/^\s*```/.test(l)) cerca = !cerca;
    const m = !cerca && l.match(/^#{1,6}\s+(.*)$/);
    if (!m) continue;
    let s = m[1].replace(/`/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").trim().toLowerCase();
    s = s.replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
    const n = vistos.get(s) ?? 0;
    vistos.set(s, n + 1);
    out.add(n ? `${s}-${n}` : s);
  }
  return out;
}

let total = 0;
const erros = [];
for (const f of arquivos) {
  const texto = readFileSync(path.join(RAIZ, f), "utf8").replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
  const alvos = [...texto.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g), ...texto.matchAll(/<img[^>]+src="([^"]+)"/g), ...texto.matchAll(/<a[^>]+href="([^"]+)"/g)].map((m) => m[1]);
  for (let alvo of alvos) {
    const doRepo = alvo.match(REPO);
    if (doRepo) alvo = "/" + doRepo[1];
    else if (/^(https?:|mailto:)/.test(alvo)) continue;
    total++;
    const [p, ancora] = alvo.split("#");
    const destino = p ? (p.startsWith("/") ? path.join(RAIZ, p) : path.resolve(path.dirname(path.join(RAIZ, f)), decodeURIComponent(p))) : path.join(RAIZ, f);
    if (!existsSync(destino)) {
      erros.push(`${f}: não existe -> ${alvo}`);
      continue;
    }
    if (ancora && statSync(destino).isFile() && destino.endsWith(".md") && !ancoras(destino).has(decodeURIComponent(ancora).toLowerCase())) erros.push(`${f}: âncora não encontrada -> ${alvo}`);
  }
}
console.log(`${arquivos.length} arquivos, ${total} links do repositório conferidos.`);
if (erros.length) {
  console.log(erros.join("\n"));
  process.exit(1);
}
console.log("Todos os links e imagens existem.");
