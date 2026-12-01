import { describe, expect, it } from "vitest";
import { DESKS_PER_SECTOR, firstFreeSector, occupancyOf } from "./sectors";

describe("DESKS_PER_SECTOR", () => {
  it("is the five agents of the cheloassistant flow: context, spec-writer, builder, reviewer, approver", () => {
    expect(DESKS_PER_SECTOR).toBe(5);
  });
});

describe("occupancyOf", () => {
  it("counts the agents in each of the four sectors", () => {
    const agents = [
      { id: "chelo", status: "idle" },
      { id: "a", status: "idle", sector: 0 },
      { id: "b", status: "idle", sector: 0 },
      { id: "c", status: "idle", sector: 3 },
    ] as const;

    expect(occupancyOf(agents)).toEqual([2, 0, 0, 1]);
  });

  it("does not count chelo, who sits in the middle", () => {
    expect(occupancyOf([{ id: "chelo", status: "idle", sector: 1 }])).toEqual([0, 0, 0, 0]);
  });

  it("puts an agent nobody placed in the first sector", () => {
    expect(occupancyOf([{ id: "a", status: "idle" }])).toEqual([1, 0, 0, 0]);
  });
});

describe("firstFreeSector", () => {
  it("is the first sector with a free desk", () => {
    expect(firstFreeSector([DESKS_PER_SECTOR, 1, 0, 0])).toBe(1);
  });

  it("is the first sector when every one is full, so the form still has something to show", () => {
    expect(firstFreeSector([5, 5, 5, 5])).toBe(0);
  });
});
