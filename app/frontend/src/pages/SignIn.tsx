import { useState, type FormEvent } from 'react';
import { api, type User } from '../api.ts';
import { Alert, Field } from '../components/ui.tsx';
import { useAction } from '../hooks.ts';
import icon from '../icon.svg';
import { useSession } from '../session.tsx';

export function SignIn() {
  const { setUser } = useSession();
  const [isNew, setIsNew] = useState(false);
  const { busy, error, run } = useAction();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(event.currentTarget));
    await run(async () => {
      const { user } = await api<{ user: User }>('POST', isNew ? '/auth/register' : '/auth/login', input);
      setUser(user);
    });
  }

  return (
    <main className="sign-in">
      <section className="intro">
        <img src={icon} alt="" width="48" height="48" />
        <h1>Clinic Appointments</h1>
        <p>See when your doctor is free, book a time, and keep all your visits in one place.</p>
      </section>
      <section className="panel">
        <h2>{isNew ? 'Create a patient account' : 'Sign in'}</h2>
        <form onSubmit={submit} key={String(isNew)}>
          {isNew && <Field label="Full name" name="name" autoComplete="name" maxLength={80} />}
          <Field label="Email" name="email" type="email" autoComplete="email" />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete={isNew ? 'new-password' : 'current-password'}
            minLength={isNew ? 10 : undefined}
            hint={isNew ? 'At least 10 characters' : undefined}
          />
          <Alert>{error}</Alert>
          <button type="submit" disabled={busy}>
            {isNew ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <p className="switch">
          {isNew ? 'Already registered?' : 'New patient?'}{' '}
          <button type="button" className="link" onClick={() => setIsNew(!isNew)}>
            {isNew ? 'Sign in instead' : 'Create an account'}
          </button>
        </p>
      </section>
    </main>
  );
}
