"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient, setRememberPreference } from "@/lib/supabase/client";

/**
 * Modo demonstração: cada visitante entra com uma sessão anônima do Supabase (sem e-mail nem senha).
 * Acontece no navegador, então o limite de entradas do Supabase conta por visitante, não pelo servidor.
 */
export function EntrarDemo() {
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => {
    (async () => {
      const params = new URLSearchParams(location.search);
      const para = params.get("para") ?? "/";
      const destino = para.startsWith("/") && !para.startsWith("//") && !para.startsWith("/demo") ? para : "/";
      setRememberPreference(true);
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        const { error } = await supabase.auth.signInAnonymously();
        if (error) {
          setErro(/rate|many/i.test(error.message) ? "Muita gente entrando agora. Espere um minuto e tente de novo." : "Não foi possível abrir a demonstração agora. Tente de novo em instantes.");
          return;
        }
      }
      location.replace(destino);
    })();
  }, []);
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="text-center" role="status">
        {erro ? (
          <>
            <p className="text-[15px] text-bad">{erro}</p>
            <Link href="/demo" className="btn btn-secondary mt-4">
              Voltar
            </Link>
          </>
        ) : (
          <>
            <span className="mx-auto block size-6 animate-spin rounded-full border-2 border-primary border-r-transparent" aria-hidden="true" />
            <p className="mt-3 text-[14px] text-ink-2">Abrindo a demonstração...</p>
          </>
        )}
      </div>
    </main>
  );
}
