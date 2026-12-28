import { useEffect, useState } from 'react';
import { api, type Hours } from '../api.ts';
import { Alert, PageTitle } from '../components/ui.tsx';
import { useAction, useLoad } from '../hooks.ts';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

export function WorkingHours() {
  const loaded = useLoad<Hours[]>('/working-hours');
  const [hours, setHours] = useState<Hours[]>([]);
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  useEffect(() => setHours(loaded.data ?? []), [loaded.data]);

  function change(next: Hours[]) {
    setHours(next);
    setSaved(false);
  }
  const update = (weekday: number, part: Partial<Hours>) => change(hours.map((row) => (row.weekday === weekday ? { ...row, ...part } : row)));

  return (
    <>
      <PageTitle title="Working hours" />
      <p className="lead">Patients can book 30-minute visits in these hours. Visits that are already booked stay.</p>
      <Alert>{loaded.error}</Alert>
      <div className="panel hours">
        {WEEKDAYS.map((name, index) => {
          const weekday = index + 1;
          const row = hours.find((item) => item.weekday === weekday);
          return (
            <div className="hours-row" key={name}>
              <label>
                <input
                  type="checkbox"
                  checked={Boolean(row)}
                  onChange={() => change(row ? hours.filter((item) => item !== row) : [...hours, { weekday, start: '09:00', end: '13:00' }])}
                />
                {name}
              </label>
              {row ? (
                <span>
                  <select aria-label={`${name} from`} value={row.start} onChange={(event) => update(weekday, { start: event.target.value })}>
                    {TIMES.map((time) => <option key={time}>{time}</option>)}
                  </select>
                  {' to '}
                  <select aria-label={`${name} until`} value={row.end} onChange={(event) => update(weekday, { end: event.target.value })}>
                    {TIMES.map((time) => <option key={time}>{time}</option>)}
                  </select>
                </span>
              ) : (
                <span className="muted">Not working</span>
              )}
            </div>
          );
        })}
        <Alert>{error}</Alert>
        <Alert kind="success">{saved && 'Working hours saved.'}</Alert>
        <button type="button" disabled={busy || !loaded.data} onClick={async () => setSaved(await run(() => api('PUT', '/working-hours', hours)))}>
          Save hours
        </button>
      </div>
    </>
  );
}
