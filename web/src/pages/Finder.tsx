import { useEffect, useState, type FormEvent } from 'react';
import { api, Loading, Page, useApi } from '../lib/api.tsx';
import { Link, navigate } from '../lib/router.tsx';

const CATEGORIES = ['cleanser', 'serum', 'moisturiser', 'sunscreen', 'treatment', 'other'];
export const PLATFORM_NAMES: Record<string, string> = { nykaa: 'Nykaa', amazon: 'Amazon', flipkart: 'Flipkart', myntra: 'Myntra', purplle: 'Purplle', smytten: 'Smytten', brand: 'Brand website' };
export const splitList = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);
export const SOURCE_LABEL: Record<string, string> = { mock: 'MOCK data', feed: 'From authorised feed', user: 'Entered by you, not verified' };

export function Finder() {
  const [f, setF] = useState({ q: '', category: '', skinType: '', concerns: '', include: '', exclude: '', budget: '', useProfile: true });
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  async function search(e?: FormEvent) {
    e?.preventDefault();
    try {
      setResult(await api('/products/find', 'POST', { ...f, concerns: splitList(f.concerns), include: splitList(f.include), exclude: splitList(f.exclude), budget: f.budget ? Number(f.budget) : null }));
      setError('');
    } catch (err) { setError((err as Error).message); }
  }
  useEffect(() => { void search(); }, []);
  const field = (key: keyof typeof f, label: string, placeholder = '') => (
    <label className="block"><span className="label">{label}</span><input className="input" placeholder={placeholder} value={f[key] as string} onChange={(e) => setF({ ...f, [key]: e.target.value })} /></label>
  );
  const toggle = (id: string) => setChosen(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id].slice(-3));
  return (
    <Page title="Smart product finder" intro="Your saved allergies and sensitivities are always excluded."
      action={<button className="btn" disabled={!chosen.length} onClick={() => navigate(`/compare?ids=${chosen.join(',')}`)}>Compare {chosen.length || ''} selected</button>}>
      <form onSubmit={search} className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {field('q', 'Search')}
        <label className="block"><span className="label">Category</span><select className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}><option value="">Any</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="block"><span className="label">Skin type</span><select className="input" value={f.skinType} onChange={(e) => setF({ ...f, skinType: e.target.value })}><option value="">From profile</option>{['oily', 'dry', 'combination', 'normal', 'sensitive'].map((c) => <option key={c}>{c}</option>)}</select></label>
        {field('concerns', 'Concerns', 'acne, dryness')}
        {field('include', 'Prefer ingredients', 'niacinamide')}
        {field('exclude', 'Avoid ingredients', 'fragrance')}
        {field('budget', 'Maximum price (₹)')}
        <label className="self-end text-sm"><input type="checkbox" checked={f.useProfile} onChange={(e) => setF({ ...f, useProfile: e.target.checked })} /> Use my profile preferences</label>
        <button className="btn self-end">Find products</button>
      </form>
      {error && <p className="warn">{error}</p>}
      {result && <p className="muted">{result.matches.length} shown · {result.excluded} excluded for ingredients you avoid</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {result?.matches.map((m: any) => (
          <article key={m.product.id} className="card">
            <div className="flex items-start justify-between gap-2"><h3><Link to={`/products/${m.product.id}`}>{m.product.name}</Link></h3>{m.product.isMock && <span className="tag-mock">MOCK</span>}</div>
            <p className="muted">{m.product.brand}{m.product.size && ` · ${m.product.size}`}</p>
            <p className="my-2 font-medium">{m.price != null ? <>₹{m.price} <span className="muted">({SOURCE_LABEL[m.priceSource]})</span></> : 'Price not available'}</p>
            {m.reasons.map((r: string) => <p key={r} className="text-sm">✓ {r}</p>)}
            {m.warnings.map((r: string) => <p key={r} className="text-sm text-deep">! {r}</p>)}
            <p className="muted mt-2">Ingredients: {m.product.ingredients.join(', ') || 'not available'}</p>
            {m.product.benefits && <p className="text-sm"><b>Benefits:</b> {m.product.benefits}</p>}
            {m.product.limitations && <p className="text-sm"><b>Limitations:</b> {m.product.limitations}</p>}
            <p className="mt-1 text-sm">{m.url ? <a className="link" href={m.url} target="_blank" rel="noreferrer noopener">Buy</a> : <span className="muted">No verified purchase link</span>}</p>
            <label className="mt-3 block text-sm"><input type="checkbox" checked={chosen.includes(m.product.id)} onChange={() => toggle(m.product.id)} /> Compare</label>
          </article>
        ))}
      </div>
      <AddProduct onAdded={() => search()} />
    </Page>
  );
}

