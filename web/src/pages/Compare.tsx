import { useState, type FormEvent } from 'react';
import { api, Loading, Page, useApi } from '../lib/api.tsx';
import { Link, navigate } from '../lib/router.tsx';
import { PLATFORM_NAMES, SOURCE_LABEL } from './Finder.tsx';

export function Compare({ ids }: { ids: string[] }) {
  const all = useApi('/products');
  const saved = useApi('/comparisons');
  const result = useApi(`/compare?ids=${encodeURIComponent(ids.join(','))}`);
  const [message, setMessage] = useState('');
  const go = (next: string[]) => navigate(`/compare?ids=${next.join(',')}`);
  async function save() {
    try {
      await api('/comparisons', 'POST', { productIds: ids, title: result.data.products.map((p: any) => p.product.name).join(' vs ').slice(0, 200) });
      setMessage('Comparison saved.'); saved.reload();
    } catch (e) { setMessage((e as Error).message); }
  }
  return (
    <Page title="Product comparison" intro="Compare up to three products across platforms. Missing information is shown as not available, never estimated."
      action={ids.length ? <button className="btn" onClick={save}>Save comparison</button> : undefined}>
      {message && <p role="status" className="muted">{message}</p>}
      <label className="block max-w-md"><span className="label">Add a product</span>
        <select className="input" value="" onChange={(e) => e.target.value && go([...ids, e.target.value].slice(-3))}>
          <option value="">Choose…</option>
          {all.data?.items.filter((p: any) => !ids.includes(p.id)).map((p: any) => <option key={p.id} value={p.id}>{p.name}{p.isMock ? ' [MOCK]' : ''}</option>)}
        </select></label>
      {!result.data ? <Loading error={result.error} /> : <>
        {result.data.products.length > 0 && <p className="muted">Live feeds connected: {result.data.liveFeeds.map((f: string) => PLATFORM_NAMES[f]).join(', ') || 'none'}. "Search" links open the retailer's own search page.</p>}
        <div className={`grid gap-4 ${['', '', 'lg:grid-cols-2', 'lg:grid-cols-3'][result.data.products.length] ?? ''}`}>
          {result.data.products.map(({ product, platforms, allergens }: any) => (
            <section key={product.id} className="card">
              <div className="flex items-start justify-between gap-2"><h2><Link to={`/products/${product.id}`}>{product.name}</Link></h2><button className="link text-sm" onClick={() => go(ids.filter((x) => x !== product.id))}>Remove</button></div>
              <p className="muted">{product.brand} {product.isMock && <span className="tag-mock">MOCK</span>}</p>
              {allergens.length > 0 && <p className="warn mt-2">Matches your allergy list: {allergens.join(', ')}</p>}
              <div className="mt-3 divide-y divide-blush/60">
                {platforms.map((pl: any) => (
                  <div key={pl.platform} className="py-3 text-sm">
                    <div className="flex justify-between gap-2"><h3>{PLATFORM_NAMES[pl.platform]}</h3><a className="link" href={pl.searchUrl} target="_blank" rel="noreferrer noopener">Search</a></div>
                    {!pl.listings.length && <p className="muted">No verified data.</p>}
                    {pl.listings.map((l: any) => <ListingView key={l.id} l={l} />)}
                  </div>
                ))}
              </div>
              <AddPrice productId={product.id} onAdded={result.reload} />
            </section>
          ))}
        </div>
      </>}
      {saved.data?.items.length > 0 && <section className="card"><h2 className="mb-2">Saved comparisons</h2><ul className="space-y-2 text-sm">
        {saved.data.items.map((c: any) => <li key={c.id} className="flex justify-between gap-3"><Link className="link" to={`/compare?ids=${c.productIds.join(',')}`}>{c.title}</Link>
          <button className="link" onClick={async () => { await api(`/comparisons/${c.id}`, 'DELETE'); saved.reload(); }}>Delete</button></li>)}
      </ul></section>}
    </Page>
  );
}

function ListingView({ l }: { l: any }) {
  const na = <span className="text-plum">Not available</span>;
  const rows: [string, React.ReactNode][] = [
    ['Price', l.price != null ? <b>₹{l.price}</b> : na], ['MRP', l.mrp != null ? `₹${l.mrp}` : na],
    ['Discount', l.discountPercent != null ? `${l.discountPercent}%` : na], ['Coupon', l.coupon || na],
    ['Rating', l.rating != null ? `${l.rating}/5${l.reviewCount != null ? ` (${l.reviewCount} reviews)` : ''}` : na],
    ['Availability', l.availability || na], ['Shipping', l.shipping || na],
    ['Verified reviews', l.reviews.length ? <ul>{l.reviews.slice(0, 3).map((r: any, i: number) => <li key={i}>“{r.text}”</li>)}</ul> : na],
    ['Link', l.url ? <a className="link" href={l.url} target="_blank" rel="noreferrer noopener">View product</a> : na],
    ['Last updated', new Date(l.updatedAt).toLocaleString()],
  ];
  return (
    <div className="mt-1">
      <span className="tag">{SOURCE_LABEL[l.source]}</span>
      <dl className="mt-1">{rows.map(([k, v]) => <div key={k} className="grid grid-cols-[7.5rem_1fr] gap-2"><dt className="text-plum">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}</dl>
    </div>
  );
}

function AddPrice({ productId, onAdded }: { productId: string; onAdded: () => void }) {
  const [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const v = Object.fromEntries(new FormData(form)) as Record<string, string>;
    try {
      await api(`/products/${productId}/prices`, 'POST', { platform: v.platform, price: Number(v.price), mrp: v.mrp ? Number(v.mrp) : null, coupon: v.coupon, url: v.url });
      form.reset(); setError(''); onAdded();
    } catch (err) { setError((err as Error).message); }
  }
  return (
    <details className="mt-3 border-t border-blush pt-3">
      <summary className="cursor-pointer text-sm font-medium text-deep">Record a price you saw</summary>
      <form onSubmit={submit} className="mt-2 grid gap-2">
        <select className="input" name="platform" aria-label="Platform">{Object.entries(PLATFORM_NAMES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <input className="input" name="price" type="number" step="0.01" min="1" required placeholder="Price ₹" aria-label="Price" />
        <input className="input" name="mrp" type="number" step="0.01" min="1" placeholder="MRP ₹ (optional)" aria-label="MRP" />
        <input className="input" name="coupon" placeholder="Coupon (optional)" aria-label="Coupon" />
        <input className="input" name="url" type="url" placeholder="https:// product link (optional)" aria-label="Link" />
        {error && <p className="warn">{error}</p>}
        <button className="btn">Save price</button>
      </form>
    </details>
  );
}
