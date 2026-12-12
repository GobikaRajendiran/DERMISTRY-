import { z } from 'zod';

export const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => {
  const t = Date.parse(`${d}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(d);
}, 'Not a real date');
export const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM');
export const text = (max: number) => z.string().trim().max(max);
export const required = (max: number) => z.string().trim().min(1, 'Required').max(max);
export const list = z.array(required(60)).max(30);
