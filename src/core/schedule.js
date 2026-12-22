/* Weekly class schedule: drives the brief, defaults, planned days and calendar export.
   Stored in settings.schedule as [{ id, day: 0 (Mon)…6, time: 'HH:MM', minutes, type }]. */
import { addDays, todayISO, weekday, weekStart, pad, clock, fromISODate, DAY_LONG } from './dates.js';

export const scheduleOf = state => (state.settings?.schedule || []).slice().sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));

const minutesOf = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const nowMinutes = () => { const d = new Date(clock.now()); return d.getHours() * 60 + d.getMinutes(); };

/** Upcoming class occurrences from now, soonest first. */
export function upcoming(state, count = 3, today = todayISO()) {
  const slots = scheduleOf(state);
  if (!slots.length) return [];
  const out = [];
  for (let i = 0; i < 14 && out.length < count; i++) {
    const date = addDays(today, i);
    for (const s of slots.filter(x => x.day === weekday(date))) {
      if (i === 0 && minutesOf(s.time) + (s.minutes || 60) < nowMinutes()) continue;
      out.push({ ...s, date, live: i === 0 && minutesOf(s.time) <= nowMinutes() });
      if (out.length >= count) break;
    }
  }
  return out;
}

/** Today's classes that have finished but have no session logged yet. */
export function debriefDue(state, today = todayISO()) {
  if (state.sessions.some(s => s.date === today)) return null;
  const done = scheduleOf(state).filter(s => s.day === weekday(today) && minutesOf(s.time) + (s.minutes || 60) <= nowMinutes());
  return done.length ? { ...done[done.length - 1], date: today } : null;
}

export function plannedDates(state, from) {
  const out = new Set();
  for (let i = 0; i < 7; i++) {
    const date = addDays(from, i);
    if (scheduleOf(state).some(s => s.day === weekday(date))) out.add(date);
  }
  return out;
}

export function weekPlan(state, today = todayISO()) {
  const start = weekStart(today);
  const planned = plannedDates(state, start);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const sessions = state.sessions.filter(s => s.date === date);
    return { date, planned: planned.has(date), done: sessions.length, today: date === today, future: date > today };
  });
}

/** Defaults for a new log on a given date: the scheduled class, if any. */
export function slotFor(state, date) {
  return scheduleOf(state).find(s => s.day === weekday(date)) || null;
}

/* ---------- calendar export ---------- */
const ICS_DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const stamp = ms => { const d = new Date(ms); return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`; };
export function ics(state, today = todayISO()) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mat Log//Schedule//EN', 'CALSCALE:GREGORIAN'];
  const gym = state.profile?.gym || 'BJJ';
  for (const s of scheduleOf(state)) {
    let date = today;
    while (weekday(date) !== s.day) date = addDays(date, 1);
    const [h, m] = s.time.split(':').map(Number);
    const start = new Date(fromISODate(date)); start.setHours(h, m, 0, 0);
    const end = new Date(start.getTime() + (s.minutes || 60) * 60000);
    const local = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
    lines.push('BEGIN:VEVENT', `UID:matlog-${s.id}@matlog`, `DTSTAMP:${stamp(clock.now())}`,
      `DTSTART:${local(start)}`, `DTEND:${local(end)}`, `RRULE:FREQ=WEEKLY;BYDAY=${ICS_DAYS[s.day]}`,
      `SUMMARY:BJJ · ${gym}`, 'DESCRIPTION:Open Mat Log for your brief before class\\, then debrief after.',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Class soon. Check your brief in Mat Log.', 'TRIGGER:-PT45M', 'END:VALARM',
      'BEGIN:VALARM', 'ACTION:DISPLAY', "DESCRIPTION:Debrief in Mat Log while it's fresh.", `TRIGGER:PT${(s.minutes || 60) + 20}M`, 'END:VALARM',
      'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/** Weekdays trained at least twice in the last eight weeks, Monday first. */
export function usualDays(state, today = todayISO()) {
  const from = addDays(today, -56);
  const counts = Array(7).fill(0);
  for (const s of state.sessions) if (s.date > from && s.date <= today) counts[weekday(s.date)]++;
  return counts.map((n, i) => (n >= 2 ? i : -1)).filter(i => i >= 0);
}

export const slotText = s => `${DAY_LONG[s.day]} ${s.time}`;
