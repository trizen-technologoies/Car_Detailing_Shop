import { PACKAGES, SIZES, money, priceFor } from '../data/studio.js';
import { gsap, reducedMotion } from '../lib/motion.js';

/** Prices that change with the size of car. "Book this" carries the choice down to the booking. */
export function initServices(root, { onBook }) {
  const tabs = root.querySelector('[data-size-tabs]');
  const grid = root.querySelector('[data-packages]');
  let size = SIZES[0];

  tabs.innerHTML = SIZES.map(
    (s, i) => `
      <button type="button" role="radio" aria-checked="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-size="${s.id}">
        <span>${s.name}</span><em>${s.examples}</em>
      </button>`,
  ).join('');

  grid.innerHTML = PACKAGES.map(
    (pkg) => `
      <article class="package${pkg.featured ? ' package--featured' : ''}" data-reveal>
        <header class="package__head">
          <p class="label package__time">${pkg.length}</p>
          ${pkg.featured ? '<p class="package__flag">Most booked</p>' : ''}
        </header>
        <h3 class="package__name">${pkg.name}</h3>
        <p class="package__price"><span data-price="${pkg.id}">${money(priceFor(pkg, size))}</span><em>incl. VAT</em></p>
        <p class="package__line">${pkg.line}</p>
        <ul class="package__list">${pkg.includes.map((item) => `<li>${item}</li>`).join('')}</ul>
        <button type="button" class="button ${pkg.featured ? 'button--sheen' : 'button--ghost'}" data-book="${pkg.id}">
          <span>Book this</span>
        </button>
      </article>`,
  ).join('');

  const buttons = [...tabs.querySelectorAll('[data-size]')];
  const shown = Object.fromEntries(PACKAGES.map((pkg) => [pkg.id, { value: priceFor(pkg, size) }]));

  function choose(button, focus = false) {
    size = SIZES.find((s) => s.id === button.dataset.size);
    for (const b of buttons) {
      const on = b === button;
      b.setAttribute('aria-checked', on);
      b.tabIndex = on ? 0 : -1;
    }
    if (focus) button.focus();
    for (const pkg of PACKAGES) {
      const el = grid.querySelector(`[data-price="${pkg.id}"]`);
      const target = priceFor(pkg, size);
      if (reducedMotion) {
        el.textContent = money(target);
        continue;
      }
      gsap.to(shown[pkg.id], {
        value: target,
        duration: 0.7,
        ease: 'power3.out',
        overwrite: true,
        onUpdate: () => (el.textContent = money(Math.round(shown[pkg.id].value / 5) * 5)),
      });
    }
  }

  tabs.addEventListener('click', (event) => {
    const button = event.target.closest('[data-size]');
    if (button) choose(button);
  });
  tabs.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = buttons.findIndex((b) => b.getAttribute('aria-checked') === 'true');
    choose(buttons[(index + step + buttons.length) % buttons.length], true);
  });
  grid.addEventListener('click', (event) => {
    const button = event.target.closest('[data-book]');
    if (button) onBook({ size: size.id, work: button.dataset.book });
  });
}
