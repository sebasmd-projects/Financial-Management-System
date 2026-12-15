import { AppState } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { Info } from "@core/info";
import { InfoView } from "@/features/info/info-view";
import { PaymentInfoSheet } from "@/features/info/payment-info";
import { SummaryView } from "@/features/summary/view";
import { dashboard } from "./fixtures";

const SECRET = "Zq9-clave-del-portal-7743";
const RECURRENCE = "5f0c1e7e-0000-4000-8000-000000000001";
const SECRET_ID = "22222222-2222-4222-8222-222222222222";
const INFO: Info = {
  notes: "Torre 2 apto 501",
  fields: [
    { id: "11111111-1111-4111-8111-111111111111", kind: "username", label: "Usuario del portal", sensitive: false, has_value: true, value: "juan.perez" },
    { id: SECRET_ID, kind: "secret", label: "Clave del portal", sensitive: true, has_value: true, value: null },
    { id: "44444444-4444-4444-8444-444444444444", kind: "url", label: "Pagar aquí", sensitive: false, has_value: true, value: "https://pagos.edificio-sol.co/login" },
  ],
};

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockFms = { get: (...a: unknown[]) => mockGet(...a), post: (...a: unknown[]) => mockPost(...a) };
jest.mock("@/auth/use-session", () => ({ useFms: () => mockFms }));
const mockCopy = jest.fn();
jest.mock("@/ui/clipboard", () => ({ copySensitive: (...a: unknown[]) => mockCopy(...a) }));
const mockOpen = jest.fn();
jest.mock("@/nav/external", () => ({ openHttps: (...a: unknown[]) => mockOpen(...a) }));

let appState: ((state: string) => void) | null = null;
const remove = jest.fn();

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  mockCopy.mockReset().mockResolvedValue(true);
  mockOpen.mockReset().mockResolvedValue(true);
  remove.mockReset();
  appState = null;
  jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, handler: (state: string) => void) => {
    appState = handler;
    return { remove };
  }) as never);
  mockPost.mockResolvedValue({ ok: true, status: 200, data: { id: SECRET_ID, value: SECRET } });
});

const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

