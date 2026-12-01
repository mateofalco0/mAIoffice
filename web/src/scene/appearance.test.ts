import { describe, expect, it } from "vitest";
import { appearanceFor } from "./appearance";

describe("appearanceFor", () => {
  it("always looks the same for the same agent", () => {
    expect(appearanceFor("mailer")).toEqual(appearanceFor("mailer"));
  });

  it("makes the orchestrator stand out from everyone else", () => {
    const chelo = appearanceFor("chelo");
    const others = ["a", "b", "c", "d", "mailer", "writer"].map(appearanceFor);

    expect(others.every((other) => other.shirt !== chelo.shirt)).toBe(true);
    expect(others.every((other) => other.accent !== chelo.accent)).toBe(true);
  });

  it("gives different agents different looks", () => {
    const ids = Array.from({ length: 24 }, (_, index) => `agent-${String(index)}`);

    const shirts = new Set(ids.map((id) => appearanceFor(id).shirt));
    const hairs = new Set(ids.map((id) => appearanceFor(id).hair));

    expect(shirts.size).toBeGreaterThan(3);
    expect(hairs.size).toBeGreaterThan(3);
  });
});
