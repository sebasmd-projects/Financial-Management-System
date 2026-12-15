import { ActivityIndicator } from "react-native";
import type { Info, InfoRoot } from "@core/info";
import { paths } from "@/features/common/paths";
import { useResource } from "@/features/common/use-resource";
import { es } from "@/i18n/es";
import { useTheme } from "@/theme/use-theme";
import { Sheet } from "@/ui/sheet";
import { Button, Notice } from "@/ui/primitives";
import { InfoView } from "./info-view";

const t = es.info;
const ROOT: InfoRoot = "recurrences";

/**
 * «Datos del pago» de un gasto fijo del Resumen: la nota y los datos de su recurrencia (referencia de pago, usuario del portal, la dirección para pagar
 * y, con el ojito, la clave). Lee la ocurrencia para saber su recurrencia y después la recurrencia; todo en memoria y se suelta al cerrar la hoja.
 * Editar las notas se hace en la web.
 */
export function PaymentInfoSheet({ occurrenceId, name, onClose }: { occurrenceId: string | null; name: string; onClose: () => void }) {
  const c = useTheme();
  const occurrence = useResource<{ recurrence_id: string }>(occurrenceId ? paths.occurrence(occurrenceId) : null);
  const recurrenceId = occurrence.data?.recurrence_id ?? null;
  const recurrence = useResource<{ id: string; info?: Info }>(recurrenceId ? paths.recurrence(recurrenceId) : null);
  const failure = occurrence.failure ?? recurrence.failure;
  const loading = !failure && (occurrence.loading || recurrence.loading);
  return (
    <Sheet open={occurrenceId !== null} title={`${t.title} · ${name}`} onClose={onClose}>
      {loading ? <ActivityIndicator accessibilityLabel={t.loading} color={c.primary} /> : null}
      {failure ? (
        <>
          <Notice>{failure === "network" ? es.common.network : t.loadError}</Notice>
          <Button label={es.common.retry} kind="secondary" onPress={() => (occurrence.data ? recurrence.reload() : occurrence.reload())} />
        </>
      ) : null}
      {recurrence.data && occurrenceId ? <InfoView root={ROOT} id={recurrence.data.id} info={recurrence.data.info ?? { notes: null, fields: [] }} /> : null}
    </Sheet>
  );
}
