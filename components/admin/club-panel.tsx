"use client";

import QRCode from "qrcode";
import { Check, Copy, Minus, Plus, RefreshCw, ScanLine, ShieldOff } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { changePin, disableScanners, newScannerLink, saveClub } from "@/app/admin/club-actions";
import { ClubCard } from "@/components/public/club-card";
import { ThemeVars } from "@/components/public/theme-vars";
import { Working } from "@/components/ui/button";
import { Phone } from "@/components/ui/phone";
import { Switch } from "@/components/ui/switch";
import { useBusy } from "@/lib/client/use-busy";
import { CLUB } from "@/lib/domain/club";
import type { ClubConfig, TenantTheme } from "@/lib/domain/types";
import { displayClassOf, themeVars } from "@/lib/themes/vars";

type Overview = {
  total: number;
  capped: boolean;
  returning: number;
  last30: { joins: number; stamps: number; rewards: number; redeems: number };
  recent: { id: string; name: string; stamps: number; visits: number; rewards: number; redeemed: number; lastAt: string }[];
};

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short" });

/* ---------- Vista previa: el inicio del negocio con la tarjeta ---------- */

function Preview({ business, theme, club }: { business: string; theme: TenantTheme; club: ClubConfig }) {
  const vars = useMemo(() => themeVars(theme), [theme]);
  const pub = { goal: club.goal, reward: club.reward.trim() || "tu premio", welcomeStamp: club.welcomeStamp };
  return (
    <Phone width={270}>
      <ThemeVars.Provider value={vars}>
        <div style={vars} className="min-h-full px-6 pb-8 pt-16">
          <p className={`text-[30px] leading-[1.05] ${displayClassOf(theme)}`} style={{ fontFamily: "var(--display)", fontWeight: theme.templateId === "noche" ? 800 : 400 }}>
            {business}
          </p>
          <div className="mt-6 flex min-h-14 items-center border-[1.5px] px-5 text-[17px] font-medium" style={{ background: "var(--btn-bg)", color: "var(--btn-text)", borderColor: "var(--btn-border)", borderRadius: "var(--radius)" }}>
            Carta
          </div>
          <ClubCard club={pub} tenantId="preview" slug="preview" business={business} displayClass={displayClassOf(theme)} sample />
          <p className="mt-6 text-center text-[13px]" style={{ color: "var(--muted)" }}>
            Toca la tarjeta para verla como tu cliente
          </p>
        </div>
      </ThemeVars.Provider>
    </Phone>
  );
}

/* ---------- Sin el plan ---------- */

