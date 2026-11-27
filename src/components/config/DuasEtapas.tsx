"use client";
// Verificação em duas etapas (TOTP). O banco (is_admin) exige a sessão confirmada com o código (aal2) quando ativa.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Enrolling = { factorId: string; qr: string; secret: string };

export function DuasEtapas({ initialActiveId, issuer }: { initialActiveId: string | null; issuer: string }) {
  const router = useRouter();
  const [activeId, setActiveId] = useState<string | null>(initialActiveId);
  const [enrolling, setEnrolling] = useState<Enrolling | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);

  const load = async () => {
    const { data } = await createClient().auth.mfa.listFactors();
    setActiveId(data?.totp?.find((f: { id: string; status: string }) => f.status === "verified")?.id ?? null);
  };

  const start = async () => {
    setBusy(true);
    setMsg(null);
    const supabase = createClient();
    // limpa tentativas anteriores que não foram concluídas
    const { data: all } = await supabase.auth.mfa.listFactors();
    for (const f of (all?.all ?? []) as { id: string; status: string }[]) if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Painel ${Date.now()}`, issuer });
    setBusy(false);
    if (error || !data) return setMsg({ ok: false, text: `Não foi possível iniciar: ${error?.message ?? "erro"}` });
    setEnrolling({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrolling) return;
    setBusy(true);
    const { error } = await createClient().auth.mfa.challengeAndVerify({ factorId: enrolling.factorId, code });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: "Código incorreto. Confira se o horário do celular está certo e tente o código novo." });
    setEnrolling(null);
    setCode("");
    setMsg({ ok: true, text: "Pronto! A verificação em duas etapas está ativa. A partir do próximo login, o painel vai pedir o código do app." });
    await load();
    router.refresh();
  };

  const disable = async () => {
    if (!activeId) return;
    setBusy(true);
    const { error } = await createClient().auth.mfa.unenroll({ factorId: activeId });
    setBusy(false);
    setConfirmOff(false);
    if (error) return setMsg({ ok: false, text: `Não foi possível desativar: ${error.message}` });
    setMsg({ ok: true, text: "Verificação em duas etapas desativada." });
    await load();
    router.refresh();
  };

  const box = "card p-5 sm:p-6";

  return (
    <div className="space-y-5">
      {msg && (
        <p role="status" className={`rounded-[var(--radius)] px-4 py-3 text-[14px] ${msg.ok ? "bg-good-bg text-good" : "bg-bad-bg text-bad"}`}>
          {msg.text}
        </p>
      )}

      <section className={box}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold">Verificação em duas etapas</h2>
            <p className="mt-1 max-w-lg text-[14px] text-ink-2">
              Além da senha, o painel pede um código de 6 números que muda a cada 30 segundos no seu celular. Mesmo que alguém descubra a sua senha, não consegue entrar nem alterar nada sem o celular.
            </p>
          </div>
          <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-medium ${activeId ? "bg-good-bg text-good" : "bg-warn-bg text-warn"}`}>
            {activeId ? "Ativada" : "Desativada"}
          </span>
        </div>

        {!activeId && !enrolling && (
          <button type="button" disabled={busy} onClick={start} className="btn btn-primary mt-5">
            {busy ? "Preparando..." : "Ativar agora"}
          </button>
        )}

        {enrolling && (
          <form onSubmit={confirm} className="mt-6 space-y-5">
            <ol className="space-y-5 text-[14px]">
              <li>
                <p className="font-semibold">1. Instale um app autenticador no celular</p>
                <p className="mt-1 text-ink-2">Google Authenticator ou Microsoft Authenticator (grátis na App Store e no Google Play).</p>
              </li>
              <li>
                <p className="font-semibold">2. No app, toque em &quot;+&quot; e escaneie este QR code</p>
                <div className="mt-3 inline-block rounded-[var(--radius)] bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element -- QR em SVG gerado pelo Supabase */}
                  <img src={qrSrc(enrolling.qr)} alt="QR code para o app autenticador" width={180} height={180} />
                </div>
                <p className="mt-2 text-[12.5px] text-ink-3">
                  Não consegue escanear? Escolha &quot;inserir chave&quot; no app e digite: <code className="select-all break-all rounded bg-surface-2 px-1.5 py-0.5 text-ink">{enrolling.secret}</code>
                </p>
              </li>
              <li>
                <p className="font-semibold">3. Digite o código de 6 números que apareceu no app</p>
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  className="input num mt-2 max-w-48 text-center text-xl tracking-[0.4em]"
                  placeholder="000000"
                  aria-label="Código do app autenticador"
                />
              </li>
            </ol>
            <div className="flex gap-2">
              <button disabled={busy || code.length !== 6} className="btn btn-primary">{busy ? "Confirmando..." : "Confirmar e ativar"}</button>
              <button type="button" onClick={() => { setEnrolling(null); setCode(""); }} className="btn btn-ghost">Cancelar</button>
            </div>
          </form>
        )}

        {activeId && (
          <div className="mt-5">
            {confirmOff ? (
              <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius)] bg-bad-bg p-3 text-[14px]">
                <span className="text-bad">Desativar deixa o painel protegido só pela senha. Tem certeza?</span>
                <button type="button" disabled={busy} onClick={disable} className="btn btn-danger btn-sm">Sim, desativar</button>
                <button type="button" onClick={() => setConfirmOff(false)} className="btn btn-secondary btn-sm">Cancelar</button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmOff(true)} className="min-h-[44px] text-[14px] text-ink-2 underline-offset-4 hover:text-bad hover:underline">
                Desativar verificação em duas etapas
              </button>
            )}
          </div>
        )}
      </section>

      <section className={box}>
        <h2 className="text-[16px] font-semibold">Perdeu o celular?</h2>
        <p className="mt-1 text-[14px] text-ink-2">
          Quem administra o projeto no Supabase pode remover a verificação em Authentication &gt; Users &gt; (este e-mail) &gt; remover o fator MFA. Depois é só entrar com a senha e ativar de novo com o celular novo.
        </p>
      </section>
    </div>
  );
}

/** O Supabase pode devolver o SVG puro ou já como data URI: normaliza para um data URI válido. */
function qrSrc(qr: string) {
  const svg = qr.includes("<svg") ? qr.slice(qr.indexOf("<svg")) : qr;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
