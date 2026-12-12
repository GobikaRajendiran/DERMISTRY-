import { useState } from 'react';
import { Loading, Page, useApi } from '../lib/api.tsx';
import { Link } from '../lib/router.tsx';

export function Ingredients() {
  const [q, setQ] = useState('');
  const { data, error } = useApi('/ingredients');
  const term = q.toLowerCase();
  const items = data?.items.filter((i: any) => [i.name, ...i.aliases, ...i.concerns].join(' ').toLowerCase().includes(term)) ?? [];
  return (
    <Page title="Ingredient intelligence" intro="Search by ingredient, alternative name or skin concern.">
      <input className="input max-w-md" type="search" placeholder="Try niacinamide, BHA or acne" aria-label="Search ingredients" value={q} onChange={(e) => setQ(e.target.value)} />
      {!data ? <Loading error={error} /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((i: any) => (
            <Link key={i.slug} to={`/ingredients/${i.slug}`} className="card hover:border-plum">
              <h3>{i.name}</h3><p className="muted mt-1">{i.purpose}</p><p className="mt-2"><span className="tag">{i.evidence} evidence</span></p>
            </Link>
          ))}
          {!items.length && <p className="muted">No match. This ingredient is not in the database yet, so no information is shown for it.</p>}
        </div>
      )}
    </Page>
  );
}

export function IngredientDetail({ slug }: { slug: string }) {
  const { data, error } = useApi(`/ingredients/${slug}`);
  if (!data) return <Loading error={error} />;
  const i = data.item;
  const rows: [string, string][] = [
    ['Main purpose', i.purpose], ['Concerns it may address', i.concerns.join(', ') || 'None'], ['Suitable skin types', i.skinTypes.join(', ')],
    ['Possible side effects', i.sideEffects], ['Precautions', i.precautions],
    ['Introduce separately from', i.caution.join(', ') || 'No specific conflicts recorded'], ['Commonly paired with', i.pairsWith.join(', ') || 'Not recorded'],
    ['How to use', i.usage], ['Evidence level', i.evidence],
  ];
  return (
    <Page title={i.name} intro={i.aliases.length ? `Also listed as: ${i.aliases.join(', ')}` : undefined}>
      <dl className="card divide-y divide-blush/60">
        {rows.map(([k, v]) => <div key={k} className="grid gap-1 py-3 sm:grid-cols-[14rem_1fr]"><dt className="font-medium text-deep">{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <p className="muted">Editorial summary for general education. Not individually cited or clinically reviewed.</p>
      {data.products.length > 0 && <section className="card"><h2 className="mb-2">Products in the catalogue with this ingredient</h2>
        <ul className="space-y-1">{data.products.map((p: any) => <li key={p.id}><Link className="link" to={`/products/${p.id}`}>{p.name}</Link> {p.isMock && <span className="tag-mock">MOCK</span>}</li>)}</ul></section>}
      <Link to="/ingredients" className="link">All ingredients</Link>
    </Page>
  );
}
