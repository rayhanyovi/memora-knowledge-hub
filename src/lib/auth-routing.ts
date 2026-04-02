const authEntryPaths = ["/login", "/signup", "/magic-link", "/forgot-password"];

interface ProxyRedirectInput {
  pathname: string;
  search: string;
  isAuthenticated: boolean;
  method?: string;
}

export function normalizeNextPath(candidate: string | null | undefined) {
  if (!candidate) {
    return "/app";
  }

  if (!candidate.startsWith("/") || candidate.startsWith("//")) {
    return "/app";
  }

  return candidate;
}

export function buildNextHref(pathname: string, next: string | null | undefined) {
  const normalizedNext = normalizeNextPath(next);

  if (normalizedNext === "/app") {
    return pathname;
  }

  const query = new URLSearchParams({
    next: normalizedNext,
  });

  return `${pathname}?${query.toString()}`;
}

export function getProxyRedirectPath({
  pathname,
  search,
  isAuthenticated,
  method = "GET",
}: ProxyRedirectInput) {
  const isSafeMethod = method === "GET" || method === "HEAD";

  if (!isSafeMethod || pathname === "/auth/callback") {
    return null;
  }

  const requestPath = normalizeNextPath(
    search ? `${pathname}${search}` : pathname,
  );

  if (pathname.startsWith("/app") && !isAuthenticated) {
    return buildNextHref("/login", requestPath);
  }

  if (isAuthenticated && authEntryPaths.includes(pathname)) {
    const searchParams = new URLSearchParams(search);
    return normalizeNextPath(searchParams.get("next"));
  }

  return null;
}
