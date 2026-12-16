import Phaser from 'phaser';
import { CROPS, CROP_ORDER } from '../data/crops';
import { FORAGE_ORDER } from '../data/items';
import { TITLE_BACKDROP } from './WorldScene';

const A = 'assets/';
export const MUSIC = ['town_theme', 'early_rain', 'woodland_fantasy', 'warm_fireplace'] as const;
export const AMBIENCE = ['forest_ambience', 'rain', 'fire'] as const;
export const SFX = ['till', 'water', 'plant', 'harvest', 'coins', 'door', 'click', 'dog_bark', 'dog_woof', 'dog_whine', 'dog_pant', 'dog_paws'] as const;
export type Sfx = (typeof SFX)[number];

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload() {
    const { width, height } = this.scale;
    const bar = this.add.rectangle(width / 2 - 150, height / 2, 0, 10, 0xf2d8a0).setOrigin(0, 0.5);
    this.add.rectangle(width / 2, height / 2, 304, 16).setStrokeStyle(2, 0xc99a6a);
    this.add.text(width / 2, height / 2 - 34, 'Meadowlight', { fontFamily: 'Georgia, serif', fontSize: '28px', color: '#f6ead2' }).setOrigin(0.5);
    this.load.on('progress', (v: number) => bar.setSize(300 * v, 10));

    this.load.spritesheet('player', A + 'player_walk.png', { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet('player_idle', A + 'player_idle.png', { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet('rosa', A + 'rosa_idle.png', { frameWidth: 64, frameHeight: 64 });
    for (const n of ['mark', 'ivy', 'tobias']) this.load.spritesheet(`${n}_idle`, A + `${n}_idle.png`, { frameWidth: 64, frameHeight: 64 });
    for (const k of ['girl', 'boy']) this.load.spritesheet(`child_${k}`, A + `child_${k}_walk.png`, { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet('fence', A + 'fence.png', { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet('apollo', A + 'apollo.png', { frameWidth: 32, frameHeight: 32 });
    // Farm animals: 4 rows (up, left, down, right) of 4 frames.
    for (const n of ['hen_walk', 'hen_eat']) this.load.spritesheet(n, A + `${n}.png`, { frameWidth: 32, frameHeight: 32 });
    for (const n of ['cow_walk', 'cow_eat']) this.load.spritesheet(n, A + `${n}.png`, { frameWidth: 128, frameHeight: 128 });
    for (const n of ['coop_small', 'shed']) this.load.image(n, A + `${n}.png`);
    this.load.image('products', A + 'products.png');
    this.load.image('terrain', A + 'terrain.png');
    this.load.image('soil', A + 'soil.png');
    this.load.image('soil_wet', A + 'soil_wet.png');
    this.load.spritesheet('player_hoe', A + 'player_hoe.png', { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet('player_can', A + 'player_can.png', { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet('tool_icons', A + 'tool_icons.png', { frameWidth: 48, frameHeight: 48 });
    this.load.image('crops', A + 'crops.png');
    this.load.image('forage', A + 'forage.png');
    for (const h of ['home', 'shop', 'mark', 'ivy', 'rosa', 'tobias', 'mill']) this.load.image(`house_${h}`, A + `house_${h}.png`);
    for (const a of ['decor', 'village', 'interior', 'extra', 'furnish', 'planter']) this.load.atlas(a, A + `${a}.png`, A + `${a}.json`);
    // Autumn and winter copies of the trees, same layout as decor.
    for (const season of ['autumn', 'winter']) this.load.atlas(`decor_${season}`, A + `decor_${season}.png`, A + 'decor.json');
    for (const m of [...MUSIC, ...AMBIENCE]) this.load.audio(m, A + `audio/${m}.mp3`);
    for (const s of SFX) this.load.audio(`sfx-${s}`, A + `audio/sfx/${s}.mp3`);
  }

  create() {
    this.addFrames();
    this.makeGlowTextures();
    this.makeAnims();
    this.scene.launch('audio');
    this.scene.start('world', TITLE_BACKDROP);
    this.scene.launch('title');
  }

  /** Name the 32px tiles we use from the big LPC sheets. */
  private addFrames() {
    const terrain = this.textures.get('terrain');
    const block = (name: string, col: number, row: number) => {
      for (let c = 0; c < 3; c++) for (let r = 0; r < 6; r++) terrain.add(`${name}-${c}-${r}`, 0, (col + c) * 32, (row + r) * 32, 32, 32);
    };
    block('path', 15, 0);
    block('water', 6, 9);
    block('grass', 21, 0);
    for (let c = 0; c < 3; c++) terrain.add(`flowers-${c}`, 0, (21 + c) * 32, 11 * 32, 32, 32);
    for (const key of ['soil', 'soil_wet']) {
      const soil = this.textures.get(key);
      for (let c = 0; c < 3; c++) for (let r = 0; r < 6; r++) soil.add(`soil-${c}-${r}`, 0, c * 32, r * 32, 32, 32);
      // Quarter frames (top-left, top-right, bottom-left, bottom-right) for quarter-tile autotiling.
      for (let c = 0; c < 3; c++) for (let r = 0; r < 6; r++) for (let q = 0; q < 4; q++)
        soil.add(`soilq-${c}-${r}-${q}`, 0, c * 32 + (q % 2) * 16, r * 32 + Math.floor(q / 2) * 16, 16, 16);
    }
    const prod = this.textures.get('products');
    ['egg', 'milk'].forEach((id, i) => prod.add(id, 0, i * 32, 0, 32, 32));
    const forage = this.textures.get('forage');
    FORAGE_ORDER.forEach((id, i) => forage.add(id, 0, i * 32, 0, 32, 32));
    const crops = this.textures.get('crops');
    const rows = [256, 0, 64, 128, 192]; // planted, three growing stages, ripe
    for (const id of CROP_ORDER) {
      const col = CROPS[id].sheetCol;
      rows.forEach((y, st) => crops.add(`${id}-${st}`, 0, col * 32, y, 32, 64));
      // Tool bar icon: the ripe plant, trimmed to its visible pixels so every icon centres the same way.
      const b = this.opaqueBounds('crops', col * 32, 192, 32, 64);
      crops.add(`${id}-icon`, 0, b.x, b.y, b.w, b.h);
    }
  }

  /** The smallest rectangle inside a region of a texture that has visible pixels. */
  private opaqueBounds(key: string, x: number, y: number, w: number, h: number) {
    const src = this.textures.get(key).getSourceImage() as HTMLImageElement;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d')!;
    ctx.drawImage(src, x, y, w, h, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 40) {
      x0 = Math.min(x0, i); y0 = Math.min(y0, j); x1 = Math.max(x1, i); y1 = Math.max(y1, j);
    }
    return x1 < 0 ? { x, y, w, h } : { x: x + x0, y: y + y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }

  private makeGlowTextures() {
    const radial = (key: string, size: number, stops: Array<[number, string]>) => {
      const tex = this.textures.createCanvas(key, size, size)!;
      const c = tex.getContext();
      const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      for (const [o, col] of stops) g.addColorStop(o, col);
      c.fillStyle = g;
      c.fillRect(0, 0, size, size);
      tex.refresh();
    };
    radial('glow', 128, [[0, 'rgba(255,214,140,1)'], [0.35, 'rgba(255,180,90,0.45)'], [1, 'rgba(255,160,60,0)']]);
    radial('firefly', 16, [[0, 'rgba(255,255,200,1)'], [0.3, 'rgba(230,255,120,0.8)'], [1, 'rgba(180,255,80,0)']]);
    const drop = this.textures.createCanvas('raindrop', 2, 10)!;
    const dc = drop.getContext();
    const g = dc.createLinearGradient(0, 0, 0, 10);
    g.addColorStop(0, 'rgba(200,220,255,0)');
    g.addColorStop(1, 'rgba(210,230,255,0.75)');
    dc.fillStyle = g;
    dc.fillRect(0, 0, 2, 10);
    drop.refresh();
    // A soft round puff for soil and leaves (tinted per action).
    const sp = this.textures.createCanvas('sparkle', 4, 4)!;
    const sc = sp.getContext();
    sc.fillStyle = '#ffffff';
    sc.fillRect(1, 0, 2, 4);
    sc.fillRect(0, 1, 4, 2);
    sp.refresh();
    // Seasonal drift: a petal, a leaf (both tinted white-ish, then coloured by the emitter) and a snowflake.
    const pixels = (key: string, rows: string[]) => {
      const t = this.textures.createCanvas(key, rows[0].length, rows.length)!;
      const c = t.getContext();
      rows.forEach((r, y) => [...r].forEach((ch, x) => {
        if (ch === '.') return;
        c.fillStyle = ch === 'o' ? 'rgba(255,255,255,0.65)' : '#ffffff';
        c.fillRect(x, y, 1, 1);
      }));
      t.refresh();
    };
    // Cherry blossom petals: drawn in real pinks (not tinted white), so they never read as snow.
    const pc = this.textures.createCanvas('petal', 6, 5)!;
    const pctx = pc.getContext();
    const pal: Record<string, string> = { d: '#d9607f', p: '#f08aa6', l: '#ffc2d2' };
    ['.dd...', 'dppd..', 'dplpd.', '.dppdd', '..ddd.'].forEach((r, y) => [...r].forEach((ch, x) => {
      if (pal[ch]) { pctx.fillStyle = pal[ch]; pctx.fillRect(x, y, 1, 1); }
    }));
    pc.refresh();
    pixels('leaf', ['..##', '.###', '###.', 'o#..']);
    pixels('snowflake', ['.o.', 'o#o', '.o.']);
    // A little water drop shown over thirsty crops.
    const td = this.textures.createCanvas('thirsty', 7, 9)!;
    const tc = td.getContext();
    const rows = ['...#...', '...#...', '..###..', '.##o##.', '.#o###.', '#######', '#######', '.#####.', '..###..'];
    rows.forEach((r, y) => [...r].forEach((ch, x) => {
      if (ch === '.') return;
      tc.fillStyle = ch === 'o' ? '#e8f6ff' : '#4fa3e0';
      tc.fillRect(x, y, 1, 1);
    }));
    td.refresh();
  }

  private makeAnims() {
    // LPC rows: up, left, down, right. Frame 0 of each row is standing still.
    ['up', 'left', 'down', 'right'].forEach((dir, row) => {
      this.anims.create({ key: `walk-${dir}`, frames: this.anims.generateFrameNumbers('player', { start: row * 9 + 1, end: row * 9 + 8 }), frameRate: 11, repeat: -1 });
      this.anims.create({ key: `idle-${dir}`, frames: this.anims.generateFrameNumbers('player_idle', { start: row * 2, end: row * 2 + 1 }), frameRate: 1.5, repeat: -1 });
      // Tools (thrust rows: up, left, down, right; 8 frames each)
      this.anims.create({ key: `hoe-${dir}`, frames: this.anims.generateFrameNumbers('player_hoe', { frames: [0, 1, 2, 3, 4, 5, 6, 7].map((f) => row * 8 + f) }), frameRate: 16 });
      this.anims.create({ key: `can-${dir}`, frames: this.anims.generateFrameNumbers('player_can', { frames: [1, 4, 5, 5, 5, 4, 1].map((f) => row * 8 + f) }), frameRate: 11 });
      // Farm animals use the same row order.
      for (const a of ['hen', 'cow']) {
        this.anims.create({ key: `${a}-walk-${dir}`, frames: this.anims.generateFrameNumbers(`${a}_walk`, { start: row * 4, end: row * 4 + 3 }), frameRate: a === 'hen' ? 8 : 5, repeat: -1 });
        this.anims.create({ key: `${a}-eat-${dir}`, frames: this.anims.generateFrameNumbers(`${a}_eat`, { frames: a === 'hen' ? [row * 4, row * 4 + 1, row * 4 + 2, row * 4 + 3] : [row * 4, row * 4 + 1, row * 4 + 2, row * 4 + 3, row * 4 + 2, row * 4 + 3, row * 4 + 2, row * 4 + 1] }), frameRate: a === 'hen' ? 6 : 3, repeat: -1 });
      }
    });
    this.anims.create({ key: 'rosa-idle', frames: this.anims.generateFrameNumbers('rosa', { start: 4, end: 5 }), frameRate: 1.2, repeat: -1 });
    // Villagers standing and breathing, facing each way (idle rows: up, left, down, right)
    for (const n of ['mark', 'ivy', 'tobias', 'rosa']) {
      const key = n === 'rosa' ? 'rosa' : `${n}_idle`;
      ['up', 'left', 'down', 'right'].forEach((dir, row) =>
        this.anims.create({ key: `npc-${n}-${dir}`, frames: this.anims.generateFrameNumbers(key, { start: row * 2, end: row * 2 + 1 }), frameRate: 1.2 + (n.length % 3) * 0.15, repeat: -1 }));
    }
    // Apollo rows: right, up, down, left. Column 3 is lying down (rows 0 and 3) or sitting (row 2).
    ['right', 'up', 'down', 'left'].forEach((dir, row) => {
      this.anims.create({ key: `dog-${dir}`, frames: this.anims.generateFrameNumbers('apollo', { frames: [row * 4, row * 4 + 1, row * 4 + 2, row * 4 + 1] }), frameRate: 9, repeat: -1 });
    });
  }
}

/** An invisible scene that never stops, so music fades keep running across screens. */
export class AudioScene extends Phaser.Scene {
  constructor() {
    super('audio');
  }
}
