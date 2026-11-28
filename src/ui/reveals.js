import { gsap, reducedMotion } from '../lib/motion.js';

/** Headlines rise line by line, and blocks fade up, as they come into view. Once each. */
export function initReveals() {
  if (reducedMotion) return;
  for (const title of document.querySelectorAll('[data-rise]')) {
    gsap.from(title.querySelectorAll('.line > span'), {
      yPercent: 112,
      duration: 1.3,
      ease: 'expo.out',
      stagger: 0.08,
      scrollTrigger: { trigger: title, start: 'top 88%', once: true },
    });
  }
  for (const block of document.querySelectorAll('[data-reveal]')) {
    gsap.from(block, {
      y: 36,
      autoAlpha: 0,
      duration: 1.2,
      ease: 'expo.out',
      scrollTrigger: { trigger: block, start: 'top 90%', once: true },
    });
  }
}
