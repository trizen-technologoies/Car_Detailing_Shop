import { STUDIO, money, packageById, sizeById } from './studio.js';

// The demo booking lives only in the visitor's own browser, so the owner's side can show it back.
const KEY = 'obsidian:booking';

export function saveBooking(booking) {
  try {
    localStorage.setItem(KEY, JSON.stringify(booking));
  } catch {
    // Private windows can refuse storage; the owner's side then shows an example booking instead.
  }
}

export function loadBooking() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved && saved.name && saved.day ? saved : null;
  } catch {
    return null;
  }
}

export const DROP_OFFS = ['08:00', '09:30', '11:00'];

const steady = (text) => {
  let h = 2166136261;
  for (const char of text) {
    h ^= char.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
};

export const dayKey = (day) =>
  `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;

export const fromKey = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

/** The next days the studio is open, starting tomorrow. */
export function openDays(count = 8, from = new Date()) {
  const days = [];
  const day = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
  while (days.length < count) {
    day.setDate(day.getDate() + 1);
    if (STUDIO.hours[day.getDay()]) days.push(new Date(day));
  }
  return days;
}

/** Which drop-off times are already taken on a day: the same on every visit, and never all three. */
export function takenTimes(day) {
  const taken = DROP_OFFS.filter((time) => steady(`${dayKey(day)} ${time}`) < 0.36);
  return taken.length === DROP_OFFS.length ? taken.slice(1) : taken;
}

const dayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const longDayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export const shortDay = (day) => dayFormat.format(day);
export const longDay = (day) => longDayFormat.format(day);

/** Everything the confirmation, the text and the owner's side say about a booking. */
export function describe(booking) {
  const size = sizeById(booking.size);
  const work = packageById(booking.work);
  const day = fromKey(booking.day);
  const first = booking.name.trim().split(/\s+/)[0];
  const when = `${shortDay(day)} · ${booking.time}`;
  const handover = booking.collect ? `We'll collect your car at ${booking.time}` : `Drop-off is ${booking.time}`;
  return {
    size,
    work,
    day,
    first,
    when,
    total: money(booking.total),
    text:
      `${STUDIO.name}: Hi ${first}, you're booked in for a ${work.name} on ${longDay(day)}. ` +
      `${handover}. We'll text you the day before. Reply C to change.`,
  };
}
