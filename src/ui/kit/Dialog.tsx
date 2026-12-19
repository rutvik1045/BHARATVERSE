// §8.12 — the single confirmation dialog. Contract is fixed so every destructive
// prompt in the game (new game over save, overwrite, quit, delete, reset) is the
// same component, not a copy (§21).
import { useEffect, useRef } from 'react';

import { useModalFocus } from './modalFocus';

export interface DialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function Dialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: DialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Mounted only while open, so the focus hook's lifetime is the dialog's.
  if (!open) return null;
  return (
    <DialogBody
      title={title}
      message={message}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      destructive={destructive}
      onConfirm={onConfirm}
      onCancel={onCancel}
      cancelRef={cancelRef}
    />
  );
}

interface DialogBodyProps {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  cancelRef: React.RefObject<HTMLButtonElement>;
}

function DialogBody({
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive,
  onConfirm,
  onCancel,
  cancelRef,
}: DialogBodyProps) {
  const panelRef = useModalFocus<HTMLDivElement>();

  useEffect(() => {
    cancelRef.current?.focus(); // §8.12: cancel owns the default focus
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel, cancelRef]);

  return (
    <div className="dialog-backdrop">
      <div
        ref={panelRef}
        className="panel dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        aria-describedby="dialog-message"
      >
        <h2 id="dialog-title">{title}</h2>
        <p id="dialog-message" className="muted">
          {message}
        </p>
        <div className="dialog__actions">
          <button ref={cancelRef} type="button" className="btn" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${destructive ? 'btn--danger' : 'btn--primary'}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
