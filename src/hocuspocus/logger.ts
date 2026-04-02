import { logMemoraEvent } from "@/src/lib/logger";

export function logHocuspocusEvent(
  level: "info" | "warn" | "error",
  event: string,
  payload: Record<string, unknown> = {},
) {
  logMemoraEvent("hocuspocus", level, event, payload);
}
