import { useState, type FormEvent } from 'react';
import { api, Loading, Page, useApi } from '../lib/api.tsx';

const EMPTY = { name: '', brand: '', purchaseDate: '', price: null as number | null, platform: '', startDate: '', status: 'unopened', notes: '', inAm: false, inPm: false };
const STATUSES: Record<string, string> = { unopened: 'Unopened', 'in-use': 'In use', paused: 'Paused', finished: 'Finished' };

export function Shelf() {
  const { data, error, reload } = useApi('/shelf');
  const [editing, setEditing] = useState<any>(null);
  const [problem, setProblem] = useState('');
  async function remove(item: any) {
    if (!confirm(`Remove "${item.name}" from your shelf?`)) return;
    try { await api(`/shelf/${item.id}`, 'DELETE'); reload(); } catch (e) { setProblem((e as Error).message); }
  }
  return (
    <Page title="My Shelf" intro="Products you own. In-use products ticked Morning or Evening make up your daily routine."
      action={<button className="btn" onClick={() => setEditing(EMPTY)}>Add product</button>}>
      {problem && <p className="warn">{problem}</p>}
      {editing && <ShelfForm key={editing.id ?? 'new'} item={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {!data ? <Loading error={error} /> : !data.items.length ? <p className="card muted">Your shelf is empty. Add the first product you own.</p> : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.items.map((p: any) => (
            <article key={p.id} className="card">
              <div className="flex justify-between gap-2"><h3>{p.name}</h3><span className="tag h-fit">{STATUSES[p.status]}</span></div>
              <p className="muted">{[p.brand, p.platform, p.price != null && `₹${p.price}`].filter(Boolean).join(' · ')}</p>
              <p className="muted">{[p.purchaseDate && `Bought ${p.purchaseDate}`, p.startDate && `Started ${p.startDate}`, p.inAm && 'Morning', p.inPm && 'Evening'].filter(Boolean).join(' · ')}</p>
              {p.notes && <p className="mt-2 text-sm">{p.notes}</p>}
              <div className="mt-3 flex gap-2"><button className="btn-alt" onClick={() => { setEditing(p); scrollTo(0, 0); }}>Edit</button><button className="btn-alt" onClick={() => remove(p)}>Remove</button></div>
            </article>
          ))}
        </div>
      )}
    </Page>
  );
}

function ShelfForm({ item, onClose, onSaved }: { item: any; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ ...item, purchaseDate: item.purchaseDate ?? '', startDate: item.startDate ?? '' });
  const [error, setError] = useState('');
  const set = (key: string, value: unknown) => setF({ ...f, [key]: value });
  async function submit(e: FormEvent) {
    e.preventDefault();
    const { id, ...body } = f;
    try { await api(id ? `/shelf/${id}` : '/shelf', id ? 'PUT' : 'POST', body); onSaved(); }
    catch (err) { setError((err as Error).message); }
  }
  const field = (key: string, label: string, type = 'text', required = false) => (
    <label className="block"><span className="label">{label}</span><input className="input" type={type} required={required} value={f[key] ?? ''}
      min={type === 'number' ? 0 : undefined} step={type === 'number' ? '0.01' : undefined}
      onChange={(e) => set(key, type === 'number' ? (e.target.value === '' ? null : Number(e.target.value)) : e.target.value)} /></label>
  );
  return (
    <form onSubmit={submit} className="card grid gap-3 sm:grid-cols-2">
      <h2 className="sm:col-span-2">{f.id ? 'Edit product' : 'Add a product'}</h2>
      {field('name', 'Product name', 'text', true)}
      {field('brand', 'Brand')}
      {field('purchaseDate', 'Purchase date', 'date')}
      {field('price', 'Purchase price (₹)', 'number')}
      {field('platform', 'Shopping platform')}
      {field('startDate', 'Start date', 'date')}
      <label className="block"><span className="label">Usage status</span><select className="input" value={f.status} onChange={(e) => set('status', e.target.value)}>
        {Object.entries(STATUSES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <fieldset><legend className="label">Routine</legend>
        <label className="mr-4 text-sm"><input type="checkbox" checked={f.inAm} onChange={(e) => set('inAm', e.target.checked)} /> Morning</label>
        <label className="text-sm"><input type="checkbox" checked={f.inPm} onChange={(e) => set('inPm', e.target.checked)} /> Evening</label>
      </fieldset>
      <label className="block sm:col-span-2"><span className="label">Personal notes</span><textarea className="input" rows={2} maxLength={2000} value={f.notes} onChange={(e) => set('notes', e.target.value)} /></label>
      {error && <p className="warn sm:col-span-2">{error}</p>}
      <div className="flex gap-2 sm:col-span-2"><button className="btn">Save product</button><button type="button" className="btn-alt" onClick={onClose}>Cancel</button></div>
    </form>
  );
}
