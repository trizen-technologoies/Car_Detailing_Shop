import { DROP_OFFS, dayKey, describe, fromKey, openDays, saveBooking, shortDay, takenTimes } from '../data/booking.js';
import { PACKAGES, SIZES, STUDIO, money, packageById, priceFor, sizeById } from '../data/studio.js';
import { ScrollTrigger, gsap, reducedMotion, scrollToTarget } from '../lib/motion.js';

const radio = (name, value, checked, body, disabled = false) => `
  <label class="choice${disabled ? ' is-taken' : ''}">
    <input type="radio" name="${name}" value="${value}"${checked ? ' checked' : ''}${disabled ? ' disabled' : ''} />
    <span class="choice__body">${body}</span>
  </label>`;

/**
 * The booking: car, work, a day and a drop-off time, then a name and a mobile. Most of it starts
 * chosen, so booking really does take thirty seconds. Confirming shows the text the customer would
 * get, and keeps the booking in this browser so the owner's side can show it.
 */
export function initBooking(root) {
  const form = root.querySelector('[data-book-form]');
  const sizes = root.querySelector('[data-sizes]');
  const work = root.querySelector('[data-work]');
  const daysEl = root.querySelector('[data-days]');
  const timesEl = root.querySelector('[data-times]');
  const collect = root.querySelector('[data-collect]');
  const error = root.querySelector('[data-book-error]');
  const booked = root.querySelector('[data-booked]');
  const sum = Object.fromEntries([...root.querySelectorAll('[data-sum]')].map((el) => [el.dataset.sum, el]));
  const days = openDays(8);

  const state = { size: 'performance', work: 'ceramic', day: dayKey(days[0]), time: null, collect: false };

  root.querySelector('[data-collect-price]').textContent = `+${money(STUDIO.collectionPrice)}`;
  root.querySelector('[data-collect-miles]').textContent = `within ${STUDIO.collectionMiles} miles`;

  function renderSizes() {
    sizes.innerHTML = SIZES.map((s) =>
      radio('size', s.id, s.id === state.size, `<strong>${s.name}</strong><em>${s.examples}</em>`),
    ).join('');
  }

  function renderWork() {
    const size = sizeById(state.size);
    work.innerHTML = PACKAGES.map((pkg) =>
      radio(
        'work',
        pkg.id,
        pkg.id === state.work,
        `<strong>${pkg.name}</strong><em>${pkg.length}</em><b>${money(priceFor(pkg, size))}</b>`,
      ),
    ).join('');
  }

  function renderDays() {
    daysEl.innerHTML = days
      .map((day) => {
        const [weekday, date] = [
          day.toLocaleDateString('en-GB', { weekday: 'short' }),
          day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
        ];
        return radio('day', dayKey(day), dayKey(day) === state.day, `<strong>${weekday}</strong><em>${date}</em>`);
      })
      .join('');
  }

  function renderTimes() {
    const taken = takenTimes(fromKey(state.day));
    if (!state.time || taken.includes(state.time)) state.time = DROP_OFFS.find((t) => !taken.includes(t));
    timesEl.innerHTML = DROP_OFFS.map((time) => {
      const isTaken = taken.includes(time);
      return radio('time', time, time === state.time, `<strong>${time}</strong><em>${isTaken ? 'Taken' : 'Free'}</em>`, isTaken);
    }).join('');
  }

  function total() {
    return priceFor(packageById(state.work), sizeById(state.size)) + (state.collect ? STUDIO.collectionPrice : 0);
  }

  function renderSummary() {
    const pkg = packageById(state.work);
    sum.car.textContent = sizeById(state.size).name;
    sum.work.textContent = pkg.name;
    sum.when.textContent = `${shortDay(fromKey(state.day))} · ${state.time}`;
    sum.handover.textContent = state.collect ? 'We collect and deliver' : 'You drop it off';
    sum.back.textContent = pkg.days === 0 ? 'Same day' : `${pkg.length} later`;
    sum.total.textContent = money(total());
  }

  function render() {
    renderSizes();
    renderWork();
    renderDays();
    renderTimes();
    renderSummary();
  }

  form.addEventListener('change', (event) => {
    const { name, value, checked } = event.target;
    if (name === 'size') {
      state.size = value;
      renderWork();
    } else if (name === 'work') state.work = value;
    else if (name === 'day') {
      state.day = value;
      renderTimes();
    } else if (name === 'time') state.time = value;
    else if (name === 'collect') state.collect = checked;
    else return;
    renderSummary();
  });

  function fail(message, field) {
    error.textContent = message;
    field.focus();
    if (!reducedMotion) gsap.fromTo(error, { x: -6 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, 0.3)' });
  }

  function confirm(event) {
    event?.preventDefault();
    const name = form.elements.name.value.trim();
    const phone = form.elements.phone.value.trim();
    if (!name) return fail('Just your name, and you’re booked in.', form.elements.name);
    if (phone.replace(/\D/g, '').length < 10) return fail('A mobile number, so we can text to confirm.', form.elements.phone);
    error.textContent = '';
    const booking = { ...state, name, phone, email: form.elements.email.value.trim(), total: total(), at: Date.now() };
    saveBooking(booking);
    showBooked(booking);
  }

  form.addEventListener('submit', confirm);
  root.querySelector('[data-confirm]').addEventListener('click', confirm);

  function showBooked(booking) {
    const said = describe(booking);
    booked.querySelector('[data-booked-name]').textContent = `${said.first}.`;
    booked.querySelector('[data-booked-when]').textContent =
      `${said.work.name} · ${said.size.name} · ${said.when} · ${said.total}`;
    const sms = booked.querySelector('[data-sms]');
    const typing = booked.querySelector('[data-typing]');
    sms.textContent = said.text;
    booked.querySelector('[data-phone-time]').textContent = new Date().toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    });

    root.classList.add('is-booked');
    booked.hidden = false;
    // The section just got shorter, so everything below it moved up.
    ScrollTrigger.refresh();
    scrollToTarget(root);
    booked.querySelector('h3').focus({ preventScroll: true });
    if (reducedMotion) {
      typing.hidden = true;
      sms.hidden = false;
      return;
    }
    typing.hidden = false;
    sms.hidden = true;
    gsap
      .timeline()
      .from(booked.querySelectorAll('[data-booked-rise]'), { y: 30, autoAlpha: 0, duration: 1, ease: 'expo.out', stagger: 0.08 })
      .from(booked.querySelector('.phone'), { y: 60, autoAlpha: 0, duration: 1.2, ease: 'expo.out' }, 0.1)
      .call(() => {
        typing.hidden = true;
        sms.hidden = false;
      }, null, 1.9)
      .from(sms, { y: 12, scale: 0.96, autoAlpha: 0, duration: 0.6, ease: 'back.out(1.6)', transformOrigin: 'left bottom' }, 1.9);
  }

  root.querySelector('[data-book-again]').addEventListener('click', () => {
    root.classList.remove('is-booked');
    booked.hidden = true;
    ScrollTrigger.refresh();
    scrollToTarget(root);
  });

  render();

  return {
    /** Arriving from a "Book this" button: that car and that work, already chosen. */
    preselect({ size, work: pkg }) {
      state.size = size;
      state.work = pkg;
      render();
      scrollToTarget(root);
    },
  };
}
