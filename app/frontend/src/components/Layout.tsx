import { NavLink, Outlet, useNavigate } from 'react-router';
import { api, type Role } from '../api.ts';
import { useSession } from '../session.tsx';
import icon from '../icon.svg';

export const MENU: Record<Role, { to: string; label: string }[]> = {
  patient: [
    { to: '/book', label: 'Book a visit' },
    { to: '/appointments', label: 'My appointments' },
  ],
  doctor: [
    { to: '/schedule', label: 'My schedule' },
    { to: '/hours', label: 'Working hours' },
  ],
  admin: [
    { to: '/overview', label: 'Overview' },
    { to: '/doctors', label: 'Doctors' },
    { to: '/all-appointments', label: 'Appointments' },
  ],
};

export function Layout() {
  const { user, setUser } = useSession();
  const navigate = useNavigate();
  if (!user) return null;

  async function signOut() {
    await api('POST', '/auth/logout').catch(() => undefined);
    setUser(null);
    await navigate('/');
  }

  return (
    <>
      <header className="top">
        <div className="wrap">
          <span className="brand">
            <img src={icon} alt="" width="28" height="28" /> Clinic Appointments
          </span>
          <nav aria-label="Main">
            {MENU[user.role].map((item) => (
              <NavLink key={item.to} to={item.to}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="account">
            <span>
              {user.name} <small>{user.role}</small>
            </span>
            <button type="button" className="quiet" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <Outlet />
      </main>
    </>
  );
}
