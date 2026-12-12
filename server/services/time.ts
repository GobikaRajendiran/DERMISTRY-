/** Calendar date (YYYY-MM-DD) and clock time (HH:MM) in a user's time zone. */
export function localNow(timezone: string, now = new Date()): { day: string; time: string } {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map((p) => [p.type, p.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}
export function addDays(day: string, delta: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
export function isTimezone(value: string): boolean {
  try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; } catch { return false; }
}

export type DayStatus = 'logged' | 'missed' | 'pending';
/** A day counts as logged only when the user recorded something. Nothing is ever assumed. */
export function dayStatus(day: string, hasEntry: boolean, now: { day: string; time: string }, cutoff: string): DayStatus {
  if (hasEntry) return 'logged';
  if (day < now.day || (day === now.day && now.time >= cutoff)) return 'missed';
  return 'pending';
}
