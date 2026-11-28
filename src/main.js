import '@fontsource-variable/archivo/wdth.css';
import './styles/base.css';
import './styles/site.css';

import { Hero } from './hero/hero.js';
import { ScrollTrigger, fontsReady, gsap, lockScroll, startSmoothScroll } from './lib/motion.js';
import { initBooking } from './sections/booking.js';
import { initProof } from './sections/proof.js';
import { initServices } from './sections/services.js';
import { initVisit } from './sections/visit.js';
import { Intro } from './ui/intro.js';
import { initNav } from './ui/nav.js';
import { personalisation, personalise } from './ui/personalise.js';
import { initReveals } from './ui/reveals.js';

async function start() {
  scrollTo(0, 0);
  personalise(personalisation());
  startSmoothScroll();
  lockScroll(true);
  const intro = new Intro(document.querySelector('[data-intro]'));
  intro.show();

  const booking = initBooking(document.querySelector('#book'));
  initServices(document.querySelector('#services'), { onBook: (choice) => booking.preselect(choice) });
  initProof(document.querySelector('#proof'));
  initVisit(document.querySelector('#visit'));

  try {
    // plan.json says where the car and the bonnet sit in each still; `npm run media` writes it.
    const plan = await fetch('media/hero/plan.json').then((response) => response.json());
    const hero = new Hero(document.querySelector('[data-hero]'), plan);
    if (import.meta.env.DEV) window.obsidian = hero;
    await Promise.all([hero.load((share) => intro.progress(share)), fontsReady()]);

    await intro.hide();
    gsap.to('[data-nav]', { autoAlpha: 1, duration: 0.8 });
    hero.reveal();
    hero.build();
  } catch (error) {
    console.error(error);
    await intro.hide();
    gsap.set('[data-nav]', { autoAlpha: 1 });
  }
  initNav();
  initReveals();
  // Measure once scrolling is unlocked, when the page has its final width.
  lockScroll(false);
  ScrollTrigger.refresh();
}

start();
