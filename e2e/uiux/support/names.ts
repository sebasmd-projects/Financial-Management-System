/** Nombres de pantalla (español) -> id de `src/nav/routes.ts`. Compartido por los pasos. */


/** Nombres de pantalla en español -> id (los ids son los de `src/nav/routes.ts`). */
export const NOMBRES: Record<string, string> = {
  Resumen: "resumen", Movimientos: "movimientos", Ingresos: "movimientos-ingresos", Egresos: "movimientos-egresos",
  Transferencias: "movimientos-transferencias", "Por revisar": "movimientos-por-revisar", Compartidos: "compartidos",
  Cuentas: "cuentas", Bancos: "cuentas-bancos", Efectivo: "cuentas-efectivo", Débito: "cuentas-debito", Tarjetas: "cuentas-credito",
  Extractos: "extractos", Importar: "cuentas-importar", Hogar: "hogares", Invitaciones: "hogar-invitaciones",
  "Gastos fijos": "pagos-fijos", Suscripciones: "pagos-suscripciones", Calendario: "pagos-calendario", "Nueva recurrencia": "pagos-recurrencia-nueva", "Nuevo movimiento": "movimiento-nuevo",
  Créditos: "creditos", Cuotas: "creditos-cuotas", Intereses: "creditos-intereses", Amortizaciones: "creditos-amortizaciones", Deudas: "creditos-deudas",
  Presupuestos: "plan-presupuestos", Ahorro: "plan-ahorro", Objetivos: "plan-objetivos", Indicadores: "plan-indicadores",
  Informes: "informes", Estadísticas: "informes-estadisticas", Proyecciones: "informes-proyecciones", "Comparar escenarios": "informes-comparar",
  Independencia: "informes-independencia", Patrimonio: "informes-patrimonio", Notificaciones: "notificaciones", Perfil: "perfil",
  "Simulador de amortización": "simulador-amortizacion", "Simulador de tasas": "simulador-tasas", "Simulador de abono extra": "simulador-abono-extra",
  "Comparador de créditos": "simulador-comparar", "Simulador de compra con tarjeta": "simulador-compra-tarjeta", "Simulador de pagos": "simulador-pagos",
  Categorías: "config-categorias", Etiquetas: "config-etiquetas", Contrapartes: "config-contrapartes", Instituciones: "config-instituciones",
  Monedas: "config-monedas", Reglas: "config-reglas", Parámetros: "config-parametros", Auditoría: "config-auditoria", Papelera: "config-papelera",
  Conexiones: "config-conexiones", Autoconfirmación: "config-autoconfirmacion",
};

export function screenId(name: string): string {
  const id = NOMBRES[name];
  if (!id) throw new Error(`Pantalla «${name}» sin id. Conocidas: ${Object.keys(NOMBRES).join(", ")}`);
  return id;
}

