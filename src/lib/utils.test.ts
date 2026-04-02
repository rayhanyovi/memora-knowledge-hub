import { cn } from "@/src/lib/utils";

describe("cn", () => {
  it("merges utility classes", () => {
    expect(cn("px-2", "py-3", "text-sm")).toBe("px-2 py-3 text-sm");
  });

  it("deduplicates conflicting Tailwind classes", () => {
    expect(cn("px-2", "px-4", "text-sm")).toBe("px-4 text-sm");
  });
});
