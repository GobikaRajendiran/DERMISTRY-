import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { HttpError, rateLimit, type Router } from '../http.ts';
import { CONCERNS, llmConfigured, memorySuggestions, reply, statedAllergies, type Turn } from '../services/assistant.ts';
import { findProducts } from '../services/products.ts';
import { getProfile } from './account.ts';
import { required } from './validators.ts';

export function assistantRoutes(r: Router) {
  r.get('/api/assistant', async (c) => ({
    aiEnabled: llmConfigured(c.config),
    messages: await c.db.query('SELECT id,role,content,mode,created_at FROM messages WHERE user_id=$1 ORDER BY created_at LIMIT 200', [c.user.id]),
    memories: await c.db.query('SELECT id,content FROM memories WHERE user_id=$1 ORDER BY created_at', [c.user.id]),
  }));

  r.post('/api/assistant', async (c) => {
    const { message } = await c.body(z.object({ message: required(2000) }));
    rateLimit(`chat:${c.user.id}`, 30, 600_000);
    const profile = await getProfile(c);
    const share = profile.shareWithAi;
    const history = (await c.db.query<Turn & Record<string, any>>(
      'SELECT role,content FROM messages WHERE user_id=$1 ORDER BY created_at DESC LIMIT 10', [c.user.id]))
      .reverse().map((m) => ({ role: m.role, content: m.content }));
    const lower = [...history.filter((h) => h.role === 'user').map((h) => h.content), message].join(' ').toLowerCase();
    // Allergies always filter product suggestions, even when the profile is not shared with the AI.
    const approved = (await c.db.query<any>('SELECT content FROM memories WHERE user_id=$1', [c.user.id])).map((m) => m.content as string);
    const allergies = [...profile.allergies, ...statedAllergies([...approved, ...history.filter((h) => h.role === 'user').map((h) => h.content), message])];
    const { matches } = await findProducts(c.db, c.user.id, {
      exclude: [...allergies, ...profile.sensitivities, ...profile.avoidedIngredients],
      skinType: share ? profile.skinType : '',
      concerns: [...new Set([...CONCERNS.filter((x) => lower.includes(x)), ...(share ? profile.concerns : [])])],
      budget: share ? profile.budgetMax : null,
    });
    const shelf = share ? (await c.db.query<any>("SELECT name FROM shelf WHERE user_id=$1 AND status='in-use'", [c.user.id])).map((s) => s.name) : [];
    const memories = share ? approved : [];
    // Earlier user turns help guide mode keep the answers given to its follow-up questions.
    const answer = await reply(c.config, message, history, {
      profile: share ? profile : null, shelf, memories, allergies, matches: matches.filter((m) => m.score > 0),
    });
    const now = Date.now();
    for (const [offset, role, content, mode] of [[0, 'user', message, ''], [1, 'assistant', answer.text, answer.mode]] as const) {
      await c.db.query('INSERT INTO messages (id,user_id,role,content,mode,created_at) VALUES ($1,$2,$3,$4,$5,$6)',
        [randomUUID(), c.user.id, role, content, mode, new Date(now + offset).toISOString()]);
    }
    return { reply: answer.text, mode: answer.mode, suggestions: memorySuggestions(message) };
  });

  r.delete('/api/assistant', async (c) => { await c.db.query('DELETE FROM messages WHERE user_id=$1', [c.user.id]); return { ok: true }; });
  r.post('/api/memories', async (c) => {
    const { content } = await c.body(z.object({ content: required(200) }));
    const count = await c.db.query('SELECT id FROM memories WHERE user_id=$1', [c.user.id]);
    if (count.length >= 50) throw new HttpError(400, 'Memory is full. Delete an item first.');
    await c.db.query('INSERT INTO memories (id,user_id,content,created_at) VALUES ($1,$2,$3,$4)', [randomUUID(), c.user.id, content, new Date().toISOString()]);
    return { ok: true };
  });
  r.delete('/api/memories/:id', async (c) => {
    await c.db.query('DELETE FROM memories WHERE id=$1 AND user_id=$2', [c.params.id, c.user.id]);
    return { ok: true };
  });
}
