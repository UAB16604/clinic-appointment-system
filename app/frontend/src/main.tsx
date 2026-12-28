import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { Layout, MENU } from './components/Layout.tsx';
import { Doctors, Overview } from './pages/Admin.tsx';
import { Appointments } from './pages/Appointments.tsx';
import { Book } from './pages/Book.tsx';
import { SignIn } from './pages/SignIn.tsx';
import { WorkingHours } from './pages/WorkingHours.tsx';
import { SessionProvider, useSession } from './session.tsx';
import './style.css';

// The API checks every role again. This only decides which pages to show.
function App() {
  const { user } = useSession();
  if (!user) return <SignIn />;
  return (
    <Routes>
      <Route element={<Layout />}>
        {user.role === 'patient' && (
          <>
            <Route path="/book" element={<Book />} />
            <Route path="/appointments" element={<Appointments role="patient" />} />
          </>
        )}
        {user.role === 'doctor' && (
          <>
            <Route path="/schedule" element={<Appointments role="doctor" />} />
            <Route path="/hours" element={<WorkingHours />} />
          </>
        )}
        {user.role === 'admin' && (
          <>
            <Route path="/overview" element={<Overview />} />
            <Route path="/doctors" element={<Doctors />} />
            <Route path="/all-appointments" element={<Appointments role="admin" />} />
          </>
        )}
        <Route path="*" element={<Navigate to={MENU[user.role][0]!.to} replace />} />
      </Route>
    </Routes>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <App />
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>,
);
