/** A steady pseudo-random number from 0 to 1 for any input, so the water flickers without noise. */
export const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// The look of the water. Sizes are in CSS pixels; speeds in pixels per second.
export const WATER = {
  wobble: 7, // how far the edge of the water sways either side
  foam: { width: [14, 34], height: [16, 36], step: 4 }, // the soft blobs that make up the sheet
  strands: [-10, -6, -3, 1, 4, 8, 12], // falling streams inside the sheet, offset from its edge
  flow: 460, // how fast the water runs down the sheet
  glow: 54, // half-width of the mist around the line
  spray: { base: 260, perSpeed: 3200, max: 1100 }, // droplets per second, and the most alive at once
  puffs: { rate: 26, max: 70 }, // clouds of fine mist thrown ahead of the line
  gravity: 900,
};

const COLOUR = { water: '#eef5fa', run: '230, 240, 248' };

/** A soft round dot, drawn once and stretched into foam, mist and beads. */
function softDot(size = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(240, 246, 250, 1)');
  g.addColorStop(0.35, 'rgba(240, 246, 250, 0.62)');
  g.addColorStop(1, 'rgba(240, 246, 250, 0)');
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return canvas;
}

/**
 * The rinse water: a sheet that sways and runs downwards, droplets thrown off it, mist drifting
 * ahead of it, and rinse running down the paint behind it. `line` is where the sheet stands, in
 * canvas pixels; `ratio` is the canvas's pixels per CSS pixel.
 */
export class Water {
  constructor({ still = false } = {}) {
    this.still = still;
    this.time = 0;
    this.particles = [];
    this.puffs = [];
    this.runs = [];
    this.dot = softDot();
  }

  clear() {
    this.particles.length = 0;
    this.puffs.length = 0;
    this.runs.length = 0;
  }

  get active() {
    return this.particles.length > 0 || this.puffs.length > 0 || this.runs.length > 0;
  }

  /** The edge of the water at height y: it sways a little, and the sway runs downwards. */
  edgeAt(y, line, ratio) {
    const t = this.still ? 0 : this.time;
    const v = y / ratio;
    const sway =
      0.55 * Math.sin(v * 0.0105 - t * 2.4) +
      0.3 * Math.sin(v * 0.027 - t * 3.6 + 1.7) +
      0.15 * Math.sin(v * 0.063 - t * 5.4 + 0.4);
    return line + WATER.wobble * ratio * sway;
  }

  /** Traces the area right of the water, where the car is still dirty. */
  traceDirtySide(c, line, width, height, ratio) {
    c.beginPath();
    c.moveTo(width, 0);
    const step = 6 * ratio;
    for (let v = 0; v <= height + step; v += step) c.lineTo(this.edgeAt(v, line, ratio), v);
    c.lineTo(width, height + step);
    c.closePath();
  }

