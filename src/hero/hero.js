import { ScrollTrigger, gsap, reducedMotion } from '../lib/motion.js';
import { Stage } from './stage.js';

// How far you scroll through the opening, in screen heights.
const LENGTH = 4.5;

// When each thing happens, as a share of that scroll: 0 is the top, 1 the end of the opening.
// Single numbers are when a line of text moves; pairs are where a part of the picture runs.
// After the wash the clean car holds for a moment, then the page scrolls on.
const AT = {
  drift: [0, 1],
  arriveLeaves: 0.05,
  rinseArrives: 0.09,
  wash: [0.12, 0.86],
};

export class Hero {
  constructor(root, plan) {
    this.root = root;
    this.beats = [...root.querySelectorAll('[data-beat]')].map((beat) => ({
      lines: [...beat.querySelectorAll('.line > span')],
      fades: [...beat.querySelectorAll('[data-fade]')],
    }));
    this.cue = root.querySelector('[data-cue]');
    this.meter = root.querySelector('[data-meter]');
    this.meterValue = root.querySelector('[data-meter-value]');
    this.stage = new Stage(root.querySelector('[data-stage]'), plan, { still: reducedMotion });

    gsap.set(this.beats.flatMap((beat) => beat.lines), { yPercent: 112 });
    gsap.set([...this.beats.flatMap((beat) => beat.fades), this.cue, this.meter], { autoAlpha: 0 });
  }

  async load(onProgress) {
    await this.stage.load(onProgress);
    this.root.classList.add('is-ready');
  }

  /** The first line rises in once the intro has lifted. */
  reveal() {
    const [arrive] = this.beats;
    this.revealing = gsap
      .timeline({ onComplete: () => (this.revealing = null) })
      .to(arrive.lines, { yPercent: 0, duration: reducedMotion ? 0.01 : 1.3, ease: 'expo.out', stagger: 0.09 })
      .to([...arrive.fades, this.cue], { autoAlpha: 1, duration: 0.8 }, reducedMotion ? 0 : 0.35);
  }

  /** Ties the opening to the scroll. Call right after reveal(): scrolling finishes the reveal at once. */
  build() {
    const [arrive, rinse] = this.beats;
    const s = this.stage.state;
    const timeline = gsap.timeline({ defaults: { ease: 'none' }, onUpdate: () => this.update() });
    const run = (key, [from, to], target = 1) => timeline.to(s, { [key]: target, duration: to - from }, from);

    run('drift', AT.drift, 1.07);
    run('wash', AT.wash);
    timeline.fromTo(this.cue, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.03, immediateRender: false }, 0.01);
    this.leave(timeline, arrive, AT.arriveLeaves);
    this.enter(timeline, rinse, AT.rinseArrives);
    // The meter stays up once the wash is done, reading 100%.
    timeline.fromTo(this.meter, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.03, immediateRender: false }, AT.wash[0]);
    timeline.set({}, {}, 1);

    const trigger = ScrollTrigger.create({
      trigger: this.root,
      start: 'top top',
      end: () => `+=${innerHeight * LENGTH}`,
      pin: true,
      scrub: true,
      animation: timeline,
      invalidateOnRefresh: true,
      onToggle: (self) => (self.isActive ? this.stage.start() : this.stage.stop()),
      onUpdate: (self) => self.progress > 0 && this.revealing?.progress(1),
    });
    if (trigger.isActive || trigger.progress === 0) this.stage.start();
  }

  update() {
    this.stage.invalidate();
    this.meterValue.textContent = `${Math.round(this.stage.state.wash * 100)}%`;
  }

  enter(timeline, beat, at) {
    timeline.fromTo(
      beat.lines,
      { yPercent: 112 },
      { yPercent: 0, duration: 0.045, ease: 'power3.out', stagger: 0.008, immediateRender: false },
      at,
    );
    timeline.fromTo(beat.fades, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.03, immediateRender: false }, at + 0.015);
  }

  leave(timeline, beat, at) {
    timeline.fromTo(
      beat.lines,
      { yPercent: 0 },
      { yPercent: -112, duration: 0.035, ease: 'power2.in', stagger: 0.006, immediateRender: false },
      at,
    );
    timeline.fromTo(beat.fades, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.025, immediateRender: false }, at);
  }
}
