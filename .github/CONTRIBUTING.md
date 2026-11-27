# Como contribuir

Obrigado por querer ajudar! Este painel é usado por pessoas que estão começando, então clareza vale mais que esperteza.

## Antes de começar

- Leia o [`AGENTS.md`](../AGENTS.md): mapa do código, convenções e as regras que não podem ser quebradas (RLS, um dono só, dinheiro em centavos, IA nunca grava sozinha).
- Para entender o todo, veja a [Arquitetura](../docs/arquitetura.md).
- Rode no seu computador seguindo [No computador](../docs/instalacao/no-computador.md).

## Fluxo

1. Abra uma issue (bug ou sugestão) antes de mudanças grandes.
2. Crie um branch a partir de `main`.
3. Faça a mudança pequena e focada. Textos de interface em **português do Brasil**, sem emoji.
4. Antes do PR: `npm run lint` e `rm -rf .next && npm run build` limpos. O CI roda os dois.
5. Abra o PR e preencha o checklist do modelo.

## Regras rápidas

- **Banco:** mudança é sempre migration **nova** e numerada em `supabase/migrations/` (nunca edite uma que já rodou). Atualize `versao_painel()` e o `VERSAO_ESPERADA` de `scripts/verificar.mjs`. Tabela nova = RLS com `is_admin()`.
- **Segredos:** nada de chave no código, no `.env.example` ou em `NEXT_PUBLIC_*` além das duas públicas. O app não usa a chave secreta do Supabase.
- **Dados de exemplo:** só fictícios (telefones `55119000000xx`, e-mails `.exemplo`, sites `example.com` ou `.invalid`).
- **Documentação:** mudou um comportamento? Atualize `docs/` e o `AGENTS.md` (o `.claude/CLAUDE.md` só importa o AGENTS). Mudou o roteiro de instalação, a arquitetura ou o AGENTS? Rode `npm run llms`.
- **Prévia:** a pasta `previa/` é gerada (`scripts/previa/gerar-previa.mjs`); não edite à mão.

## Onde fica cada coisa

| Pasta | Para quê |
|---|---|
| `src/` | O app (telas, componentes, regras) |
| `supabase/` | Migrations, função de monitoramento, seed, dados de exemplo e SQL da demonstração pública |
| `public/` | Imagens servidas pelo app |
| `docs/` | Documentação, imagens do README e arte-fonte |
| `scripts/` | Verificação da instalação, gerador da prévia, gerador do `docs/llms-full.txt` e do SQL da demonstração |
| `previa/` | Prévia estática gerada |

Falha de segurança? Não abra issue: veja [SECURITY.md](SECURITY.md).
