import { clsx, type ClassValue } from "clsx";

/** Une clases condicionales (lo usan los íconos animados de lucide-animated, MIT). */
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}
