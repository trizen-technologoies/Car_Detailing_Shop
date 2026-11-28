import { done, gsap, reducedMotion } from '../lib/motion.js';

/** The wordmark that holds the screen while the car loads, then lifts away. */
export class Intro {
  constructor(root) {
    this.root = root;
    this.letters = root.querySelectorAll('[data-intro-word] .mask > span');
    this.note = root.querySelector('[data-intro-note]');
    this.bar = root.querySelector('[data-intro-bar]');
    this.shown = null;
  }

  show() {
    if (reducedMotion) {
      gsap.set(this.letters, { yPercent: 0 });
      this.shown = Promise.resolve();
      return;
    }
    this.shown = done(
      gsap
        .timeline()
        .fromTo(this.letters, { yPercent: 110 }, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.05 })
        .fromTo(this.note, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6 }, 0.4),
    );
  }

  progress(share) {
    gsap.to(this.bar, { scaleX: share, duration: 0.5, ease: 'power2.out', overwrite: true });
  }

  async hide() {
    await this.shown;
    gsap.to(this.bar, { scaleX: 1, duration: 0.25, overwrite: true });
    if (reducedMotion) {
      await done(gsap.to(this.root, { autoAlpha: 0, duration: 0.3 }));
    } else {
      await done(
        gsap
          .timeline({ delay: 0.25 })
          .to(this.letters, { yPercent: -110, duration: 0.7, ease: 'power3.in', stagger: 0.03 })
          .to(this.note, { autoAlpha: 0, duration: 0.3 }, 0)
          .to(this.root, { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, 0.45),
      );
    }
    this.root.hidden = true;
  }
}
