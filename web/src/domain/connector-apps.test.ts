import { describe, expect, it } from "vitest";
import { CONNECTOR_APP_CHOICES, describeApps, toggleApp } from "./connector-apps";

describe("CONNECTOR_APP_CHOICES", () => {
  it("offers Gmail, Drive, Docs and Sheets, in that order", () => {
    expect(CONNECTOR_APP_CHOICES.map((choice) => choice.value)).toEqual([
      "gmail",
      "google-drive",
      "google-docs",
      "google-sheets",
    ]);
    expect(CONNECTOR_APP_CHOICES.map((choice) => choice.label)).toEqual([
      "Gmail",
      "Google Drive",
      "Google Docs",
      "Google Sheets",
    ]);
  });
});

describe("toggleApp", () => {
  it("adds an app, keeping the apps in the order they are offered", () => {
    expect(toggleApp(["google-sheets"], "gmail")).toEqual(["gmail", "google-sheets"]);
  });

  it("takes an app out when it was already chosen", () => {
    expect(toggleApp(["gmail", "google-sheets"], "gmail")).toEqual(["google-sheets"]);
  });
});

describe("describeApps", () => {
  it("says none when nothing is chosen", () => {
    expect(describeApps([])).toBe("None");
  });

  it("names the apps that are chosen", () => {
    expect(describeApps(["gmail", "google-docs"])).toBe("Gmail, Google Docs");
  });
});
