import { dayKey, loadBooking, openDays } from '../data/booking.js';
import { STUDIO, money, packageById, priceFor, sizeById } from '../data/studio.js';
import { gsap, reducedMotion } from '../lib/motion.js';
import { ago, buildLeads } from './leads.js';

/** The visitor types their own name and number, so anything from them is escaped before showing. */
const escape = (text) =>
  String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const SOURCE = { Website: 'web', ChatGPT: 'chatgpt', Google: 'google', Instagram: 'instagram', 'Missed call': 'call' };

// This week's numbers before the visitor's own booking is added.
const WEEK = { bookings: 13, value: 7140 };

/** When nobody has booked in this browser yet, the owner's side shows this booking instead. */
function exampleBooking() {
  const [day] = openDays(1);
  return {
    example: true,
    name: 'James Carter',
    phone: '07700 900123',
    size: 'performance',
    work: 'ceramic',
    day: dayKey(day),
    time: '09:30',
    collect: false,
    total: priceFor(packageById('ceramic'), sizeById('performance')),
    at: Date.now() - 40_000,
  };
}

function row(lead) {
  return `
    <tr class="${lead.yours ? 'is-yours' : ''}" data-lead="${lead.id}">
      <td class="leads__who">
        <button type="button" data-open="${lead.id}">${escape(lead.name)}</button>
        ${lead.yours ? '<span class="you">You</span>' : ''}
        <em>${ago(lead.at)}</em>
      </td>
      <td>${lead.size}</td>
      <td>${lead.work}</td>
      <td>${escape(lead.when)}</td>
      <td><span class="source source--${SOURCE[lead.source]}">${lead.source}</span></td>
      <td><span class="status status--${lead.tone}">${lead.status}</span></td>
      <td class="leads__next">${lead.next}</td>
    </tr>`;
}

function details(lead) {
  const facts = [
    ['When', lead.when],
    ['Phone', lead.phone ?? 'Not given'],
    ['Came from', lead.source],
    ['Status', lead.status],
    ...(lead.total ? [['Total', lead.total]] : []),
    ...(lead.yours ? [['Handover', lead.collect ? 'We collect' : 'Drop-off']] : []),
  ];
  return `
    <header class="drawer__head">
      <p class="label">${lead.yours ? 'Your booking · ' : ''}${ago(lead.at)}</p>
      <h2 id="drawer-title">${escape(lead.name)}</h2>
      <p class="drawer__sub">${lead.size} · ${lead.work}</p>
      <button type="button" class="drawer__close" data-close aria-label="Close">&times;</button>
    </header>
    <dl class="drawer__facts">
      ${facts.map(([term, value]) => `<div><dt>${term}</dt><dd>${escape(value)}</dd></div>`).join('')}
    </dl>
    <p class="label drawer__label">What happened</p>
    <ol class="timeline">
      ${lead.timeline
        .map(
          (step, i) =>
            `<li class="${step.done === undefined ? 'is-later' : 'is-done'}" data-step="${i}">
              <strong>${escape(step.text)}</strong><em>${escape(step.note)}</em>
            </li>`,
        )
        .join('')}
    </ol>
    ${lead.sms ? `<p class="label drawer__label">The text they got</p><p class="bubble">${escape(lead.sms)}</p>` : ''}
    ${
      lead.transcript
        ? `<p class="label drawer__label">The call</p>
           <div class="transcript">${lead.transcript
             .map(([who, line]) => `<p class="${who === 'AI' ? 'is-ai' : ''}"><b>${who}</b>${escape(line)}</p>`)
             .join('')}</div>`
        : ''
    }`;
}

function calendar(yours, leads) {
  const monday = new Date(yours.day);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const days = Array.from({ length: 6 }, (_, i) => {
    const day = new Date(monday);
    day.setDate(day.getDate() + i);
    return day;
  });

  // Two bays, six days: each job takes the first free bay from its day for as many days as it needs.
  const taken = [Array(6).fill(false), Array(6).fill(false)];
  const jobs = [];
  const place = (lead, from, pending = false) => {
    const needs = Math.max(1, packageById(lead.workId).days);
    for (let start = from; start < 6; start += 1) {
      for (let bay = 0; bay < 2; bay += 1) {
        const span = Math.min(needs, 6 - start);
        if (taken[bay].slice(start, start + span).some(Boolean)) continue;
        for (let d = start; d < start + span; d += 1) taken[bay][d] = true;
        jobs.push({ lead, start, span, bay, pending, more: needs > span });
        return;
      }
    }
  };
  place(yours, (yours.day.getDay() + 6) % 7);
  for (const lead of leads.slice(1)) if (lead.calendar) place(lead, lead.calendar.day, lead.calendar.pending);

  const same = (a, b) => a.toDateString() === b.toDateString();
  const head = days
    .map(
      (day, i) => `
        <div class="calendar__day${same(day, yours.day) ? ' is-yours' : ''}" style="grid-column:${i + 2}">
          <strong>${day.toLocaleDateString('en-GB', { weekday: 'short' })}</strong>
          <em>${day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</em>
        </div>`,
    )
    .join('');
  const bays = [0, 1]
    .map(
      (bay) =>
        `<div class="calendar__bay" style="grid-row:${bay + 2}">Bay ${bay + 1}</div>` +
        days.map((_, i) => `<div class="calendar__cell" style="grid-row:${bay + 2};grid-column:${i + 2}"></div>`).join(''),
    )
    .join('');
  const blocks = jobs
    .map(
      ({ lead, start, span, bay, pending, more }) => `
        <button type="button" class="job${lead.yours ? ' job--yours' : ''}${pending ? ' job--pending' : ''}"
          style="grid-row:${bay + 2};grid-column:${start + 2} / span ${span}" data-open="${lead.id}">
          <strong>${escape(lead.name)}${lead.yours ? ' <span class="you">You</span>' : ''}</strong>
          <em>${lead.work}${pending ? ' · pencilled in' : ''}${more ? ' · runs on' : ''}</em>
        </button>`,
    )
    .join('');
  return {
    week: `Week of ${monday.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`,
    html: `<div class="calendar__grid">${head}${bays}${blocks}</div>`,
  };
}

