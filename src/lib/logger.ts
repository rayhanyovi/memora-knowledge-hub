type MemoraLogLevel = "info" | "warn" | "error";

type MemoraLogPayload = Record<string, unknown>;

function writeStructuredLog(level: MemoraLogLevel, line: string) {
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

export function getEmailDomain(email: string) {
  const [, domain] = email.toLowerCase().split("@");
  return domain ?? "unknown";
}

export function logMemoraEvent(
  scope: string,
  level: MemoraLogLevel,
  event: string,
  payload: MemoraLogPayload = {},
) {
  if (process.env.NODE_ENV === "test") {
    return;
  }

  writeStructuredLog(
    level,
    JSON.stringify({
      scope,
      level,
      event,
      timestamp: new Date().toISOString(),
      ...payload,
    }),
  );
}
