import { useState } from 'react';
import { api, type Appointment, type Role, type Status } from '../api.ts';
import { Alert, Badge, Empty, PageTitle } from '../components/ui.tsx';
import { shortDay, today } from '../dates.ts';
import { useAction, useLoad } from '../hooks.ts';

const TITLES: Record<Role, string> = { patient: 'My appointments', doctor: 'My schedule', admin: 'Appointments' };
const TABS: { value: Status; label: string }[] = [
  { value: 'booked', label: 'Booked' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

function Visit({ visit, role, onChange }: Readonly<{ visit: Appointment; role: Role; onChange: () => void }>) {
  const [open, setOpen] = useState<Status | null>(null);
  const [notes, setNotes] = useState('');
  const { busy, error, run } = useAction();
  const who = role === 'patient' ? visit.doctor : visit.patient;
  const canCancel = visit.status === 'booked' && (role !== 'patient' || visit.upcoming);
  const canComplete = visit.status === 'booked' && role === 'doctor' && visit.day <= today();

  async function save() {
    if (await run(() => api('PATCH', `/appointments/${visit.id}`, { status: open, notes }))) onChange();
  }

  return (
    <li className="visit">
      <div className="when">
        <strong>{visit.time}</strong>
        <span>{shortDay(visit.day)}</span>
      </div>
      <div className="what">
        <strong>{who}</strong>
        <span>{role === 'doctor' ? visit.reason : `${role === 'admin' ? `${visit.doctor}, ` : ''}${visit.specialty}, room ${visit.room}`}</span>
        {role !== 'doctor' && <small>{visit.reason}</small>}
        {visit.notes && <small>Doctor's notes: {visit.notes}</small>}
      </div>
      <Badge status={visit.status} />
      <div className="actions">
        {canComplete && !open && (
          <button type="button" className="secondary" onClick={() => setOpen('completed')}>
            Complete
          </button>
        )}
        {canCancel && !open && (
          <button type="button" className="danger" aria-label={`Cancel ${who}, ${shortDay(visit.day)} ${visit.time}`} onClick={() => setOpen('cancelled')}>
            Cancel
          </button>
        )}
      </div>
      {open && (
        <div className="decide">
          {open === 'completed' ? (
            <label>
              Notes for the patient
              <textarea value={notes} maxLength={1000} rows={2} onChange={(event) => setNotes(event.target.value)} />
            </label>
          ) : (
            <p>Cancel this appointment? The time becomes free for others.</p>
          )}
          <button type="button" className={open === 'cancelled' ? 'danger' : ''} disabled={busy} onClick={save}>
            {open === 'completed' ? 'Save visit' : 'Yes, cancel it'}
          </button>
          <button type="button" className="quiet" onClick={() => setOpen(null)}>
            Go back
          </button>
          <Alert>{error}</Alert>
        </div>
      )}
    </li>
  );
}

export function Appointments({ role }: Readonly<{ role: Role }>) {
  const [status, setStatus] = useState<Status>('booked');
  const { data, error, reload } = useLoad<Appointment[]>(`/appointments?status=${status}`);
  return (
    <>
      <PageTitle title={TITLES[role]} />
      <div className="tabs">
        {TABS.map((tab) => (
          <button type="button" key={tab.value} aria-pressed={tab.value === status} onClick={() => setStatus(tab.value)}>
            {tab.label}
          </button>
        ))}
      </div>
      <Alert>{error}</Alert>
      {data?.length === 0 && <Empty>No {status} appointments.</Empty>}
      <ul className="visits">
        {data?.map((visit) => (
          <Visit key={visit.id} visit={visit} role={role} onChange={reload} />
        ))}
      </ul>
    </>
  );
}
