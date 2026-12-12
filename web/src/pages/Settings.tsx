import { useState, type FormEvent } from 'react';
import { api, Loading, Page, useApi } from '../lib/api.tsx';
import { splitList } from './Finder.tsx';

const LISTS = [['concerns', 'Skin concerns', 'acne, pigmentation'], ['allergies', 'Allergies', 'fragrance'], ['sensitivities', 'Sensitivities', 'glycolic acid'],
  ['preferredIngredients', 'Ingredients I like', 'niacinamide'], ['avoidedIngredients', 'Ingredients I avoid', 'alcohol denat']] as const;

export function Settings({ onSaved, onSignedOut }: { onSaved: () => void; onSignedOut: () => void }) {
  const { data, error } = useApi('/me');
  if (!data) return <Loading error={error} />;
  return (
    <Page title="Profile and settings" action={<button className="btn-alt" onClick={async () => { await api('/auth/logout', 'POST'); onSignedOut(); }}>Sign out</button>}>
      <ProfileForm me={data} onSaved={onSaved} />
      <Notifications />
      <Privacy onSignedOut={onSignedOut} />
    </Page>
  );
}

function ProfileForm({ me, onSaved }: { me: any; onSaved: () => void }) {
  const [f, setF] = useState<any>({ ...me.profile, name: me.user.name, budgetMax: me.profile.budgetMax ?? '',
    ...Object.fromEntries(LISTS.map(([k]) => [k, me.profile[k].join(', ')])) });
  const [message, setMessage] = useState('');
  const set = (k: string, v: unknown) => setF({ ...f, [k]: v });
  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await api('/profile', 'PUT', { ...f, budgetMax: f.budgetMax === '' ? null : Number(f.budgetMax), ...Object.fromEntries(LISTS.map(([k]) => [k, splitList(f[k])])) });
      setMessage('Settings saved.'); onSaved();
    } catch (err) { setMessage((err as Error).message); }
  }
  const input = (k: string, label: string, type = 'text', placeholder = '') => (
    <label className="block"><span className="label">{label}</span><input className="input" type={type} placeholder={placeholder} value={f[k]} onChange={(e) => set(k, e.target.value)} /></label>
  );
  return (
    <form onSubmit={submit} className="space-y-4">
      <section className="card grid gap-3 sm:grid-cols-2">
        <h2 className="sm:col-span-2">Skin profile</h2>
        {input('name', 'Your name')}
        <label className="block"><span className="label">Skin type</span><select className="input" value={f.skinType} onChange={(e) => set('skinType', e.target.value)}>
          <option value="">Not sure yet</option>{['oily', 'dry', 'combination', 'normal', 'sensitive'].map((s) => <option key={s}>{s}</option>)}</select></label>
        {LISTS.map(([k, label, ph]) => <div key={k}>{input(k, `${label} (comma separated)`, 'text', ph)}</div>)}
        {input('budgetMax', 'Budget per product (₹)', 'number')}
      </section>
      <section className="card grid gap-3 sm:grid-cols-3">
        <h2 className="sm:col-span-3">Reminders</h2>
        <label className="text-sm sm:col-span-3"><input type="checkbox" checked={f.remindersEnabled} onChange={(e) => set('remindersEnabled', e.target.checked)} /> Reminders enabled</label>
        {input('routineTime', 'Routine reminder', 'time')}
        {input('checkinTime', 'Latest daily check-in', 'time')}
        {input('timezone', 'Time zone')}
      </section>
      <section className="card">
        <h2 className="mb-2">AI privacy</h2>
        <label className="text-sm"><input type="checkbox" checked={f.shareWithAi} onChange={(e) => set('shareWithAi', e.target.checked)} /> Let the assistant use my skin profile, current products and saved memories</label>
      </section>
      <button className="btn">Save settings</button> <span role="status" className="muted">{message}</span>
    </form>
  );
}

function Notifications() {
  const [message, setMessage] = useState('');
  async function enable() {
    try {
      if (!('Notification' in window) || !('serviceWorker' in navigator)) throw new Error('This browser does not support notifications.');
      if ((await Notification.requestPermission()) !== 'granted') throw new Error('Permission was not granted.');
      const { publicKey } = await api('/push/key');
      if (!publicKey) return setMessage('Enabled while DERMISTRY is open. For reminders with the tab closed, configure VAPID keys (see README).');
      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const key = Uint8Array.from(atob(publicKey.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      await api('/push/subscribe', 'POST', subscription.toJSON());
      try { localStorage.setItem('dermistry-push', '1'); } catch { /* storage unavailable */ }
      setMessage('Push reminders are on for this device.');
    } catch (e) { setMessage((e as Error).message); }
  }
  async function disable() {
    const registration = await navigator.serviceWorker?.getRegistration();
    await (await registration?.pushManager.getSubscription())?.unsubscribe();
    await api('/push/unsubscribe', 'POST');
    try { localStorage.removeItem('dermistry-push'); } catch { /* storage unavailable */ }
    setMessage('Push reminders are off.');
  }
  return (
    <section className="card">
      <h2 className="mb-2">Device notifications</h2>
      <div className="flex flex-wrap gap-2"><button className="btn-alt" onClick={enable}>Enable notifications</button><button className="btn-alt" onClick={disable}>Turn off push</button></div>
      <p role="status" className="muted mt-2">{message}</p>
    </section>
  );
}

function Privacy({ onSignedOut }: { onSignedOut: () => void }) {
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  async function exportData() {
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(await api('/account/export'), null, 2)], { type: 'application/json' }));
      Object.assign(document.createElement('a'), { href: url, download: 'dermistry-export.json' }).click();
      URL.revokeObjectURL(url);
    } catch (e) { setMessage((e as Error).message); }
  }
  async function erase() {
    if (!confirm('Delete your shelf, journal, chats, memories and skin profile? This cannot be undone.')) return;
    try { await api('/account/delete-data', 'POST'); location.assign('/'); } catch (e) { setMessage((e as Error).message); }
  }
  async function close() {
    if (!confirm('Permanently delete your account and all data?')) return;
    try { await api('/account/delete', 'POST', { password }); onSignedOut(); } catch (e) { setMessage((e as Error).message); }
  }
  return (
    <section className="card space-y-3">
      <h2>Your data</h2>
      <div className="flex flex-wrap gap-2"><button className="btn-alt" onClick={exportData}>Export my data (JSON)</button><button className="btn-alt" onClick={erase}>Delete my skincare data</button></div>
      <div className="flex flex-wrap items-end gap-2 border-t border-blush pt-3">
        <label><span className="label">Password, to delete your account</span><input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></label>
        <button className="btn-alt" disabled={!password} onClick={close}>Delete account</button>
      </div>
      <p role="status" className="muted">{message}</p>
    </section>
  );
}
