import * as Clipboard from "expo-clipboard";
import { CLEAR_AFTER_MS, copySensitive } from "./clipboard";

jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn(), getStringAsync: jest.fn() }));
const set = Clipboard.setStringAsync as jest.Mock;
const get = Clipboard.getStringAsync as jest.Mock;

beforeEach(() => {
  jest.useFakeTimers();
  set.mockReset().mockResolvedValue(true);
  get.mockReset();
});
afterEach(() => jest.useRealTimers());

describe("portapapeles (único módulo)", () => {
  it("copia y, pasados 30 s, lo vacía si sigue teniendo lo mismo", async () => {
    get.mockResolvedValue("la-clave");
    expect(await copySensitive("la-clave")).toBe(true);
    expect(set).toHaveBeenCalledWith("la-clave");
    await jest.advanceTimersByTimeAsync(CLEAR_AFTER_MS - 1);
    expect(set).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(2);
    expect(set).toHaveBeenLastCalledWith("");
  });
  it("si la persona copió otra cosa en medio, no la pisa", async () => {
    get.mockResolvedValue("otra cosa");
    await copySensitive("la-clave");
    await jest.advanceTimersByTimeAsync(CLEAR_AFTER_MS + 1);
    expect(set).toHaveBeenCalledTimes(1);
  });
  it("si no se puede leer el portapapeles, no se toca; si no se puede copiar, dice que no", async () => {
    get.mockRejectedValue(new Error("denied"));
    await copySensitive("la-clave");
    await jest.advanceTimersByTimeAsync(CLEAR_AFTER_MS + 1);
    expect(set).toHaveBeenCalledTimes(1);
    set.mockRejectedValueOnce(new Error("no"));
    expect(await copySensitive("x")).toBe(false);
  });
  it("copiar otra vez reinicia la cuenta", async () => {
    get.mockResolvedValue("b");
    await copySensitive("a");
    await jest.advanceTimersByTimeAsync(20_000);
    await copySensitive("b");
    await jest.advanceTimersByTimeAsync(20_000);
    expect(set).toHaveBeenCalledTimes(2); // aún no se vació: la cuenta de «b» empezó hace 20 s
    await jest.advanceTimersByTimeAsync(11_000);
    expect(set).toHaveBeenLastCalledWith("");
  });
});
