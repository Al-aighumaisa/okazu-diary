import { type default as React, useEffect, useRef } from 'react';

import styles from './ModalDialog.module.css';

export interface SignInDialogProps {
  id: string;
  openState: [boolean, React.Dispatch<React.SetStateAction<boolean>>];
}

export default function ModalDialog({
  id,
  openState,
  children,
}: React.PropsWithChildren<SignInDialogProps>): React.ReactNode {
  const [open, setOpen] = openState;

  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const current = dialogRef.current;
    if (current) {
      setOpen(current.open);
    }
    // It is the caller's responsibility to keep `setOpen` static just like any other set functions.
  }, []);

  useEffect(() => {
    if (open) {
      dialogRef.current?.showModal();
    } else {
      dialogRef.current?.close();
    }
  }, [open]);

  useEffect(() => {
    const current = dialogRef.current;
    if (current) {
      const listener = () => setOpen(false);
      current.addEventListener('close', listener);
      return () => current.removeEventListener('close', listener);
    }
  }, [dialogRef]);

  return (
    <dialog
      id={id}
      className={styles.modal}
      aria-modal="true"
      aria-labelledby="sign-in-dialog-heading"
      ref={dialogRef}
    >
      <header>
        <h2 id="sign-in-dialog-heading">Sign in with Atmosphere</h2>
        <button
          className="appearance-none"
          aria-label="Close"
          onClick={() => setOpen(false)}
          // @ts-expect-error
          commandfor={id}
          command="close"
        >
          ×
        </button>
      </header>
      {children}
    </dialog>
  );
}
