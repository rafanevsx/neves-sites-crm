/**
 * Mascote do assistente (arte própria do projeto, MIT): public/assistente/robo-<pose>.webp.
 * Avatar redondo com o busto do robô. As poses mudam com o estado da conversa.
 */
export type Pose = "normal" | "acenando" | "pensando" | "feliz";

export function Robo({ pose = "normal", className = "size-8" }: { pose?: Pose; className?: string }) {
  return (
    <span className={`robo-avatar ${className}`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- imagem estática pequena, já otimizada (WebP) */}
      <img key={pose} src={`/assistente/robo-${pose}.webp`} alt="" width={256} height={256} decoding="async" draggable={false} />
    </span>
  );
}
