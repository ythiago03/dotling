import { useRef, useState } from 'react';

interface Props {
  value: string;
  onCommit(name: string): void;
  label?: string;
  autoFocus?: boolean;
  onDone?(): void;
}

/** Campo de nome: grava com Enter ou ao sair, cancela com Esc, ignora nome vazio. */
export function NameInput({ value, onCommit, label, autoFocus, onDone }: Props) {
  // null = não está editando, então o campo acompanha o valor (inclusive após desfazer).
  const [draft, setDraft] = useState<string | null>(null);
  const cancelled = useRef(false);

  const commit = () => {
    const name = draft?.trim();
    if (!cancelled.current && name && name !== value) onCommit(name);
    cancelled.current = false;
    setDraft(null);
    onDone?.();
  };

  return (
    <input
      type="text"
      value={draft ?? value}
      maxLength={60}
      aria-label={label}
      autoFocus={autoFocus}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Escape') cancelled.current = true;
        if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
      }}
    />
  );
}
