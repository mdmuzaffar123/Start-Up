import type { ReactNode } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { useLoad } from '../api';
import { bucketName, BusyTimes, ChartCard, Hundred, MoneyChart, MoneyTable, RankBars, VisitorsChart, VisitorsTable } from '../charts';
import { clock, dateDay, inr, num, plural, todayIst } from '../format';
import { beforeName, monthRange, PRESETS, rangeName, readRange, shift, type Range } from '../period';
import type { Attention, Bucket, DashboardData, Now, Totals } from '../types';
import { BOOKING, Failed, Icon, Loading } from '../ui';

export function Dashboard() {
  const now = useOutletContext<ReturnType<typeof useLoad<Now>>>();
  const today = todayIst();
  const [search, setSearch] = useSearchParams();
  const range = readRange(search, today);
  const { data, error, loading, retry } = useLoad<DashboardData>(`/dashboard?start=${range.start}&end=${range.end}`, 120);
  const go = (r: Range | null) => r && setSearch({ from: r.start, to: r.end });
  const next = shift(range, 1, today);

  return (
    <>
      <div className="page-head">
        <h1>Dashboard</h1>
        {now.data && <p>{plural(now.data.customers, 'customer')} · {num(now.data.workersOnline)} of {plural(now.data.workers, 'worker')} online now</p>}
      </div>
      {now.data && <Needs a={now.data.attention} />}

      <div className="filters">
        <div className="tabs" role="group" aria-label="Period">
          {PRESETS.map((p) => <button key={p.id} aria-pressed={range.preset === p.id} onClick={() => setSearch(p.id === '30' ? {} : { p: p.id })}>{p.label}</button>)}
        </div>
        <div className="dates">
          <button className="icon" onClick={() => go(shift(range, -1, today))} aria-label="Earlier"><Icon name="left" /></button>
          <input type="date" aria-label="From" value={range.start} min="2024-01-01" max={range.end} onChange={(e) => e.target.value && e.target.value <= range.end && go({ start: e.target.value, end: range.end })} />
          <span>to</span>
          <input type="date" aria-label="To" value={range.end} min={range.start} max={today} onChange={(e) => e.target.value >= range.start && e.target.value <= today && go({ start: range.start, end: e.target.value })} />
          <button className="icon" disabled={!next} onClick={() => go(next)} aria-label="Later"><Icon name="right" /></button>
        </div>
      </div>

      {error && !loading && <Failed error={error} retry={retry} />}
      {!data && loading && <Loading />}
      {data && (
        <div className={`stack${loading ? ' stale' : ''}`}>
          <Period data={data} range={range} today={today} open={(b) => go(data.by === 'month' ? monthRange(`${b.key}-01`, today) : { start: b.key, end: b.key })} />
        </div>
      )}

      {now.error && !now.data && <Failed error={now.error} retry={now.retry} />}
      {now.data && (
        <div className="stack">
          <TodayBoard now={now.data} />
          <section className="card">
            <header className="card-head"><div><h2>Busiest times</h2><p>Visits in the last 90 days. Have more workers ready at the busy times.</p></div></header>
            {now.data.busy.length ? <BusyTimes cells={now.data.busy} /> : <div className="state">This fills in as visits happen.</div>}
          </section>
        </div>
      )}
    </>
  );
}

function Needs({ a }: { a: Attention }) {
  const all: [number, string, string][] = [
    [a.noWorker, `${a.noWorker === 1 ? 'booking needs' : 'bookings need'} a worker`, '/bookings?show=no_worker'],
    [a.workersWaiting, `${a.workersWaiting === 1 ? 'worker' : 'workers'} waiting for approval`, '/workers?show=pending'],
    [a.helpersWaiting, `${a.helpersWaiting === 1 ? 'helper' : 'helpers'} to check`, '/support'],
    [a.messages, `${a.messages === 1 ? 'message' : 'messages'} to answer`, '/support'],
    [a.refunds, `${a.refunds === 1 ? 'refund' : 'refunds'} not sent`, '/support'],
    [a.toPay, `${a.toPay === 1 ? 'worker' : 'workers'} to pay, ${inr(a.toPayAmount)}`, '/workers?show=to_pay'],
    [a.unpaid, `finished ${a.unpaid === 1 ? 'job' : 'jobs'} not paid, ${inr(a.unpaidAmount)}`, '/bookings?show=unpaid'],
  ];
  const todo = all.filter(([n]) => n > 0);
  return (
    <section className="needs" aria-label="Needs your attention">
      {todo.length ? todo.map(([n, text, to]) => <Link key={text} to={to}><b>{num(n)}</b><span>{text}</span></Link>) : <p><Icon name="check" /> Nothing is waiting for you.</p>}
    </section>
  );
}

/** How much a number went up or down. `more` says whether going up is good news. */
function Change({ now, before, more = true }: { now: number; before: number; more?: boolean }) {
  if (before <= 0 || now === before) return null;
  const pct = Math.round((Math.abs(now - before) / before) * 100);
  const up = now > before;
  return <span className={`change ${up === more ? 'good' : 'bad'}`}><Icon name={up ? 'up' : 'down'} size={14} />{pct > 999 ? '10× or more' : `${pct}%`}<span className="sr">{up ? ' more' : ' less'}</span></span>;
}