/**
 * The owner's side: a one-click login, then every lead this week with the visitor's own booking at
 * the top. It opens by itself, and its first steps tick off live: the text, the calendar, the owner's
 * phone. Then the calendar, with their car in its bay.
 */
export function initDashboard() {
  const booking = loadBooking() ?? exampleBooking();
  const leads = buildLeads(booking);
  const [yours] = leads;
  const byId = Object.fromEntries(leads.map((lead) => [lead.id, lead]));

  const hour = new Date().getHours();
  document.querySelector('[data-part-of-day]').textContent = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  document.querySelector('[data-today]').textContent = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  for (const el of document.querySelectorAll('[data-owner]')) el.textContent = STUDIO.owner;
  document.querySelector('[data-stat="week"]').textContent = WEEK.bookings + 1;
  document.querySelector('[data-stat="value"]').textContent = money(WEEK.value + booking.total);
  document.querySelector('[data-count]').textContent = leads.length;
  document.querySelector('[data-example]').hidden = !booking.example;

  document.querySelector('[data-leads]').innerHTML = leads.map(row).join('');
  const week = calendar(yours, leads);
  document.querySelector('[data-week]').textContent = week.week;
  document.querySelector('[data-calendar]').innerHTML = week.html;

  // Switching between leads and the calendar.
  const tabs = [...document.querySelectorAll('[data-view]')];
  const panels = [...document.querySelectorAll('[data-panel]')];
  function show(view) {
    for (const tab of tabs) tab.toggleAttribute('aria-current', tab.dataset.view === view);
    for (const panel of panels) panel.hidden = panel.dataset.panel !== view;
    if (!reducedMotion) {
      gsap.from(`[data-panel="${view}"] .view__body > *`, { y: 18, autoAlpha: 0, duration: 0.7, ease: 'expo.out', stagger: 0.04 });
    }
  }
  for (const tab of tabs) tab.addEventListener('click', () => show(tab.dataset.view));

  // The drawer with one lead's story.
  const drawer = document.querySelector('[data-drawer]');
  const scrim = document.querySelector('[data-scrim]');
  let opener = null;
  const ticks = [];

  function open(lead, { live = false } = {}) {
    opener = document.activeElement;
    ticks.splice(0).forEach(clearTimeout);
    drawer.innerHTML = details(lead);
    drawer.setAttribute('aria-hidden', 'false');
    drawer.classList.add('is-open');
    scrim.classList.add('is-open');
    drawer.querySelector('[data-close]').focus({ preventScroll: true });
    if (!live || reducedMotion) return;
    // The visitor's booking plays out: each automatic step ticks off at the moment it would.
    lead.timeline.forEach((step, i) => {
      if (!step.done) return;
      const item = drawer.querySelector(`[data-step="${i}"]`);
      item.className = 'is-waiting';
      ticks.push(
        setTimeout(() => {
          item.className = 'is-done is-new';
          gsap.from(item, { x: -10, duration: 0.6, ease: 'expo.out' });
        }, step.done * 1000),
      );
    });
  }

  function close() {
    ticks.splice(0).forEach(clearTimeout);
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    scrim.classList.remove('is-open');
    opener?.focus?.({ preventScroll: true });
  }

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-open]');
    if (trigger) return open(byId[trigger.dataset.open]);
    const cell = event.target.closest('tr[data-lead]');
    if (cell) return open(byId[cell.dataset.lead]);
    if (event.target.closest('[data-close]') || event.target === scrim) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && drawer.classList.contains('is-open')) close();
  });

  // The one-click login, then the dashboard comes in and opens the visitor's booking.
  const login = document.querySelector('[data-login]');
  const app = document.querySelector('[data-app]');
  document.querySelector('[data-login-form]').addEventListener('submit', (event) => {
    event.preventDefault();
    // The dashboard comes in underneath while the login fades away over it.
    app.hidden = false;
    if (reducedMotion) {
      login.hidden = true;
    } else {
      gsap.to(login, { autoAlpha: 0, scale: 1.03, duration: 0.7, ease: 'power2.inOut', onComplete: () => (login.hidden = true) });
      gsap
        .timeline({ delay: 0.25 })
        .from('.side', { x: -30, autoAlpha: 0, duration: 0.9, ease: 'expo.out' })
        .from('.top, .stat', { y: 24, autoAlpha: 0, duration: 0.9, ease: 'expo.out', stagger: 0.06 }, 0.1)
        .from('.leads tbody tr', { y: 16, autoAlpha: 0, duration: 0.7, ease: 'expo.out', stagger: 0.05 }, 0.35);
    }
    setTimeout(() => open(yours, { live: true }), reducedMotion ? 0 : 1600);
  });
  document.querySelector('[data-login-form] button').focus();
}
