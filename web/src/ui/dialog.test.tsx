import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dialog } from "./dialog";

afterEach(cleanup);

describe("Dialog", () => {
  it("is a window with a name that screen readers announce", () => {
    render(
      <Dialog title="New agent" onClose={vi.fn()}>
        <p>Inside</p>
      </Dialog>,
    );

    const dialog = screen.getByRole("dialog", { name: "New agent" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(screen.getByText("Inside")).toBeTruthy();
  });

  it("closes with its own button", () => {
    const onClose = vi.fn();
    render(
      <Dialog title="New agent" onClose={onClose}>
        <p>Inside</p>
      </Dialog>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes with the Escape key", () => {
    const onClose = vi.fn();
    render(
      <Dialog title="New agent" onClose={onClose}>
        <p>Inside</p>
      </Dialog>,
    );

    fireEvent.keyDown(document, { key: "Escape" });

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("ignores other keys", () => {
    const onClose = vi.fn();
    render(
      <Dialog title="New agent" onClose={onClose}>
        <p>Inside</p>
      </Dialog>,
    );

    fireEvent.keyDown(document, { key: "Enter" });

    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes when the dim area around it is clicked, but not when the window itself is", () => {
    const onClose = vi.fn();
    render(
      <Dialog title="New agent" onClose={onClose}>
        <p>Inside</p>
      </Dialog>,
    );

    fireEvent.click(screen.getByText("Inside"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("dialog-backdrop"));

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("stops listening for Escape once it is gone", () => {
    const onClose = vi.fn();
    const { unmount } = render(
      <Dialog title="New agent" onClose={onClose}>
        <p>Inside</p>
      </Dialog>,
    );

    unmount();
    fireEvent.keyDown(document, { key: "Escape" });

    expect(onClose).not.toHaveBeenCalled();
  });
});
