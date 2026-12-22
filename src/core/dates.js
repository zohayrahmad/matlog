/* Local-time date helpers. Dates are 'YYYY-MM-DD' strings in local time, never UTC.
   `clock.now` is swappable so tests and previews can pin "today". */
export const clock = { now: () => Date.now() };

export const pad = n => String(n).padStart(2, '0');
export function toISODate(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export const todayISO = () => toISODate(clock.now());
export function fromISODate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}
export function addDays(iso, n) {
  const d = new Date(fromISODate(iso));
  d.setDate(d.getDate() + n);
  return toISODate(d.getTime());
}
export const daysBetween = (a, b) => Math.round((fromISODate(b) - fromISODate(a)) / 86400000);
/** Monday-first weeks. */
export function weekStart(iso) {
  const d = new Date(fromISODate(iso));
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toISODate(d.getTime());
}
/** 0 = Monday … 6 = Sunday */
export const weekday = iso => (new Date(fromISODate(iso)).getDay() + 6) % 7;
export const monthStart = iso => iso.slice(0, 7) + '-01';
export function addMonths(iso, n) {
  const d = new Date(fromISODate(iso));
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return toISODate(d.getTime());
}
export const validDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && toISODate(fromISODate(v)) === v;

export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function fmtDay(iso) { // "Tue 22 Dec"
  const [, m, d] = iso.split('-').map(Number);
  return `${DAY_SHORT[weekday(iso)]} ${d} ${MONTHS[m - 1]}`;
}
export function fmtShort(iso) { // "22 Dec"
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}
export function fmtMonth(iso) { // "December 2026"
  const [y, m] = iso.split('-').map(Number);
  return `${MONTHS_LONG[m - 1]} ${y}`;
}
export function fmtRelative(iso, today = todayISO()) {
  const n = daysBetween(iso, today);
  if (n === 0) return 'today';
  if (n === 1) return 'yesterday';
  if (n === -1) return 'tomorrow';
  if (n > 1 && n < 7) return `${n} days ago`;
  if (n < -1 && n > -7) return DAY_LONG[weekday(iso)];
  return fmtShort(iso);
}
export const monthName = i => MONTHS_LONG[i];
export const monthShort = i => MONTHS[i];
