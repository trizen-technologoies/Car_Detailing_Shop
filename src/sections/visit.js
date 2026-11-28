import { STUDIO } from '../data/studio.js';
import { initMap } from './map.js';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const hour = (h) => (h === 12 ? 'noon' : h < 12 ? `${h}am` : `${h - 12}pm`);

/** The time in the studio's own time zone, whatever the visitor's clock says. */
function studioNow() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: STUDIO.timeZone,
    weekday: 'long',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return { day: DAYS.indexOf(get('weekday')), time: Number(get('hour')) + Number(get('minute')) / 60 };
}

function status() {
  const { day, time } = studioNow();
  const today = STUDIO.hours[day];
  if (today && time >= today[0] && time < today[1]) return { open: true, text: `Open now, until ${hour(today[1])}` };
  if (today && time < today[0]) return { open: false, text: `Closed. Opens at ${hour(today[0])} today` };
  for (let ahead = 1; ahead <= 7; ahead += 1) {
    const next = STUDIO.hours[(day + ahead) % 7];
    if (next) return { open: false, text: `Closed. Opens ${ahead === 1 ? 'tomorrow' : DAYS[(day + ahead) % 7]} at ${hour(next[0])}` };
  }
  return { open: false, text: 'Closed' };
}

export function initVisit(root) {
  const { day } = studioNow();
  const rows = [1, 2, 3, 4, 5, 6, 0].map((d) => {
    const hours = STUDIO.hours[d];
    return `<tr${d === day ? ' class="is-today"' : ''}><th scope="row">${DAYS[d]}</th><td>${
      hours ? `${hour(hours[0])} to ${hour(hours[1])}` : 'Closed'
    }</td></tr>`;
  });
  root.querySelector('[data-hours] tbody').innerHTML = rows.join('');

  const el = root.querySelector('[data-open-status]');
  const update = () => {
    const now = status();
    el.textContent = now.text;
    el.classList.toggle('is-open', now.open);
  };
  update();
  setInterval(update, 60_000);
  initMap(root);
}
