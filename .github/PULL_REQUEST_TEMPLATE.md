## O que muda

<!-- Em uma ou duas frases, o que este PR faz e por quê. -->

## Como testar

1.

## Conferi

- [ ] `npm run lint` e `npm run build` passam
- [ ] Textos em português do Brasil, sem emoji
- [ ] Mudança de banco é migration **nova** em `supabase/migrations/` (nenhuma antiga editada) e `versao_painel()` + `scripts/verificar.mjs` atualizados
- [ ] Tabela nova tem RLS com `is_admin()`; nenhuma chave secreta no app
- [ ] Funciona no celular (390 px) e respeita "reduzir movimento"
- [ ] Docs atualizadas (`docs/`, `AGENTS.md`; `npm run llms` se mudou o roteiro ou o AGENTS)
- [ ] Sem dados reais (nomes, telefones, e-mails) nem chaves
