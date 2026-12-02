import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppPicker } from "./app-picker";

afterEach(cleanup);

describe("AppPicker", () => {
  it("lists the four apps as boxes to tick", () => {
    render(<AppPicker chosen={[]} onChange={vi.fn()} />);

    for (const name of ["Gmail", "Google Drive", "Google Docs", "Google Sheets"]) {
      expect(screen.getByLabelText<HTMLInputElement>(name).checked).toBe(false);
    }
  });

  it("says in its title that nothing is chosen yet", () => {
    render(<AppPicker chosen={[]} onChange={vi.fn()} />);

    expect(screen.getByText("Connected apps: None")).toBeTruthy();
  });

  it("names the apps that are chosen in its title", () => {
    render(<AppPicker chosen={["gmail", "google-sheets"]} onChange={vi.fn()} />);

    expect(screen.getByText("Connected apps: Gmail, Google Sheets")).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>("Gmail").checked).toBe(true);
    expect(screen.getByLabelText<HTMLInputElement>("Google Drive").checked).toBe(false);
  });

  it("chooses an app when its box is ticked", () => {
    const onChange = vi.fn();
    render(<AppPicker chosen={["google-sheets"]} onChange={onChange} />);

    fireEvent.click(screen.getByLabelText("Gmail"));

    expect(onChange).toHaveBeenCalledExactlyOnceWith(["gmail", "google-sheets"]);
  });

  it("drops an app when its box is unticked", () => {
    const onChange = vi.fn();
    render(<AppPicker chosen={["gmail"]} onChange={onChange} />);

    fireEvent.click(screen.getByLabelText("Gmail"));

    expect(onChange).toHaveBeenCalledExactlyOnceWith([]);
  });

  it("says what the apps cost and where Docs and Sheets come from", () => {
    render(<AppPicker chosen={[]} onChange={vi.fn()} />);

    expect(screen.getByText(/costs context in every session/i)).toBeTruthy();
    expect(screen.getByText(/docs and sheets are made through google drive/i)).toBeTruthy();
  });

  it("says that Gmail can read and write drafts but never send or delete", () => {
    render(<AppPicker chosen={[]} onChange={vi.fn()} />);

    expect(screen.getByText(/gmail reads your mail and writes drafts, but it never sends or deletes/i)).toBeTruthy();
  });
});
