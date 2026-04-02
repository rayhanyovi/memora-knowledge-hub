function normalizeOrigin(origin: string) {
  return new URL(origin).origin.toLowerCase();
}

export function isAllowedHocuspocusOrigin(
  origin: string | undefined,
  allowedOrigins: string[],
) {
  if (!origin) {
    return false;
  }

  const normalizedOrigin = normalizeOrigin(origin);

  return allowedOrigins.some(
    (allowedOrigin) => normalizeOrigin(allowedOrigin) === normalizedOrigin,
  );
}

export function assertAllowedHocuspocusOrigin(
  origin: string | undefined,
  allowedOrigins: string[],
) {
  if (!isAllowedHocuspocusOrigin(origin, allowedOrigins)) {
    throw new Error("Origin is not allowed to connect to Memora realtime.");
  }
}
