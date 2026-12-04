"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Button } from "./ui";

export function Dialog({
  trigger,
  title,
  closeLabel,
  children,
}: {
  trigger: string;
  title: string;
  closeLabel: string;
  children: ReactNode;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button variant="outline" onClick={() => dialog.current?.showModal()}>
        {trigger}
      </Button>
      <dialog className="ui-dialog" aria-labelledby={titleId} ref={dialog}>
        <h3 id={titleId}>{title}</h3>
        <div className="ui-dialog-content">{children}</div>
        <form method="dialog">
          <Button type="submit" variant="secondary">
            {closeLabel}
          </Button>
        </form>
      </dialog>
    </>
  );
}

export function NotificationDemo({
  button,
  dismiss,
  message,
}: {
  button: string;
  dismiss: string;
  message: string;
}) {
  const [visible, setVisible] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        className="ui-button ui-button--ghost"
        ref={trigger}
        type="button"
        onClick={() => setVisible(true)}
      >
        {button}
      </button>
      <Toast
        message={visible ? message : null}
        dismiss={dismiss}
        onDismiss={() => {
          setVisible(false);
          trigger.current?.focus();
        }}
      />
    </>
  );
}

export function Toast({
  message,
  dismiss,
  onDismiss,
}: {
  message: string | null;
  dismiss: string;
  onDismiss: () => void;
}) {
  return (
    <>
      <span className="sr-only" role="status">
        {message}
      </span>
      {message && (
        <div className="ui-toast">
          <span aria-hidden="true">{message}</span>
          <Button variant="outline" onClick={onDismiss}>
            {dismiss}
          </Button>
        </div>
      )}
    </>
  );
}
