import { useState, type FormEvent } from 'react';
import { DEMO, logIn, loginNote, request } from '../api';

type Sent = { message: string; dev_code: string | null };

export function Login() {
  const note = loginNote.use();
  const [phone, setPhone] = useState(DEMO ? '6000000001' : '');
  const [sent, setSent] = useState<Sent | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const number = `+91${phone.replace(/\D/g, '').slice(-10)}`;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (!sent) {
        const answer = await request<Sent>('/auth/request-otp', { body: { phone: number }, as: null });
        setSent(answer);
        setCode(answer.dev_code ?? '');
      } else {
        const { access_token } = await request<{ access_token: string }>('/auth/verify-otp', { body: { phone: number, code }, as: null });
        await request('/admin/api/me', { as: access_token }); // refused unless they're an admin
        logIn(access_token);
      }
    } catch (e) {
      const text = (e as Error).message;
      setError(text === "This number isn't an admin" ? `${number} can’t use this website. Staff: ask the owner to add you on the Staff page. Owner: add your number to ADMIN_PHONES in fixora-backend/.env and restart the backend.` : text);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <div className="login-side">
        <img src="/favicon.svg" alt="" width="52" height="52" />
        <h1>Your whole business, on one screen.</h1>
        <p>Income, bookings, customers and workers of Fixora.</p>
      </div>
      <form onSubmit={submit}>
        <h2>Log in</h2>
        {note && !error && <p className="note">{note}</p>}
        {!sent ? (
          <>
            <label htmlFor="phone">Mobile number</label>
            <div className="phone"><span>+91</span><input id="phone" inputMode="numeric" autoComplete="tel-national" autoFocus required value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
            <button className="btn main" disabled={busy || phone.replace(/\D/g, '').length < 10}>{busy ? 'Sending…' : 'Send code'}</button>
          </>
        ) : (
          <>
            <label htmlFor="code">6-digit code sent to {number}</label>
            <input id="code" className="code" inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            {sent.dev_code && <p className="hint">Test mode: the code is filled in for you.</p>}
            <button className="btn main" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Log in'}</button>
            <button type="button" className="link" onClick={() => (setSent(null), setError(''))}>Use another number</button>
          </>
        )}
        {DEMO && !sent && <p className="hint">To see what staff see, use 6000000002 (answers customers) or 6000000003 (does the accounts).</p>}
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    </div>
  );
}