function Period({ data, range, today, open }: { data: DashboardData; range: Range; today: string; open: (b: Bucket) => void }) {
  const { totals: t, before, buckets, by } = data;
  const best = buckets.reduce((a, b) => (b.income > a.income ? b : a));
  const vs = beforeName(range, today);
  const tiles: [string, keyof Totals, ReactNode][] = [
    ['Bookings made', 'bookings', t.cancelled ? `${num(t.cancelled)} cancelled` : 'none cancelled'],
    ['Jobs finished', 'jobs', t.jobs ? `${inr(t.sales / t.jobs)} each on average` : ''],
    ['New customers', 'newCustomers', ''],
    ['People who opened the app', 'visitors', ''],
  ];
  const other: [string, number, string][] = [
    ['Fixora Plus sold', t.plus, 'extra, on top of what Fixora earns above'],
    ['Discounts given', t.discounts, 'already taken off'],
    ['Cashback and referrals', t.rewards, 'put in customers’ wallets, not taken off'],
    ['Tips', t.tips, 'all of it goes to the workers'],
    ['Not paid yet', t.unpaid, 'for finished jobs, counted above'],
  ];
  return (
    <>
      <div className="split">
        <ChartCard className="money" title="Fixora’s income" note={rangeName(range, today)} table={<MoneyTable buckets={buckets} by={by} />}>
          <div className="hero">
            <strong>{inr(t.income)}</strong>
            <p><Change now={t.income} before={before.income} /> <span>{before.income > 0 ? `${inr(before.income)} in ${vs}` : `Nothing to compare in ${vs}`}</span></p>
          </div>
          {t.jobs ? (
            <>
              <p className="say">
                Customers paid {inr(t.sales)} for {plural(t.jobs, 'job')}. {buckets.length > 1 && best.income > 0 && <>Best {by}: {by === 'day' ? dateDay(best.key) : bucketName(best.key, by)}, when Fixora earned {inr(best.income)}.</>}
              </p>
              <MoneyChart buckets={buckets} by={by} onPick={by === 'hour' ? undefined : open} />
            </>
          ) : (
            <div className="state">{range.end === today && range.start === today ? 'No jobs finished yet today. Income shows here as soon as one is.' : 'No jobs were finished in these dates.'}</div>
          )}
        </ChartCard>
        <section className="card">
          <header className="card-head"><div><h2>Where every ₹100 goes</h2><p>One coin is ₹1 that a customer paid</p></div></header>
          {t.sales > 0 ? <Hundred income={t.income} workers={t.workers} gst={t.gst} /> : <div className="state">Shows after the first finished job.</div>}
        </section>
      </div>

      <div className="tiles">
        {tiles.map(([label, key, more]) => (
          <div key={key} className="card tile"><h3>{label}</h3><strong>{num(t[key])}</strong><p><Change now={t[key]} before={before[key]} /> {num(before[key])} in {vs}</p>{more && <p>{more}</p>}</div>
        ))}
      </div>

      <section className="card other" aria-label="Other money">
        {other.map(([label, amount, what]) => <div key={label}><h3>{label}</h3><strong>{inr(amount)}</strong><p>{what}</p></div>)}
      </section>

      <div className="thirds">
        <ChartCard title="People who opened the app" note={by === 'month' ? 'Each person counts once a month' : 'Each phone counts once a day'} table={by !== 'hour' && t.visitors > 0 && <VisitorsTable buckets={buckets} by={by} />}>
          {by === 'hour' ? <div className="state">{plural(t.visitors, 'person', 'people')} on this day. Choose 7 days or more to see a chart.</div>
            : t.visitors ? <VisitorsChart buckets={buckets} by={by} />
            : <div className="state">Nobody counted in these dates. Counting began when this website was added.</div>}
        </ChartCard>
        <section className="card">
          <header className="card-head"><div><h2>Services that sell most</h2><p>Price of the work, before GST and discounts</p></div></header>
          {data.services.length ? <RankBars rows={data.services} show="amount" side={(r) => plural(r.jobs, 'job')} /> : <div className="state">No finished jobs in these dates.</div>}
        </section>
        <section className="card">
          <header className="card-head"><div><h2>Areas with most jobs</h2><p>Where the finished jobs were</p></div></header>
          {data.areas.length ? <RankBars rows={data.areas} show="jobs" side={(r) => inr(r.amount)} /> : <div className="state">No finished jobs in these dates.</div>}
        </section>
      </div>
    </>
  );
}

function TodayBoard({ now }: { now: Now }) {
  const times = [...new Set(now.visits.map((v) => v.time))].sort();
  const count = (...s: string[]) => now.visits.filter((v) => s.includes(v.status)).length;
  return (
    <section className="card">
      <header className="card-head">
        <div>
          <h2>Today’s visits</h2>
          <p>{now.visits.length ? `${dateDay(now.today)}: ${plural(now.visits.length, 'visit')}, ${count('completed')} done, ${count('on_the_way', 'in_progress')} happening now, ${count('confirmed')} without a worker` : dateDay(now.today)}</p>
        </div>
      </header>
      {times.length ? (
        <div className="scroll">
          <div className="board" style={{ gridTemplateColumns: `repeat(${times.length}, minmax(150px, 1fr))` }}>
            {times.map((t) => (
              <div key={t}>
                <h3>{clock(t)}</h3>
                {now.visits.filter((v) => v.time === t).map((v) => (
                  <Link key={v.code} to={`/bookings/${v.code}`} className={`visit ${BOOKING[v.status][1]}`}>
                    <em>{BOOKING[v.status][0]}</em>
                    <b>{v.service}{v.more > 0 && ` +${v.more}`}</b>
                    <span>{v.customer}{v.worker && ` · ${v.worker}`}</span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="state">No visits booked for today.</div>
      )}
    </section>
  );
}
