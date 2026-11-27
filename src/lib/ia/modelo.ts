import "server-only";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createDeepSeek } from "@ai-sdk/deepseek";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { Provedor } from "./provedores";

/** Cria o modelo do provedor escolhido com a chave do dono (só no servidor, só durante a requisição). */
export function criarModelo(provedor: Provedor, chave: string, modelo: string) {
  switch (provedor) {
    case "anthropic":
      return createAnthropic({ apiKey: chave })(modelo);
    case "openai":
      return createOpenAI({ apiKey: chave })(modelo);
    case "google":
      return createGoogleGenerativeAI({ apiKey: chave })(modelo);
    case "deepseek":
      return createDeepSeek({ apiKey: chave })(modelo);
    case "openrouter":
      return createOpenRouter({ apiKey: chave }).chat(modelo);
  }
}
