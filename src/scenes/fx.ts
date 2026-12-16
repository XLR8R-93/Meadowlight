import Phaser from 'phaser';
import { VIEW_H, VIEW_W, ZOOM } from '../config';
import { Weather } from '../state/GameState';
import { Glow, MapDef, Rect } from '../world/types';

const LIGHT_DEPTH = 6000;
/** Screen-space rectangle that fills the view for objects with scroll factor 0 under camera zoom. */
const screenRect = () => {
  const w = VIEW_W / ZOOM, h = VIEW_H / ZOOM;
  return { x: (VIEW_W - w) / 2, y: (VIEW_H - h) / 2, w, h };
};

/** Tints the whole view (multiply) so lights placed above it glow. */
export function addMood(scene: Phaser.Scene, map: MapDef, weather: Weather) {
  const r = screenRect();
  const colour = !map.outdoor ? 0xd9b48a : weather === 'rain' ? 0x7d8aa8 : 0xf4e2c6;
  scene.add.rectangle(r.x - 20, r.y - 20, r.w + 40, r.h + 40, colour).setOrigin(0).setScrollFactor(0)
    .setDepth(5000).setBlendMode(Phaser.BlendModes.MULTIPLY);
}

const GLOW_STYLE: Record<Glow, { tex: string; scale: number; clear: number; rain: number; inside: number; flicker: number }> = {
  lantern: { tex: 'glow', scale: 1.1, clear: 0.28, rain: 0.7, inside: 0.6, flicker: 0.12 },
  window: { tex: 'glow', scale: 0.55, clear: 0.18, rain: 0.6, inside: 0.5, flicker: 0.05 },
  mushroom: { tex: 'glow-blue', scale: 0.8, clear: 0.55, rain: 0.75, inside: 0.5, flicker: 0.25 },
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
