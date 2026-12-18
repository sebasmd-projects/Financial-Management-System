"use client";

import { useMemo, useState, type ReactNode } from "react";
import { compareAmounts } from "@/lib/money";
import { useI18n } from "@/i18n/provider";
import { Pager } from "./kit";

export interface DataColumn<T> {
  id: string;
  header: ReactNode;
  /** Texto del encabezado para el lector de pantalla (y «Ordenar por …»). */
  name: string;
  /** Cifras a la derecha. */
  numeric?: boolean;
  cell: (row: T) => ReactNode;
  /** Con valor de orden la columna se ordena: `text` compara como texto, `amount` como cadena decimal (nunca `Number`). */
  sort?: { kind: "text" | "amount"; value: (row: T) => string };
}

const PAGE_SIZE = 10;
const FILTER_FROM = 8;

/**
 * La tabla de la app para datos en memoria: mismas clases (`table-wrap`, `table`) que el resto de tablas, con ordenar por columna
 * (`aria-sort`), filtro de texto y paginación como las demás listas. El filtro y el orden viven solo en pantalla.
 */
export function DataTable<T>({ caption, columns, rows, rowKey, filterText }: { caption: string; columns: readonly DataColumn<T>[]; rows: readonly T[]; rowKey: (row: T) => string; filterText?: (row: T) => string }) {
  const { dict } = useI18n();
  const t = dict.fin.charts;
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ id: string; dir: "asc" | "desc" } | null>(null);
  const [page, setPage] = useState(1);
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    let list = filterText && needle ? rows.filter((row) => filterText(row).toLowerCase().includes(needle)) : [...rows];
    const column = sort ? columns.find((c) => c.id === sort.id) : undefined;
    if (sort && column?.sort) {
      const { kind, value } = column.sort;
      const sign = sort.dir === "asc" ? 1 : -1;
      list = list.sort((a, b) => sign * (kind === "amount" ? compareAmounts(value(a), value(b)) : value(a).localeCompare(value(b))));
    }
    return list;
  }, [rows, columns, query, sort, filterText]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const toggle = (id: string) => {
    setPage(1);
    setSort((prev) => (prev?.id !== id ? { id, dir: "asc" } : prev.dir === "asc" ? { id, dir: "desc" } : null));
  };
  return (
    <div className="data-table">
      {filterText && rows.length >= FILTER_FROM && (
        <div className="field">
          <label className="field__label" htmlFor={`${caption}-filter`}>
            {t.filter}
          </label>
          <input id={`${caption}-filter`} className="input" type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
        </div>
      )}
      <div className="table-wrap">
        <table className="table">
          <caption className="visually-hidden">{caption}</caption>
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort?.id === c.id ? sort : null;
                return (
                  <th key={c.id} scope="col" className={c.numeric ? "table__num" : undefined} aria-sort={active ? (active.dir === "asc" ? "ascending" : "descending") : c.sort ? "none" : undefined}>
                    {c.sort ? (
                      <button type="button" className="table__sort" aria-label={t.sortBy.replace("{name}", c.name)} onClick={() => toggle(c.id)}>
                        {c.header}
                        <span aria-hidden="true">{active ? (active.dir === "asc" ? " ▲" : " ▼") : ""}</span>
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((c, i) =>
                  i === 0 ? (
                    <th key={c.id} scope="row">
                      {c.cell(row)}
                    </th>
                  ) : (
                    <td key={c.id} className={c.numeric ? "table__num" : undefined}>
                      {c.cell(row)}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length === 0 && <p className="muted">{t.noMatch}</p>}
      <Pager page={current} count={shown.length} pageSize={PAGE_SIZE} onPage={setPage} />
    </div>
  );
}
