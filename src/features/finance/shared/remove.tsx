"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useI18n } from "@/i18n/provider";
import { Icon } from "@/ui/icons";
import { fill } from "../helpers";
import { DeleteDialog } from "../trash/delete-dialog";
import type { DeletionKind } from "../../../../core/trash";

/**
 * «Eliminar» (propietario, 2026-11-14): el diálogo con vista previa de lo que se verá afectado, «Exportar antes» y la conciliación; lo elegido va a
 * la Papelera 30 días. Ver `trash/delete-dialog.tsx`. Se queda con este nombre para las pantallas que ya lo usaban.
 */
export function RemoveDialog({ open, kind, id, name, onClose, onDone }: { open: boolean; kind: DeletionKind; id: string; name: string; onClose: () => void; onDone: () => void }) {
  return <DeleteDialog open={open} kind={kind} id={id} name={name} onClose={onClose} onDone={onDone} />;
}

/** Margen mínimo (px) entre el menú abierto y el borde del visor; la barra inferior del teléfono (`.tabbar`) se suma. */
const MENU_EDGE = 8;
/** Alto del menú abierto: 2 elementos de 44 px + relleno 2×4 + borde 2×1 + separación 4. */
const MENU_HEIGHT = 2 * 44 + 8 + 2 + 4;

/**
 * El menú «⋮» de una fila de lista (en el móvil, las acciones no caben en la fila): Editar y Eliminar. Un botón hermano del enlace de la fila.
 *
 * Teclado (patrón «menu button» de WAI-ARIA): al abrir, el foco va al primer elemento; ↑/↓ (y Inicio/Fin) se mueven en círculo; Esc cierra y
 * devuelve el foco al botón; Tab o hacer clic fuera cierran sin quitarle el foco a quien lo movió. El menú abre HACIA ARRIBA si no cabe
 * debajo (última fila, borde inferior del visor, barra inferior del teléfono), y siempre queda por encima de las filas siguientes
 * (`.row-menu` lleva `z-index`; ver `fms5.css`).
 */
export function RowMenu({ name, editHref, onDelete }: { name: string; editHref: string; onDelete: () => void }) {
  const { dict } = useI18n();
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const items = () => [...(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) trigger.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);

  // Al abrir, el foco va al primer elemento.
  useEffect(() => {
    if (open) items()[0]?.focus({ preventScroll: true });
  }, [open]);

  /** Abre el menú y decide la dirección con lo que mide el botón AHORA (el menú tiene alto fijo: 2 elementos de 44 px). */
  function openMenu() {
    const button = trigger.current?.getBoundingClientRect();
    if (button) {
      const bar = document.querySelector(".tabbar");
      const reserved = bar && getComputedStyle(bar).display !== "none" ? bar.getBoundingClientRect().height : 0;
      const roomBelow = window.innerHeight - reserved - MENU_EDGE - button.bottom;
      setUp(MENU_HEIGHT > roomBelow && button.top - MENU_EDGE >= MENU_HEIGHT);
    }
    setOpen(true);
  }

  function move(event: React.KeyboardEvent) {
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = event.key === "ArrowDown" ? (at + 1) % all.length : event.key === "ArrowUp" ? (at - 1 + all.length) % all.length : event.key === "Home" ? 0 : event.key === "End" ? all.length - 1 : -1;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if (to >= 0) {
      event.preventDefault();
      all[to]?.focus();
    }
  }

  return (
    <div
      className="row-menu"
      ref={root}
      onBlur={(event) => {
        // El foco pasó (Tab) a otro elemento de la página: se cierra sin robarlo. Con `relatedTarget` nulo no se cierra (Safari no enfoca los botones al
        // hacer clic: cerrar ahí desmontaría el elemento antes del clic); el clic fuera ya lo cierra `mousedown`.
        const next = event.relatedTarget as Node | null;
        if (open && next && !root.current?.contains(next)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="icon-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={fill(dict.fin.own.moreActions, { name })}
        onClick={() => (open ? close(false) : openMenu())}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            openMenu();
          } else if (open && event.key === "Escape") {
            event.stopPropagation();
            setOpen(false);
          }
        }}
      >
        <Icon name="more" size={20} />
      </button>
      {open && (
        <ul ref={list} id={id} role="menu" aria-label={fill(dict.fin.own.moreActions, { name })} className={`row-menu__list${up ? " row-menu__list--up" : ""}`} onKeyDown={move}>
          <li role="none">
            <Link role="menuitem" href={editHref} onClick={() => setOpen(false)}>
              {dict.fin.own.edit}
            </Link>
          </li>
          <li role="none">
            <button type="button" role="menuitem" className="row-menu__danger" onClick={() => { setOpen(false); onDelete(); }}>
              {dict.fin.own.delete}
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}
