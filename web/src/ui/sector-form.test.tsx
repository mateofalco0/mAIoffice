import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SectorForm } from "./sector-form";

afterEach(cleanup);

describe("SectorForm", () => {
  it("shows what the chosen template will create", () => {
    render(<SectorForm canCreate onCreate={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Sector name"), { target: { value: "shop" } });

    expect(screen.getByText(/shop-lead/)).toBeTruthy();
    expect(screen.getByText(/shop-builder/)).toBeTruthy();
    expect(screen.getByText(/shop-reviewer/)).toBeTruthy();
  });

  it("changes what it will create with the template", () => {
    render(<SectorForm canCreate onCreate={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Sector name"), { target: { value: "home" } });
    fireEvent.change(screen.getByLabelText("Template"), { target: { value: "email" } });

    expect(screen.getByText(/home-inbox/)).toBeTruthy();
    expect(screen.queryByText(/home-lead/)).toBeNull();
  });

  it("creates every agent of the sector at once", () => {
    const onCreate = vi.fn();
    render(<SectorForm canCreate onCreate={onCreate} />);

    fireEvent.change(screen.getByLabelText("Sector name"), { target: { value: "shop" } });
    fireEvent.click(screen.getByRole("button", { name: "Create sector" }));

    expect(onCreate).toHaveBeenCalledOnce();
    const requests = onCreate.mock.calls[0]?.[0] as { name: string }[];
    expect(requests.map((request) => request.name)).toEqual(["shop-lead", "shop-builder", "shop-reviewer"]);
  });

  it("refuses a name that cannot be an agent name and says why", () => {
    const onCreate = vi.fn();
    render(<SectorForm canCreate onCreate={onCreate} />);

    fireEvent.change(screen.getByLabelText("Sector name"), { target: { value: "My Shop" } });
    fireEvent.click(screen.getByRole("button", { name: "Create sector" }));

    expect(onCreate).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toMatch(/lowercase words/);
  });

  it("starts clean after creating a sector", () => {
    render(<SectorForm canCreate onCreate={vi.fn()} />);
    const name = screen.getByLabelText<HTMLInputElement>("Sector name");

    fireEvent.change(name, { target: { value: "shop" } });
    fireEvent.click(screen.getByRole("button", { name: "Create sector" }));

    expect(name.value).toBe("");
  });

  it("cannot create while the connector is away", () => {
    render(<SectorForm canCreate={false} onCreate={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Create sector" }).hasAttribute("disabled")).toBe(true);
  });

  it("says what the connected-app templates need", () => {
    render(<SectorForm canCreate onCreate={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Template"), { target: { value: "email" } });

    expect(screen.getByText(/connected in claude\.ai/i)).toBeTruthy();
  });
});
