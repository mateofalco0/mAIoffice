import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";

interface DialogProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

// A window in the middle of the page, over a dimmed backdrop, that the keyboard can close too.
export function Dialog({ title, onClose, children }: DialogProps) {
  const window = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.current?.focus();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  // Only a click on the backdrop itself closes it, not one that began inside the window.
  function closeFromBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) onClose();
  }

  return (
    <div className="dialog-backdrop" data-testid="dialog-backdrop" onClick={closeFromBackdrop}>
      <div ref={window} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="dialog">
        <header className="dialog-header">
          <h2>{title}</h2>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
