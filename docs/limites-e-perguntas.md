# Limites conhecidos e perguntas frequentes

## Limites conhecidos

- **Fuso horário fixo em Brasília** para vencimentos e para o "hoje" (função `public.hoje()`).
- **Moeda só BRL.** O campo existe nas configurações, mas o painel não converte moedas.
- **Uma cobrança por mensalidade por mês.** A trava contra duplicidade é por mensalidade + mês (`charges_contrato_mes_unico`). Um cliente com duas mensalidades (dois sites, por exemplo) recebe duas cobranças, uma de cada.
- **Mensalidade criada com data de início no passado** gera só a cobrança do mês atual em diante. Meses anteriores, se quiser registrar, entram como cobrança avulsa.
- **Monitoramento:** cada site espera até 10 s e é testado de novo antes de contar como fora. A função testa 15 sites ao mesmo tempo; até uns 150 sites cabe com folga no tempo limite das Edge Functions. Ela checa se o site responde (código HTTP), não se o conteúdo está certo.
- **Plano grátis do Supabase** pausa projetos parados por uma semana. Use o painel com frequência ou considere o plano pago para não perder o monitoramento.
- **IA:** o custo é da sua conta no provedor. A conversa do assistente fica só na aba aberta (não é salva no banco) e tem até 6 passos por pergunta. Pelo conector MCP a IA só lê; para agir, use o assistente do painel.
- **Sem multiusuário.** É um painel para uma pessoa (o dono). Equipe com permissões diferentes exige mudar as políticas de RLS.

## Perguntas frequentes

**Perdi o celular da verificação em duas etapas.** No Supabase, **Authentication > Users**, abra o seu usuário e remova o fator MFA. Entre com a senha e ative de novo.

**Quero passar o painel para outra pessoa (reabrir o cadastro).** Apague o usuário atual em **Authentication > Users**. Sem dono, a tela `/criar-conta` volta a funcionar para a próxima pessoa. Os dados continuam lá.

**A cobrança do mês não apareceu.** Ela só é criada para mensalidade **ativa**, de cliente **ativo**, que já tenha começado. Abrir o painel também gera (sem duplicar). Confira na ficha do cliente.

**Posso usar os dados de exemplo num cliente de verdade?** Não. `supabase/exemplo/seed-exemplo.sql` e a pasta `previa/` existem só para estudo.
