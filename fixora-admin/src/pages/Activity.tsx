import { Link } from 'react-router-dom';
import { useLoad } from '../api';
import { moment } from '../format';
import type { LogRow, Page } from '../types';
import { Failed, Loading, Pager, useList } from '../ui';

export function Activity() {
  const list = useList({ who: '', page: '1' });
  const who = list.get('who');
  const { data, error, loading, retry } = useLoad<Page<LogRow>>(`/log?page=${list.get('page')}${/^\d+$/.test(who) ? `&who=${who}` : ''}`);
  return (
    <>
      <div className="page-head"><h1>Activity</h1><p>{who ? <>Changes {data?.rows[0]?.admin ?? 'one person'} made, newest first. <Link to="/activity">Show everyone’s</Link></> : 'Every change you or your staff made, newest first. It can’t be edited.'}</p></div>
      <section className={`card flush${loading ? ' stale' : ''}`}>
        {error ? <Failed error={error} retry={retry} /> : !data ? <Loading /> : !data.total ? <div className="state">No changes yet. When you approve a worker, move a booking or pay someone, it shows here.</div> : (
          <>
            <ul className="lines pad">{data.rows.map((r) => <li key={r.id}><span>{r.link ? <Link to={r.link}>{r.action}</Link> : r.action}<small>{r.admin} · {moment(r.createdAt)}</small></span></li>)}</ul>
            <Pager list={list} total={data.total} of="change" />
          </>
        )}
      </section>
    </>
  );
}
