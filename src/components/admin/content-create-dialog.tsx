"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

export function ContentCreateDialog({
  title,
  description,
  close,
  initialOpen,
  children,
}: {
  title: string;
  description: string;
  close: string;
  initialOpen: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (initialOpen && dialog.current && !dialog.current.open) {
      dialog.current.showModal();
    }
  }, [initialOpen]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="ui-button b3-primary"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <span aria-hidden="true">+</span> {title}
      </button>
      <dialog
        ref={dialog}
        className="studio-dialog"
        aria-labelledby={id}
        aria-describedby={id + "-description"}
        onClose={() => trigger.current?.focus()}
      >
        <header>
          <h2 id={id}>{title}</h2>
          <button
            type="button"
            className="ui-button ui-button--outline"
            aria-label={close}
            onClick={() => dialog.current?.close()}
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>
        <p id={id + "-description"}>{description}</p>
        {children}
      </dialog>
    </>
  );
}
