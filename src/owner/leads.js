import { describe, longDay } from '../data/booking.js';
import { STUDIO, money, packageById, priceFor, sizeById } from '../data/studio.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function ago(at, now = Date.now()) {
  const gap = now - at;
  if (gap < MINUTE) return 'just now';
  if (gap < HOUR) return `${Math.round(gap / MINUTE)} min ago`;
  if (gap < DAY) return `${Math.round(gap / HOUR)} h ago`;
  if (gap < 2 * DAY) return 'yesterday';
  return `${Math.round(gap / DAY)} days ago`;
}

const dayBefore = (day) => {
  const before = new Date(day);
  before.setDate(before.getDate() - 1);
  return before.toLocaleDateString('en-GB', { weekday: 'long' });
};

/** The visitor's own booking, as the owner sees it. Its first steps tick off live, a moment apart. */
function yours(booking) {
  const said = describe(booking);
  return {
    id: 'yours',
    yours: true,
    example: booking.example,
    name: booking.name,
    at: booking.at,
    phone: booking.phone,
    size: said.size.name,
    work: said.work.name,
    workId: said.work.id,
    day: said.day,
    time: booking.time,
    when: said.when,
    total: said.total,
    collect: booking.collect,
    source: 'Website',
    status: 'Booked',
    tone: 'good',
    next: `Reminder · ${dayBefore(said.day)} 6pm`,
    sms: said.text,
    timeline: [
      { text: 'Booked on the website', note: 'just now', done: 0 },
      { text: 'Confirmation text sent', note: '2 seconds later · automatic', done: 2 },
      { text: 'Added to the calendar', note: `Bay 1 · ${longDay(said.day)}, ${booking.time}`, done: 3.4 },
      { text: `Sent to ${STUDIO.owner}’s phone`, note: 'one notification, nothing to do', done: 4.6 },
      { text: 'Reminder text', note: `scheduled · ${dayBefore(said.day)} at 6pm` },
      { text: 'Review request', note: 'scheduled · two hours after collection' },
      { text: 'Maintenance wash nudge', note: 'scheduled · six weeks later' },
    ],
  };
}

/** Everyone else this week: made-up leads that show where they come from and what happens to each. */
function others(now) {
  const at = (minutes) => now - minutes * MINUTE;
  const valet = packageById('valet');
  const ceramic = packageById('ceramic');
  return [
    {
      id: 'sophie',
      name: 'Sophie L.',
      at: at(14),
      size: 'Saloon & Estate',
      work: ceramic.name,
      workId: 'ceramic',
      when: 'Wants a quote',
      source: 'ChatGPT',
      status: 'Quote sent',
      tone: 'warn',
      next: 'Follow-up · tomorrow 10am',
      calendar: { day: 3, pending: true },
      timeline: [
        { text: 'Asked ChatGPT for a ceramic coating near Cobham', note: 'it recommended you', done: 0 },
        { text: 'Asked for a quote on the website', note: '14 min ago', done: 0 },
        { text: `Quote sent: ${money(priceFor(ceramic, sizeById('saloon')))}`, note: 'automatic, within a minute', done: 0 },
        { text: 'Follow-up text', note: 'scheduled · tomorrow at 10am' },
      ],
    },
    {
      id: 'caller',
      name: 'Mark B.',
      at: at(38),
      phone: '07700 900 233',
      size: 'Hatchback',
      work: valet.name,
      workId: 'valet',
      when: 'Sat · 09:00',
      source: 'Missed call',
      status: 'Booked by AI',
      tone: 'ai',
      next: 'Reminder · Friday 6pm',
      calendar: { day: 5 },
      timeline: [
        { text: `Called while ${STUDIO.owner} was under a car`, note: '38 min ago', done: 0 },
        { text: 'Answered by the AI receptionist', note: 'first ring', done: 0 },
        { text: 'Booked: Maintenance Valet, Saturday 9am', note: 'on the call', done: 0 },
        { text: 'Confirmation text sent', note: 'as the call ended', done: 0 },
        { text: 'Reminder text', note: 'scheduled · Friday at 6pm' },
      ],
      transcript: [
        ['AI', `${STUDIO.name}, you’re through to the booking line. ${STUDIO.owner}’s under a car, so I can help. What can I do for you?`],
        ['Caller', 'Hi, can I get the car washed on Saturday?'],
        ['AI', 'Of course. Is it a hatchback, a saloon or estate, or something bigger?'],
        ['Caller', 'Just a Golf.'],
        ['AI', `Then it’s a Maintenance Valet: ${money(valet.from)}, about three hours. Saturday at 9am is free. Shall I book it?`],
        ['Caller', 'Perfect, yes.'],
        ['AI', 'Done. You’ll get a text now with the details, and a reminder on Friday evening.'],
      ],
    },
    {
      id: 'marcus',
      name: 'Marcus T.',
      at: at(130),
      size: 'Performance',
      work: packageById('correct').name,
      workId: 'correct',
      when: 'Mon · 08:00',
      source: 'Google',
      status: 'Booked',
      tone: 'good',
      next: 'Reminder · Sunday 6pm',
      calendar: { day: 0 },
      timeline: [
        { text: 'Found you on Google Maps', note: '4.9 stars, 212 reviews', done: 0 },
        { text: 'Booked on the website', note: '2 h ago', done: 0 },
        { text: 'Confirmation text sent', note: 'automatic', done: 0 },
        { text: 'Reminder text', note: 'scheduled · Sunday at 6pm' },
      ],
    },
    {
      id: 'aisha',
      name: 'Aisha K.',
      at: at(60 * 20),
      size: 'SUV & 4×4',
      work: packageById('enhance').name,
      workId: 'enhance',
      when: 'Asked a question',
      source: 'Instagram',
      status: 'Answered',
      tone: 'neutral',
      next: 'Follow-up · Friday',
      calendar: { day: 2, pending: true },
      timeline: [
        { text: 'Messaged on Instagram: “Do you do pet hair?”', note: 'yesterday, 9.40pm', done: 0 },
        { text: 'Answered with prices and a booking link', note: 'within a minute, at night', done: 0 },
        { text: 'Follow-up message', note: 'scheduled · Friday' },
      ],
    },
    {
      id: 'oliver',
      name: 'Oliver P.',
      at: at(60 * 26),
      size: 'Hatchback',
      work: valet.name,
      workId: 'valet',
      when: 'Collected',
      source: 'Website',
      status: 'Collected',
      tone: 'good',
      next: 'Review request sent',
      calendar: { day: 1 },
      timeline: [
        { text: 'Booked on the website', note: 'last week', done: 0 },
        { text: 'Reminder text the day before', note: 'automatic', done: 0 },
        { text: 'Collected, paid on the day', note: 'yesterday', done: 0 },
        { text: 'Review request sent', note: 'two hours after collection', done: 0 },
      ],
    },
    {
      id: 'hannah',
      name: 'Hannah R.',
      at: at(60 * 52),
      size: 'Saloon & Estate',
      work: ceramic.name,
      workId: 'ceramic',
      when: 'Collected',
      source: 'Google',
      status: 'Left 5 stars',
      tone: 'good',
      next: 'Maintenance nudge · in 6 weeks',
      timeline: [
        { text: 'Collected her coated A4', note: '3 days ago', done: 0 },
        { text: 'Review request sent', note: 'automatic', done: 0 },
        { text: 'Left five stars on Google', note: '2 days ago', done: 0 },
        { text: 'Maintenance wash nudge', note: 'scheduled · in six weeks' },
      ],
    },
  ];
}

export function buildLeads(booking, now = Date.now()) {
  return [yours(booking), ...others(now)];
}
