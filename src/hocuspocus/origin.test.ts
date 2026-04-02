import {
  assertAllowedHocuspocusOrigin,
  isAllowedHocuspocusOrigin,
} from "@/src/hocuspocus/origin";

describe("isAllowedHocuspocusOrigin", () => {
  it("matches normalized origins even when the allowlist contains trailing slashes", () => {
    expect(
      isAllowedHocuspocusOrigin("http://127.0.0.1:3000", [
        "http://127.0.0.1:3000/",
      ]),
    ).toBe(true);
  });

  it("rejects origins outside the allowlist", () => {
    expect(
      isAllowedHocuspocusOrigin("https://memora.app", [
        "http://127.0.0.1:3000",
      ]),
    ).toBe(false);
  });
});

describe("assertAllowedHocuspocusOrigin", () => {
  it("throws when the origin is missing or disallowed", () => {
    expect(() =>
      assertAllowedHocuspocusOrigin(undefined, ["http://127.0.0.1:3000"]),
    ).toThrow("Origin is not allowed to connect to Memora realtime.");
  });
});
