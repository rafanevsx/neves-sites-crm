import { redirect } from "next/navigation";
import Link from "next/link";
import { CriarContaForm } from "@/components/auth/CriarContaForm";
import { TelaAcesso } from "@/components/auth/TelaAcesso";
import { MODO_DEMO } from "@/lib/demo";
import { lerMarca } from "@/lib/marca";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Criar conta" };

export default async function CriarContaPage() {
  if (MODO_DEMO) redirect("/demo"); // demonstração: não há login nem cadastro
  const supabase = await createClient();
  const [marca, { data: aberto }] = await Promise.all([lerMarca(), supabase.rpc("cadastro_aberto")]);

  if (aberto !== true)
    return (
      <TelaAcesso marca={marca} icone="cadeado" titulo="Cadastro fechado" texto="Este painel já tem dono. Só a primeira conta criada tem acesso.">
        <Link href="/entrar" className="btn btn-primary w-full">
          Ir para o login
        </Link>
      </TelaAcesso>
    );

  return (
    <TelaAcesso
      marca={marca}
      icone="foguete"
      titulo="Criar a conta do dono"
      texto="A primeira conta vira a dona do painel. Depois dela, o cadastro fecha sozinho."
      rodape={
        <>
          Já tem conta?{" "}
          <Link href="/entrar" className="font-medium text-primary-text underline underline-offset-2">
            Entrar
          </Link>
        </>
      }
    >
      <CriarContaForm />
    </TelaAcesso>
  );
}
