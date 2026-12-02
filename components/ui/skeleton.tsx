/** Esqueletos de carga: misma forma que el contenido que viene, con brillo que corre. */
export function Skeleton({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return <span aria-hidden className={`skeleton block ${className}`} style={style} />;
}

export function SkeletonText({ lines = 2, className = "" }: { lines?: number; className?: string }) {
  return (
    <span aria-hidden className={`block space-y-2 ${className}`}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className="h-3.5" style={{ width: i === lines - 1 ? "60%" : "100%" }} />
      ))}
    </span>
  );
}

/** Lista de filas (productos, negocios, pagos) mientras cargan. */
export function SkeletonRows({ rows = 4, className = "" }: { rows?: number; className?: string }) {
  return (
    <div className={`panel divide-y divide-line ${className}`} role="status" aria-label="Cargando">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 p-4">
          <Skeleton className="h-10 w-10 shrink-0" />
          <SkeletonText lines={2} className="flex-1" />
          <Skeleton className="h-9 w-20 shrink-0" />
        </div>
      ))}
    </div>
  );
}
