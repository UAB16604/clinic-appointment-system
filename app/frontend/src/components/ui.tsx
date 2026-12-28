import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import type { Status } from '../api.ts';

export function Field({ label, hint, ...input }: Readonly<{ label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>>) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} required aria-describedby={hint ? `${id}-hint` : undefined} {...input} />
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}

export function Alert({ children, kind = 'error' }: Readonly<{ children?: ReactNode; kind?: 'error' | 'success' }>) {
  if (!children) return null;
  return (
    <p className={`alert ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      {children}
    </p>
  );
}

const LABELS: Record<Status, string> = { booked: 'Booked', completed: 'Completed', cancelled: 'Cancelled' };
export function Badge({ status }: Readonly<{ status: Status }>) {
  return <span className={`badge ${status}`}>{LABELS[status]}</span>;
}

export function PageTitle({ title, children }: Readonly<{ title: string; children?: ReactNode }>) {
  return (
    <div className="page-title">
      <h1>{title}</h1>
      {children}
    </div>
  );
}

export function Empty({ children }: Readonly<{ children: ReactNode }>) {
  return <p className="empty">{children}</p>;
}
