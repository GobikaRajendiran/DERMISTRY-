import { useEffect, useState, type FormEvent } from 'react';
import { api, Loading, Page } from './lib/api.tsx';
import { Link, navigate, useLocation } from './lib/router.tsx';
import { Assistant } from './pages/Assistant.tsx';
import { Compare } from './pages/Compare.tsx';
import { Dashboard } from './pages/Dashboard.tsx';
import { Finder, ProductDetail } from './pages/Finder.tsx';
import { IngredientDetail, Ingredients } from './pages/Ingredients.tsx';
import { Journey } from './pages/Journey.tsx';
import { Settings } from './pages/Settings.tsx';
import { Shelf } from './pages/Shelf.tsx';

const NAV = [['/', 'Dashboard'], ['/assistant', 'Assistant'], ['/ingredients', 'Ingredients'], ['/finder', 'Finder'],
  ['/compare', 'Compare'], ['/shelf', 'My Shelf'], ['/journey', 'Journey'], ['/settings', 'Settings']];

export function App() {
  const [me, setMe] = useState<any>(undefined);
  const { path, query } = useLocation();
  const loadMe = () => api('/me').then(setMe).catch(() => setMe(null));
  useEffect(() => { void loadMe(); }, []);

  // While a tab is open, show new reminders as browser notifications (web push covers closed tabs).
  useEffect(() => {
    if (!me) return;
    const seen = new Set<string>();
    let first = true;
    const poll = async () => {
      const { items } = await api('/notifications').catch(() => ({ items: [] }));
      for (const n of items) {
        const fresh = !seen.has(n.id) && !n.read;
        seen.add(n.id);
        const pushOn = localStorageGet('dermistry-push') === '1';
        if (fresh && !first && !pushOn && 'Notification' in window && Notification.permission === 'granted') new Notification('DERMISTRY', { body: n.message });
      }
      first = false;
    };
    void poll();
    const timer = setInterval(poll, 60_000);
    return () => clearInterval(timer);
  }, [me?.user.id]);

  if (me === undefined) return <main className="p-8"><Loading /></main>;
  if (!me) return <Auth onDone={async () => { await loadMe(); }} />;

  const id = path.split('/')[2];
  let view;
  if (path === '/') view = <Dashboard name={me.user.name} />;
  else if (path === '/assistant') view = <Assistant />;
  else if (path === '/ingredients') view = <Ingredients />;
  else if (path.startsWith('/ingredients/')) view = <IngredientDetail slug={id} />;
  else if (path === '/finder') view = <Finder />;
  else if (path.startsWith('/products/')) view = <ProductDetail id={id} />;
  else if (path === '/compare') view = <Compare ids={(query.get('ids') || '').split(',').filter(Boolean)} />;
  else if (path === '/shelf') view = <Shelf />;
  else if (path === '/journey') view = <Journey />;
  else if (path === '/settings') view = <Settings onSaved={loadMe} onSignedOut={() => { setMe(null); navigate('/'); }} />;
  else view = <Page title="Page not found"><Link to="/" className="link">Back to dashboard</Link></Page>;

  return (
    <div className="min-h-screen lg:flex">
      <aside className="bg-deep text-ivory lg:sticky lg:top-0 lg:h-screen lg:w-56 lg:shrink-0">
        <div className="px-5 py-4 lg:py-6"><Link to="/" className="font-display text-xl font-semibold tracking-wider">DERMISTRY</Link></div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col">
          {NAV.map(([to, label]) => {
            const active = to === '/' ? path === '/' : path.startsWith(to);
            return <Link key={to} to={to} aria-current={active ? 'page' : undefined}
              className={`whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium ${active ? 'bg-ivory text-deep' : 'text-ivory/85 hover:bg-plum/60'}`}>{label}</Link>;
          })}
        </nav>
      </aside>
      <main className="mx-auto w-full min-w-0 max-w-5xl px-4 py-6 sm:px-8 lg:py-10">
        {view}
        <p className="muted mt-12 border-t border-blush/60 pt-4 text-xs">DERMISTRY gives general skincare information, not medical advice or diagnosis. See a dermatologist for persistent or severe concerns.</p>
      </main>
    </div>
  );
}

export function localStorageGet(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; } }

function Auth({ onDone }: { onDone: () => Promise<void> }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError('');
    const form = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await api(`/auth/${mode}`, 'POST', { ...form, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
      await onDone();
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }
  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <section className="flex flex-col justify-center bg-deep px-8 py-12 text-ivory lg:px-16">
        <p className="font-display text-4xl font-semibold tracking-wider lg:text-5xl">DERMISTRY</p>
        <p className="mt-4 font-display text-xl text-blush">Your Skin. Your Science. Your Smarter Choice.</p>
        <p className="mt-6 max-w-md text-sm text-ivory/80">Understand ingredients, compare products, keep your shelf in order and track how your skin is really doing.</p>
      </section>
      <section className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
          {mode === 'register' && <label className="block"><span className="label">Name</span><input className="input" name="name" required maxLength={80} autoComplete="name" /></label>}
          <label className="block"><span className="label">Email</span><input className="input" name="email" type="email" required autoComplete="email" /></label>
          <label className="block"><span className="label">Password</span><input className="input" name="password" type="password" required minLength={mode === 'register' ? 10 : 1} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
            {mode === 'register' && <span className="muted">At least 10 characters.</span>}</label>
          {error && <p role="alert" className="warn">{error}</p>}
          <button className="btn w-full" disabled={busy}>{mode === 'login' ? 'Sign in' : 'Create account'}</button>
          <button type="button" className="link text-sm" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
            {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}
          </button>
        </form>
      </section>
    </div>
  );
}
