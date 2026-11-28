import { ScrollTrigger, scrollToTarget } from '../lib/motion.js';

/** Links within the page glide there; the bar gains a backing once the opening is over. */
export function initNav() {
  const nav = document.querySelector('[data-nav]');
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const target = link.getAttribute('href') === '#top' ? document.body : document.querySelector(link.getAttribute('href'));
    if (!target) return;
    event.preventDefault();
    scrollToTarget(target);
  });
  ScrollTrigger.create({
    trigger: '#services',
    start: 'top 72px',
    end: 'max',
    toggleClass: { targets: nav, className: 'is-solid' },
  });
}
