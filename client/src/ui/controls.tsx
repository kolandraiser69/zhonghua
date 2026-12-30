import { X, type Icon } from '@phosphor-icons/react';
import * as m from 'motion/react-m';
import { useEffect, useRef, type ReactNode } from 'react';
import { useI18n } from '../i18n/index.ts';

const press = { whileTap: { scale: 0.97 }, transition: { duration: 0.08 } } as const;

interface ButtonProps {
  children: ReactNode;
  onClick?: () => void;
  main?: boolean;
  busy?: boolean;
  submit?: boolean;
}

export function Button({ children, onClick, main = false, busy = false, submit = false }: ButtonProps) {
  return (
    <m.button
      {...press}
      type={submit ? 'submit' : 'button'}
      className={main ? 'button main' : 'button'}
      onClick={onClick}
      disabled={busy}
      aria-busy={busy}
    >
      {children}
    </m.button>
  );
}

interface IconButtonProps {
  icon: Icon;
  label: string;
  onClick: () => void;
  main?: boolean;
  pressed?: boolean;
  busy?: boolean;
}

/** Nebenaktion im Text, zum Beispiel "Zurück". */
export function Quiet({ icon: Symbol, label, onClick }: IconButtonProps) {
  return (
    <m.button {...press} type="button" className="quiet" onClick={onClick}>
      <Symbol size={22} aria-hidden />
      {label}
    </m.button>
  );
}

/** Nebenaktion als Kreis in der Aktionsleiste. */
export function Round({ icon: Symbol, label, onClick, main = false, pressed, busy = false }: IconButtonProps) {
  return (
    <m.button
      {...press}
      type="button"
      className={main ? 'round main' : 'round'}
      onClick={onClick}
      disabled={busy}
      aria-pressed={pressed}
    >
      <span className="disc">
        <Symbol size={22} aria-hidden />
      </span>
      {label}
    </m.button>
  );
}

interface ChoiceProps<T> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** Auswahl aus wenigen Möglichkeiten, alle sichtbar. */
export function Choice<T extends string | number>({ label, value, options, onChange }: ChoiceProps<T>) {
  return (
    <fieldset className="options">
      <legend>{label}</legend>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}

interface ConfirmProps {
  title: string;
  text: string;
  action: string;
  onConfirm: () => void;
  onClose: () => void;
}

export function Confirm({ title, text, action, onConfirm, onClose }: ConfirmProps) {
  return (
    <Sheet title={title} onClose={onClose}>
      <p>{text}</p>
      <Button
        onClick={() => {
          onConfirm();
          onClose();
        }}
      >
        {action}
      </Button>
    </Sheet>
  );
}

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Natives dialog-Element: Fokus bleibt darin, Escape schließt. */
export function Sheet({ title, onClose, children }: SheetProps) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <m.dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      initial={{ y: 24 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onPointerDown={(event) => {
        if (event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        const inside =
          event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
        if (!inside) onClose();
      }}
    >
      <header>
        <h2>{title}</h2>
        <Quiet icon={X} label={t('close')} onClick={onClose} />
      </header>
      <div className="stack">{children}</div>
    </m.dialog>
  );
}
