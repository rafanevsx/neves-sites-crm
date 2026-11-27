/** Esqueleto mostrado enquanto a página carrega (mesmo desenho das telas, sem conteúdo). */
export default function Carregando() {
  return (
    <div aria-busy="true" aria-label="Carregando">
      <div className="skeleton mb-2 h-4 w-32" />
      <div className="skeleton mb-8 h-8 w-64" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="card p-5">
            <div className="skeleton h-4 w-28" />
            <div className="skeleton mt-5 h-8 w-36" />
            <div className="skeleton mt-3 h-3 w-40" />
          </div>
        ))}
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-[1.65fr_1fr]">
        <div className="card h-[320px] p-5">
          <div className="skeleton h-4 w-48" />
          <div className="skeleton mt-6 h-[220px] w-full" />
        </div>
        <div className="card h-[320px] p-5">
          <div className="skeleton h-4 w-28" />
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton mt-5 h-9 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
