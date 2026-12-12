import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, Loading, Page, useApi } from '../lib/api.tsx';

const STARTERS = ['Suggest a routine for me', 'What does niacinamide do?', 'Can I use retinol with glycolic acid?'];
const MODE: Record<string, string> = { ai: 'AI answer · verify important details', guide: 'Guide mode · from the ingredient database', safety: 'Safety notice' };

export function Assistant() {
  const { data, error, reload } = useApi('/assistant');
  const [input, setInput] = useState('');
  const [pending, setPending] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [problem, setProblem] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [data?.messages.length, pending]);

  async function send(message: string) {
    if (!message.trim() || pending) return;
    setPending(message); setInput(''); setProblem('');
    try {
      const res = await api('/assistant', 'POST', { message });
      setSuggestions(res.suggestions);
      reload();
      await new Promise((r) => setTimeout(r, 150));
    } catch (e) { setProblem((e as Error).message); setInput(message); }
    setPending('');
  }
  async function remember(content: string) {
    try { await api('/memories', 'POST', { content }); setSuggestions(suggestions.filter((s) => s !== content)); reload(); }
    catch (e) { setProblem((e as Error).message); }
  }
  // useApi clears data only when the path changes, so reload keeps the conversation on screen.
  if (!data) return <Loading error={error} />;
  return (
    <Page title="AI skin assistant" intro={data.aiEnabled
      ? 'Ask in your own words. Your messages, and your skin profile if sharing is on, are sent to the configured AI provider.'
      : 'Guide mode: no AI key is configured, so answers come from fixed rules and the ingredient database.'}
      action={data.messages.length ? <button className="btn-alt" onClick={async () => { if (confirm('Delete the whole conversation?')) { await api('/assistant', 'DELETE'); reload(); } }}>Clear chat</button> : undefined}>
      <section className="card">
        <div className="max-h-[55vh] min-h-40 space-y-4 overflow-y-auto" aria-live="polite">
          {!data.messages.length && !pending && <div className="flex flex-wrap gap-2">{STARTERS.map((s) => <button key={s} className="btn-alt" onClick={() => send(s)}>{s}</button>)}</div>}
          {data.messages.map((m: any) => <Bubble key={m.id} role={m.role} text={m.content} note={MODE[m.mode]} />)}
          {pending && <><Bubble role="user" text={pending} /><p className="muted">Thinking…</p></>}
          <div ref={end} />
        </div>
        {suggestions.length > 0 && <div className="mt-3 space-y-2 rounded-md bg-sage/30 p-3 text-sm">
          <p className="font-medium">Remember this for later?</p>
          {suggestions.map((s) => <div key={s} className="flex flex-wrap items-center justify-between gap-2"><span>“{s}”</span>
            <span className="flex gap-1"><button className="btn-alt" onClick={() => remember(s)}>Remember</button><button className="btn-alt" onClick={() => setSuggestions(suggestions.filter((x) => x !== s))}>No</button></span></div>)}
        </div>}
        {problem && <p className="warn mt-3">{problem}</p>}
        <form className="mt-4 flex gap-2" onSubmit={(e: FormEvent) => { e.preventDefault(); void send(input); }}>
          <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about your skin or an ingredient" aria-label="Your question" maxLength={2000} />
          <button className="btn" disabled={!!pending}>Send</button>
        </form>
      </section>
      <section className="card">
        <h2 className="mb-2">What the assistant remembers</h2>
        {!data.memories.length && <p className="muted">Nothing yet. Items are saved only when you press Remember.</p>}
        <ul className="space-y-1 text-sm">{data.memories.map((m: any) => <li key={m.id} className="flex justify-between gap-3"><span>{m.content}</span>
          <button className="link" onClick={async () => { await api(`/memories/${m.id}`, 'DELETE'); reload(); }}>Forget</button></li>)}</ul>
      </section>
    </Page>
  );
}

function Bubble({ role, text, note }: { role: string; text: string; note?: string }) {
  const mine = role === 'user';
  return (
    <div className={mine ? 'flex justify-end' : ''}>
      <div className={`max-w-[92%] whitespace-pre-wrap rounded-lg px-4 py-2 text-sm sm:max-w-[80%] ${mine ? 'bg-deep text-ivory' : 'bg-blush/30'}`}>
        {text}{note && <p className="mt-2 text-xs text-plum">{note}</p>}
      </div>
    </div>
  );
}
