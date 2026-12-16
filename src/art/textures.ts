import Phaser from 'phaser';
import { CROPS, CROP_ORDER, CropDef } from '../data/crops';
import { TILE } from '../config';
import { APOLLO, APOLLO_PALETTE, HEART, HEART_PALETTE, PLAYER, PLAYER_PALETTE, checkArt } from './pixels';

type Ctx = CanvasRenderingContext2D;

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx) => void) {
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) throw new Error(`could not create texture ${key}`);
  draw(tex.getContext());
  tex.refresh();
}

function pixels(scene: Phaser.Scene, key: string, rows: string[], pal: Record<string, string>) {
  checkArt(rows, key);
  canvas(scene, key, rows[0].length, rows.length, (c) => {
    rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (pal[ch]) {
          c.fillStyle = pal[ch];
          c.fillRect(x, y, 1, 1);
        }
      }),
    );
  });
}

function speckle(c: Ctx, base: string, dots: string[], n: number, seed: number) {
  c.fillStyle = base;
  c.fillRect(0, 0, TILE, TILE);
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    c.fillStyle = dots[Math.floor(r() * dots.length)];
    c.fillRect(Math.floor(r() * TILE), Math.floor(r() * TILE), 1, 1 + Math.floor(r() * 2));
  }
}

function crop(c: Ctx, def: CropDef, stage: number) {
  const leaf = '#4f9a3a', leafLight = '#7cc45a';
  if (stage === 0) {
    c.fillStyle = '#c9a27a';
    [[5, 9], [9, 7], [10, 11], [6, 12]].forEach(([x, y]) => c.fillRect(x, y, 1, 1));
    return;
  }
  if (stage === 1) {
    c.fillStyle = leaf;
    c.fillRect(7, 8, 1, 5);
    c.fillStyle = leafLight;
    c.fillRect(5, 8, 2, 1);
    c.fillRect(8, 7, 2, 1);
    return;
  }
  c.fillStyle = leaf;
  c.fillRect(7, 4, 2, 8);
  c.fillRect(4, 6, 3, 2);
  c.fillRect(9, 5, 3, 2);
  c.fillStyle = leafLight;
  c.fillRect(3, 5, 2, 2);
  c.fillRect(11, 4, 2, 2);
  c.fillRect(6, 3, 1, 2);
  if (stage === 3) {
    c.fillStyle = hex(def.colour);
    if (def.id === 'strawberry') {
      [[3, 9], [11, 8], [7, 11]].forEach(([x, y]) => c.fillRect(x, y, 3, 3));
    } else {
      c.fillRect(5, 10, 6, 4);
      c.fillRect(6, 14, 4, 1);
      if (def.id === 'turnip') {
        c.fillStyle = '#9a5ab0';
        c.fillRect(5, 10, 6, 1);
      }
    }
  }
}

function seedBag(c: Ctx, def: CropDef) {
  c.fillStyle = '#d8b98a';
  c.fillRect(3, 4, 10, 11);
  c.fillStyle = '#a8865a';
  c.fillRect(3, 3, 10, 2);
  c.fillRect(3, 14, 10, 1);
  c.fillStyle = hex(def.colour);
  c.fillRect(6, 7, 4, 4);
  c.fillStyle = '#4f9a3a';
  c.fillRect(7, 5, 2, 2);
}

