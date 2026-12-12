import { api, Loading, Page, useApi } from '../lib/api.tsx';
import { Link } from '../lib/router.tsx';
import { Steps } from './Journey.tsx';

export function Dashboard({ name }: { name: string }) {
  const { data, error, reload } = useApi('/dashboard');
  const notes = useApi('/notifications');
  if (!data) return <Loading error={error} />;
  const unread = (notes.data?.items ?? []).filter((n: any) => !n.read);
  return (
    <Page title={`Hello, ${name}`} intro={new Date(`${data.today.day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}>
      {data.needsProfile && <p className="warn">Add your skin profile so suggestions fit you. <Link to="/settings" className="link">Set it up</Link></p>}
      {unread.length > 0 && <div className="warn flex flex-wrap items-center justify-between gap-2"><span>{unread[0].message}{unread.length > 1 && ` (+${unread.length - 1} more)`}</span>
        <button className="btn-alt" onClick={async () => { await api('/notifications/read', 'POST'); notes.reload(); }}>Dismiss</button></div>}
      <div className="grid gap-4 md:grid-cols-3">
        <Stat label="Current streak" value={`${data.progress.streak} day${data.progress.streak === 1 ? '' : 's'}`} />
        <Stat label="Days logged (last 30)" value={`${data.progress.logged} of ${data.progress.total}`} />
        <Stat label="Reminders" value={data.reminders.enabled ? `${data.reminders.routineTime} · ${data.reminders.checkinTime}` : 'Off'} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card lg:col-span-2">
          <h2 className="mb-3">Today's routine</h2>
          <Steps detail={data.today} onChange={reload} />
          <Link to="/journey" className="link mt-3 inline-block text-sm">Add a skin update</Link>
        </section>
        <Panel title="Current products" empty="Nothing marked as in use." link={['/shelf', 'Open My Shelf']}
          items={data.products.map((p: any) => <li key={p.id}>{p.name} <span className="muted">{p.brand}</span></li>)} />
        <Panel title="Recent skin updates" empty="No entries yet." link={['/journey', 'View timeline']}
          items={data.recent.map((d: any) => <li key={d.day}><b>{d.day}</b> · {d.applied} applied, {d.skipped} skipped{d.conditionRating && ` · skin ${d.conditionRating}/5`}</li>)} />
        <Panel title="Missed check-ins" empty="None. Nicely kept." link={['/journey', 'Review days']}
          items={data.missed.map((d: string) => <li key={d}>{d} — not logged</li>)} />
        <Panel title="Recent AI conversations" empty="No questions asked yet." link={['/assistant', 'Ask the assistant']}
          items={data.conversations.map((m: any) => <li key={m.id} className="truncate">{m.content}</li>)} />
        <Panel title="Saved comparisons" empty="No saved comparisons." link={['/compare', 'Compare products']}
          items={data.comparisons.map((c: any) => <li key={c.id}><Link className="link" to={`/compare?ids=${c.productIds.join(',')}`}>{c.title}</Link></li>)} />
      </div>
    </Page>
  );
}

const Stat = ({ label, value }: { label: string; value: string }) =>
  <div className="card"><p className="muted">{label}</p><p className="font-display text-2xl text-deep">{value}</p></div>;

function Panel({ title, items, empty, link }: { title: string; items: React.ReactNode[]; empty: string; link: [string, string] }) {
  return (
    <section className="card">
      <h2 className="mb-2">{title}</h2>
      {items.length ? <ul className="space-y-1 text-sm">{items}</ul> : <p className="muted">{empty}</p>}
      <Link to={link[0]} className="link mt-3 inline-block text-sm">{link[1]}</Link>
    </section>
  );
}
