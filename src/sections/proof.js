import { ScrollTrigger, gsap, reducedMotion } from '../lib/motion.js';

/** Before-and-after sliders. Each one sweeps across once as it comes into view, to show it moves. */
export function initProof(root) {
  for (const figure of root.querySelectorAll('[data-compare]')) {
    const frame = figure.querySelector('.compare__frame');
    const input = frame.querySelector('input[type="range"]');
    // Set on the frame itself: it holds the default position, so a value set higher up wouldn't reach.
    const set = (value) => frame.style.setProperty('--pos', `${value}%`);
    input.addEventListener('input', () => set(input.value));
    set(input.value);
    if (reducedMotion) continue;
    ScrollTrigger.create({
      trigger: figure,
      start: 'top 72%',
      once: true,
      // Made before the opening's pin exists, so it measures after it.
      refreshPriority: -1,
      onEnter: () => {
        const sweep = { value: 92 };
        gsap.to(sweep, {
          value: 50,
          duration: 1.8,
          ease: 'expo.inOut',
          onUpdate: () => {
            input.value = sweep.value;
            set(sweep.value);
          },
        });
      },
    });
  }
}
