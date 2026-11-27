"use client";
/**
 * Cena 3D da "Saúde dos sites" (Three.js via react-three-fiber). Carregada sob demanda, só na tela Sites.
 * Uma coluna por site: altura = tempo de resposta, cor = status.
 * Site FORA DO AR: fileira da frente, altura fixa, brilho vermelho pulsando, anel no chão e rótulo "Fora do ar".
 * A cena balança devagar (não dá a volta), para a fileira da frente continuar na frente.
 */
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import { Vector3, type Group, type Mesh, type MeshBasicMaterial, type MeshStandardMaterial } from "three";
import { alturaColuna, corColuna, COR_ROTULO_FORA, COR_STATUS, grade, maiorTempo, ordenarColunas, type ColunaSite } from "./tipos";

const ESPACO = 1.35;
const ALTURA_MAX = 2.6;
const ANGULO = Math.PI / 4;

type Rotulos = React.RefObject<Map<string, HTMLDivElement>>;

function Coluna({ c, x, z, ativo, aoFocar, aoAbrir, parado, maxMs }: { c: ColunaSite; x: number; z: number; maxMs: number; ativo: boolean; aoFocar: (c: ColunaSite | null) => void; aoAbrir: (c: ColunaSite) => void; parado: boolean }) {
  const malha = useRef<Mesh>(null);
  const anel = useRef<Mesh>(null);
  const fora = c.status === "down";
  const h = Math.max(0.12, alturaColuna(c, maxMs) * ALTURA_MAX);
  const cor = corColuna(c);
  const nascer = useRef(parado ? 1 : 0);

  useFrame((_, dt) => {
    const m = malha.current;
    if (!m) return;
    if (nascer.current < 1) nascer.current = Math.min(1, nascer.current + dt * 1.4);
    const e = 1 - Math.pow(1 - nascer.current, 3);
    const alvo = ativo ? 1.06 : 1;
    m.scale.x += (alvo - m.scale.x) * 0.2;
    m.scale.z += (alvo - m.scale.z) * 0.2;
    m.scale.y = Math.max(0.001, e);
    m.position.y = (h * e) / 2;
    const pulso = parado ? 0.5 : (Math.sin(performance.now() / 280) + 1) / 2; // 0..1
    const mat = m.material as MeshStandardMaterial;
    mat.emissiveIntensity = fora ? 0.55 + pulso * 0.6 : ativo ? 0.35 : 0.08;
    if (anel.current) {
      const s = 1 + pulso * 0.35;
      anel.current.scale.set(s, s, 1);
      (anel.current.material as MeshBasicMaterial).opacity = 0.75 - pulso * 0.45;
    }
  });

  return (
    <group position={[x, 0, z]}>
      {fora && (
        <mesh ref={anel} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.62, 0.8, 48]} />
          <meshBasicMaterial color={COR_STATUS.down} transparent opacity={0.7} depthWrite={false} />
        </mesh>
      )}
      <mesh
        ref={malha}
        position={[0, h / 2, 0]}
        castShadow
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          aoFocar(c);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          aoFocar(null);
          document.body.style.cursor = "";
        }}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          aoAbrir(c);
        }}
      >
        <boxGeometry args={[0.82, h, 0.82]} />
        <meshStandardMaterial color={cor} emissive={cor} emissiveIntensity={fora ? 0.8 : 0.08} roughness={0.42} metalness={0.08} />
      </mesh>
    </group>
  );
}

