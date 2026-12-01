import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SectorsPanel } from "./sectors-panel";

afterEach(cleanup);

const NAMES = ["Development", "Inbox", "Documents", "General"];

function rename(slot: number, name: string): void {
  fireEvent.change(screen.getByLabelText(`Name of sector ${String(slot)}`), { target: { value: name } });
}

describe("SectorsPanel", () => {
  it("shows the name of each of the four sectors", () => {
    render(<SectorsPanel names={NAMES} canRename onRename={vi.fn()} />);

    for (const [index, name] of NAMES.entries()) {
      const field = screen.getByLabelText<HTMLInputElement>(`Name of sector ${String(index + 1)}`);
      expect(field.value).toBe(name);
    }
  });

  it("renames a sector, counting from zero for the connector", () => {
    const onRename = vi.fn();
    render(<SectorsPanel names={NAMES} canRename onRename={onRename} />);

    rename(2, "Marketing");
    fireEvent.click(screen.getByRole("button", { name: "Save name of sector 2" }));

    expect(onRename).toHaveBeenCalledExactlyOnceWith(1, "Marketing");
  });

  it("saves nothing while the name has not changed", () => {
    render(<SectorsPanel names={NAMES} canRename onRename={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Save name of sector 1" }).hasAttribute("disabled")).toBe(true);
  });

  it("trims the name before saving it", () => {
    const onRename = vi.fn();
    render(<SectorsPanel names={NAMES} canRename onRename={onRename} />);

    rename(1, "  Sales ");
    fireEvent.click(screen.getByRole("button", { name: "Save name of sector 1" }));

    expect(onRename).toHaveBeenCalledWith(0, "Sales");
  });

  it("refuses a blank name and says why", () => {
    const onRename = vi.fn();
    render(<SectorsPanel names={NAMES} canRename onRename={onRename} />);

    rename(1, "   ");
    fireEvent.click(screen.getByRole("button", { name: "Save name of sector 1" }));

    expect(onRename).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toMatch(/give the sector a name/i);
  });

  it("refuses a name too long for the sign on the door", () => {
    const onRename = vi.fn();
    render(<SectorsPanel names={NAMES} canRename onRename={onRename} />);

    rename(1, "x".repeat(25));
    fireEvent.click(screen.getByRole("button", { name: "Save name of sector 1" }));

    expect(onRename).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toMatch(/24 characters/);
  });

  it("clears the error once a good name is saved", () => {
    render(<SectorsPanel names={NAMES} canRename onRename={vi.fn()} />);
    rename(1, " ");
    fireEvent.click(screen.getByRole("button", { name: "Save name of sector 1" }));

    rename(1, "Sales");
    fireEvent.click(screen.getByRole("button", { name: "Save name of sector 1" }));

    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("cannot rename while the connector is away", () => {
    render(<SectorsPanel names={NAMES} canRename={false} onRename={vi.fn()} />);
    rename(1, "Sales");

    expect(screen.getByRole("button", { name: "Save name of sector 1" }).hasAttribute("disabled")).toBe(true);
  });

  it("follows the names the connector reports", () => {
    const { rerender } = render(<SectorsPanel names={NAMES} canRename onRename={vi.fn()} />);

    rerender(<SectorsPanel names={["A", "B", "C", "D"]} canRename onRename={vi.fn()} />);

    expect(screen.getByLabelText<HTMLInputElement>("Name of sector 1").value).toBe("A");
  });
});
