import { useState, type FormEvent } from 'react';
import { api, Loading, Page, useApi } from '../lib/api.tsx';
import { Link } from '../lib/router.tsx';

const TAGS = ['calm', 'breakout', 'dry', 'oily', 'redness', 'irritation', 'glowing', 'itchy'];
const STATUS: Record<string, string> = { logged: 'Logged', missed: 'Not logged', pending: 'Open' };

export function Steps({ detail, onChange }: { detail: any; onChange: (d: any) => void }) {
  const [error, setError] = useState('');
  async function mark(step: any, status: string) {
    setError('');
    try {
      onChange(await api(`/journey/${detail.day}/step`, 'PUT', { shelfId: step.shelfId, slot: step.slot, status: step.status === status ? null : status }));
    } catch (e) { setError((e as Error).message); }
  }
  if (!detail.steps.length) return <p className="muted">{detail.day === detail.today
    ? <>No routine yet. On <Link to="/shelf" className="link">My Shelf</Link>, set a product to "In use" and tick Morning or Evening.</>
    : 'No products were recorded for this day.'}</p>;
  return (
    <div className="space-y-2">
      {error && <p className="warn">{error}</p>}
      {detail.steps.map((s: any) => (
        <div key={s.shelfId + s.slot} className="flex flex-wrap items-center justify-between gap-2 border-b border-blush/50 pb-2 text-sm">
          <span><span className="tag mr-2">{s.slot === 'AM' ? 'Morning' : 'Evening'}</span>{s.name}</span>
          <span className="flex gap-1">
            {(['applied', 'skipped'] as const).map((v) => (
              <button key={v} aria-pressed={s.status === v} className={`btn-alt ${s.status === v ? 'btn-on' : ''}`} onClick={() => mark(s, v)}>
                {v === 'applied' ? 'Applied' : 'Skipped'}
              </button>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}

export function Journey() {
  const [day, setDay] = useState('');
  const timeline = useApi('/journey?days=60');
  if (!timeline.data) return <Loading error={timeline.error} />;
  const today = timeline.data.days[0]?.day;
  const selected = day || today;
  return (
    <Page title="Skincare journey" intro="Only what you record counts. Unrecorded days show as not logged after your check-in time."
      action={<label className="text-sm">Day <input type="date" className="input !w-auto" value={selected} max={today} onChange={(e) => setDay(e.target.value)} /></label>}>
      <DayEditor key={selected} day={selected} onSaved={timeline.reload} />
      <section className="card">
        <h2 className="mb-3">Timeline</h2>
        <ol className="border-l-2 border-blush">
          {timeline.data.days.map((d: any) => (
            <li key={d.day} className="relative pb-4 pl-4">
              <span className={`absolute -left-[7px] top-1.5 size-3 rounded-full border-2 border-deep ${d.status === 'logged' ? 'bg-deep' : d.status === 'missed' ? 'bg-blush' : 'bg-ivory'}`} />
              <button className="link text-sm" onClick={() => { setDay(d.day); scrollTo(0, 0); }}>{d.day}</button>
              <span className="tag ml-2">{STATUS[d.status]}</span>
              {d.status === 'logged' && <p className="muted">{d.applied} applied · {d.skipped} skipped{d.conditionRating ? ` · skin ${d.conditionRating}/5` : ''}{d.tags.length ? ` · ${d.tags.join(', ')}` : ''}</p>}
              {d.notes && <p className="text-sm">{d.notes}</p>}
            </li>
          ))}
        </ol>
      </section>
    </Page>
  );
}

function DayEditor({ day, onSaved }: { day: string; onSaved: () => void }) {
  const { data, error, setData } = useApi(`/journey/${day}`);
  if (!data) return <Loading error={error} />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="card">
        <h2 className="mb-1">Products · {day}</h2>
        <p className="muted mb-3">Status: {STATUS[data.status]}</p>
        <Steps detail={data} onChange={(d) => { setData(d); onSaved(); }} />
      </section>
      <NoteForm detail={data} onSaved={(d) => { setData(d); onSaved(); }} />
    </div>
  );
}

function NoteForm({ detail, onSaved }: { detail: any; onSaved: (d: any) => void }) {
  const [rating, setRating] = useState<number | null>(detail.journal?.conditionRating ?? null);
  const [tags, setTags] = useState<string[]>(detail.journal?.tags ?? []);
  const [notes, setNotes] = useState<string>(detail.journal?.notes ?? '');
  const [message, setMessage] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      onSaved(await api(`/journey/${detail.day}/note`, 'PUT', { conditionRating: rating, tags, notes }));
      setMessage('Saved.');
    } catch (err) { setMessage((err as Error).message); }
  }
  return (
    <form onSubmit={submit} className="card space-y-3">
      <h2>Skin condition</h2>
      <fieldset><legend className="label">How is your skin? (1 = bad, 5 = great)</legend>
        <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} aria-pressed={rating === n} className={`btn-alt ${rating === n ? 'btn-on' : ''}`} onClick={() => setRating(rating === n ? null : n)}>{n}</button>)}</div>
      </fieldset>
      <div className="flex flex-wrap gap-1">{TAGS.map((t) => <button type="button" key={t} aria-pressed={tags.includes(t)} className={`btn-alt ${tags.includes(t) ? 'btn-on' : ''}`}
        onClick={() => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])}>{t}</button>)}</div>
      <label className="block"><span className="label">Notes</span><textarea className="input" rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      <button className="btn">Save update</button>
      <span role="status" className="muted ml-3">{message}</span>
    </form>
  );
}
