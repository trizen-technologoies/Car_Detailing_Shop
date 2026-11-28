import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
gsap.defaults({ ease: 'power3.out' });

export { gsap, ScrollTrigger };

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const portrait = () => innerWidth / innerHeight < 0.8;

let lenis = null;

export function startSmoothScroll() {
  history.scrollRestoration = 'manual';
  if (reducedMotion) return;
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

export function lockScroll(locked) {
  document.documentElement.classList.toggle('is-locked', locked);
  if (!lenis) return;
  if (locked) lenis.stop();
  else lenis.start();
}

/** Glides to an element or a selector. */
export function scrollToTarget(target, { immediate = false } = {}) {
  const element = typeof target === 'string' ? document.querySelector(target) : target;
  if (!element) return;
  if (lenis) lenis.scrollTo(element, { immediate, duration: 1.6, easing: (t) => 1 - (1 - t) ** 4 });
  else element.scrollIntoView({ behavior: immediate || reducedMotion ? 'auto' : 'smooth' });
}

export function fontsReady(limit = 2500) {
  return Promise.race([document.fonts.ready, wait(limit)]);
}

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A promise wrapper for a GSAP tween or timeline. */
export const done = (animation) => new Promise((resolve) => animation.eventCallback('onComplete', resolve));

export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
