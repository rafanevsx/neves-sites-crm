"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { createClient, setRememberPreference } from "@/lib/supabase/client";

const ERRO_GENERICO = "E-mail ou senha incorretos.";

export function LoginForm({ etapaInicial = "senha" }: { etapaInicial?: "senha" | "codigo" }) {
  const router = useRouter();
  const params = useSearchParams();
  const [etapa, setEtapa] = useState(etapaInicial);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [lembrar, setLembrar] = useState(true);
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  const irParaPainel = () => {
    const next = params.get("next");
    router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
    router.refresh();
  };

  const enviarSenha = async (e: React.FormEvent) => {
    e.preventDefault();
    setCarregando(true);
    setErro(null);
    setRememberPreference(lembrar);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
    if (error) {
      setErro(/rate|many/i.test(error.message) ? "Muitas tentativas. Espere alguns minutos e tente de novo." : /confirm/i.test(error.message) ? "Confirme o seu e-mail primeiro (veja a caixa de entrada)." : ERRO_GENERICO);
      setCarregando(false);
      return;
    }
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
      setEtapa("codigo");
      setCarregando(false);
      return;
    }
    irParaPainel();
  };

  const enviarCodigo = async (e: React.FormEvent) => {
    e.preventDefault();
    setCarregando(true);
    setErro(null);
    const supabase = createClient();
    const { data: fatores } = await supabase.auth.mfa.listFactors();
    const fator = fatores?.totp?.find((f: { status: string }) => f.status === "verified");
    if (!fator) {
      setErro("Nenhum app autenticador encontrado nesta conta.");
      setCarregando(false);
      return;
    }
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fator.id, code: codigo.replace(/\D/g, "") });
    if (error) {
      setErro("Código inválido ou expirado. Confira o app e tente de novo.");
      setCodigo("");
      setCarregando(false);
      return;
    }
    irParaPainel();
  };

  const voltar = async () => {
    await createClient().auth.signOut();
    setEtapa("senha");
    setCodigo("");
    setErro(null);
    router.refresh();
  };

  if (etapa === "codigo") {
    return (
      <form onSubmit={enviarCodigo} className="space-y-4">
        <div>
          <p className="font-semibold">Verificação em duas etapas</p>
          <p className="mt-1 text-[14px] text-ink-2">Abra o app autenticador no celular e digite o código de 6 números.</p>
        </div>
        <div>
          <label htmlFor="codigo" className="label">
            Código
          </label>
          <input id="codigo" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} required value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} className="input num text-center text-[22px] tracking-[0.4em]" placeholder="000000" />
        </div>
        {erro && (
          <p role="alert" className="text-[14px] text-bad">
            {erro}
          </p>
        )}
        <button disabled={carregando || codigo.length !== 6} className="btn btn-primary w-full">
          {carregando ? "Verificando..." : "Confirmar"}
        </button>
        <button type="button" onClick={voltar} className="btn btn-ghost w-full">
          Voltar e entrar com outra conta
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={enviarSenha} className="space-y-4">
      <div>
        <label htmlFor="email" className="label">
          E-mail
        </label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
      </div>
      <div>
        <label htmlFor="senha" className="label">
          Senha
        </label>
        <input id="senha" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} className="input" />
      </div>
      <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[14px] text-ink-2">
        <input type="checkbox" className="check" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} />
        Manter conectado por 90 dias neste aparelho
      </label>
      {erro && (
        <p role="alert" className="text-[14px] text-bad">
          {erro}
        </p>
      )}
      <button disabled={carregando} className="btn btn-primary w-full">
        {carregando ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}
