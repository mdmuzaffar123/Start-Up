import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { MeContext, type Area } from './access';
import { DEMO, logOut, token, useLoad } from './api';
import { Activity } from './pages/Activity';
import { AppHome } from './pages/AppHome';
import { Bookings } from './pages/Bookings';
import { Customers } from './pages/Customers';
import { Dashboard } from './pages/Dashboard';
import { Login } from './pages/Login';
import { Offers } from './pages/Offers';
import { Reports } from './pages/Reports';
import { Services } from './pages/Services';
import { Settings } from './pages/Settings';
import { StaffPage } from './pages/Staff';
import { SupportPage } from './pages/Support';
import { Workers } from './pages/Workers';
import { phone } from './format';
import type { Me, Now } from './types';
import { Failed, Icon, Loading, Toast, type IconName } from './ui';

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
            <Route path="offers/:code?" element={<Offers />} />
            <Route path="home/:id?" element={<AppHome />} />
            <Route path="support" element={<SupportPage />} />
            <Route path="reports/:name?" element={<Reports />} />
            <Route path="staff/:id?" element={<StaffPage />} />
            <Route path="settings" element={<Settings />} />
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

const FIRST = 4; // on a phone; the others are under More
const PAGES: { to: string; label: string; icon: IconName; area?: Area; waiting?: (n: Now) => number }[] = [
  { to: '/', label: 'Dashboard', icon: 'dashboard' },
  { to: '/bookings', label: 'Bookings', icon: 'bookings', area: 'bookings', waiting: (n) => n.attention.noWorker },
  { to: '/customers', label: 'Customers', icon: 'customers', area: 'customers' },
  { to: '/workers', label: 'Workers', icon: 'workers', area: 'workers', waiting: (n) => n.attention.workersWaiting },
  { to: '/reports', label: 'Reports', icon: 'reports', area: 'money' },
  { to: '/services', label: 'Services', icon: 'services', area: 'app' },
  { to: '/offers', label: 'Offers', icon: 'offers', area: 'app' },
  { to: '/home', label: 'App home', icon: 'home', area: 'app' },
  { to: '/support', label: 'Support', icon: 'support', area: 'support', waiting: (n) => n.attention.messages + n.attention.helpersWaiting + n.attention.refunds },
  { to: '/staff', label: 'Staff', icon: 'staff', area: 'owner' },
  { to: '/settings', label: 'Settings', icon: 'settings', area: 'owner' },
  { to: '/activity', label: 'Activity', icon: 'activity', area: 'owner' },
];

function Layout() {
  const { data: me, error, retry } = useLoad<Me>('/me', 60);
  if (!me) return error ? <Failed error={error} retry={retry} /> : <Loading />;
  return <MeContext value={me}><Site me={me} /></MeContext>;
}

function Site({ me }: { me: Me }) {
  const mine = PAGES.filter((p) => !p.area || me.areas.includes(p.area));
  const first = mine.length <= FIRST + 1 ? mine.length : FIRST;
  const now = useLoad<Now>('/now', 60);
  const { pathname } = useLocation();
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  const page = PAGES.find((p) => p.to !== '/' && pathname.startsWith(p.to)) ?? PAGES[0];
  useEffect(() => {
    document.title = `${page.label} · Fixora Admin`;
  }, [page]);
  useEffect(() => void window.scrollTo(0, 0), [page]);
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [pathname]);

  const waiting = (p: (typeof PAGES)[number]) => (now.data && p.waiting ? p.waiting(now.data) : 0);
  const count = (n: number) => n > 0 && <em aria-label={`${n} waiting`}>{n > 99 ? '99+' : n}</em>;
  const link = (p: (typeof PAGES)[number]) => (
    <NavLink key={p.to} to={p.to} end={p.to === '/'}><Icon name={p.icon} /><span>{p.label}</span>{count(waiting(p))}</NavLink>
  );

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
          {mine.slice(0, first).map(link)}
          <div className="rest" data-open={more} onKeyDown={(e) => e.key === 'Escape' && setMore(false)}>{mine.slice(first).map(link)}</div>
          {first < mine.length && <button className={`more${mine.indexOf(page) >= first ? ' active' : ''}`} aria-expanded={more} onClick={() => setMore(!more)}>
            <Icon name="more" /><span>More</span>{count(mine.slice(first).reduce((n, p) => n + waiting(p), 0))}
          </button>}
        </nav>
        <div className="aside-end">
          {!me.areas.includes('owner') && <p>{me.name}<small>{phone(me.phone)}</small></p>}
          <button onClick={flip}><Icon name={theme === 'dark' ? 'sun' : 'moon'} /><span>{theme === 'dark' ? 'Light' : 'Dark'} theme</span></button>
          <button onClick={() => logOut()}><Icon name="logout" /><span>Log out</span></button>
        </div>
      </aside>
      <main>
        {mine.includes(page) ? <Outlet context={now} /> : (
          <div className="card state"><p>Your login doesn’t include {page.label}. Ask the owner if you need it.</p></div>
        )}
      </main>
    </div>
  );
}
