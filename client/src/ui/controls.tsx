import { AdminName } from './PersonName.tsx';
import { X, type Icon } from '@phosphor-icons/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { calm } from '../theme.ts';
import { useI18n } from '../i18n/index.ts';
import { Option, Press } from './Press.tsx';

interface ButtonProps {
  children: ReactNode;
  onClick?: () => void;
  main?: boolean;
  busy?: boolean;
  submit?: boolean;
}

export function Button({ children, onClick, main = false, busy = false, submit = false }: ButtonProps) {
  return (
    <Press
      kind="main"
      type={submit ? 'submit' : 'button'}
      className={main ? 'button main' : 'button'}
      onClick={onClick}
      disabled={busy}
      aria-busy={busy}
    >
      {children}
    </Press>
  );
}

interface IconButtonProps {
  icon: Icon;
  label: string;
  onClick: () => void;
  main?: boolean;
  pressed?: boolean;
  busy?: boolean;
  /** Gerade nicht möglich. Der Knopf bleibt blass an seinem Platz. */
  off?: boolean;
}

/** Nebenaktion im Text, zum Beispiel "Zurück". */
export function Quiet({ icon: Symbol, label, onClick }: IconButtonProps) {
  return (
    <Press kind="side" className="quiet" onClick={onClick}>
      <Symbol size={22} aria-hidden />
      {label}
    </Press>
  );
}

/** Nebenaktion als Kreis in der Aktionsleiste. */
export function Round({ icon: Symbol, label, onClick, main = false, pressed, busy = false, off = false }: IconButtonProps) {
  return (
    <Press
      kind="round"
      className={`round${main ? ' main' : ''}${off ? ' off' : ''}`}
      onClick={onClick}
      disabled={busy || off}
      aria-pressed={pressed}
    >
      <span className="disc">
        <Symbol size={22} aria-hidden />
      </span>
      {label}
    </Press>
  );
}

interface ChoiceProps<T> {
  label: string;
  value: T;
  options: { value: T; label: string; lang?: string }[];
  onChange: (value: T) => void;
  /** Gerade nicht wählbar. */
  off?: boolean;
}

/** Auswahl aus wenigen Möglichkeiten, alle sichtbar. */
export function Choice<T extends string | number>({ label, value, options, onChange, off = false }: ChoiceProps<T>) {
  return (
    <fieldset className="options" disabled={off}>
      <legend>{label}</legend>
      {options.map((option) => (
        <Option key={option.value} lang={option.lang} on={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}
        </Option>
      ))}
    </fieldset>
  );
}

interface ToggleProps {
  label: string;
  text: string;
  on: boolean;
  onChange: (on: boolean) => void;
}

/** Schalter mit einem Satz Erklärung. */
export function Toggle({ label, text, on, onChange }: ToggleProps) {
  const { t } = useI18n();
  return (
    <Press kind="side" className="toggle" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <strong>{label}</strong>
      <span className="small muted">{text}</span>
      <span className="state">{t(on ? 'on' : 'off')}</span>
    </Press>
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
  /** Am PC breiter, für lange Auswahlen. */
  wide?: boolean;
  /** Die Verwaltung trägt dasselbe Zeichen wie der Name eines Admins. */
  admin?: boolean;
}

/** Natives dialog-Element: Fokus bleibt darin, Escape schließt. */
export function Sheet({ title, onClose, children, wide = false, admin = false }: SheetProps) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  /** Das Blatt gleitet erst weg, dann ist es zu. */
  const leave = () => {
    if (calm()) return onClose();
    if (!ref.current || 'leaving' in ref.current.dataset) return;
    ref.current.dataset.leaving = '';
    setTimeout(onClose, 130);
  };

  return (
    <dialog
      ref={ref}
      className={wide ? 'sheet wide' : 'sheet'}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        leave();
      }}
      onPointerDown={(event) => {
        if (event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        const inside =
          event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
        if (!inside) leave();
      }}
    >
      <header>
        <h2>{admin ? <AdminName>{title}</AdminName> : title}</h2>
        <Quiet icon={X} label={t('close')} onClick={leave} />
      </header>
      <div className="stack">{children}</div>
    </dialog>
  );
}
