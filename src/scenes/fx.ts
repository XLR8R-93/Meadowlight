import Phaser from 'phaser';
import { VIEW_H, VIEW_W, ZOOM } from '../config';
import { Weather } from '../state/GameState';
import type { Season } from '../systems/calendar';
import { Glow, MapDef, Rect } from '../world/types';

const LIGHT_DEPTH = 6000;
/** Screen-space rectangle that fills the view for objects with scroll factor 0 under camera zoom. */
const screenRect = () => {
  const w = VIEW_W / ZOOM, h = VIEW_H / ZOOM;
  return { x: (VIEW_W - w) / 2, y: (VIEW_H - h) / 2, w, h };
};

/** Tints the whole view (multiply) so lights placed above it glow. */
const CLEAR_MOOD: Record<Season, number> = { Spring: 0xf4e2c6, Summer: 0xfff0cc, Autumn: 0xf2d6b4, Winter: 0xe8eaf0 };

export function addMood(scene: Phaser.Scene, map: MapDef, weather: Weather, season: Season = 'Spring', override?: number) {
  const r = screenRect();
  const colour = override ?? !map.outdoor ? 0xd9b48a : weather === 'rain' ? (season === 'Winter' ? 0xa8b4cc : 0x7d8aa8) : CLEAR_MOOD[season];
  scene.add.rectangle(r.x - 20, r.y - 20, r.w + 40, r.h + 40, colour).setOrigin(0).setScrollFactor(0)
    .setDepth(5000).setBlendMode(Phaser.BlendModes.MULTIPLY);
}

const GLOW_STYLE: Record<Glow, { tex: string; scale: number; clear: number; rain: number; inside: number; flicker: number }> = {
  lantern: { tex: 'glow', scale: 1.1, clear: 0.28, rain: 0.7, inside: 0.6, flicker: 0.12 },
  window: { tex: 'glow', scale: 0.55, clear: 0.18, rain: 0.6, inside: 0.5, flicker: 0.05 },
  fire: { tex: 'glow', scale: 1.9, clear: 0.7, rain: 0.8, inside: 0.75, flicker: 0.18 },
  lamp: { tex: 'glow', scale: 1.0, clear: 0.5, rain: 0.6, inside: 0.55, flicker: 0.08 },
};

export function addGlow(scene: Phaser.Scene, kind: Glow, x: number, y: number, map: MapDef, weather: Weather) {
  const st = GLOW_STYLE[kind];
  const a = !map.outdoor ? st.inside : weather === 'rain' ? st.rain : st.clear;
  const g = scene.add.image(x, y, st.tex).setScale(st.scale).setAlpha(a).setDepth(LIGHT_DEPTH).setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({
    targets: g, alpha: a * (1 - st.flicker), scale: st.scale * (1 - st.flicker / 3),
    duration: 600 + Math.random() * 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: Math.random() * 800,
  });
  return g;
}

export function addFireflies(scene: Phaser.Scene, zones: Rect[], count: number) {
  for (let i = 0; i < count; i++) {
    const z = zones[i % zones.length];
    const f = scene.add.image(z.x + Math.random() * z.w, z.y + Math.random() * z.h, 'firefly')
      .setDepth(LIGHT_DEPTH + 1).setBlendMode(Phaser.BlendModes.ADD).setScale(0.6 + Math.random() * 0.5);
    const wander = () => {
      scene.tweens.add({
        targets: f,
        x: Phaser.Math.Clamp(f.x + (Math.random() - 0.5) * 90, z.x, z.x + z.w),
        y: Phaser.Math.Clamp(f.y + (Math.random() - 0.5) * 70, z.y, z.y + z.h),
        duration: 2500 + Math.random() * 3000, ease: 'Sine.easeInOut', onComplete: wander,
      });
    };
    wander();
    scene.tweens.add({ targets: f, alpha: { from: 0.1, to: 0.95 }, duration: 900 + Math.random() * 1400, yoyo: true, repeat: -1, delay: Math.random() * 2000 });
  }
}

export function addRain(scene: Phaser.Scene) {
  const r = screenRect();
  scene.add.particles(0, 0, 'raindrop', {
    x: { min: r.x - 40, max: r.x + r.w + 60 },
    y: r.y - 20,
    lifespan: 900,
    speedY: { min: 360, max: 440 },
    speedX: { min: -70, max: -50 },
    rotate: 8,
    alpha: { start: 0.75, end: 0.35 },
    quantity: 3,
    frequency: 14,
  }).setScrollFactor(0).setDepth(LIGHT_DEPTH + 10);
}

/** Soft snowfall: slow, drifting flakes. */
export function addSnow(scene: Phaser.Scene) {
  const r = screenRect();
  scene.add.particles(0, 0, 'snowflake', {
    x: { min: r.x - 40, max: r.x + r.w + 40 },
    y: r.y - 10,
    lifespan: 5200,
    speedY: { min: 40, max: 75 },
    speedX: { min: -22, max: 12 },
    scale: { min: 0.5, max: 1.1 },
    alpha: { start: 0.95, end: 0.5 },
    quantity: 1,
    frequency: 40,
  }).setScrollFactor(0).setDepth(LIGHT_DEPTH + 10);
}

/** A few blossom petals in spring and falling leaves in autumn, drifting across the view. */
export function addSeasonDrift(scene: Phaser.Scene, season: Season) {
  const tex = season === 'Spring' ? 'petal' : season === 'Autumn' ? 'leaf' : '';
  if (!tex) return;
  const r = screenRect();
  scene.add.particles(0, 0, tex, {
    x: { min: r.x, max: r.x + r.w + 80 },
    y: r.y - 10,
    lifespan: 7000,
    speedY: { min: 22, max: 42 },
    speedX: { min: -38, max: -14 },
    rotate: { min: 0, max: 360 },
    ...(season === 'Spring' ? { scale: { min: 1, max: 1.4 } } : { tint: [0xe0782c, 0xc8501e, 0xe8a040, 0xb86a2a] }),
    alpha: { start: 0.95, end: 0.6 },
    quantity: 1,
    frequency: season === 'Spring' ? 700 : 360,
  }).setScrollFactor(0).setDepth(LIGHT_DEPTH + 10);
}

/** A sagging string of little triangle flags between two points, for festival days. */
export function addBunting(scene: Phaser.Scene, a: { x: number; y: number }, b: { x: number; y: number }, colours: number[], depth: number) {
  const g = scene.add.graphics().setDepth(depth);
  const n = Math.max(4, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 14));
  const sag = 26;
  const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + Math.sin(Math.PI * t) * sag });
  g.lineStyle(1, 0x5a4030, 0.9).beginPath();
  for (let i = 0; i <= 24; i++) { const p = at(i / 24); if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); }
  g.strokePath();
  for (let i = 0; i < n; i++) {
    const p = at((i + 0.5) / n);
    g.fillStyle(colours[i % colours.length], 1).fillTriangle(p.x - 5, p.y, p.x + 5, p.y, p.x, p.y + 9);
  }
  return g;
}
