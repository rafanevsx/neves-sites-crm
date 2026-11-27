"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient, setRememberPreference } from "@/lib/supabase/client";

export function CriarContaForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [carregando, setCarregando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (senha.length < 8) return setErro("Use uma senha com pelo menos 8 caracteres.");
    setCarregando(true);
    setErro(null);
    setRememberPreference(true);
    const { data, error } = await createClient().auth.signUp({ email: email.trim(), password: senha });
    setCarregando(false);
    if (error) {
      // o banco recusa qualquer conta depois da primeira (gatilho handle_new_user)
      setErro(/database|cadastro_fechado|saving new user/i.test(error.message) ? "Este painel já tem dono. Novas contas não são aceitas." : /weak|password/i.test(error.message) ? "Senha fraca. Misture letras, números e símbolos." : `Não foi possível criar a conta: ${error.message}`);
      return;
    }
    if (!data.session) return setConfirmar(true);
    router.replace("/configuracoes?bem-vindo=1");
    router.refresh();
  };

  if (confirmar)
    return (
      <div role="status" className="space-y-2 text-[14.5px]">
        <p className="font-semibold">Falta só confirmar o e-mail</p>
        <p className="text-ink-2">Enviamos um link para {email}. Abra o e-mail, clique no link e depois entre no painel com a senha que você criou.</p>
      </div>
    );

  return (
    <form onSubmit={enviar} className="space-y-4">
      <div>
        <label htmlFor="email" className="label">
          Seu e-mail
        </label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
      </div>
      <div>
        <label htmlFor="senha" className="label">
          Crie uma senha
        </label>
        <input id="senha" type="password" autoComplete="new-password" required minLength={8} value={senha} onChange={(e) => setSenha(e.target.value)} className="input" />
        <p className="hint">Pelo menos 8 caracteres. Depois você pode ativar a verificação em duas etapas.</p>
      </div>
      {erro && (
        <p role="alert" className="text-[14px] text-bad">
          {erro}
        </p>
      )}
      <button disabled={carregando} className="btn btn-primary w-full">
        {carregando ? "Criando..." : "Criar minha conta"}
      </button>
    </form>
  );
}