function Cena({ colunas, parado, aoFocar, aoAbrir, foco, escuro, rotulos }: { colunas: ColunaSite[]; parado: boolean; aoFocar: (c: ColunaSite | null) => void; aoAbrir: (c: ColunaSite) => void; foco: ColunaSite | null; escuro: boolean; rotulos: Rotulos }) {
  const grupo = useRef<Group>(null);
  const { camera, size } = useThree();
  const { lado, pos } = grade(colunas.length);
  const meio = ((lado - 1) * ESPACO) / 2;
  const maxMs = maiorTempo(colunas);
  const chao = useMemo(() => lado * ESPACO + 0.8, [lado]);
  const v = useMemo(() => new Vector3(), []);
  const posicoes = colunas.map((c, i) => {
    const { col, lin } = pos(i);
    return { c, x: col * ESPACO - meio, z: lin * ESPACO - meio };
  });

  useFrame(({ clock }) => {
    const g = grupo.current;
    if (!g) return;
    // balança ±20 graus em vez de dar a volta: a fileira da frente (fora do ar) nunca vai para trás
    if (!parado && !foco) g.rotation.y = ANGULO + Math.sin(clock.elapsedTime * 0.25) * 0.35;
    g.updateMatrixWorld();
    // rótulos "Fora do ar" acompanham a coluna na tela
    for (const p of posicoes) {
      if (p.c.status !== "down") continue;
      const el = rotulos.current?.get(p.c.id);
      if (!el) continue;
      v.set(p.x, alturaColuna(p.c, maxMs) * ALTURA_MAX + 0.35, p.z).applyMatrix4(g.matrixWorld).project(camera);
      el.style.transform = `translate(-50%, -100%) translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px)`;
      el.style.opacity = "1";
    }
  });

  return (
    <>
      <ambientLight intensity={escuro ? 0.55 : 0.85} />
      <directionalLight position={[6, 10, 4]} intensity={escuro ? 1.6 : 1.9} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-5, 4, -6]} intensity={0.35} />
      <group ref={grupo} rotation={[0, ANGULO, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.01, 0]}>
          <planeGeometry args={[chao, chao]} />
          <meshStandardMaterial color={escuro ? "#23242b" : "#e9eaef"} roughness={1} />
        </mesh>
        <gridHelper args={[chao, lado * 2, escuro ? "#3a3c46" : "#cfd1d9", escuro ? "#2c2e36" : "#dcdee5"]} position={[0, 0.002, 0]} />
        {posicoes.map(({ c, x, z }) => (
          <Coluna key={c.id} c={c} x={x} z={z} maxMs={maxMs} ativo={foco?.id === c.id} aoFocar={aoFocar} aoAbrir={aoAbrir} parado={parado} />
        ))}
      </group>
    </>
  );
}

export default function Cidade3D({ colunas, parado, aoAbrir, escuro, aoPronto }: { colunas: ColunaSite[]; parado: boolean; aoAbrir: (c: ColunaSite) => void; escuro: boolean; aoPronto?: () => void }) {
  const [foco, setFoco] = useState<ColunaSite | null>(null);
  const ordenadas = useMemo(() => ordenarColunas(colunas), [colunas]);
  const rotulos = useRef(new Map<string, HTMLDivElement>());
  const lado = grade(ordenadas.length).lado;
  // tela estreita: câmera mais longe para caber tudo
  const estreito = typeof window !== "undefined" && window.innerWidth < 640;
  const dist = (3.2 + lado * 0.95) * (estreito ? 1.5 : 1);
  const foraDoAr = ordenadas.filter((c) => c.status === "down");
  return (
    <div className="relative size-full overflow-hidden">
      <Canvas
        shadows
        dpr={[1, 2]}
        frameloop={parado ? "demand" : "always"}
        camera={{ position: [dist * 0.9, dist * 0.8, dist * 0.9], fov: 32, near: 0.1, far: 100 }}
        onCreated={({ camera }) => {
          camera.lookAt(0, 0.5, 0);
          aoPronto?.();
        }}
        gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
        aria-hidden="true"
      >
        <Cena colunas={ordenadas} parado={parado} aoFocar={setFoco} aoAbrir={aoAbrir} foco={foco} escuro={escuro} rotulos={rotulos} />
      </Canvas>
      {foraDoAr.map((c) => (
        <div
          key={c.id}
          ref={(el) => {
            if (el) rotulos.current.set(c.id, el);
            else rotulos.current.delete(c.id);
          }}
          className="pointer-events-none absolute left-0 top-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold text-white opacity-0 shadow-[var(--shadow-pop)]"
          style={{ willChange: "transform", background: COR_ROTULO_FORA }}
        >
          Fora do ar: {c.nome}
        </div>
      ))}
      {foco && (
        <div className="pointer-events-none absolute left-3 top-3 rounded-[10px] bg-ink px-3 py-2 text-[12.5px] text-bg shadow-[var(--shadow-pop)]" role="status">
          <p className="font-medium">{foco.nome}</p>
          <p className="opacity-75">
            {foco.cliente} · {foco.status === "down" ? "fora do ar" : foco.ms != null ? `${foco.ms} ms` : "sem checagem"}
            {foco.uptime30 != null ? ` · ${String(foco.uptime30).replace(".", ",")}% em 30 dias` : ""}
          </p>
        </div>
      )}
    </div>
  );
}
