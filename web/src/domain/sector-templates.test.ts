import { describe, expect, it } from "vitest";
import {
  parseSectorTemplate,
  SECTOR_TEMPLATE_KEYS,
  SECTOR_TEMPLATES,
  validateSectorName,
} from "./sector-templates";

describe("sector templates", () => {
  it("offers a development team, an inbox and a documents desk", () => {
    expect(SECTOR_TEMPLATE_KEYS).toEqual(["development", "email", "documents"]);
  });

  it("builds a development team of a lead, a builder and a reviewer named after the sector", () => {
    const requests = SECTOR_TEMPLATES.development.build("shop");

    expect(requests.map((request) => request.name)).toEqual(["shop-lead", "shop-builder", "shop-reviewer"]);
    expect(requests.map((request) => request.type)).toEqual(Array<string>(3).fill("agent_create_requested"));
  });

  it("lets only the lead hand work to others, and names its team in its instructions", () => {
    const [lead, builder, reviewer] = SECTOR_TEMPLATES.development.build("shop");

    expect(lead?.tools).toContain("Agent");
    expect(builder?.tools).not.toContain("Agent");
    expect(reviewer?.tools).not.toContain("Agent");
    expect(lead?.instructions).toContain("shop-builder");
    expect(lead?.instructions).toContain("shop-reviewer");
  });

  it("writes the loop into the lead: reviewer decides, a limited number of rounds", () => {
    const [lead] = SECTOR_TEMPLATES.development.build("shop");

    expect(lead?.instructions).toMatch(/at most 3 rounds/i);
    expect(lead?.instructions).toMatch(/verdict is authoritative/i);
  });

  it("keeps the reviewer from changing files", () => {
    const [, , reviewer] = SECTOR_TEMPLATES.development.build("shop");

    expect(reviewer?.tools).not.toContain("Edit");
    expect(reviewer?.tools).not.toContain("Write");
  });

  it("describes the lead so chelo knows to hand it the sector's work", () => {
    const [lead] = SECTOR_TEMPLATES.development.build("shop");

    expect(lead?.description).toMatch(/shop/);
  });

  it.each(["email", "documents"] as const)("builds a single worker for %s that can use connectors", (key) => {
    const requests = SECTOR_TEMPLATES[key].build("home");

    expect(requests).toHaveLength(1);
    // No tools listed is how Claude Code says every tool, which includes the connected apps.
    expect(requests[0]?.tools).toEqual([]);
  });

  it("makes the inbox read and draft but never send without asking", () => {
    const [inbox] = SECTOR_TEMPLATES.email.build("home");

    expect(inbox?.name).toBe("home-inbox");
    expect(inbox?.instructions).toMatch(/never send/i);
  });

  it("names the documents worker after the sector", () => {
    expect(SECTOR_TEMPLATES.documents.build("home")[0]?.name).toBe("home-docs");
  });

  it("gives every template a label and a plain description", () => {
    for (const key of SECTOR_TEMPLATE_KEYS) {
      expect(SECTOR_TEMPLATES[key].label).not.toBe("");
      expect(SECTOR_TEMPLATES[key].summary).not.toBe("");
    }
  });
});

describe("validateSectorName", () => {
  it("accepts lowercase words joined by hyphens", () => {
    expect(validateSectorName("online-shop")).toEqual([]);
  });

  it.each(["", "Shop", "my shop", "shop-", "a--b"])("rejects %j", (name) => {
    expect(validateSectorName(name)).toHaveLength(1);
  });
});

describe("parseSectorTemplate", () => {
  it.each(SECTOR_TEMPLATE_KEYS)("recognises %s", (key) => {
    expect(parseSectorTemplate(key)).toBe(key);
  });

  it("falls back to the development team for anything else", () => {
    expect(parseSectorTemplate("bogus")).toBe("development");
  });
});
