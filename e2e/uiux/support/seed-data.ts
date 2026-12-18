import { FmsApi } from "./api";
import { isoDay } from "./dates";

/**
 * Datos SINTÉTICOS y deterministas de la cuenta `demo` (por la API real, como los crearía la web). Idempotente: si la cuenta
 * ya tiene cuentas, no hace nada. Importes siempre como cadenas decimales.
 */
export async function seedDemoData(): Promise<void> {
  const api = await FmsApi.as("demo");
  try {
    const existing = await api.get("/accounts?page_size=100");
    if (existing.status === 200 && (existing.body.count ?? 0) > 0) return;

    const bank = await api.must("/accounts", { name: "Cuenta Demo Ahorros", kind: "savings", opening_balance: "2500000.00", opening_date: isoDay(-60) });
    const wallet = await api.must("/accounts", { name: "Billetera Demo", kind: "wallet", opening_balance: "150000.00", opening_date: isoDay(-60) });
    await api.must("/accounts", { name: "Efectivo Demo", kind: "cash", opening_balance: "80000.00", opening_date: isoDay(-60) });

    const food = await api.must("/categories", { name: "Mercado Demo", kind: "expense" });
    await api.must("/categories", { name: "Transporte Demo", kind: "expense" });
    const salary = await api.must("/categories", { name: "Salario Demo", kind: "income" });
    for (const name of ["Hogar Demo", "Viaje Demo", "Trabajo Demo"]) await api.must("/tags", { name });
    for (const name of ["Casa Demo", "Oficina Demo", "Familia Demo"]) await api.must("/cost-centers", { name });

    await api.must("/movements", { type: "income", amount: "3200000.00", date: isoDay(-5), account_id: bank.id, category_id: salary.id, description: "Pago de nómina demo" });
    await api.must("/movements", { type: "expense", amount: "185000.00", date: isoDay(-3), account_id: bank.id, category_id: food.id, description: "Mercado semanal demo" });
    await api.must("/movements", { type: "transfer", amount: "100000.00", date: isoDay(-1), account_id: bank.id, to_account_id: wallet.id, description: "Recarga de billetera demo" });

    const card = await api.must("/cards", { name: "Tarjeta Demo Uno", limit: "4000000.00", cut_day: 10, pay_day: 25, rate_type: "fixed", rate: "0.285" });
    // Una compra a cuotas con tarjeta: su plan sale en Créditos › Cuotas (la fila de plan de tarjeta llegó una vez como 400 y la pantalla decía «No pudimos completar la acción»).
    await api.must(`/cards/${card.id}/purchases`, { amount: "1200000.00", date: isoDay(-3), installments: 6, category_id: food.id, description: "Compra a cuotas demo" });
    await api.must("/cards", { name: "Tarjeta Demo Dos", limit: "2500000.00", cut_day: 5, pay_day: 20, rate_type: "fixed", rate: "0.30" });
    await api.must("/cards", { name: "Tarjeta Demo Tres", limit: "1500000.00", cut_day: 28, pay_day: 12, rate_type: "variable", rate: "0.26" });

    for (const [name, principal, term] of [["Crédito Demo Moto", "6000000.00", 24], ["Crédito Demo Estudio", "3000000.00", 12], ["Crédito Demo Casa", "20000000.00", 60]] as const) {
      await api.must("/loans", { name, principal, rate: "0.18", rate_convention: "EA", term, disbursement_date: isoDay(-30), first_due_date: isoDay(0) });
    }
    await api.must("/debts", { direction: "owed", person: "Ana Demo", principal: "300000.00", agreed_date: isoDay(-20) });
    await api.must("/debts", { direction: "owe", person: "Luis Demo", principal: "120000.00", agreed_date: isoDay(-10) });
    await api.must("/debts", { direction: "owed", person: "Marta Demo", principal: "75000.00", agreed_date: isoDay(-2) });

    for (const [name, amount, frequency] of [["Arriendo Demo", "900000.00", "monthly"], ["Internet Demo", "89900.00", "monthly"], ["Streaming Demo", "24900.00", "monthly"]] as const) {
      await api.must("/recurrences", { name, expected_amount: amount, frequency, start_date: isoDay(-30), account_id: bank.id, day: 5 });
    }
    await api.must("/budgets", { dimension: "category", target_id: food.id, limit: "600000.00" });
    for (const [name, kind, target] of [["Vacaciones Demo", "vacation", "5000000.00"], ["Fondo Demo", "emergency_fund", "10000000.00"], ["Moto Demo", "vehicle", "8000000.00"]] as const) {
      await api.must("/goals", { name, kind, target_amount: target });
    }
  } finally {
    await api.dispose();
  }
}