  /** Moves everything on by dt seconds. `moved` is how far the line moved since last time. */
  update(dt, { line, width, height, ratio, car, moved, onScreen }) {
    if (this.still) return;
    this.time += dt;
    if (onScreen) this.spawn(dt, line, width, height, ratio, car, moved);
    const gravity = WATER.gravity * ratio;
    for (const p of this.particles) {
      p.age += dt;
      p.vy += gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const p of this.puffs) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 0.8 * dt;
    }
    this.puffs = this.puffs.filter((p) => p.age < p.life);
    for (const r of this.runs) {
      r.age += dt;
      r.length += r.speed * dt;
      r.speed *= 1 - 0.6 * dt;
    }
    this.runs = this.runs.filter((r) => r.age < r.life);
  }

  spawn(dt, line, width, height, ratio, car, moved) {
    const s = ratio;
    const speed = Math.abs(moved) / width / Math.max(dt, 1e-3);
    const howMany = (rate) => {
      const n = rate * dt;
      return Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    };

    // Droplets: most are thrown forwards onto the dirt, some back over the clean paint.
    const drops = howMany(WATER.spray.base + WATER.spray.perSpeed * speed);
    for (let i = 0; i < drops && this.particles.length < WATER.spray.max; i += 1) {
      const y = Math.random() * height;
      const ahead = Math.random() < 0.72;
      this.particles.push({
        x: this.edgeAt(y, line, s),
        y,
        vx: (ahead ? 1 : -1) * (60 + Math.random() * 280) * s,
        vy: (-120 + Math.random() * 150) * s,
        size: (0.8 + Math.random() * 1.8) * s,
        life: 0.18 + Math.random() * 0.34,
        age: 0,
      });
    }

    // Mist: soft clouds drifting ahead of the water.
    const puffs = howMany(WATER.puffs.rate * (1 + speed * 6));
    for (let i = 0; i < puffs && this.puffs.length < WATER.puffs.max; i += 1) {
      const y = Math.random() * height;
      this.puffs.push({
        x: this.edgeAt(y, line, s),
        y,
        vx: (30 + Math.random() * 140) * s,
        vy: (-18 + Math.random() * 30) * s,
        size: (26 + Math.random() * 60) * s,
        life: 0.8 + Math.random(),
        age: 0,
      });
    }

    // Rinse running down the paint, just behind the line, as it moves forwards over the car.
    if (moved > 0 && line > car.left && line < car.right) {
      const runs = Math.min(6, Math.ceil((moved / s) * 0.09));
      for (let i = 0; i < runs; i += 1) {
        this.runs.push({
          x: line - (6 + Math.random() * 28) * s,
          y: car.top + (car.bottom - car.top) * (0.08 + Math.random() * 0.62),
          length: 0,
          speed: (60 + Math.random() * 150) * s,
          width: (0.7 + Math.random() * 1.2) * s,
          life: 1.2 + Math.random() * 1.4,
          age: 0,
        });
      }
    }
  }

  /** Draws everything: rinse and mist under the sheet, then the sheet, then droplets on top. */
  draw(c, { line, height, ratio, onScreen, alpha = 1 }) {
    c.save();
    c.globalAlpha = alpha;
    this.drawRuns(c, alpha);
    this.drawPuffs(c, alpha);
    if (onScreen) this.drawSheet(c, line, height, ratio, alpha);
    this.drawSpray(c, alpha);
    c.restore();
  }

  drawRuns(c, alpha) {
    for (const r of this.runs) {
      const fade = 1 - r.age / r.life;
      const gradient = c.createLinearGradient(r.x, r.y, r.x, r.y + r.length);
      gradient.addColorStop(0, `rgba(${COLOUR.run}, 0)`);
      gradient.addColorStop(0.7, `rgba(${COLOUR.run}, ${0.22 * fade})`);
      gradient.addColorStop(1, `rgba(${COLOUR.run}, ${0.5 * fade})`);
      c.globalAlpha = alpha;
      c.fillStyle = gradient;
      c.fillRect(r.x - r.width / 2, r.y, r.width, r.length);
      // The bead at the front of the run catches the light.
      const bead = r.width * 3.2;
      c.globalAlpha = 0.7 * fade * alpha;
      c.drawImage(this.dot, r.x - bead / 2, r.y + r.length - bead / 2, bead, bead);
    }
  }

  drawPuffs(c, alpha) {
    if (!this.puffs.length) return;
    c.globalCompositeOperation = 'screen';
    for (const p of this.puffs) {
      const life = p.age / p.life;
      c.globalAlpha = 0.11 * Math.sin(Math.PI * life) * alpha;
      const size = p.size * (0.7 + life * 0.6);
      c.drawImage(this.dot, p.x - size / 2, p.y - size / 2, size, size);
    }
    c.globalCompositeOperation = 'source-over';
  }

  drawSheet(c, line, height, s, alpha) {
    const glow = WATER.glow * s;
    const t = this.still ? 0 : this.time;

    // Mist hanging around the sheet of water.
    c.globalCompositeOperation = 'screen';
    c.globalAlpha = alpha;
    const mist = c.createLinearGradient(line - glow, 0, line + glow, 0);
    mist.addColorStop(0, 'rgba(200, 222, 238, 0)');
    mist.addColorStop(0.42, 'rgba(214, 232, 244, 0.26)');
    mist.addColorStop(0.58, 'rgba(214, 232, 244, 0.26)');
    mist.addColorStop(1, 'rgba(200, 222, 238, 0)');
    c.fillStyle = mist;
    c.fillRect(line - glow, 0, glow * 2, height);
    c.globalCompositeOperation = 'source-over';

    // The sheet: soft, stretched blobs of foam that run downwards and change size as they go.
    const { width: fw, height: fh, step: fstep } = WATER.foam;
    const step = fstep * s;
    for (let v = -step * 4; v < height + step * 4; v += step) {
      const band = Math.floor((v / s - t * WATER.flow) / fstep);
      const n = hash(band);
      const m = hash(band * 1.91 + 4.3);
      const flicker = hash(band * 7.7 + Math.floor(t * 18));
      const w = (fw[0] + (fw[1] - fw[0]) * n) * s;
      const h = (fh[0] + (fh[1] - fh[0]) * m) * s;
      c.globalAlpha = (0.3 + 0.45 * flicker) * alpha;
      c.drawImage(this.dot, this.edgeAt(v, line, s) - w / 2 + (m - 0.5) * 9 * s, v - h / 2, w, h);
    }

    // Streams of water falling inside the sheet, broken into lengths that run downwards.
    c.strokeStyle = COLOUR.water;
    c.lineCap = 'round';
    const segment = 12;
    WATER.strands.forEach((offset, strand) => {
      const speed = WATER.flow * (0.85 + 0.3 * hash(strand + 0.5));
      for (let v = -segment * s; v < height + segment * s; v += segment * s) {
        const band = Math.floor((v / s - t * speed) / segment);
        const n = hash(band * 1.37 + strand * 17.1);
        if (n < 0.3) continue;
        c.globalAlpha = (0.18 + 0.5 * (n - 0.3)) * alpha;
        c.lineWidth = (0.8 + 1.4 * hash(band + strand * 3.3)) * s;
        c.beginPath();
        c.moveTo(this.edgeAt(v, line, s) + offset * s, v);
        c.lineTo(this.edgeAt(v + segment * s * 0.8, line, s) + offset * s, v + segment * s * 0.8);
        c.stroke();
      }
    });

    // The soft bright edge of the water, where it meets the dirt.
    c.globalAlpha = 0.5 * alpha;
    c.lineWidth = 1.3 * s;
    c.beginPath();
    const edgeStep = 6 * s;
    for (let v = 0; v <= height + edgeStep; v += edgeStep) {
      const wiggle = (hash(Math.floor((v / s - t * WATER.flow) / 6)) - 0.5) * 0.9 * s;
      c.lineTo(this.edgeAt(v, line, s) + wiggle, v);
    }
    c.stroke();
  }

  drawSpray(c, alpha) {
    if (!this.particles.length) return;
    c.strokeStyle = COLOUR.water;
    c.lineCap = 'round';
    for (const p of this.particles) {
      c.globalAlpha = 0.9 * (1 - p.age / p.life) * alpha;
      c.lineWidth = p.size;
      c.beginPath();
      c.moveTo(p.x, p.y);
      // A short streak along the way it's flying, like a droplet caught by the camera.
      c.lineTo(p.x - p.vx * 0.014, p.y - p.vy * 0.014);
      c.stroke();
    }
  }
}
