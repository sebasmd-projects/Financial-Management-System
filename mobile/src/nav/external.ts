import { Linking } from "react-native";
import { safeHttpsUrl } from "@core/info";
import type { MailHosts, MailLink } from "@core/sync";
import { sanitizeMailLink } from "./deeplink";

/**
 * «Ir al correo»: abre el mensaje en la web o la app del proveedor, FUERA de esta app. Solo si la URL pasa la lista blanca de
 * `deeplink.ts`; si no, o si el teléfono no la abre, devuelve `false` y la pantalla muestra la pista de búsqueda. No pide permisos nuevos.
 */
export async function openMail(link: Pick<MailLink, "url" | "provider"> | null | undefined, hosts?: MailHosts): Promise<boolean> {
  const url = sanitizeMailLink(link, hosts);
  if (!url) return false;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Abre una dirección guardada en las notas de un ítem (la de una página de pago): solo https, sin usuario ni contraseña (`core/info::safeHttpsUrl`,
 * que el servidor ya validó al guardarla). Sale FUERA de esta app, en el navegador del teléfono.
 */
export async function openHttps(url: string): Promise<boolean> {
  const safe = safeHttpsUrl(url);
  if (!safe) return false;
  try {
    await Linking.openURL(safe);
    return true;
  } catch {
    return false;
  }
}
