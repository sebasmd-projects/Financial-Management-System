import { MODE } from "./support/env";
import { stopLocalStack } from "./support/stack";

export default async function globalTeardown(): Promise<void> {
  if (MODE === "local" && !process.env.UIUX_KEEP) stopLocalStack();
}
