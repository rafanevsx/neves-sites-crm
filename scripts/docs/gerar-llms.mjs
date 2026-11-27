// Gera docs/llms-full.txt (docs/llms.txt + roteiro de instalação + arquitetura + AGENTS.md num arquivo só). Rode: npm run llms
import { readFileSync, writeFileSync } from "node:fs";
const ler = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8").trim();
const partes = [
  ler("docs/llms.txt"),
  "---\n\n<!-- arquivo: docs/instalacao/com-ia.md -->\n\n" + ler("docs/instalacao/com-ia.md"),
  "---\n\n<!-- arquivo: docs/arquitetura.md -->\n\n" + ler("docs/arquitetura.md"),
  "---\n\n<!-- arquivo: AGENTS.md -->\n\n" + ler("AGENTS.md").replace(/<!-- BEGIN:nextjs-agent-rules -->[\s\S]*?<!-- END:nextjs-agent-rules -->\n*/, ""),
];
writeFileSync(new URL("../../docs/llms-full.txt", import.meta.url), partes.join("\n\n") + "\n");
console.log("ok: docs/llms-full.txt");
