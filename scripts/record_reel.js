/**
 * Records the demo as a video for outreach, about 40 seconds: the wash, the prices, a slider, a
 * booking, the owner's side picking it up, and the closing line. Frame by frame, so it is smooth.
 *
 *   npm run reel                               vertical 1080 x 1920, for Reels, TikTok and Shorts
 *   npm run reel -- --landscape                1920 x 1080, for LinkedIn, email and the website
 *   npm run reel -- --shop "Joe's Detailing" --town Leeds    personalised for one studio
 *
 * Needs the site built (`npm run build`), ffmpeg on the PATH, and Google Chrome or Edge. Set
 * CHROME_PATH if the browser is somewhere unusual. Videos are written to promo/.
 *
 * How it stays smooth: the page's clock is replaced with one this script moves on by exactly one
 * frame at a time (timers, animation frames, GSAP, and CSS animations and transitions), then each
 * frame is photographed. However long a frame takes to capture, the video plays at true speed.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FPS = 30;
const PORT = 4199;

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const landscape = args.includes('--landscape');
const shop = option('shop');
const town = option('town');

// The page is laid out at a real device's size, then captured at full resolution.
const FORMAT = landscape
  ? { width: 1280, height: 720, scale: 1.5, mobile: false, name: 'landscape' }
  : { width: 405, height: 720, scale: 1080 / 405, mobile: true, name: 'vertical' };

const slug = shop ? `-${shop.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}` : '';
const OUT = join(ROOT, 'promo', `obsidian-${FORMAT.name}${slug}.mp4`);
const FRAMES = join(tmpdir(), `obsidian-reel-${process.pid}`);

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ];
  const found = candidates.find((path) => path && existsSync(path));
  if (!found) throw new Error('Chrome not found. Set CHROME_PATH to your Chrome or Edge.');
  return found;
}

/** Replaces the page's clock before any of its scripts run. `window.__clock.advance(ms)` moves it on. */
function installClock() {
  const realFrame = window.requestAnimationFrame.bind(window);
  // The clock carries on from the last page, so a booking made a moment ago still reads "just now".
  let epoch = Date.now();
  try {
    epoch = Number(sessionStorage.getItem('reel:clock')) || epoch;
  } catch {
    // no storage: start from the real time
  }
  let now = 0;
  let nextId = 1;
  let frames = new Map();
  const timers = new Map();
  const started = new WeakMap();

  performance.now = () => now;
  Date.now = () => epoch + now;
  window.requestAnimationFrame = (callback) => {
    const id = nextId++;
    frames.set(id, callback);
    return id;
  };
  window.cancelAnimationFrame = (id) => frames.delete(id);
  const timer = (every) => (callback, delay = 0, ...rest) => {
    const id = nextId++;
    const wait = Math.max(every ? 1 : 0, Number(delay) || 0);
    timers.set(id, { at: now + wait, callback, rest, every: every ? wait : 0 });
    return id;
  };
  window.setTimeout = timer(false);
  window.setInterval = timer(true);
  window.clearTimeout = window.clearInterval = (id) => timers.delete(id);

  const run = (fn, ...rest) => {
    try {
      if (typeof fn === 'function') fn(...rest);
    } catch (error) {
      console.error(error);
    }
  };

  function runTimersUntil(end) {
    for (;;) {
      let next = null;
      for (const entry of timers) if (entry[1].at <= end && (!next || entry[1].at < next[1].at)) next = entry;
      if (!next) break;
      const [id, t] = next;
      now = Math.max(now, t.at);
      if (t.every) t.at += t.every;
      else timers.delete(id);
      run(t.callback, ...t.rest);
    }
    now = end;
  }

  /** CSS animations and transitions follow the same clock. */
  function syncCss() {
    for (const animation of document.getAnimations()) {
      if (!started.has(animation)) started.set(animation, now);
      animation.pause();
      const time = now - started.get(animation);
      const end = animation.effect?.getComputedTiming().endTime;
      if (Number.isFinite(end) && time >= end) animation.finish();
      else animation.currentTime = time;
    }
  }

  window.__clock = {
    advance(ms, step = 1000 / 60) {
      const end = now + ms;
      while (now < end - 1e-6) {
        runTimersUntil(Math.min(end, now + step));
        const due = frames;
        frames = new Map();
        for (const callback of due.values()) run(callback, now);
      }
      syncCss();
      try {
        sessionStorage.setItem('reel:clock', String(epoch + now));
      } catch {
        // no storage: each page starts from the real time
      }
    },
    realFrame: () => new Promise((done) => realFrame(() => done())),
  };
}

