/**
 * Conversas de exemplo (prontas, sem chamar nenhuma IA) para quem abre a demonstração sem chave.
 * Os números batem com os dados de exemplo (supabase/exemplo/seed-exemplo.sql).
 */
export type ParteExemplo =
  | { tipo: "texto"; texto: string }
  | { tipo: "ferramenta"; nome: string }
  | { tipo: "proposta"; proposta: Record<string, unknown> };

export type ConversaExemplo = { titulo: string; mensagens: { papel: "user" | "assistant"; partes: ParteExemplo[] }[] };

export const EXEMPLOS: ConversaExemplo[] = [
  {
    titulo: "Quem está devendo?",
    mensagens: [
      { papel: "user", partes: [{ tipo: "texto", texto: "Quem está me devendo agora?" }] },
      {
        papel: "assistant",
        partes: [
          { tipo: "ferramenta", nome: "listar_cobrancas" },
          {
            tipo: "texto",
            texto:
              "Hoje há **4 cobranças atrasadas**, somando **R$ 566,00**:\n\n- **Marcos Teixeira** (Floricultura Jardim Bonito): R$ 119,00 de outubro e R$ 119,00 de novembro\n- **José Carvalho** (Oficina Motor Certo): R$ 129,00, venceu há 37 dias\n- **Larissa Prado** (Studio Equilíbrio Pilates): R$ 199,00, venceu ontem\n\nQuer que eu prepare a mensagem de cobrança de algum deles?",
          },
        ],
      },
      { papel: "user", partes: [{ tipo: "texto", texto: "Prepara a da Larissa." }] },
      {
        papel: "assistant",
        partes: [
          { tipo: "ferramenta", nome: "propor_cobranca_whatsapp" },
          {
            tipo: "proposta",
            proposta: {
              tipo: "whatsapp",
              cliente: "Larissa Prado",
              valor_cents: 19900,
              mensagem: "Oi, Larissa! Tudo bem? Passando para lembrar do pagamento de manutenção e blog (novembro de 2026), no valor de R$ 199,00, com vencimento em 25/11/2026. A chave Pix é financeiro@seuestudio.exemplo. Qualquer dúvida é só me chamar.",
              link: null,
            },
          },
          { tipo: "texto", texto: "Está pronta. É só tocar em **Abrir no WhatsApp** e enviar." },
        ],
      },
    ],
  },
  {
    titulo: "Como estão os sites?",
    mensagens: [
      { papel: "user", partes: [{ tipo: "texto", texto: "Algum site fora do ar? E os domínios?" }] },
      {
        papel: "assistant",
        partes: [
          { tipo: "ferramenta", nome: "listar_sites" },
          {
            tipo: "texto",
            texto:
              "**11 de 12 sites estão no ar.** O que está fora:\n\n- **Site da floricultura** (Marcos Teixeira): o endereço não é encontrado (DNS). O domínio **venceu há 3 dias**, então o mais provável é renovar o domínio.\n\nDomínios perto de vencer:\n\n- **paodemel** (Helena Martins): vence em 9 dias\n- **motorcerto** (José Carvalho): vence em 25 dias\n\nA disponibilidade média em 30 dias está em **99,8%**.",
          },
        ],
      },
    ],
  },
  {
    titulo: "Resumo do mês",
    mensagens: [
      { papel: "user", partes: [{ tipo: "texto", texto: "Me dá um resumo do mês." }] },
      {
        papel: "assistant",
        partes: [
          { tipo: "ferramenta", nome: "resumo_do_mes" },
          { tipo: "ferramenta", nome: "funil" },
          {
            tipo: "texto",
            texto:
              "Novembro em números:\n\n- **Receita recorrente:** R$ 1.730,90 por mês, de 10 mensalidades\n- **Já recebido:** R$ 1.193,90 (67% do mês)\n- **Falta receber:** R$ 597,00\n- **Em atraso no total:** R$ 566,00\n\nNo funil, há **7 negociações abertas** somando R$ 20.400. A **Simone Araújo** (proposta de R$ 1.400) e o **Ricardo Barros** (R$ 6.800) estão com retorno combinado para esta semana.",
          },
        ],
      },
    ],
  },
];
