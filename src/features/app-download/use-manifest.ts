"use client";

import { useEffect, useState } from "react";
import { fetchManifest, type ManifestState } from "./manifest";

// Una sola petición por carga de la página, compartida por el menú, la hoja «Más», el aterrizaje y la pantalla de descarga. Vive en memoria
// del módulo (se pierde al recargar; el manifiesto no es un dato de la persona y nunca va al almacenamiento del navegador).
let pending: Promise<ManifestState> | null = null;

function load(): Promise<ManifestState> {
  pending ??= fetchManifest().then((manifest): ManifestState => (manifest ? { kind: "ready", manifest } : { kind: "none" }));
  return pending;
}

/** Solo para pruebas: olvida la petición guardada. */
export function resetManifestCache(): void {
  pending = null;
}

/** El estado del manifiesto: `loading` hasta que responde (en el servidor y al hidratar siempre `loading`: no se pinta nada), luego `none` o `ready`. */
export function useAppManifest(): ManifestState {
  const [state, setState] = useState<ManifestState>({ kind: "loading" });
  useEffect(() => {
    let alive = true;
    void load().then((next) => {
      if (alive) setState(next);
    });
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
