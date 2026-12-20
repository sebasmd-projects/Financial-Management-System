"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { useHref } from "../hooks";

/** La acción principal de un estado vacío de Créditos (cuotas, intereses, amortizaciones): ir a Créditos y agregar uno. Sin datos no hay error: hay un paso siguiente. */
export function AddCreditAction() {
  const { dict } = useI18n();
  const href = useHref();
  return (
    <p>
      <Link className="button button--primary" href={href("creditos")}>
        {dict.fin.loans.add}
      </Link>
    </p>
  );
}
