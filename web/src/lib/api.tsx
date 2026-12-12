import { useCallback, useEffect, useState, type ReactNode } from 'react';

export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method, credentials: 'same-origin',
    headers: { 'content-type': 'application/json', 'x-requested-with': 'dermistry' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path !== '/me' && !path.startsWith('/auth/')) location.assign('/');
    throw new Error(data.error || 'Request failed');
  }
  return data as T;
}

export function useApi<T = any>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const reload = useCallback(() => {
    api<T>(path).then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message));
  }, [path]);
  useEffect(() => { setData(null); reload(); }, [reload]);
  return { data, error, reload, setData };
}

export function Loading({ error }: { error?: string }) {
  return error ? <p role="alert" className="warn">{error}</p> : <p className="muted">Loading…</p>;
}

export function Page({ title, intro, children, action }: { title: string; intro?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><h1>{title}</h1>{intro && <p className="muted mt-1 max-w-2xl">{intro}</p>}</div>
        {action}
      </header>
      {children}
    </div>
  );
}