function AddProduct({ onAdded }: { onAdded: () => void }) {
  const [message, setMessage] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const v = Object.fromEntries(new FormData(form)) as Record<string, string>;
    try { await api('/products', 'POST', { ...v, ingredients: splitList(v.ingredients) }); form.reset(); setMessage('Added.'); onAdded(); }
    catch (err) { setMessage((err as Error).message); }
  }
  return (
    <details className="card">
      <summary className="cursor-pointer font-medium text-deep">Product missing? Add it from its label</summary>
      <p className="muted mt-2">It is visible to all users of this installation and marked unverified.</p>
      <form onSubmit={submit} className="mt-3 grid gap-3 sm:grid-cols-2">
        <label><span className="label">Name</span><input className="input" name="name" required /></label>
        <label><span className="label">Brand</span><input className="input" name="brand" required /></label>
        <label><span className="label">Category</span><select className="input" name="category">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label><span className="label">Size</span><input className="input" name="size" /></label>
        <label className="sm:col-span-2"><span className="label">Ingredients, separated by commas</span><textarea className="input" name="ingredients" rows={2} /></label>
        <div><button className="btn">Add product</button> <span role="status" className="muted">{message}</span></div>
      </form>
    </details>
  );
}

export function ProductDetail({ id }: { id: string }) {
  const { data, error, reload } = useApi(`/products/${id}`);
  const [message, setMessage] = useState('');
  if (!data) return <Loading error={error} />;
  const p = data.product;
  async function toShelf() {
    try { await api('/shelf', 'POST', { name: p.name, brand: p.brand }); setMessage('Added to your shelf.'); }
    catch (e) { setMessage((e as Error).message); }
  }
  return (
    <Page title={p.name} intro={[p.brand, p.size, p.source].filter(Boolean).join(' · ')}
      action={<div className="flex gap-2"><button className="btn-alt" onClick={toShelf}>Add to shelf</button><Link className="btn" to={`/compare?ids=${p.id}`}>Compare prices</Link></div>}>
      {message && <p role="status" className="muted">{message}</p>}
      {p.isMock && <p className="warn"><b>MOCK DATA.</b> This product and its prices are invented for demonstration.</p>}
      {data.allergens.length > 0 && <p className="warn"><b>Check before use:</b> matches your allergy or sensitivity list: {data.allergens.join(', ')}.</p>}
      <section className="card space-y-2">
        <p><b>Ingredients:</b> {p.ingredients.join(', ') || 'Not available'}</p>
        <p><b>Benefits:</b> {p.benefits || 'Not available'}</p>
        <p><b>Limitations:</b> {p.limitations || 'Not available'}</p>
      </section>
      <section className="card">
        <h2 className="mb-2">Known prices</h2>
        {!data.listings.length && <p className="muted">No price information available.</p>}
        <ul className="space-y-2 text-sm">{data.listings.map((l: any) => (
          <li key={l.id}>{PLATFORM_NAMES[l.platform]}: <b>{l.price != null ? `₹${l.price}` : 'n/a'}</b> · {SOURCE_LABEL[l.source]} · updated {new Date(l.updatedAt).toLocaleString()}
            {l.url && <> · <a className="link" href={l.url} target="_blank" rel="noreferrer noopener">Open</a></>}
            {l.source === 'user' && <button className="link ml-2" onClick={async () => { await api(`/prices/${l.id}`, 'DELETE'); reload(); }}>Delete</button>}</li>
        ))}</ul>
      </section>
    </Page>
  );
}
