import { ConsoleNav } from "@/components/console/nav";
import { Toaster } from "@/components/ui/toaster";
import { requireStaff } from "@/lib/server/session";

export const metadata = { title: { default: "Consola", template: "%s · Consola Nir®" }, robots: { index: false, follow: false } };

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const s = await requireStaff();
  return (
    <div className="min-h-dvh">
      <ConsoleNav email={s.email} role={s.role} />
      <main className="mx-auto max-w-6xl px-3 py-3.5 md:px-5 md:py-5">{children}</main>
      <Toaster />
    </div>
  );
}
