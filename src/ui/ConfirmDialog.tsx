import { useEffect, useRef, type ReactNode } from 'react';

interface Props {
  title: string;
  children: ReactNode;
  /** Botões de ação; "Cancelar" já vem incluído e recebe o foco. */
  actions: ReactNode;
  onCancel(): void;
}

export function ConfirmDialog({ title, children, actions, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current!.open) ref.current!.showModal();
  }, []);

  return (
    <dialog ref={ref} aria-labelledby="confirm-title" onClose={onCancel}>
      <h2 id="confirm-title">{title}</h2>
      <p>{children}</p>
      <div className="row">
        <button className="button" autoFocus onClick={onCancel}>
          Cancelar
        </button>
        {actions}
      </div>
    </dialog>
  );
}
