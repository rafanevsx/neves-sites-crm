/** Abre o assistente de qualquer lugar (arquivo leve: não carrega o assistente junto). */
export function abrirAssistente(pergunta?: string) {
  window.dispatchEvent(new CustomEvent("abrir-assistente", { detail: pergunta }));
}

/** Começa a baixar o assistente antes do clique (mouse em cima ou foco no botão). */
export function preCarregarAssistente() {
  void import("./Assistente");
}
