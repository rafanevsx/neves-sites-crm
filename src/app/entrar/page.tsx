import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { TelaAcesso } from "@/components/auth/TelaAcesso";
import { MODO_DEMO } from "@/lib/demo";
import { lerMarca } from "@/lib/marca";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Entrar" };

export default async function EntrarPage() {
  if (MODO_DEMO) redirect("/demo"); // demonstração: não há login nem cadastro
  const supabase = await createClient();
  const [{ data }, marca, aberto] = await Promise.all([supabase.auth.getClaims(), lerMarca(), supabase.rpc("cadastro_aberto")]);

  // já logado: vai pro painel; logado mas falta o código da 2FA: abre direto na etapa do código
  let etapa: "senha" | "codigo" = "senha";
  if (data?.claims) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") etapa = "codigo";
    else redirect("/");
  }

  return (
    <TelaAcesso
      marca={marca}
      icone="cadeado"
      titulo="Entrar no painel"
      texto="Acesso restrito ao dono do painel."
      rodape={
        aberto.data === true ? (
          <>
            Primeira vez aqui?{" "}
            <Link href="/criar-conta" className="font-medium text-primary-text underline underline-offset-2">
              Crie a conta do dono
            </Link>
          </>
        ) : undefined
      }
    >
      <Suspense>
        <LoginForm etapaInicial={etapa} />
      </Suspense>
    </TelaAcesso>
  );
}
