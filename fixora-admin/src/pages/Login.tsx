import { useState, type FormEvent } from 'react';
import { DEMO, NOT_ADMIN, logIn, loginNote, request } from '../api';

type Sent = { message: string; dev_code: string | null };

export function Login() {
  const note = loginNote.use();
  const [typed, setTyped] = useState(DEMO ? '6000000001' : '');
  const [sent, setSent] = useState<Sent | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const byEmail = /[a-z@]/i.test(typed);
  const digits = typed.replace(/\D/g, '');
  const who = byEmail ? { email: typed.trim().toLowerCase() } : { phone: `+91${digits.slice(-10)}` };
  const shown = who.email ?? who.phone;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (!sent) {
        const answer = await request<Sent>('/auth/request-otp', { body: who, as: null });
        setSent(answer);
        setCode(answer.dev_code ?? '');
      } else {
        const { access_token } = await request<{ access_token: string }>('/auth/verify-otp', { body: { ...who, code }, as: null });
        await request('/admin/api/me', { as: access_token }); // refused unless they're an admin
        logIn(access_token);
      }
    } catch (e) {
      const text = (e as Error).message;
      setError(text === NOT_ADMIN ? `${shown} can’t use this website. Staff: ask the owner to add you on the Staff page. Owner: add yourself to ADMIN_PHONES or ADMIN_EMAILS in the backend’s settings and restart it.` : text);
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
            <label htmlFor="who">Mobile number or email</label>
            <div className="phone">{!byEmail && <span>+91</span>}<input id="who" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus required value={typed} onChange={(e) => setTyped(e.target.value)} /></div>
            <button className="btn main" disabled={busy || (byEmail ? !/^\S+@\S+\.\S+$/.test(typed.trim()) : digits.length < 10)}>{busy ? 'Sending…' : 'Send code'}</button>
          </>
        ) : (
          <>
            <label htmlFor="code">6-digit code sent to {shown}</label>
            <input id="code" className="code" inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            {sent.dev_code && <p className="hint">Test mode: the code is filled in for you.</p>}
            <button className="btn main" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Log in'}</button>
            <button type="button" className="link" onClick={() => (setSent(null), setError(''))}>Use another number or email</button>
          </>
        )}
        {DEMO && !sent && <p className="hint">To see what staff see, use 6000000002 (answers customers) or 6000000003 (does the accounts).</p>}
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    </div>
  );
}