async function serve() {
  const vite = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const server = spawn(process.execPath, [vite, 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'pipe' });
  for (let tries = 0; tries < 50; tries += 1) {
    try {
      if ((await fetch(`http://localhost:${PORT}/`)).ok) return server;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  server.kill();
  throw new Error('The preview server did not start. Run `npm run build` first.');
}

const ease = {
  linear: (t) => t,
  inOut: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  sine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
};

async function record() {
  if (!existsSync(join(ROOT, 'dist', 'index.html'))) throw new Error('Build the site first: npm run build');
  rmSync(FRAMES, { recursive: true, force: true });
  mkdirSync(FRAMES, { recursive: true });
  mkdirSync(dirname(OUT), { recursive: true });

  const server = await serve();
  const browser = await puppeteer.launch({
    executablePath: findChrome(),
    headless: true,
    args: ['--hide-scrollbars', '--force-color-profile=srgb', '--mute-audio'],
  });
  let count = 0;

  try {
    const page = await browser.newPage();
    await page.setViewport({
      width: FORMAT.width,
      height: FORMAT.height,
      deviceScaleFactor: FORMAT.scale,
      isMobile: FORMAT.mobile,
      hasTouch: FORMAT.mobile,
    });
    await page.evaluateOnNewDocument(installClock);
    page.on('pageerror', (error) => console.error('page error:', error.message));

    const base = `http://localhost:${PORT}/`;
    const query = shop ? `?${new URLSearchParams({ shop, ...(town ? { town } : {}) })}` : '';
    const H = FORMAT.height;

    /** One frame: move the clock on, then photograph the page. */
    const frame = async () => {
      await page.evaluate((ms) => window.__clock.advance(ms), 1000 / FPS);
      await page.screenshot({
        path: join(FRAMES, `${String(count++).padStart(5, '0')}.jpg`),
        type: 'jpeg',
        quality: 93,
        optimizeForSpeed: true,
      });
      if (count % 150 === 0) console.log(`  ${count / FPS}s recorded`);
    };
    const hold = async (seconds) => {
      for (let i = 0; i < Math.round(seconds * FPS); i += 1) await frame();
    };
    const setScroll = (y) =>
      page.evaluate((top) => {
        window.scrollTo(0, top);
        window.dispatchEvent(new Event('scroll'));
      }, y);
    const scrollY = () => page.evaluate(() => window.scrollY);
    const glide = async (to, seconds, curve = ease.inOut) => {
      const from = await scrollY();
      const n = Math.max(1, Math.round(seconds * FPS));
      for (let i = 1; i <= n; i += 1) {
        await setScroll(from + (to - from) * curve(i / n));
        await frame();
      }
    };
    const topOf = (selector, offset = 0) =>
      page.evaluate(
        (sel, off, h) => {
          const el = document.querySelector(sel);
          const max = document.documentElement.scrollHeight - innerHeight;
          return Math.min(max, Math.max(0, el.getBoundingClientRect().top + scrollY + off * h));
        },
        selector,
        offset,
        H,
      );
    const click = (selector) => page.$eval(selector, (el) => el.click());

    // The opening: the intro, "Arrive filthy", then the wash, with a moment on the clean car.
    console.log('The opening');
    await page.goto(base + query, { waitUntil: 'networkidle0' });
    await hold(2.8);
    // How far the opening scrolls: the space its pin leaves, less one screen.
    const length = await page.evaluate(() => document.querySelector('.pin-spacer').offsetHeight - innerHeight);
    const hero = (progress) => progress * length;
    const parts = [
      [1.2, 0, 'hold'],
      [1.0, 0.11, ease.inOut], // "Arrive filthy" out, "Go on, rinse it" in
      [5.6, 0.87, ease.sine], // the wash
      [0.6, 0.995, ease.inOut],
      [1.6, 0.995, 'hold'], // the clean car at 100%
    ];
    for (const [seconds, to, curve] of parts) {
      if (curve === 'hold') await hold(seconds);
      else await glide(hero(to), seconds, curve);
    }

    console.log('Prices and the sliders');
    await glide(await topOf('#services'), 1.4);
    await hold(0.8);
    await click('[data-size="performance"]');
    await hold(1.2);
    await glide(await topOf('.compare--wide', -0.18), 1.3);
    await hold(2.2);

    console.log('A booking');
    await glide(await topOf('#book'), 1.3);
    await hold(0.9);
    const details = FORMAT.mobile ? await topOf('.fields', -0.25) : await topOf('.fields', -0.55);
    await glide(details, 1.2);
    const typeInto = async (name, text) => {
      await page.$eval(`input[name="${name}"]`, (el) => el.focus({ preventScroll: true }));
      for (const char of text) {
        await page.keyboard.type(char);
        await frame();
        await frame();
      }
    };
    await typeInto('name', 'James Carter');
    await hold(0.2);
    await typeInto('phone', '07700 900123');
    await hold(0.4);
    await page.keyboard.press('Enter');
    await hold(1.8); // the page glides to the confirmation
    if (FORMAT.mobile) {
      await glide(await topOf('.phone', -0.08), 1.0);
      await hold(2.6);
    } else {
      await hold(2.6);
    }

    // The owner's side picks the booking up.
    console.log("The owner's side");
    await page.goto(`${base}owner.html`, { waitUntil: 'networkidle0' });
    await hold(1.2);
    await click('[data-login-form] button');
    await hold(7.6);

    // The closing line.
    console.log('The ending');
    await page.goto(base, { waitUntil: 'networkidle0' });
    await page.evaluate(() => window.__clock.advance(5000)); // past the intro, without filming it
    await setScroll(await topOf('#trizen'));
    await page.evaluate(() => window.__clock.advance(16));
    await hold(3.4);
  } finally {
    await browser.close();
    server.kill();
  }

  console.log(`Encoding ${count} frames (${(count / FPS).toFixed(1)}s)`);
  await new Promise((done, fail) => {
    const ffmpeg = spawn(
      'ffmpeg',
      ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(FRAMES, '%05d.jpg'),
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT],
      { stdio: 'inherit' },
    );
    ffmpeg.on('exit', (code) => (code === 0 ? done() : fail(new Error(`ffmpeg exited with ${code}`))));
  });
  rmSync(FRAMES, { recursive: true, force: true });
  console.log(`Saved ${OUT}`);
}

record().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
