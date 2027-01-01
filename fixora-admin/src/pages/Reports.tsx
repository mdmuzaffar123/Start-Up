import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useCan, type Area } from '../access';
import { useLoad } from '../api';
import { MoneyChart } from '../charts';
import { Dates, useDates } from '../dates';
import { daysBetween, num, plural } from '../format';
import { rangeName, REPORT_PRESETS } from '../period';
import { csv, download, show } from '../report';
import type { Report, ReportTable } from '../types';
import { Choice, Failed, Loading } from '../ui';

const REPORTS: { id: string; label: string; what: string; needs?: Area; by?: boolean }[] = [
  { id: 'income', label: 'Income', what: 'What customers paid, and how it was shared, for each day, week or month.', by: true },
  { id: 'gst', label: 'GST', what: 'The tax collected on every finished job. Send this to your accountant.' },
  { id: 'workers', label: 'Workers’ pay', what: 'What each worker earned, the cash they took, and what was settled.', needs: 'workers' },
  { id: 'services', label: 'Services', what: 'What sells, in which category, and how customers rate it.' },
  { id: 'areas', label: 'Areas', what: 'Where the jobs are. Look for more workers in the busy areas.' },
  { id: 'customers', label: 'Customers', what: 'Who had a job done, and whether they were new or came back.', needs: 'customers' },
  { id: 'visitors', label: 'App visitors', what: 'How many people opened the app, and how many bookings came from it.', by: true },
  { id: 'bookings', label: 'All bookings', what: 'Every booking, one in each row.', needs: 'bookings' },
];
type By = 'day' | 'week' | 'month';
const BY: [By, string][] = [['day', 'By day'], ['week', 'By week'], ['month', 'By month']];
const FIRST_ROWS = 100;

export function Reports() {
  const { name = 'income' } = useParams();
  const { search } = useLocation();
  const can = useCan();
  const dates = useDates(REPORT_PRESETS, 'last');
  const [params, setParams] = useSearchParams();
  const { range, today } = dates;
  const mine = REPORTS.filter((r) => !r.needs || can(r.needs));
  const report = mine.find((r) => r.id === name);

  const days = daysBetween(range.start, range.end) + 1;
  const by = BY.find(([id]) => id === params.get('by'))?.[0] ?? (days <= 31 ? 'day' : days <= 124 ? 'week' : 'month');
  const { data, error, loading, retry } = useLoad<Report>(report ? `/reports/${report.id}?start=${range.start}&end=${range.end}${report.by ? `&by=${by}` : ''}` : null);
  const [all, setAll] = useState(false);
  useEffect(() => setAll(false), [data]);

  if (!report) return <Navigate to={`/reports${search}`} replace />;
  const empty = data && data.tables.every((t) => !t.rows.length);
  const print = () => (flushSync(() => setAll(true)), window.print());

  return (
    <>
      <div className="page-head">
        <h1>Reports</h1>
        <div className="actions head-actions"><button className="btn" disabled={!data || loading || empty} onClick={print}>Print or save as PDF</button></div>
      </div>
      <div className="tabs report-tabs" role="navigation" aria-label="Report">
        {mine.map((r) => <Link key={r.id} to={`/reports/${r.id}${search}`} aria-current={r === report ? 'page' : undefined}>{r.label}</Link>)}
      </div>
      <div className="filters">
        <Dates {...dates} />
        {report.by && <Choice label="Rows" value={by} options={BY} onPick={(v) => setParams((old) => (old.set('by', v), old))} />}
      </div>

      <header className="report-head"><h2>{report.label}: {rangeName(range, today)}</h2><p>{report.what}</p></header>
      {error && !loading && <Failed error={error} retry={retry} />}
      {!data && loading && <Loading />}
      {data && (
        <div className={`stack${loading ? ' stale' : ''}`}>
          {empty && <div className="card state">Nothing in these dates.</div>}
          {data.by && data.buckets.length > 1 && data.buckets.some((b) => b.jobs) && <section className="card"><MoneyChart buckets={data.buckets} by={data.by} /></section>}
          {!empty && data.tables.map((t) => <ReportCard key={t.title} t={t} all={all} showAll={() => setAll(true)} file={`fixora-${report.id}${data.tables.length > 1 ? `-${t.title.toLowerCase().replaceAll(' ', '-')}` : ''}-${range.start}-to-${range.end}.csv`} />)}
        </div>
      )}
    </>
  );
}

function ReportCard({ t, all, showAll, file }: { t: ReportTable; all: boolean; showAll: () => void; file: string }) {
  const rows = all ? t.rows : t.rows.slice(0, FIRST_ROWS);
  const cls = (i: number) => (!i || ['text', 'day'].includes(t.columns[i].kind) ? '' : 'right');
  const row = (cells: ReportTable['rows'][number]) => cells.map((v, i) => (
    <td key={i} className={`${cls(i)}${typeof v === 'number' && v < 0 ? ' bad' : ''}`}>{show(v, t.columns[i])}</td>
  ));
  return (
    <section className="card">
      <header className="card-head">
        <div><h2>{t.title}</h2>{t.note && <p>{t.note}</p>}</div>
        <button className="small" disabled={!t.rows.length} onClick={() => download(file, csv(t))}>Download for Excel</button>
      </header>
      {!t.rows.length ? <div className="state">Nothing in these dates.</div> : (
        <div className="scroll" tabIndex={0} role="region" aria-label={t.title}>
          <table className="report">
            <thead>
              <tr>{t.columns.map((c, i) => <th key={c.label} className={cls(i)}>{c.label}</th>)}</tr>
              {t.total && <tr className="total">{row(t.total)}</tr>}
            </thead>
            <tbody>{rows.map((r, i) => <tr key={i}>{row(r)}</tr>)}</tbody>
          </table>
        </div>
      )}
      {rows.length < t.rows.length && <p className="more-rows">Showing {num(rows.length)} of {plural(t.rows.length, 'row')}. The download has all of them. <button className="link" onClick={showAll}>Show all here</button></p>}
    </section>
  );
}
