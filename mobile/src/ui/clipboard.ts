import * as Clipboard from "expo-clipboard";

/**
 * El portapapeles, en UN solo módulo (decisión del propietario, 2026-12-15: copiar un dato sensible después de verlo con el ojito). Es lo único de
 * la app que lo toca (`eslint.config.mjs` y `guards.test.ts`). Nada de lo copiado se guarda ni se registra aquí: pasado un rato, si el portapapeles
 * SIGUE teniendo lo mismo que se copió, se vacía (si la persona copió otra cosa en medio, no se toca).
 */
export const CLEAR_AFTER_MS = 30_000;

let pending: ReturnType<typeof setTimeout> | null = null;

/** Copia `text`. `true` si el teléfono lo aceptó. */
export async function copySensitive(text: string): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(text);
  } catch {
    return false;
  }
  if (pending) clearTimeout(pending);
  pending = setTimeout(() => {
    pending = null;
    void clearIfStill(text);
  }, CLEAR_AFTER_MS);
  return true;
}

async function clearIfStill(text: string): Promise<void> {
  try {
    if ((await Clipboard.getStringAsync()) === text) await Clipboard.setStringAsync("");
  } catch {
    // Sin permiso para leerlo (Android 10+ en segundo plano): no se puede comprobar y no se pisa lo que la persona haya copiado.
  }
}
