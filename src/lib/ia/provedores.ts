/**
 * Provedores de IA aceitos no "Painel inteligente". Cada pessoa usa a PRÓPRIA chave (a conta é dela).
 * O modelo é editável: os da lista são só sugestões (provedores lançam modelos novos o tempo todo).
 * Este arquivo não tem segredo nenhum e pode ir para o navegador.
 */
export type Provedor = "anthropic" | "openai" | "google" | "deepseek" | "openrouter";

export const PROVEDORES: { id: Provedor; nome: string; modelos: string[]; ondePegar: string; prefixo?: string }[] = [
  { id: "anthropic", nome: "Anthropic (Claude)", modelos: ["claude-sonnet-5-5", "claude-haiku-5-5", "claude-opus-5-5"], ondePegar: "https://platform.claude.com/settings/keys", prefixo: "sk-ant-" },
  { id: "openai", nome: "OpenAI (ChatGPT)", modelos: ["gpt-5", "gpt-5-mini"], ondePegar: "https://platform.openai.com/api-keys", prefixo: "sk-" },
  { id: "google", nome: "Google (Gemini)", modelos: ["gemini-2.5-flash", "gemini-2.5-pro"], ondePegar: "https://aistudio.google.com/apikey" },
  { id: "deepseek", nome: "DeepSeek", modelos: ["deepseek-chat"], ondePegar: "https://platform.deepseek.com/api_keys", prefixo: "sk-" },
  { id: "openrouter", nome: "OpenRouter (vários modelos)", modelos: ["anthropic/claude-sonnet-5.5", "openai/gpt-5-mini", "google/gemini-2.5-flash"], ondePegar: "https://openrouter.ai/keys", prefixo: "sk-or-" },
];

export const provedorValido = (p: string): p is Provedor => PROVEDORES.some((x) => x.id === p);
export const modeloPadrao = (p: Provedor) => PROVEDORES.find((x) => x.id === p)!.modelos[0];
export const modeloValido = (m: string) => /^[A-Za-z0-9._:/-]{1,120}$/.test(m);