export function ClubLocked({ plan, business, theme, email }: { plan: string; business: string; theme: TenantTheme; email: string }) {
  const mail = `mailto:${email}?subject=${encodeURIComponent(`Quiero ${plan} para ${business}`)}&body=${encodeURIComponent(`Hola, quiero activar la tarjeta de la casa (${plan}) en ${business}.`)}`;
  return (
    <div className="mx-auto grid max-w-[1180px] gap-6 lg:grid-cols-[1fr_auto]">
      <section className="panel anim-rise p-5 sm:p-7">
        <h1 className="font-display text-[30px] leading-[1.04] sm:text-[38px]">Haz que tus clientes regresen</h1>
        <p className="mt-3 max-w-[56ch] text-[16px] text-ink-2">
          Con la tarjeta de la casa, tus clientes juntan un sello en cada visita y se llevan un premio que tú eliges. Sin apps: la tarjeta vive en tu página de Nir®.
        </p>
        <ul className="mt-6 space-y-3 text-[15px]">
          {[
            "Tus meseros escanean el código del cliente desde cualquier celular del negocio, o usan el PIN del día.",
            "Ves cuántos clientes tienen tarjeta, cuántos regresan y cuántos premios se canjean.",
            "Nadie puede sellarse solo: un sello por visita y códigos que vencen en segundos.",
            "AMOXTLI® cuida los datos de tus clientes. Tú solo ves su nombre y sus visitas.",
          ].map((t) => (
            <li key={t} className="flex gap-3">
              <Check className="mt-0.5 h-5 w-5 shrink-0 text-ok" />
              {t}
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2">
          <a href={mail} className="btn-primary">
            Quiero activarla
          </a>
          <p className="text-[14px] text-ink-2">Disponible en el plan {plan}.</p>
        </div>
      </section>
      <div className="hidden lg:block">
        <Preview business={business} theme={theme} club={{ active: true, goal: 8, reward: "un postre de la casa", welcomeStamp: true }} />
      </div>
    </div>
  );
}

/* ---------- Panel ---------- */

export function ClubPanel({
  business,
  theme,
  initial,
  overview,
  pin: initialPin,
  pinPaused = false,
  scanner,
  canEdit,
  readOnly,
}: {
  business: string;
  theme: TenantTheme;
  initial: ClubConfig;
  overview: Overview;
  pin: string;
  pinPaused?: boolean;
  scanner: { active: boolean; createdAt: string | null };
  canEdit: boolean;
  readOnly: boolean;
}) {
  const [club, setClub] = useState<ClubConfig>(initial);
  const [saved, setSaved] = useState<ClubConfig>(initial);
  const [busy, run] = useBusy();
  const dirty = JSON.stringify(club) !== JSON.stringify(saved);
  const set = (p: Partial<ClubConfig>) => setClub((c) => ({ ...c, ...p }));
  const rewardMissing = club.active && club.reward.trim().length < 3;
  const pct = overview.total ? Math.round((overview.returning / overview.total) * 100) : 0;

  const save = () =>
    run(async () => {
      const r = await saveClub(club);
      if (!r.ok) return void toast.error(r.error);
      setSaved(club);
      toast.success(club.active ? "Tarjeta publicada en tu página" : "Guardado. La tarjeta no se muestra en tu página.");
    });

  return (
    <div className="mx-auto max-w-[1180px] space-y-3">
      <div className="anim-rise">
        <h1 className="font-display text-[26px] leading-[1.05] sm:text-[30px]">Clientes frecuentes</h1>
        <p className="mt-1 text-[15px] text-ink-2">Tu tarjeta de la casa: un sello por visita y un premio al completarla.</p>
      </div>

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3" aria-label="Resumen">
        <Tile label="Clientes con tarjeta" value={overview.capped ? `${overview.total}+` : overview.total} />
        <Tile label="Regresaron" value={overview.total ? `${pct}%` : "—"} hint={overview.total ? `${overview.returning} con 2 visitas o más` : undefined} />
        <Tile label="Visitas selladas" value={overview.last30.stamps} hint="Últimos 30 días" />
        <Tile label="Premios canjeados" value={overview.last30.redeems} hint="Últimos 30 días" />
      </section>

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-3">
          {/* Configuración */}
          <section className="panel anim-rise p-3.5 sm:p-5" aria-labelledby="club-config">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="club-config" className="text-lg font-semibold">
                  Tu tarjeta
                </h2>
                <p className="mt-1 text-[15px] text-ink-2">{club.active ? "Se muestra en tu página, abajo de tus botones." : "Apagada: tus clientes no la ven."}</p>
              </div>
              <Switch checked={club.active} onCheckedChange={(v) => set({ active: v })} label="Mostrar la tarjeta en mi página" disabled={!canEdit} />
            </div>

            <fieldset disabled={!canEdit} className="mt-5 min-w-0 space-y-5">
              <div>
                <p className="text-[15px] font-medium">Sellos para el premio</p>
                <div className="mt-2 flex items-center gap-3">
                  <button type="button" className="btn-secondary h-11 w-11 min-w-11 shrink-0 justify-center px-0" aria-label="Menos sellos" onClick={() => set({ goal: Math.max(CLUB.minGoal, club.goal - 1) })} disabled={club.goal <= CLUB.minGoal}>
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="num w-10 text-center text-[26px] font-medium" aria-live="polite">
                    {club.goal}
                  </span>
                  <button type="button" className="btn-secondary h-11 w-11 min-w-11 shrink-0 justify-center px-0" aria-label="Más sellos" onClick={() => set({ goal: Math.min(CLUB.maxGoal, club.goal + 1) })} disabled={club.goal >= CLUB.maxGoal}>
                    <Plus className="h-4 w-4" />
                  </button>
                  <span className="text-[14px] text-ink-2">Entre {CLUB.minGoal} y {CLUB.maxGoal}. Con 8 a 10 la terminan clientes que vienen cada semana.</span>
                </div>
              </div>

              <label className="block">
                <span className="text-[15px] font-medium">Premio</span>
                <input
                  className="field mt-1.5"
                  value={club.reward}
                  maxLength={CLUB.rewardMax}
                  placeholder="Un mezcal de la casa"
                  onChange={(e) => set({ reward: e.target.value })}
                  aria-invalid={rewardMissing || undefined}
                />
                <span className={`mt-1 block text-[13px] ${rewardMissing ? "text-bad" : "text-ink-3"}`}>
                  {rewardMissing ? "Escribe cuál es el premio." : "Algo concreto que tu cliente quiera: un platillo, una bebida, un postre."}
                </span>
              </label>

              <div className="flex items-start justify-between gap-4 rounded-xl bg-paper px-3.5 py-3">
                <div>
                  <p className="text-[15px] font-medium">Primer sello de regalo</p>
                  <p className="text-[14px] text-ink-2">Empiezan con 1 sello. Las tarjetas con avance se terminan más.</p>
                </div>
                <Switch checked={club.welcomeStamp} onCheckedChange={(v) => set({ welcomeStamp: v })} label="Primer sello de regalo" tone="brand" />
              </div>
            </fieldset>

            {canEdit && (
              <div className="mt-5 flex items-center justify-end gap-3 border-t border-line pt-3">
                {!dirty && saved.active && (
                  <span className="flex items-center gap-1 text-sm text-ok">
                    <Check className="h-4 w-4" />
                    Publicada
                  </span>
                )}
                <button type="button" className="btn-primary" disabled={busy || !dirty || rewardMissing} onClick={save}>
                  {busy && <Working />}
                  Guardar
                </button>
              </div>
            )}
            {!canEdit && !readOnly && <p className="mt-4 text-[14px] text-ink-2">Solo el dueño (o quien tenga permiso de editar la página) cambia la tarjeta.</p>}
          </section>

          <Operations pin={initialPin} paused={pinPaused} scanner={scanner} disabled={readOnly} />

          {/* Clientes */}
          <section className="panel anim-rise p-3.5 sm:p-5" aria-labelledby="club-list">
            <h2 id="club-list" className="text-lg font-semibold">
              Clientes recientes
            </h2>
            <p className="mt-1 text-[15px] text-ink-2">Solo ves su nombre con la inicial del apellido. Sus datos de contacto los cuida AMOXTLI®.</p>
            {overview.recent.length === 0 ? (
              <p className="mt-4 rounded-xl bg-paper px-4 py-6 text-center text-[15px] text-ink-2">Aún nadie tiene tarjeta. Aparecen aquí en cuanto alguien la empieza desde tu página.</p>
            ) : (
              <>
                <ul className="mt-3 divide-y divide-line sm:hidden">
                  {overview.recent.map((m) => (
                    <li key={m.id} className="flex items-baseline justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{m.name}</p>
                        <p className="text-[14px] text-ink-2">
                          {m.stamps}/{saved.goal} sellos · {m.visits} {m.visits === 1 ? "visita" : "visitas"}
                          {m.rewards ? ` · ${m.redeemed} de ${m.rewards} premios canjeados` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 text-[14px] text-ink-2">{fmtDay(m.lastAt)}</span>
                    </li>
                  ))}
                </ul>
                <table className="mt-3 hidden w-full text-left text-[15px] sm:table">
                  <thead className="text-[13px] text-ink-2">
                    <tr className="border-b border-line">
                      <th className="py-2 pr-3 font-medium">Cliente</th>
                      <th className="py-2 pr-3 font-medium">Sellos</th>
                      <th className="py-2 pr-3 font-medium">Visitas</th>
                      <th className="py-2 pr-3 font-medium">Premios ganados</th>
                      <th className="py-2 font-medium">Última vez</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.recent.map((m) => (
                      <tr key={m.id} className="border-b border-line last:border-0">
                        <td className="py-2.5 pr-3 font-medium">{m.name}</td>
                        <td className="num py-2.5 pr-3">
                          {m.stamps}/{saved.goal}
                        </td>
                        <td className="num py-2.5 pr-3">{m.visits}</td>
                        <td className="py-2.5 pr-3">{m.rewards ? `${m.redeemed} de ${m.rewards} canjeados` : "—"}</td>
                        <td className="py-2.5 text-ink-2">{fmtDay(m.lastAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </section>
        </div>

        <aside className="hidden lg:sticky lg:top-5 lg:block">
          <Preview business={business} theme={theme} club={club} />
        </aside>
      </div>
    </div>
  );
}

function Tile({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="panel anim-rise p-3.5">
      <p className="truncate text-[13px] text-ink-2 sm:text-sm">{label}</p>
      <p className="num mt-1 text-[24px] font-medium leading-none sm:text-[30px]">{value}</p>
      {hint && <p className="mt-1.5 truncate text-[12px] text-ink-3">{hint}</p>}
    </div>
  );
}

/* ---------- Escáner y PIN ---------- */

function Operations({ pin: initialPin, paused: initialPaused, scanner, disabled }: { pin: string; paused: boolean; scanner: { active: boolean; createdAt: string | null }; disabled: boolean }) {
  const [pin, setPin] = useState(initialPin);
  const [paused, setPaused] = useState(initialPaused);
  const [active, setActive] = useState(scanner.active);
  const [link, setLink] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, run] = useBusy();

  useEffect(() => {
    if (!link) return setQr(null);
    QRCode.toDataURL(link, { width: 480, margin: 1, errorCorrectionLevel: "M" }).then(setQr);
  }, [link]);

  const create = () =>
    run(async () => {
      const r = await newScannerLink();
      if (!r.ok || !r.data) return void toast.error(r.ok ? "No se pudo crear el enlace." : r.error);
      setLink(`${location.origin}/escaner#${r.data.token}`);
      setActive(true);
      toast.success(active ? "Enlace nuevo. El anterior ya no funciona." : "Escáner listo");
    });

  const disable = () =>
    run(async () => {
      const r = await disableScanners();
      if (!r.ok) return void toast.error(r.error);
      setActive(false);
      setLink(null);
      toast.success("Escáneres desactivados");
    });

  const rotate = () =>
    run(async () => {
      const r = await changePin();
      if (!r.ok || !r.data) return void toast.error(r.ok ? "No se pudo cambiar." : r.error);
      setPin(r.data.pin);
      setPaused(false);
      toast.success("PIN nuevo. El anterior ya no sirve.");
    });

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {}
  };

  return (
    <section className="panel anim-rise p-3.5 sm:p-5" aria-labelledby="club-ops">
      <h2 id="club-ops" className="text-lg font-semibold">
        Registrar visitas
      </h2>
      <p className="mt-1 text-[15px] text-ink-2">El cliente enseña el código de su tarjeta y tu equipo lo escanea. Si no hay escáner a la mano, usan el PIN del día.</p>

      <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_220px]">
        <div className="rounded-xl border border-line p-4">
          <p className="flex items-center gap-2 font-semibold">
            <ScanLine className="h-5 w-5" /> Escáner
          </p>
          {link ? (
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start">
              {qr && <img src={qr} alt="Código para abrir el escáner" className="h-36 w-36 shrink-0 rounded-lg border border-line bg-white p-1" />}
              <div className="min-w-0 text-[14px]">
                <p className="text-ink-2">Escanéalo con el celular o la tablet del negocio, o mándale el enlace. Se abre una vez y queda guardado ahí.</p>
                <p className="mt-2 rounded-lg bg-warn-tint px-3 py-2 text-warn">Quien tenga este enlace puede registrar visitas: no lo compartas fuera de tu equipo.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={copy} className="btn-secondary">
                    {copied ? <Check className="h-4 w-4 text-ok" /> : <Copy className="h-4 w-4" />}
                    {copied ? "Copiado" : "Copiar enlace"}
                  </button>
                  <a href={link} target="_blank" rel="noopener" className="btn-secondary">
                    Abrir aquí
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-[14px] text-ink-2">
              {active && scanner.createdAt ? `Activo desde el ${fmtDay(scanner.createdAt)}. Los celulares donde lo abriste siguen funcionando.` : active ? "Activo." : "Aún no hay escáner. Créalo y ábrelo en el celular o tablet del negocio."}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={active ? "btn-secondary" : "btn-primary"} onClick={create} disabled={busy || disabled}>
              {busy && <Working />}
              {active ? "Crear enlace nuevo" : "Crear escáner"}
            </button>
            {active && (
              <button type="button" className="btn-ghost" onClick={disable} disabled={busy || disabled}>
                <ShieldOff className="h-4 w-4" /> Desactivar
              </button>
            )}
          </div>
          {active && !link && <p className="mt-2 text-[13px] text-ink-3">Un enlace nuevo desactiva el anterior en todos los celulares.</p>}
        </div>

        <div className="rounded-xl bg-paper p-4">
          <p className="font-semibold">PIN de hoy</p>
          <p className="num mt-2 text-[40px] font-medium leading-none tracking-[0.18em]" aria-label={`PIN ${pin.split("").join(" ")}`}>
            {pin}
          </p>
          {paused ? (
            <p className="mt-2 rounded-lg bg-bad-tint px-2.5 py-2 text-[13px] text-bad" role="alert">
              Pausado: hubo muchos intentos equivocados hoy. Cámbialo para volver a usarlo; mientras, usen el escáner.
            </p>
          ) : (
            <p className="mt-2 text-[13px] text-ink-2">Cambia solo cada día a las 6:00. Dáselo solo a tu equipo.</p>
          )}
          <button type="button" className="btn-ghost mt-2 -ml-2.5" onClick={rotate} disabled={busy || disabled}>
            <RefreshCw className="h-4 w-4" /> Cambiar ahora
          </button>
        </div>
      </div>
    </section>
  );
}
