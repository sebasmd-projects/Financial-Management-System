/**
 * Cómo se lee un atajo del Resumen (los gastos que más se repiten), sin nada de plataforma: lo comparten la web y la app.
 *
 * La descripción llega como la dejó el banco («TRANSFERENCIA A *3013547253», «BRE-B a SANTIAGO PATINO ORTIZ (llave 1001479150)»)
 * y se parte en un título corto, el tipo de movimiento («Transferencia», «Bre-b»), y el resto en una línea («A *3013547253»,
 * «A Santiago Patino Ortiz (Llave 1001479150)»), como una tarjeta de Gastos fijos. Solo presentación: el borrador del
 * movimiento sigue llevando la descripción original.
 */
export interface ShortcutLabel {
  title: string;
  detail: string;
}

/** Sin `\p{L}` ni `u`: el motor de la app no siempre lo trae. */
const WORD = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/g;
const UPPER = /[A-ZÁÉÍÓÚÜÑ]/g;
const LOWER = /[a-záéíóúüñ]/g;
/** La palabra que separa el tipo del destino: «TRANSFERENCIA **A** …», «COMPRA **EN** …», «PAGO **DE** …». */
const SPLIT_AT = new Set(["a", "al", "en", "de", "del", "desde", "para", "por"]);
/** En medio de la línea van en minúscula: «A Juan de la Cruz». */
const SMALL = new Set([...SPLIT_AT, "la", "el", "los", "las", "y", "e", "o", "con"]);
const ACRONYMS = new Set(["QR", "PSE", "ATM", "ACH", "GMF", "IVA", "SOAT"]);

const word = (w: string): string => (ACRONYMS.has(w.toUpperCase()) ? w.toUpperCase() : w);
/** La primera letra en mayúscula, aunque la cadena empiece por «*» o «(». */
const capitalize = (text: string): string => text.replace(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/, (c) => c.toUpperCase());
/** Más mayúsculas que minúsculas: el texto del banco, que se normaliza. Lo que escribió la persona se deja como está. */
const shouting = (text: string): boolean => (text.match(UPPER) ?? []).length > (text.match(LOWER) ?? []).length;

/** «BRE-B» → «Bre-b», «PAGO QR» → «Pago QR». */
function sentenceCase(text: string): string {
  return capitalize(text.toLowerCase().replace(WORD, word));
}

/** «a SANTIAGO DE LA CRUZ (llave 1)» → «A Santiago de la Cruz (Llave 1)». */
function titleCase(words: readonly string[]): string {
  return capitalize(
    words
      .map((w, i) => (i > 0 && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w.replace(WORD, (run) => word(run.charAt(0).toUpperCase() + run.slice(1).toLowerCase()))))
      .join(" "),
  );
}

/** Título (tipo de movimiento) y detalle; sin palabra que los separe, todo es título y el detalle queda vacío. */
export function shortcutLabel(name: string): ShortcutLabel {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const at = words.findIndex((w, i) => i > 0 && SPLIT_AT.has(w.toLowerCase()));
  const head = at > 0 ? words.slice(0, at) : words;
  const tail = at > 0 ? words.slice(at) : [];
  if (!shouting(name)) return { title: capitalize(head.join(" ")), detail: capitalize(tail.join(" ")) };
  return { title: sentenceCase(head.join(" ")), detail: titleCase(tail) };
}
