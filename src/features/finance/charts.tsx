"use client";

import { useId, type ReactNode } from "react";
import { useI18n } from "@/i18n/provider";
import { DataTable, type DataColumn } from "./data-table";

export interface ChartValue {
  /** Lo que se lee (un `<Money>`, un porcentaje): va en la tabla equivalente y en el texto de la barra. */
  node: ReactNode;
  /** 0 a 100. */
  width: number;
  /** Trama en lugar de relleno liso (lo proyectado, la segunda serie): la forma, no el color, distingue. */
  hatched?: boolean;
  /** El monto como cadena decimal: con él la tabla ordena por cifra (sin él, por el largo de la barra). */
  raw?: string;
}
export interface ChartRow {
  key: string;
  label: ReactNode;
  /** El rótulo como texto: filtra y ordena la tabla. */
  text?: string;
  /** Una marca corta para el eje cuando hay muchas columnas (el día «15», no «15/12/2026»). */
  short?: string;
  values: ChartValue[];
}

/** Con más columnas que esto, el eje muestra solo algunas marcas y las cifras quedan para la tabla. */
const MAX_TICKS = 8;

/**
 * Gráfica de columnas ACCESIBLE y que cabe en la pantalla: una altura fija (no crece con el número de filas), una columna por fila
 * repartida a lo ancho, sin desbordar a 390 px. El dibujo es decorativo (`aria-hidden`); su equivalente es la tabla de la app
 * («Ver como tabla»: ordenable, con filtro y paginación). Las series se distinguen por la forma (liso o trama) y por su rótulo escrito.
 */
export function BarChart({ caption, series, rows, hatchedLabel }: { caption: string; series: readonly string[]; rows: readonly ChartRow[]; hatchedLabel?: string }) {
  const { dict } = useI18n();
  const id = useId();
  if (rows.length === 0) return null;
  // La trama es la señal de «proyectado» cuando hay `hatchedLabel`; si no, distingue la segunda serie.
  const hatchSecondSeries = series.length > 1 && !hatchedLabel;
  const many = rows.length > MAX_TICKS;
  const step = Math.ceil(rows.length / MAX_TICKS);
  const showValues = series.length === 1 && rows.length <= MAX_TICKS;
  const columns: DataColumn<ChartRow>[] = [
    { id: "label", name: dict.fin.charts.item, header: dict.fin.charts.item, cell: (row) => row.label, sort: { kind: "text", value: (row) => row.text ?? row.key } },
    ...series.map((name, index): DataColumn<ChartRow> => ({
      id: `s${index}`,
      name,
      header: name,
      numeric: true,
      cell: (row) => row.values[index]?.node,
      sort: { kind: "amount", value: (row) => row.values[index]?.raw ?? String(row.values[index]?.width ?? 0) },
    })),
  ];
  return (
    <figure className="chart" aria-labelledby={`${id}-cap`}>
      <figcaption id={`${id}-cap`} className="chart__caption">
        {caption}
      </figcaption>
      {(series.length > 1 || hatchedLabel) && (
        <ul className="chart__legend" aria-label={dict.fin.charts.legend}>
          {series.map((name, index) => (
            <li key={name}>
              <span className={`chart__swatch chart__swatch--${index % 4}${index > 0 && hatchSecondSeries ? " chart__swatch--hatched" : ""}`} aria-hidden="true" />
              {name}
            </li>
          ))}
          {hatchedLabel && (
            <li>
              <span className="chart__swatch chart__swatch--hatched" aria-hidden="true" />
              {hatchedLabel}
            </li>
          )}
        </ul>
      )}
      <div className={`chart__plot${many ? " chart__plot--many" : ""}`} style={{ gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` }} aria-hidden="true">
        {rows.map((row, r) => (
          <div key={row.key} className="chart__col">
            <span className="chart__cluster">
              {row.values.map((value, index) => (
                <span key={index} className={`chart__fill chart__fill--${index % 4}${value.hatched || (hatchSecondSeries && index > 0) ? " chart__fill--hatched" : ""}`} style={{ height: `${Math.max(value.width, value.width > 0 ? 2 : 0)}%` }}>
                  {showValues && <span className="chart__value">{value.node}</span>}
                </span>
              ))}
            </span>
            <span className={`chart__tick${many && r % step !== 0 ? " chart__tick--off" : ""}${many && !row.short ? " chart__tick--rot" : ""}`}>{many ? (row.short ?? row.label) : row.label}</span>
          </div>
        ))}
      </div>
      <details className="chart__table">
        <summary>{dict.fin.charts.viewAsTable}</summary>
        <DataTable caption={caption} columns={columns} rows={rows} rowKey={(row) => row.key} filterText={(row) => row.text ?? ""} />
      </details>
    </figure>
  );
}
