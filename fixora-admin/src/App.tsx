import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { DEMO, logOut, token, useLoad } from './api';
import { Activity } from './pages/Activity';
import { Bookings } from './pages/Bookings';
import { Customers } from './pages/Customers';
import { Dashboard } from './pages/Dashboard';
import { Login } from './pages/Login';
import { Services } from './pages/Services';
import { SupportPage } from './pages/Support';
import { Workers } from './pages/Workers';
import type { Now } from './types';
import { Icon, Toast, type IconName } from './ui';

export function App() {
  const loggedIn = !!token.use();
  return (
    <>
      {DEMO && <div className="demo">Sample data: everything here is made up. Nothing you do changes your real app.</div>}
      {loggedIn ? (
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="bookings/:code?" element={<Bookings />} />
            <Route path="customers/:id?" element={<Customers />} />
            <Route path="workers/:id?" element={<Workers />} />
            <Route path="services/category/:slug" element={<Services />} />
            <Route path="services/:id?" element={<Services />} />
            <Route path="support" element={<SupportPage />} />
            <Route path="activity" element={<Activity />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      ) : (
        <Login />
      )}
      <Toast />
    </>
  );
}

const PAGES: { to: string; label: string; icon: IconName; waiting?: (n: Now) => number }[] = [
  { to: '/', label: 'Dashboard', icon: 'dashboard' },
  { to: '/bookings', label: 'Bookings', icon: 'bookings', waiting: (n) => n.attention.noWorker },
  { to: '/customers', label: 'Customers', icon: 'customers' },
  { to: '/workers', label: 'Workers', icon: 'workers', waiting: (n) => n.attention.workersWaiting },
  { to: '/services', label: 'Services', icon: 'services' },
  { to: '/support', label: 'Support', icon: 'support', waiting: (n) => n.attention.messages + n.attention.helpersWaiting + n.attention.refunds },
  { to: '/activity', label: 'Activity', icon: 'activity' },
];

function Layout() {
  const now = useLoad<Now>('/now', 60);
  const { pathname } = useLocation();
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  const page = PAGES.find((p) => p.to !== '/' && pathname.startsWith(p.to)) ?? PAGES[0];
  useEffect(() => {
    document.title = `${page.label} · Fixora Admin`;
  }, [page]);
  useEffect(() => void window.scrollTo(0, 0), [page]);

  function flip() {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('fixora-admin-theme', next);
    setTheme(next);
  }

  return (
    <div className="layout">
      <aside>
        <div className="brand"><img src="/favicon.svg" alt="" width="32" height="32" /><b>Fixora</b><span>Admin</span></div>
        <nav aria-label="Pages">
          {PAGES.map((p) => {
            const n = now.data && p.waiting ? p.waiting(now.data) : 0;
            return (
              <NavLink key={p.to} to={p.to} end={p.to === '/'}>
                <Icon name={p.icon} /><span>{p.label}</span>{n > 0 && <em aria-label={`${n} waiting`}>{n > 99 ? '99+' : n}</em>}
              </NavLink>
            );
          })}
        </nav>
        <div className="aside-end">
          <button onClick={flip}><Icon name={theme === 'dark' ? 'sun' : 'moon'} /><span>{theme === 'dark' ? 'Light' : 'Dark'} theme</span></button>
          <button onClick={() => logOut()}><Icon name="logout" /><span>Log out</span></button>
        </div>
      </aside>
      <main><Outlet context={now} /></main>
    </div>
  );
}
