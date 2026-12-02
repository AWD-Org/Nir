import { Shapes } from "@/components/brand/shapes";

/** Estado vacío: figuras de la marca, qué pasa y la acción que lo resuelve. */
export function EmptyState({ title, body, action, className = "" }: { title: string; body?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={`panel flex flex-col items-center px-6 py-10 text-center ${className}`}>
      <Shapes className="h-24 w-auto" />
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      {body && <p className="mt-1 max-w-sm text-[15px] text-ink-2">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
