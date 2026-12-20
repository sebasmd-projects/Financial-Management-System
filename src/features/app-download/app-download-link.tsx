"use client";

import Link from "next/link";
import { Icon } from "@/ui/icons";
import { useAppManifest } from "./use-manifest";

/**
 * El enlace «Descargar la app»: solo existe si hay un APK publicado (manifiesto válido). Sin él, no pinta NADA (ni un enlace roto ni un hueco).
 * Es de cliente y no usa el diccionario: lo recibe ya traducido, para poder ponerlo en la página de aterrizaje (de servidor).
 */
export function AppDownloadLink({ href, label, className = "menu__item", icon = true }: { href: string; label: string; className?: string; icon?: boolean }) {
  const state = useAppManifest();
  if (state.kind !== "ready") return null;
  return (
    <Link href={href} className={className}>
      {icon && <Icon name="download" size={20} />}
      <span>{label}</span>
    </Link>
  );
}
