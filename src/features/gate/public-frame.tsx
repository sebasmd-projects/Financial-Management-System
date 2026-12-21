"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { loginRedirectUrl } from "@/api/login";
import { rootPath } from "@/config/paths";
import { locales } from "@/i18n/config";
import { useI18n } from "@/i18n/provider";
import { alternatePath } from "@/nav/routes";

/** El marco de una pantalla pública fuera de la cáscara (sin sesión o sin la cuenta activa): cabecera de la página de aterrizaje y `main#contenido`. */
export function PublicFrame({ children }: { children: ReactNode }) {
  const { dict, locale } = useI18n();
  const pathname = usePathname();
  const other = locales.find((l) => l !== locale)!;
  return (
    <div className="landing">
      <header className="landing__header">
        <a className="landing__brand" href={rootPath(locale)}>
          {dict.appName}
        </a>
        <nav aria-label={dict.landing.nav} className="landing__nav">
          <a className="button button--ghost" href={alternatePath(pathname, other)} hrefLang={other} lang={other} title={dict.language.switchLabel}>
            {dict.language.otherName}
          </a>
          <a className="button button--ghost" href={loginRedirectUrl(locale, rootPath(locale))}>
            {dict.common.signIn}
          </a>
        </nav>
      </header>
      <main id="contenido" tabIndex={-1} className="public-main">
        {children}
      </main>
    </div>
  );
}
