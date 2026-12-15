import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { REVEAL_SECONDS, infoRevealPath, safeHttpsUrl, type Info, type InfoField, type InfoRoot } from "@core/info";
import { useFms } from "@/auth/use-session";
import { es } from "@/i18n/es";
import { openHttps } from "@/nav/external";
import { space, targetMin, type } from "@/theme/tokens";
import { useTheme } from "@/theme/use-theme";
import { copySensitive } from "@/ui/clipboard";
import { AppText, Notice } from "@/ui/primitives";

const t = es.info;
type Revealed = Record<string, string>;

/**
 * Las notas y los datos de un ítem (propietario, 2026-12-15), solo lectura: la nota y cada dato con su etiqueta. Un dato sensible sale oculto y solo
 * se ve con el ojito (`POST …/info/{id}/reveal`; si la sesión no confirmó la contraseña o el código hace menos de 10 minutos el cliente abre el aviso de
 * reautenticación y repite la petición). El valor revelado vive SOLO en el estado de este componente: se oculta solo a los 20 segundos, al pasar la app
 * a segundo plano y al cerrarse la hoja; nunca va a un registro, a un almacenamiento ni a una ruta. Copiar usa `ui/clipboard.ts` (se limpia solo).
 */
export function InfoView({ root, id, info, canReveal = true }: { root: InfoRoot; id: string; info: Info; canReveal?: boolean }) {
  const c = useTheme();
  const fms = useFms();
  const [revealed, setRevealed] = useState<Revealed>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; tone: "negative" | "secondary" } | null>(null);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const hide = useCallback((fieldId: string) => {
    const timer = timers.current.get(fieldId);
    if (timer) clearTimeout(timer);
    timers.current.delete(fieldId);
    setRevealed((current) => {
      if (!(fieldId in current)) return current;
      const next = { ...current };
      delete next[fieldId];
      return next;
    });
  }, []);

  useEffect(() => {
    const pending = timers.current;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") return;
      pending.forEach((timer) => clearTimeout(timer));
      pending.clear();
      setRevealed({});
    });
    return () => {
      subscription.remove();
      pending.forEach((timer) => clearTimeout(timer));
      pending.clear();
    };
  }, []);

  async function onReveal(field: InfoField) {
    if (field.id in revealed) return hide(field.id);
    setBusy(field.id);
    setMessage(null);
    const result = await fms.post<{ id: string; value: string }>(infoRevealPath(root, id, field.id));
    setBusy(null);
    if (!result.ok) {
      const known = t.failures as Record<string, string>;
      const text = result.status === 0 ? t.failures.network : result.status === 429 ? t.failures.too_many : (known[result.code] ?? t.failures.generic);
      return setMessage({ text, tone: "negative" });
    }
    setRevealed((current) => ({ ...current, [field.id]: result.data.value }));
    timers.current.set(field.id, setTimeout(() => hide(field.id), REVEAL_SECONDS * 1000));
  }

  async function onCopy(value: string) {
    setMessage({ text: (await copySensitive(value)) ? `${t.copied} ${t.clearsSoon}` : t.copyFailed, tone: "secondary" });
  }

  async function onOpen(url: string) {
    if (!(await openHttps(url))) setMessage({ text: t.openFailed, tone: "negative" });
  }

  const empty = !info.notes && info.fields.length === 0;
  return (
    <View style={styles.stack}>
      {empty ? (
        <AppText tone="secondary">{t.empty}</AppText>
      ) : null}
      {info.notes ? (
        <View style={styles.field}>
          <AppText kind="label" tone="secondary">
            {t.notesTitle}
          </AppText>
          <AppText selectable>{info.notes}</AppText>
        </View>
      ) : null}
      {info.fields.map((field) => {
        const shown = field.sensitive ? revealed[field.id] : (field.value ?? "");
        const link = field.kind === "url" && shown !== undefined ? safeHttpsUrl(shown) : null;
        return (
          <View key={field.id} style={styles.field}>
            <AppText kind="label" tone="secondary">
              {field.label}
              {field.sensitive ? ` · ${t.sensitiveTag}` : ""}
            </AppText>
            <View style={styles.row}>
              <View style={styles.valueBox}>
                {shown === undefined ? (
                  <Text accessibilityLabel={t.masked} style={[type.body, { color: c.textSecondary, letterSpacing: 2 }]}>
                    {t.masked}
                  </Text>
                ) : link ? (
                  <Pressable accessibilityRole="link" accessibilityLabel={t.open(field.label)} onPress={() => void onOpen(link)}>
                    <Text style={[type.body, { color: c.primary, textDecorationLine: "underline" }]}>{shown}</Text>
                  </Pressable>
                ) : (
                  <Text selectable style={[type.body, { color: c.textPrimary }]}>
                    {shown}
                  </Text>
                )}
              </View>
              {field.sensitive && canReveal ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={shown === undefined ? t.reveal(field.label) : t.hide(field.label)}
                  accessibilityState={{ busy: busy === field.id, selected: shown !== undefined }}
                  disabled={busy === field.id}
                  onPress={() => void onReveal(field)}
                  style={[styles.icon, { backgroundColor: c.surface2 }]}
                >
                  <Text style={[type.label, { color: c.textPrimary }]}>{shown === undefined ? t.eyeShow : t.eyeHide}</Text>
                </Pressable>
              ) : null}
              {shown !== undefined ? (
                <Pressable accessibilityRole="button" accessibilityLabel={t.copy(field.label)} onPress={() => void onCopy(shown)} style={[styles.icon, { backgroundColor: c.surface2 }]}>
                  <Text style={[type.label, { color: c.textPrimary }]}>{t.copyShort}</Text>
                </Pressable>
              ) : null}
            </View>
            {field.sensitive && shown !== undefined ? (
              <AppText kind="caption" tone="secondary">
                {t.hideSoon}
              </AppText>
            ) : null}
          </View>
        );
      })}
      {!canReveal && info.fields.some((f) => f.sensitive) ? (
        <AppText kind="caption" tone="secondary">
          {t.viewerNoReveal}
        </AppText>
      ) : null}
      {message ? (
        <Notice tone={message.tone}>{message.text}</Notice>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[12] },
  field: { gap: space[4] },
  row: { flexDirection: "row", alignItems: "center", gap: space[8] },
  valueBox: { flex: 1, minWidth: 0 },
  icon: { minWidth: targetMin, minHeight: targetMin, borderRadius: 999, alignItems: "center", justifyContent: "center", paddingHorizontal: space[12] },
});
