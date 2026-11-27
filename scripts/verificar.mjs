#!/usr/bin/env node
/**
 * npm run verificar
 * Confere a instalação sem pedir segredo nenhum: .env.local, se o Supabase responde, se as migrations
 * rodaram, se a conta do dono já existe e se a função de monitoramento foi publicada.
 * Usa só a chave publicável (a mesma que vai para o navegador).
 */
import { existsSync, readFileSync } from "node:fs";

const VERSAO_ESPERADA = 10; // última migration: 0010
const NUM = String(VERSAO_ESPERADA).padStart(4, "0");
let problemas = 0;
const ok = (t) => console.log(`  ok      ${t}`);
const aviso = (t) => console.log(`  atenção ${t}`);
const erro = (t, comoResolver) => {
  problemas++;
  console.log(`  ERRO    ${t}`);
  if (comoResolver) console.log(`          -> ${comoResolver}`);
};

console.log("\nVerificando o painel...\n");

// 1. .env.local
if (!existsSync(".env.local")) {
  erro("Arquivo .env.local não encontrado nesta pasta.", "Copie o .env.example para .env.local e preencha as duas variáveis (docs/instalacao/com-ia.md, passo 9).");
  fim();
}
const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.trim().startsWith("#") && l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL;
const CHAVE = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!URL_ || !/^https?:\/\/.+/.test(URL_)) erro("NEXT_PUBLIC_SUPABASE_URL vazia ou inválida.", "Supabase > Project Settings > Data API > Project URL (ex.: https://abcd1234.supabase.co).");
else ok(`NEXT_PUBLIC_SUPABASE_URL = ${URL_}`);
if (!CHAVE) erro("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY vazia.", "Supabase > Project Settings > API Keys > Publishable key (começa com sb_publishable_).");
else if (/^sb_secret_/.test(CHAVE) || /service_role/.test(Buffer.from(CHAVE.split(".")[1] ?? "", "base64").toString())) {
  erro("Essa é a chave SECRETA. Ela dá acesso total ao banco e nunca pode ir para o painel.", "Troque pela Publishable key (sb_publishable_...) e, por segurança, gere uma chave secreta nova no Supabase.");
} else ok("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY preenchida (chave publicável)");
if (problemas) fim();

const base = URL_.replace(/\/+$/, "");
const cab = { apikey: CHAVE, Authorization: `Bearer ${CHAVE}`, "content-type": "application/json" };
async function rpc(nome) {
  const r = await fetch(`${base}/rest/v1/rpc/${nome}`, { method: "POST", headers: cab, body: "{}" });
  return { status: r.status, corpo: await r.json().catch(() => null) };
}

// 2. Supabase responde
try {
  const r = await fetch(`${base}/auth/v1/health`, { headers: { apikey: CHAVE } });
  if (r.ok) ok("Supabase respondeu");
  else erro(`Supabase respondeu com erro ${r.status}.`, r.status === 401 ? "A chave não é deste projeto. Confira as duas variáveis." : "Confira se o projeto não está pausado (plano grátis pausa após 1 semana parado).");
} catch {
  erro("Não consegui falar com o Supabase.", "Confira a URL e a internet. Projeto pausado? Abra o painel do Supabase e clique em Restore.");
  fim();
}
if (problemas) fim();

// 3. Migrations
const marca = await rpc("marca_publica");
if (marca.status === 404) erro("As tabelas ainda não existem (migration 0001 não rodou).", "Rode as migrations de supabase/migrations em ordem (docs/instalacao/com-ia.md, passo 3).");
else if (marca.status !== 200) erro(`marca_publica respondeu ${marca.status}.`, "Rode as migrations em ordem e o supabase/seed.sql.");
else {
  ok("Migration 0001 aplicada");
  const v = await rpc("versao_painel");
  if (v.status === 200 && Number(v.corpo) >= VERSAO_ESPERADA) ok(`Banco na versão ${v.corpo} (todas as migrations até a ${NUM})`);
  else erro("Faltam migrations recentes.", `Rode as que faltam, em ordem, até a ${NUM}. Rodar de novo uma que já rodou não estraga nada na maioria dos casos, mas confira a mensagem de erro.`);
  const m = Array.isArray(marca.corpo) ? marca.corpo[0] : marca.corpo;
  if (!m) aviso("A linha de configurações não existe. Rode supabase/seed.sql.");
}

// 4. Conta do dono
const cad = await rpc("cadastro_aberto");
if (cad.status === 200) {
  if (cad.corpo === true) aviso("Ainda não há conta do dono. Abra o painel em /criar-conta e crie a sua (a primeira conta vira a dona).");
  else ok("Conta do dono criada (cadastro fechado)");
}

// 5. Função de monitoramento
try {
  const f = await fetch(`${base}/functions/v1/monitorar`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  if (f.status === 404) aviso("A função 'monitorar' não foi publicada. Sem ela os sites não são testados (passo 5 do guia).");
  else if (f.status === 401) {
    const t = await f.text();
    if (/Não autorizado/.test(t)) ok("Função 'monitorar' publicada e protegida pela senha do cofre");
    else aviso("A função 'monitorar' está com Verify JWT ligado. Desligue (deploy com --no-verify-jwt).");
  } else aviso(`A função 'monitorar' respondeu ${f.status}.`);
} catch {
  aviso("Não consegui testar a função 'monitorar'.");
}

fim();

function fim() {
  console.log(problemas ? `\n${problemas} problema(s) para resolver. Veja as setas acima.\n` : "\nTudo certo com a instalação.\n");
  process.exit(problemas ? 1 : 0);
}
