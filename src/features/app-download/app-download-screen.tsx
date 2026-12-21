"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { formatDate } from "@/lib/dates";
import { useI18n } from "@/i18n/provider";
import { fmsHref } from "@/nav/routes";
import { rootPath } from "@/config/paths";
import { Icon } from "@/ui/icons";
import { Empty, Loading, ScreenHeader, Section } from "../finance/kit";
import { androidLabel, apkPath, formatSize } from "./manifest";
import { QrCode } from "./qr-code";
import { useAppManifest } from "./use-manifest";

const subscribeNever = () => () => {};

/**
 * `/<idioma>/<raíz>/app`: la descarga del APK de Android. Pública (se baja antes de tener cuenta). Todo sale del manifiesto que nginx sirve
 * junto al APK (`manifest.ts`); si no hay uno válido, lo dice y no ofrece ningún enlace. La dirección del QR es la de ESTA página (el origen
 * se lee en el navegador): en el teléfono lleva a la versión, la suma de comprobación y los pasos.
 */
export function AppDownloadScreen() {
  const { dict, locale } = useI18n();
  const t = dict.appDownload;
  const state = useAppManifest();
  const origin = useSyncExternalStore(subscribeNever, () => window.location.origin, () => null);
  const pageUrl = origin === null ? null : `${origin}${fmsHref(locale, "app")}`;

  return (
    <div className="screen app-download">
      <ScreenHeader title={t.title} />
      {state.kind === "loading" && <Loading />}
      {state.kind === "none" && <Empty icon="phone" title={t.unavailableTitle} body={t.unavailableBody} action={<Link className="button button--ghost" href={rootPath(locale)}>{t.home}</Link>} />}
      {state.kind === "ready" && (
        <>
          <div className="actions">
            <a className="button button--primary" href={apkPath(state.manifest)} download={state.manifest.file}>
              <Icon name="download" size={20} />
              {t.download}
            </a>
          </div>
          <Section title={t.factsTitle}>
            <dl className="app-facts">
              <div>
                <dt>{t.facts.version}</dt>
                <dd>
                  {state.manifest.version} <span className="muted">({state.manifest.versionCode})</span>
                </dd>
              </div>
              <div>
                <dt>{t.facts.size}</dt>
                <dd>{formatSize(state.manifest.size, locale)}</dd>
              </div>
              <div>
                <dt>{t.facts.date}</dt>
                <dd>{formatDate(state.manifest.date)}</dd>
              </div>
              <div>
                <dt>{t.facts.minAndroid}</dt>
                <dd>
                  {androidLabel(state.manifest.minSdk)} {t.orLater}
                </dd>
              </div>
              <div>
                <dt>{t.facts.sha256}</dt>
                <dd>
                  <code className="app-hash">{state.manifest.sha256}</code>
                  <span className="hint">{t.sha256Hint}</span>
                </dd>
              </div>
            </dl>
          </Section>
          <Section title={t.stepsTitle}>
            <ol className="app-steps">
              {t.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className="hint">{t.updateNote}</p>
          </Section>
          <Section title={t.qrTitle}>
            <div className="app-qr-box">
              {pageUrl && <QrCode text={pageUrl} label={t.qrLabel} />}
              <div>
                <p>{t.qrBody}</p>
                {pageUrl && <p className="hint app-qr-url">{pageUrl}</p>}
              </div>
            </div>
          </Section>
        </>
      )}
    </div>
  );
}
