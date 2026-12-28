import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { api, type Doctor, type Slot } from '../api.ts';
import { Alert, Empty, Field, PageTitle } from '../components/ui.tsx';
import { addDays, dayOfMonth, longDay, today, weekdayName } from '../dates.ts';
import { useAction, useLoad } from '../hooks.ts';

const DAYS_SHOWN = 14;

export function Book() {
  const doctors = useLoad<Doctor[]>('/doctors');
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [day, setDay] = useState(addDays(today(), 1));
  const [time, setTime] = useState('');
  const [booked, setBooked] = useState('');
  const slots = useLoad<Slot[]>(doctor && `/doctors/${doctor.id}/slots?day=${day}`);
  const { busy, error, run } = useAction();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!doctor) return;
    const reason = new FormData(event.currentTarget).get('reason');
    const done = await run(() => api('POST', '/appointments', { doctorId: doctor.id, day, time, reason }));
    if (done) setBooked(`Booked with ${doctor.name} on ${longDay(day)} at ${time}, room ${doctor.room}.`);
    setTime('');
    slots.reload();
  }
  function choose(change: () => void) {
    setTime('');
    setBooked('');
    change();
  }

  return (
    <>
      <PageTitle title="Book a visit" />
      <Alert>{doctors.error}</Alert>
      <h2>1. Choose a doctor</h2>
      <div className="doctors">
        {doctors.data?.map((item) => (
          <button type="button" className="choice" key={item.id} aria-pressed={item.id === doctor?.id} onClick={() => choose(() => setDoctor(item))}>
            <strong>{item.name}</strong>
            <span>{item.specialty}</span>
            <small>Room {item.room}</small>
          </button>
        ))}
      </div>

      {doctor && (
        <>
          <h2>2. Choose a day and time</h2>
          <div className="days">
            {Array.from({ length: DAYS_SHOWN }, (_, i) => addDays(today(), i)).map((item) => (
              <button type="button" className="choice" key={item} aria-pressed={item === day} aria-label={longDay(item)} onClick={() => choose(() => setDay(item))}>
                <small>{weekdayName(item)}</small>
                <strong>{dayOfMonth(item)}</strong>
              </button>
            ))}
          </div>
          <Alert>{slots.error}</Alert>
          {slots.data?.length === 0 && <Empty>{doctor.name} does not work on this day. Try another day.</Empty>}
          <div className="slots">
            {slots.data?.map((slot) => (
              <button type="button" className="choice" key={slot.time} disabled={!slot.free} aria-pressed={slot.time === time} onClick={() => choose(() => setTime(slot.time))}>
                {slot.time}
              </button>
            ))}
          </div>
        </>
      )}

      <Alert>{error}</Alert>
      <Alert kind="success">
        {booked && (
          <>
            {booked} <Link to="/appointments">See my appointments</Link>
          </>
        )}
      </Alert>

      {doctor && time && (
        <>
          <h2>3. Confirm</h2>
          <form className="panel confirm" onSubmit={submit}>
            <p>
              <strong>{doctor.name}</strong>, {longDay(day)} at {time}
            </p>
            <Field label="Reason for the visit" name="reason" maxLength={300} placeholder="For example: headache for three days" />
            <button type="submit" disabled={busy}>
              Confirm booking
            </button>
          </form>
        </>
      )}
    </>
  );
}
