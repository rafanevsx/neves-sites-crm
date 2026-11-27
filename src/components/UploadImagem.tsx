"use client";
import { useRef, useState } from "react";
import { AVISOS_DEMO, MODO_DEMO } from "@/lib/demo";
import { createClient } from "@/lib/supabase/client";
import { avisar } from "./Avisos";
import { Icone } from "./Icone";

/**
 * Envia uma imagem para o bucket "marca" do Supabase direto do navegador.
 * Antes de enviar, reduz para no máximo 512 px e converte para WebP (fica leve e rápida).
 * A RLS do Storage só aceita o envio se a pessoa for o admin.
 */
async function reduzir(arquivo: File, max = 512): Promise<Blob> {
  const bitmap = await createImageBitmap(arquivo);
  const escala = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, erro) => canvas.toBlob((b) => (b ? ok(b) : erro(new Error("Falha ao converter a imagem."))), "image/webp", 0.88));
}

export function UploadImagem({ nome, pasta, valorInicial, rotulo, redondo, dica }: { nome: string; pasta: string; valorInicial: string | null; rotulo: string; redondo?: boolean; dica?: string }) {
  const [url, setUrl] = useState(valorInicial ?? "");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const escolher = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    e.target.value = "";
    if (!arquivo) return;
    if (!/^image\/(jpeg|png|webp)$/.test(arquivo.type)) return setErro("Use uma imagem JPG, PNG ou WebP.");
    if (arquivo.size > 10 * 1024 * 1024) return setErro("Imagem grande demais (máximo 10 MB).");
    setErro(null);
    setEnviando(true);
    try {
      const blob = await reduzir(arquivo);
      const caminho = `${pasta}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;
      const supabase = createClient();
      const { error } = await supabase.storage.from("marca").upload(caminho, blob, { contentType: "image/webp", upsert: false });
      if (error) throw error;
      setUrl(supabase.storage.from("marca").getPublicUrl(caminho).data.publicUrl);
    } catch (err) {
      setErro(`Não foi possível enviar: ${err instanceof Error ? err.message : "erro"}`);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div>
      <p className="label">{rotulo}</p>
      <div className="flex items-center gap-4">
        <div className={`grid size-16 shrink-0 place-items-center overflow-hidden bg-surface-2 ring-1 ring-line ${redondo ? "rounded-full" : "rounded-[12px]"}`}>
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element -- prévia da imagem enviada
            <img src={url} alt="" className={`size-full ${redondo ? "object-cover" : "object-contain p-1"}`} />
          ) : (
            <Icone nome={redondo ? "usuario" : "enviar"} className="size-6 text-ink-3" />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => (MODO_DEMO ? avisar(AVISOS_DEMO.upload) : input.current?.click())} disabled={enviando} className="btn btn-secondary btn-sm">
            {enviando ? "Enviando..." : url ? "Trocar" : "Enviar imagem"}
          </button>
          {url && !enviando && (
            <button type="button" onClick={() => setUrl("")} className="btn btn-ghost btn-sm">
              Remover
            </button>
          )}
        </div>
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={escolher} aria-label={rotulo} />
      <input type="hidden" name={nome} value={url} />
      {erro ? <p className="hint !text-bad" role="alert">{erro}</p> : dica && <p className="hint">{dica}</p>}
    </div>
  );
}
