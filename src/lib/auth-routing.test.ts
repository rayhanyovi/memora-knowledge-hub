import {
  buildNextHref,
  getProxyRedirectPath,
  normalizeNextPath,
} from "@/src/lib/auth-routing";

describe("normalizeNextPath", () => {
  it("defaults to /app for empty values", () => {
    expect(normalizeNextPath(null)).toBe("/app");
    expect(normalizeNextPath(undefined)).toBe("/app");
  });

  it("rejects unsafe redirect targets", () => {
    expect(normalizeNextPath("https://evil.example")).toBe("/app");
    expect(normalizeNextPath("//evil.example")).toBe("/app");
  });

  it("keeps safe in-app paths", () => {
    expect(normalizeNextPath("/invite/token-123")).toBe("/invite/token-123");
  });
});

describe("buildNextHref", () => {
  it("omits the next query for the default app target", () => {
    expect(buildNextHref("/login", "/app")).toBe("/login");
  });

  it("preserves a custom next redirect target", () => {
    expect(buildNextHref("/login", "/invite/token-123")).toBe(
      "/login?next=%2Finvite%2Ftoken-123",
    );
  });
});

describe("getProxyRedirectPath", () => {
  it("redirects unauthenticated app requests to login with next", () => {
    expect(
      getProxyRedirectPath({
        pathname: "/app/workspace/notes/abc",
        search: "?view=full",
        isAuthenticated: false,
      }),
    ).toBe("/login?next=%2Fapp%2Fworkspace%2Fnotes%2Fabc%3Fview%3Dfull");
  });

  it("redirects authenticated auth-entry requests to the safe next target", () => {
    expect(
      getProxyRedirectPath({
        pathname: "/login",
        search: "?next=%2Finvite%2Ftoken-123",
        isAuthenticated: true,
      }),
    ).toBe("/invite/token-123");
  });

  it("does not redirect callback requests", () => {
    expect(
      getProxyRedirectPath({
        pathname: "/auth/callback",
        search: "?code=123",
        isAuthenticated: false,
      }),
    ).toBeNull();
  });

  it("does not redirect non-GET requests", () => {
    expect(
      getProxyRedirectPath({
        pathname: "/app",
        search: "",
        isAuthenticated: false,
        method: "POST",
      }),
    ).toBeNull();
  });

  it("does not redirect invite pages for signed-out visitors", () => {
    expect(
      getProxyRedirectPath({
        pathname: "/invite/token-123",
        search: "",
        isAuthenticated: false,
      }),
    ).toBeNull();
  });
});
