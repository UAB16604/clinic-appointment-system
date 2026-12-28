import { useState, type FormEvent } from 'react';
import { api, type Doctor, type Summary } from '../api.ts';
import { Alert, Field, PageTitle } from '../components/ui.tsx';
import { longDay, weekdayName } from '../dates.ts';
import { useAction, useLoad } from '../hooks.ts';

export function Overview() {
  const { data, error } = useLoad<Summary>('/admin/summary');
  if (!data) return error ? <Alert>{error}</Alert> : <p className="loading">Loading…</p>;
  const { totals, week } = data;
  const most = Math.max(1, ...week.map((row) => row.visits));
  const numbers = [
    ['Visits today', totals.today],
    ['Upcoming', totals.upcoming],
    ['Completed', totals.completed],
    ['Cancelled', totals.cancelled],
    ['Active doctors', totals.doctors],
    ['Patients', totals.patients],
  ] as const;
  return (
    <>
      <PageTitle title="Overview" />
      <dl className="numbers">
        {numbers.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <h2>Visits in the next 7 days</h2>
      <ul className="chart">
        {week.map((row) => (
          <li key={row.day} aria-label={`${longDay(row.day)}: ${row.visits}`}>
            <span>{row.visits}</span>
            <progress max={most} value={row.visits} aria-hidden="true" />
            <small>{weekdayName(row.day)}</small>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Doctors() {
  const { data, error, reload } = useLoad<Doctor[]>('/admin/doctors');
  const [adding, setAdding] = useState(false);
  const action = useAction();

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(event.currentTarget));
    if (await action.run(() => api('POST', '/admin/doctors', input))) {
      setAdding(false);
      reload();
    }
  }
  async function toggle(doctor: Doctor) {
    if (await action.run(() => api('PATCH', `/admin/doctors/${doctor.id}`, { active: !doctor.active }))) reload();
  }

  return (
    <>
      <PageTitle title="Doctors">
        {!adding && (
          <button type="button" onClick={() => setAdding(true)}>
            Add doctor
          </button>
        )}
      </PageTitle>
      <Alert>{error ?? action.error}</Alert>
      {adding && (
        <form className="panel grid" onSubmit={add}>
          <Field label="Full name" name="name" maxLength={80} />
          <Field label="Specialty" name="specialty" maxLength={60} />
          <Field label="Email" name="email" type="email" />
          <Field label="Room" name="room" maxLength={20} />
          <Field label="First password" name="password" type="password" autoComplete="new-password" minLength={10} hint="At least 10 characters" />
          <div className="form-actions">
            <button type="submit" disabled={action.busy}>
              Save doctor
            </button>
            <button type="button" className="quiet" onClick={() => setAdding(false)}>
              Close
            </button>
          </div>
        </form>
      )}
      <div className="table">
        <table>
          <thead>
            <tr>
              <th>Doctor</th>
              <th>Specialty</th>
              <th>Room</th>
              <th>Status</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data?.map((doctor) => (
              <tr key={doctor.id}>
                <td>
                  <strong>{doctor.name}</strong>
                  <small>{doctor.email}</small>
                </td>
                <td>{doctor.specialty}</td>
                <td>{doctor.room}</td>
                <td>
                  <span className={`badge ${doctor.active ? 'completed' : 'cancelled'}`}>{doctor.active ? 'Active' : 'Inactive'}</span>
                </td>
                <td>
                  <button type="button" className="secondary" disabled={action.busy} aria-label={`${doctor.active ? 'Deactivate' : 'Activate'} ${doctor.name}`} onClick={() => toggle(doctor)}>
                    {doctor.active ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
