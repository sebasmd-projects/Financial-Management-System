"use client";

import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { loginRedirectUrl } from "@/api/login";
import { useI18n } from "@/i18n/provider";
import { parseFmsPath, PUBLIC_ROUTES } from "@/nav/routes";
import { useGateView, useSessionStore } from "@/features/session/provider";
import { AppShell } from "@/ui/shell/app-shell";
import { Activation } from "./activation";
import { PublicFrame } from "./public-frame";
import { Standalone } from "./standalone";

/**
 * La compuerta: nada de la app se pinta hasta saber quién eres (`/api/fms/v1/me`, ver `session/store.ts`).
 *   sin sesión → inicio de sesión del CV con `?next=<esta página>`; sin activar o sin aceptar la versión vigente →
 *   Activación; sin segundo factor → Activación solo con el paso del 2FA; activo → la cáscara.
 * Excepción: en la raíz (`/es/finanzas`, `/en/finance`) la página de aterrizaje es pública, y también las pantallas de `PUBLIC_ROUTES` (la descarga de la app). Mientras se pregunta, y sin
 * sesión o ante un error, se queda la página pública (`children`, que es la de aterrizaje) en vez de redirigir.
 */
export function Gate({ children }: { children: ReactNode }) {
  const view = useGateView();
  const store = useSessionStore();
  const { dict, locale } = useI18n();
  const pathname = usePathname();
  const parsed = parseFmsPath(pathname);
  const isLanding = parsed?.isLanding === true;
  // Una pantalla pública (la descarga del APK) se ve sin sesión: dentro de la cáscara si la hay, y en su propio marco si no.
  const isPublic = parsed?.match !== null && parsed?.match !== undefined && PUBLIC_ROUTES.has(parsed.match.route.id);
  const loginUrl = view.kind === "anonymous" && !isLanding && !isPublic ? loginRedirectUrl(locale, pathname) : null;
  // Solo se redirige AUTOMÁTICAMENTE desde una ruta de la app. Fuera de ella (p. ej. `/es/account/login` servida por esta misma app en un entorno sin
  // el enrutado de nginx) el destino es la misma página: redirigir recargaba sin fin y pedía `/me` ~10 veces por segundo. Queda el enlace manual.
  const autoRedirect = loginUrl !== null && parseFmsPath(pathname) !== null;

  useEffect(() => {
    if (autoRedirect && loginUrl) window.location.replace(loginUrl);
  }, [autoRedirect, loginUrl]);

  if (isLanding && (view.kind === "loading" || view.kind === "anonymous" || view.kind === "error")) return <>{children}</>;
  if (isPublic && view.kind !== "app") return <PublicFrame>{children}</PublicFrame>;

  switch (view.kind) {
    case "loading":
      return (
        <Standalone label={dict.loading}>
          <p role="status" className="muted">
            {dict.gate.checking}
          </p>
        </Standalone>
      );
    case "anonymous":
      return (
        <Standalone label={dict.gate.redirecting}>
          <p role="status">{dict.gate.redirecting}</p>
          <a className="button button--primary" href={loginUrl ?? "#"}>
            {dict.gate.redirectingLink}
          </a>
        </Standalone>
      );
    case "error":
      return (
        <Standalone label={dict.gate.errorTitle}>
          <h1 className="title-l">{dict.gate.errorTitle}</h1>
          <p role="alert">{view.reason === "network" ? dict.gate.errorNetwork : dict.gate.errorServer}</p>
          <button type="button" className="button button--primary" onClick={() => void store.load()}>
            {dict.common.retry}
          </button>
        </Standalone>
      );
    case "activation":
      return <Activation me={view.me} mode={view.reason} />;
    case "mfa":
      return <Activation me={view.me} mode="mfa-only" />;
    case "app":
      return <AppShell me={view.me}>{children}</AppShell>;
  }
}
