type HocuspocusLogLevel = "info" | "warn" | "error";

interface HocuspocusLogPayload {
  [key: string]: unknown;
}

export function logHocuspocusEvent(
  level: HocuspocusLogLevel,
  event: string,
  payload: HocuspocusLogPayload = {},
) {
  if (process.env.NODE_ENV === "test") {
    return;
  }

  const line = JSON.stringify({
    scope: "hocuspocus",
    level,
    event,
    timestamp: new Date().toISOString(),
    ...payload,
  });

  if (level === "error") {
    console.error(line);
    return;
  }

  if (level === "warn") {
    console.warn(line);
    return;
  }

  console.log(line);
}