export function makeTextures(scene: Phaser.Scene) {
  canvas(scene, 'grass0', TILE, TILE, (c) => speckle(c, '#86c26a', ['#78b45e', '#94cf74'], 14, 1));
  canvas(scene, 'grass1', TILE, TILE, (c) => speckle(c, '#86c26a', ['#78b45e', '#a2d87e'], 10, 7));
  canvas(scene, 'field', TILE, TILE, (c) => speckle(c, '#9ccc6e', ['#8cbc60', '#b0d884'], 12, 3));
  canvas(scene, 'path', TILE, TILE, (c) => speckle(c, '#e2c590', ['#d4b47c', '#ecd6a6'], 18, 5));
  canvas(scene, 'soil', TILE, TILE, (c) => {
    speckle(c, '#a0703f', ['#8e6034', '#b07f4a'], 20, 9);
    c.fillStyle = '#8e6034';
    c.fillRect(0, 5, TILE, 1);
    c.fillRect(0, 11, TILE, 1);
  });
  canvas(scene, 'soilWet', TILE, TILE, (c) => {
    speckle(c, '#6e4a2a', ['#5e3e22', '#7a5434'], 20, 9);
    c.fillStyle = '#5e3e22';
    c.fillRect(0, 5, TILE, 1);
    c.fillRect(0, 11, TILE, 1);
  });
  canvas(scene, 'water', TILE, TILE, (c) => {
    speckle(c, '#6cb4e4', ['#82c4ee'], 6, 11);
    c.fillStyle = '#a8dcf6';
    c.fillRect(3, 4, 4, 1);
    c.fillRect(9, 10, 4, 1);
  });
  canvas(scene, 'tree', TILE, TILE, (c) => {
    c.fillStyle = '#6a4a2a';
    c.fillRect(6, 10, 4, 6);
    c.fillStyle = '#3f8a4a';
    c.beginPath();
    c.arc(8, 7, 7, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#5aa85a';
    c.beginPath();
    c.arc(6, 5, 3, 0, Math.PI * 2);
    c.fill();
  });
  ['#f6e05a', '#f6a0c0', '#ffffff'].forEach((col, i) =>
    canvas(scene, `flower${i}`, TILE, TILE, (c) => {
      c.fillStyle = '#4f9a3a';
      c.fillRect(7, 9, 1, 4);
      c.fillStyle = col;
      c.fillRect(6, 7, 3, 3);
      c.fillStyle = '#e8a040';
      c.fillRect(7, 8, 1, 1);
    }),
  );
  canvas(scene, 'house', TILE * 6, TILE * 4, (c) => {
    c.fillStyle = '#f3e2c4';
    c.fillRect(4, 26, 88, 38);
    c.fillStyle = '#c4504a';
    c.beginPath();
    c.moveTo(0, 30);
    c.lineTo(48, 2);
    c.lineTo(96, 30);
    c.fill();
    c.fillStyle = '#a63e3a';
    for (let y = 10; y < 30; y += 5) c.fillRect(48 - (y - 2) * 1.7, y, (y - 2) * 3.4, 1);
    c.fillStyle = '#7a4a2a';
    c.fillRect(42, 44, 12, 20);
    c.fillStyle = '#e8b84a';
    c.fillRect(51, 54, 2, 2);
    c.fillStyle = '#8ac4e8';
    c.fillRect(14, 38, 14, 12);
    c.fillRect(68, 38, 14, 12);
    c.fillStyle = '#f3e2c4';
    c.fillRect(20, 38, 2, 12);
    c.fillRect(74, 38, 2, 12);
  });
  canvas(scene, 'crate', TILE, TILE, (c) => {
    c.fillStyle = '#9a6a3a';
    c.fillRect(1, 4, 14, 11);
    c.fillStyle = '#7a4e28';
    c.fillRect(1, 4, 14, 2);
    c.fillRect(1, 9, 14, 1);
    c.fillRect(1, 14, 14, 1);
    c.fillRect(1, 4, 1, 11);
    c.fillRect(14, 4, 1, 11);
  });
  canvas(scene, 'stand', TILE * 2, TILE, (c) => {
    c.fillStyle = '#9a6a3a';
    c.fillRect(1, 8, 30, 8);
    c.fillStyle = '#f6f0e0';
    c.fillRect(0, 0, 32, 5);
    c.fillStyle = '#7cc45a';
    for (let x = 0; x < 32; x += 8) c.fillRect(x, 0, 4, 5);
    CROP_ORDER.forEach((id, i) => {
      c.fillStyle = hex(CROPS[id].colour);
      c.fillRect(4 + i * 9, 9, 6, 4);
    });
  });
  pixels(scene, 'player', PLAYER, PLAYER_PALETTE);
  pixels(scene, 'apollo', APOLLO, APOLLO_PALETTE);
  pixels(scene, 'heart', HEART, HEART_PALETTE);
  canvas(scene, 'sparkle', 5, 5, (c) => {
    c.fillStyle = '#ffffff';
    c.fillRect(2, 0, 1, 5);
    c.fillRect(0, 2, 5, 1);
  });
  canvas(scene, 'drop', 3, 4, (c) => {
    c.fillStyle = '#8ad0ff';
    c.fillRect(1, 0, 1, 1);
    c.fillRect(0, 1, 3, 3);
  });
  for (const id of CROP_ORDER) {
    for (let st = 0; st < 4; st++) canvas(scene, `${id}-${st}`, TILE, TILE, (c) => crop(c, CROPS[id], st));
    canvas(scene, `seed-${id}`, TILE, TILE, (c) => seedBag(c, CROPS[id]));
  }
}