describe("notas y datos de un ítem (app)", () => {
  it("el secreto sale oculto: su valor no está en el árbol y no se pide nada hasta tocar «Ver»", async () => {
    await render(<InfoView root="recurrences" id={RECURRENCE} info={INFO} />);
    expect(screen.getByText("Torre 2 apto 501")).toBeTruthy();
    expect(screen.getByText("juan.perez")).toBeTruthy();
    expect(screen.getAllByText("••••••••").length).toBeGreaterThan(0);
    expect(screen.queryByText(SECRET)).toBeNull();
    expect(JSON.stringify(screen.toJSON())).not.toContain(SECRET);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("el ojo es un POST sin cuerpo ni valores en la ruta; muestra el valor, se copia y se vuelve a ocultar", async () => {
    await render(<InfoView root="recurrences" id={RECURRENCE} info={INFO} />);
    await press("Mostrar Clave del portal");
    await waitFor(() => expect(screen.getByText(SECRET)).toBeTruthy());
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith(`/recurrences/${RECURRENCE}/info/${SECRET_ID}/reveal`);
    await press("Copiar Clave del portal");
    await waitFor(() => expect(mockCopy).toHaveBeenCalledWith(SECRET));
    expect(await screen.findByText(/Copiado\./)).toBeTruthy();
    await press("Ocultar Clave del portal");
    expect(screen.queryByText(SECRET)).toBeNull();
  });

  it("se oculta solo a los 20 segundos y al pasar la app a segundo plano", async () => {
    jest.useFakeTimers();
    try {
      await render(<InfoView root="recurrences" id={RECURRENCE} info={INFO} />);
      await press("Mostrar Clave del portal");
      await act(async () => {
        await Promise.resolve();
      });
      expect(screen.getByText(SECRET)).toBeTruthy();
      await act(async () => {
        jest.advanceTimersByTime(19_000);
      });
      expect(screen.getByText(SECRET)).toBeTruthy();
      await act(async () => {
        jest.advanceTimersByTime(1_500);
      });
      expect(screen.queryByText(SECRET)).toBeNull();
      await press("Mostrar Clave del portal");
      await act(async () => {
        await Promise.resolve();
      });
      expect(screen.getByText(SECRET)).toBeTruthy();
      await act(async () => {
        appState?.("background");
      });
      expect(screen.queryByText(SECRET)).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it("un fallo se dice sin mostrar nada; 429 y sin red tienen su texto", async () => {
    mockPost.mockResolvedValueOnce({ ok: false, status: 404, code: "info_field_not_found", data: {} });
    await render(<InfoView root="recurrences" id={RECURRENCE} info={INFO} />);
    await press("Mostrar Clave del portal");
    expect(await screen.findByText(/ya no existe o no es sensible/)).toBeTruthy();
    mockPost.mockResolvedValueOnce({ ok: false, status: 429, code: "throttled", data: {} });
    await press("Mostrar Clave del portal");
    expect(await screen.findByText(/Demasiados intentos/)).toBeTruthy();
    mockPost.mockResolvedValueOnce({ ok: false, status: 0, code: "network", data: undefined });
    await press("Mostrar Clave del portal");
    expect(await screen.findByText(/Sin conexión/)).toBeTruthy();
    expect(screen.queryByText(SECRET)).toBeNull();
  });

  it("la dirección se abre fuera de la app solo si es https; si no, es texto", async () => {
    await render(<InfoView root="recurrences" id={RECURRENCE} info={INFO} />);
    await fireEvent.press(screen.getByRole("link", { name: "Abrir Pagar aquí" }));
    expect(mockOpen).toHaveBeenCalledWith("https://pagos.edificio-sol.co/login");
    const bad: Info = { notes: null, fields: [{ id: "55555555-5555-4555-8555-555555555555", kind: "url", label: "Rara", sensitive: false, has_value: true, value: "javascript:alert(1)" }] };
    await render(<InfoView root="recurrences" id={RECURRENCE} info={bad} />);
    expect(screen.getByText("javascript:alert(1)")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Abrir Rara" })).toBeNull();
  });

  it("sin permiso para ver secretos no hay ojo", async () => {
    await render(<InfoView root="recurrences" id={RECURRENCE} info={INFO} canReveal={false} />);
    expect(screen.queryByRole("button", { name: "Mostrar Clave del portal" })).toBeNull();
    expect(screen.getByText(/solo los ve quien puede editar/)).toBeTruthy();
  });
});

describe("«Datos del pago» de un gasto fijo del Resumen", () => {
  it("tocar un gasto fijo lo pasa a la acción y solo en lo personal", async () => {
    const onFixed = jest.fn();
    const actions = { onShortcut: jest.fn(), onAlert: jest.fn(), onFixed };
    await render(<SummaryView data={dashboard} past={false} scoped={false} actions={actions} />);
    await fireEvent.press(screen.getByLabelText("Internet, Parcial, 55 %"));
    expect(onFixed).toHaveBeenCalledWith(dashboard.fixed_expenses.items[1]);
  });

  it("la hoja lee la ocurrencia, luego la recurrencia, y muestra sus datos sin el secreto", async () => {
    mockGet.mockImplementation(async (path: string) => (path.startsWith("/occurrences/") ? { ok: true, status: 200, data: { recurrence_id: RECURRENCE } } : { ok: true, status: 200, data: { id: RECURRENCE, info: INFO } }));
    await render(<PaymentInfoSheet occurrenceId="66666666-6666-4666-8666-666666666666" name="Administración" onClose={jest.fn()} />);
    expect(await screen.findByText("juan.perez")).toBeTruthy();
    expect(mockGet).toHaveBeenCalledWith("/occurrences/66666666-6666-4666-8666-666666666666", expect.anything());
    expect(mockGet).toHaveBeenCalledWith(`/recurrences/${RECURRENCE}`, expect.anything());
    expect(screen.queryByText(SECRET)).toBeNull();
  });
});
