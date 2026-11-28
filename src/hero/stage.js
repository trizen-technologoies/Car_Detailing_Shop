import { clamp, gsap, portrait } from '../lib/motion.js';
import { WATER, Water } from './water.js';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => image.decode().catch(() => {}).then(() => resolve(image));
    image.onerror = () => reject(new Error(`Couldn't load ${src}`));
    image.src = src;
  });
}

/**
 * The opening, drawn on one canvas: the clean car with the dirty car over it, cut along a sheet of
 * rinse water that crosses the screen as you scroll. Everything left of the water is clean,
 * everything right of it still dirty.
 *
 * Everything is set through `state` by the scroll (see hero.js).
 */
export class Stage {
  constructor(canvas, plan, { still = false } = {}) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.plans = plan;
    this.state = {
      drift: 1, // a slow push in while the car is washed
      wash: 0, // where the rinse water is: off the left edge at 0, off the right at 1
    };
    this.water = new Water({ still });
    this.images = {};
    this.lastLine = null;
    this.running = false;
    this.changed = true;
    this.tick = this.tick.bind(this);
    this.resize = this.resize.bind(this);
  }

  /** Phones and other tall screens get the portrait stills; everything else the landscape ones. */
  async loadShot(shot, onProgress) {
    let loaded = 0;
    const [clean, dirty] = await Promise.all(
      ['clean', 'dirty'].map((name) =>
        loadImage(`media/hero/${shot}/${name}.webp`).then((image) => {
          onProgress?.(++loaded / 2);
          return image;
        }),
      ),
    );
    this.shot = shot;
    this.plan = this.plans[shot];
    this.images = { clean, dirty };
    this.changed = true;
  }

  async load(onProgress) {
    await this.loadShot(portrait() ? 'tall' : 'wide', onProgress);
    addEventListener('resize', this.resize);
    this.resize();
  }

  resize() {
    this.ratio = Math.min(devicePixelRatio || 1, 1.75);
    this.canvas.width = Math.round(this.canvas.clientWidth * this.ratio);
    this.canvas.height = Math.round(this.canvas.clientHeight * this.ratio);
    // Turning a phone or a tablet swaps between the portrait and landscape stills.
    const shot = portrait() ? 'tall' : 'wide';
    if (shot !== this.shot && !this.switching) {
      this.switching = true;
      this.loadShot(shot)
        .catch(console.error)
        .finally(() => (this.switching = false));
    }
    this.changed = true;
    this.draw();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.changed = true;
    gsap.ticker.add(this.tick);
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    gsap.ticker.remove(this.tick);
    this.water.clear();
    this.draw();
  }

  invalidate() {
    this.changed = true;
  }

  get washing() {
    return this.state.wash > 0 && this.state.wash < 1;
  }

  tick(time, deltaMs) {
    const dt = Math.min(deltaMs / 1000, 1 / 20);
    if (this.washing || this.water.active) {
      const { width, height } = this.canvas;
      const line = this.lineX();
      const moved = this.lastLine == null ? 0 : line - this.lastLine;
      this.lastLine = line;
      this.water.update(dt, {
        line,
        width,
        height,
        ratio: this.ratio,
        car: this.carBox(this.carRect()),
        moved,
        onScreen: this.washing && this.onScreen(line),
      });
      this.changed = true;
    }
    if (this.changed) {
      this.changed = false;
      this.draw();
    }
  }

  /** Where the stills sit: covering the canvas, kept centred on the car, pushed in by `drift`. */
  carRect() {
    const { width, height } = this.canvas;
    const { clean } = this.images;
    const scale = Math.max(width / clean.naturalWidth, height / clean.naturalHeight) * this.state.drift;
    const w = clean.naturalWidth * scale;
    const h = clean.naturalHeight * scale;
    const { x: fx, y: fy } = this.plan.focus;
    return { x: clamp(width / 2 - fx * w, width - w, 0), y: clamp(height / 2 - fy * h, height - h, 0), w, h };
  }

  carBox(rect) {
    const { car } = this.plan;
    return {
      left: rect.x + car.left * rect.w,
      right: rect.x + car.right * rect.w,
      top: rect.y + car.top * rect.h,
      bottom: rect.y + car.bottom * rect.h,
    };
  }

  lineX() {
    const margin = (WATER.glow + WATER.wobble * 2) * this.ratio;
    return -margin + (this.canvas.width + margin * 2) * this.state.wash;
  }

  onScreen(line) {
    const reach = WATER.glow * this.ratio;
    return line > -reach && line < this.canvas.width + reach;
  }

  draw() {
    if (!this.images.clean) return;
    const c = this.context;
    const { width, height } = this.canvas;
    const { clean, dirty } = this.images;
    const r = this.carRect();
    const line = this.lineX();
    const sway = WATER.wobble * 2 * this.ratio;
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;

    if (this.state.wash >= 1 || line >= width + sway) {
      c.drawImage(clean, r.x, r.y, r.w, r.h);
    } else if (line <= -sway) {
      c.drawImage(dirty, r.x, r.y, r.w, r.h);
    } else {
      c.drawImage(clean, r.x, r.y, r.w, r.h);
      // The dirty car, only to the right of the water.
      c.save();
      this.water.traceDirtySide(c, line, width, height, this.ratio);
      c.clip();
      c.drawImage(dirty, r.x, r.y, r.w, r.h);
      c.restore();
    }

    if (this.washing || this.water.active) {
      this.water.draw(c, { line, height, ratio: this.ratio, onScreen: this.washing && this.onScreen(line) });
    }
  }
}
