import Phaser from 'phaser';
import { Audio } from '../audio';
import { PLAYER_SPEED, REACH_TILES, SAVE_KEY, TILE, WELCOME_BACK_MINUTES, ZOOM } from '../config';
import { CROPS, CROP_ORDER, CropId, cropStage } from '../data/crops';
import { DialogSpec, EV, Prompt } from '../events';
import { GameState, HOME_SPAWN, MapId, Storage, browserStorage, load, newGame, plotKey, save } from '../state/GameState';
import { dateLabel } from '../systems/calendar';
import { FarmAction, MorningReport, actionFor, apply, buySeeds, getPlot, isRipe, shipAll, sleep } from '../systems/farm';
import { goals } from '../systems/journal';
import { lpcPiece } from '../world/autotile';
import { APOLLO_HOME, ROSA } from '../world/interiors';
import { getMap } from '../world/maps';
import { Face, Hotspot, MapDef, Rect } from '../world/types';
import { addFireflies, addGlow, addMood, addRain } from './fx';

const DIR: Record<Face, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const FEET = 26; // player sprite centre to feet
interface Target { rect: Rect; label: string; ready: boolean; near: boolean; colour: number }
const HOTSPOT_LABEL: Partial<Record<Hotspot['kind'], string>> = {
  ship: 'Sell your crops', shop: 'Buy seeds from Rosa', sleep: 'Sleep until morning', note: 'Look', 'apollo-bed': 'Look',
};
const CREAM = 0xfff4d8, WATER = 0x7ec8ff, GOLD = 0xffd36a, DIM = 0xb8a898;

const PET_LINES = [
  'Apollo leans into your hand and wags his tail.',
  'Apollo gives you a happy little woof.',
  'Apollo rolls over for a belly rub.',
  'Apollo nudges your hand for more pats.',
];
const ROSA_LINES = [
  '"Seeds are fresh this morning, dear."',
  '"Pumpkins love patience. And a little rain."',
  '"Give that lovely Apollo a scratch behind the ears for me."',
  '"Rainy days are for tea and planning, I always say."',
];

interface WorldData { map?: MapId; x?: number; y?: number; face?: Face; morning?: MorningReport }
const inRect = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

let domHooked = false;

export class WorldScene extends Phaser.Scene {
  private state!: GameState;
  private store: Storage = browserStorage();
  private map!: MapDef;
  private player!: Phaser.Physics.Arcade.Sprite;
  private apollo?: Phaser.GameObjects.Sprite;
  private soil = new Map<string, Phaser.GameObjects.Image>();
  private crops = new Map<string, Phaser.GameObjects.Image>();
  private highlight!: Phaser.GameObjects.Graphics;
  private thirst = new Map<string, Phaser.GameObjects.Image>();
  private lastPrompt = '';
  private mouseMovedAt = -1e9;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private facing: Face = 'down';
  private walkTarget?: Phaser.Math.Vector2;
  private stuckFrames = 0;
  private dragAction?: FarmAction;
  private lastDragTile = '';
  private leaving = false;
  private musicCheck = 0;
  private tall: Phaser.GameObjects.Image[] = [];
  private camX = 0;
  private camY = 0;
  private trueX = 0;
  private trueY = 0;

  constructor() {
    super('world');
  }

  private get seed(): CropId {
    return (this.registry.get('seed') as CropId) ?? 'turnip';
  }

  create(data: WorldData) {
    this.soil.clear();
    this.crops.clear();
    this.thirst.clear();
    this.lastPrompt = '(new map)';
    this.tall = [];
    this.trueX = this.trueY = 0;
    this.leaving = false;
    let firstBoot = false, awayMinutes = 0, loadedSave = true;
    if (!this.registry.get('state')) {
      const loaded = load(this.store, SAVE_KEY);
      loadedSave = !!loaded;
      awayMinutes = loaded ? (Date.now() - loaded.lastSavedAt) / 60000 : 0;
      this.registry.set('state', loaded ?? newGame());
      this.registry.set('seed', 'turnip');
      this.registry.set('modal', false);
      this.registry.set('modalClosedAt', 0);
      firstBoot = true;
    }
    this.state = this.registry.get('state');
    const loc = data.map ? { map: data.map, x: data.x!, y: data.y! } : this.state.location;
    this.state.location = { ...loc };
    this.map = getMap(loc.map);
    this.facing = data.face ?? 'down';

    this.drawGround();
    this.drawProps();
    if (this.map.outdoor) for (const key of Object.keys(this.state.plots)) this.renderPlot(...(key.split(',').map(Number) as [number, number]));

    this.player = this.physics.add.sprite(loc.x, loc.y - FEET, 'player', 18);
    (this.player.body as Phaser.Physics.Arcade.Body).setSize(18, 10).setOffset(23, 50);
    this.physics.add.collider(this.player, this.buildSolids());
    this.player.play(`idle-${this.facing}`);
    // Draw the player on whole art pixels (no shimmer) while physics keeps the exact position.
    this.events.on(Phaser.Scenes.Events.PRE_UPDATE, this.unsnap, this);
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.snap, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PRE_UPDATE, this.unsnap, this);
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, this.snap, this);
    });
    this.apollo = this.map.id === 'home'
      ? this.add.sprite(APOLLO_HOME.x, APOLLO_HOME.y, 'apollo', 15).setOrigin(0.5, 0.85).setDepth(APOLLO_HOME.y)
      : undefined;
    if (this.map.id === 'shop') this.add.sprite(ROSA.x, ROSA.y - FEET, 'rosa', 4).play('rosa-idle').setDepth(ROSA.y);

    this.highlight = this.add.graphics().setDepth(7000);
    this.setupCamera();
    this.setupAtmosphere();
    this.setupInput();

    const persist = () => this.persist();
    if (!domHooked) {
      domHooked = true;
      document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && (this.game.scene.getScene('world') as WorldScene).persist());
      window.addEventListener('beforeunload', () => (this.game.scene.getScene('world') as WorldScene).persist());
    }
    void persist;

    this.cameras.main.fadeIn(350, 16, 12, 20);
    const forceWelcome = new URLSearchParams(window.location.search).has('welcome');
    this.time.delayedCall(200, () => {
      if (data.morning) this.morningLetter(data.morning);
      else if (firstBoot && !loadedSave) this.introLetter();
      else if (firstBoot && (forceWelcome || awayMinutes >= WELCOME_BACK_MINUTES)) this.welcomeBack();
    });
    this.updateAudio(true);
    this.changed();
  }

  // ---------- drawing ----------

  private drawGround() {
    const m = this.map;
    if (m.room) {
      const { wallRows } = m.room;
      for (let y = 0; y < m.h; y++)
        for (let x = 0; x < m.w; x++) {
          const frame = y >= wallRows ? 'floor' : ['wall_top', 'wall_mid', 'wall_base'][Math.min(y, 2)];
          this.add.image(x * TILE, y * TILE, 'interior', frame).setOrigin(0).setDepth(0);
        }
      // a soft shadow line where wall meets floor
      this.add.rectangle(0, wallRows * TILE, m.w * TILE, 4, 0x000000, 0.18).setOrigin(0).setDepth(1);
      return;
    }
    const g = m.ground!;
    const is = (kind: string) => (x: number, y: number) => (dx: number, dy: number) => {
      const v = g[y + dy]?.[x + dx];
      return v === undefined ? true : v === kind;
    };
    for (let y = 0; y < m.h; y++)
      for (let x = 0; x < m.w; x++) {
        const k = g[y][x];
        const h = (x * 73856093) ^ (y * 19349663);
        const v = Math.abs(h) % 17;
        const grass = v === 0 ? `flowers-${v % 3}` : v < 4 ? `grass-${v - 1}-5` : 'grass-1-3';
        const base = this.add.image(x * TILE, y * TILE, 'terrain', grass).setOrigin(0).setDepth(0);
        if (k === 'field') base.setTint(0xe6efd2);
        if (k === 'path') {
          const [c, r] = lpcPiece(is('path')(x, y), v);
          this.add.image(x * TILE, y * TILE, 'terrain', `path-${c}-${r}`).setOrigin(0).setDepth(0.5);
        }
        if (k === 'water') {
          const [c, r] = lpcPiece(is('water')(x, y), v);
          const piece = r === 5 ? `water-2-5` : `water-${c}-${r}`;
          this.add.image(x * TILE, y * TILE, 'terrain', piece).setOrigin(0).setDepth(0.5);
        }
      }
  }

  private drawProps() {
    for (const p of this.map.props) {
      const img = p.atlas === 'house_home' || p.atlas === 'house_shop'
        ? this.add.image(p.x, p.y, p.atlas)
        : this.add.image(p.x, p.y, p.atlas, p.frame);
      img.setOrigin(0.5, 1).setDepth(p.flat ? 1 : p.depth ?? p.y);
      if (this.map.outdoor && !p.flat && img.height > 90) this.tall.push(img);
      if (p.anim) {
        let i = 0;
        this.time.addEvent({ delay: 220, loop: true, callback: () => img.setFrame(p.anim![(i = (i + 1) % p.anim!.length)]) });
      }
      for (const gl of p.glows ?? []) addGlow(this, gl.kind, gl.x, gl.y, this.map, this.state.weather);
    }
  }

  private snap() {
    this.trueX = this.player.x;
    this.trueY = this.player.y;
    this.player.setPosition(Math.round(this.trueX), Math.round(this.trueY));
    if (this.map.outdoor) {
      const t = Math.min(1, (this.game.loop.delta / 1000) * 8);
      this.camX += (this.trueX - this.camX) * t;
      this.camY += (this.trueY - this.camY) * t;
      this.cameras.main.centerOn(Math.round(this.camX), Math.round(this.camY));
    }
  }

  private unsnap() {
    if (this.trueX || this.trueY) this.player.setPosition(this.trueX, this.trueY);
  }

  /** Trees and houses turn see-through while she stands behind them. */
  private fadeCanopies() {
    const f = this.feet();
    for (const img of this.tall) {
      const behind = f.y < img.y && f.y > img.y - img.height + 10 && Math.abs(f.x - img.x) < img.width * 0.4;
      const target = behind ? 0.45 : 1;
      if (img.alpha !== target) img.setAlpha(Math.abs(img.alpha - target) < 0.02 ? target : Phaser.Math.Linear(img.alpha, target, 0.2));
    }
  }

  private buildSolids() {
    const walls = this.physics.add.staticGroup();
    const rects = [...this.map.solids, ...this.map.props.flatMap((p) => (p.solid ? [p.solid] : []))];
    for (const r of rects) walls.add(this.add.zone(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h));
    walls.refresh();
    return walls;
  }

  private renderPlot(tx: number, ty: number) {
    const key = plotKey(tx, ty);
    const p = getPlot(this.state, tx, ty);
    let soil = this.soil.get(key);
    if (p.tilled) {
      const same = (dx: number, dy: number) => getPlot(this.state, tx + dx, ty + dy).tilled;
      const [c, r] = lpcPiece(same, (tx * 7 + ty * 3) % 5);
      const frame = `soil-${c}-${r}`;
      if (!soil) {
        soil = this.add.image(tx * TILE, ty * TILE, 'soil', frame).setOrigin(0).setDepth(1);
        this.soil.set(key, soil);
      } else soil.setFrame(frame);
      if (p.watered) soil.setTint(0x9c8478);
      else soil.clearTint();
    }
    const existing = this.crops.get(key);
    if (p.crop) {
      const frame = `${p.crop.id}-${cropStage(p.crop.growth, CROPS[p.crop.id])}`;
      if (existing) existing.setFrame(frame);
      else this.crops.set(key, this.add.image(tx * TILE, ty * TILE + TILE, 'crops', frame).setOrigin(0, 1).setDepth(ty * TILE + TILE - 2));
    } else if (existing) {
      existing.destroy();
      this.crops.delete(key);
    }
    const needsWater = !!p.crop && !p.watered && !isRipe(p);
    const drop = this.thirst.get(key);
    if (needsWater && !drop) {
      const d = this.add.image(tx * TILE + 16, ty * TILE + 2, 'thirsty').setDepth(6500).setAlpha(0.9);
      this.tweens.add({ targets: d, y: d.y - 3, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: (tx + ty) * 60 });
      this.thirst.set(key, d);
    } else if (!needsWater && drop) {
      drop.destroy();
      this.thirst.delete(key);
    }
  }

  private renderAround(tx: number, ty: number) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (getPlot(this.state, tx + dx, ty + dy).tilled) this.renderPlot(tx + dx, ty + dy);
    this.renderPlot(tx, ty);
  }

  private setupCamera() {
    const cam = this.cameras.main;
    cam.setZoom(ZOOM).setRoundPixels(true);
    if (this.map.outdoor) {
      cam.setBounds(0, 0, this.map.w * TILE, this.map.h * TILE);
      this.camX = this.player.x;
      this.camY = this.player.y;
      cam.centerOn(Math.round(this.camX), Math.round(this.camY));
      cam.setBackgroundColor('#2d3b2a');
    } else {
      cam.centerOn((this.map.w * TILE) / 2, (this.map.h * TILE) / 2 - 8);
      cam.setBackgroundColor('#140f14');
    }
  }

  private setupAtmosphere() {
    const w = this.state.weather;
    addMood(this, this.map, w);
    if (this.map.outdoor) {
      if (this.map.fireflies) addFireflies(this, this.map.fireflies, w === 'rain' ? 10 : 34);
      if (w === 'rain') addRain(this);
    }
  }

  private updateAudio(force = false) {
    if (!force && this.time.now < this.musicCheck) return;
    this.musicCheck = this.time.now + 500;
    const a = Audio.get(this.game);
    const rain = this.state.weather === 'rain';
    let music = rain ? this.map.music.rain : this.map.music.clear;
    const f = this.feet();
    for (const z of this.map.musicZones ?? []) if (inRect(z.rect, f.x, f.y)) music = z.music;
    a.playMusic(music);
    if (this.map.outdoor) a.setAmbience(rain ? { rain: 0.5 } : { forest_ambience: 0.22 });
    else a.setAmbience({ ...(this.map.id === 'home' ? { fire: 0.3 } : {}), ...(rain ? { rain: 0.14 } : {}) });
  }

  private setupInput() {
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown-E', () => this.interact());
    kb.on('keydown-SPACE', () => this.interact());
    kb.on('keydown-ONE', () => this.selectSeed(CROP_ORDER[0]));
    kb.on('keydown-TWO', () => this.selectSeed(CROP_ORDER[1]));
    kb.on('keydown-THREE', () => this.selectSeed(CROP_ORDER[2]));
    kb.on('keydown-C', () => !this.registry.get('modal') && this.credits());
    kb.on('keydown-M', () => this.toast(Audio.get(this.game).toggleMute() ? 'Sound off. Press M to turn it back on.' : 'Sound on.'));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onPointerDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onPointerMove(p));
    this.input.on('pointerup', () => (this.dragAction = undefined));
    const onSeed = (id: CropId) => this.selectSeed(id);
    this.game.events.on(EV.selectSeed, onSeed);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(EV.selectSeed, onSeed));
  }

  // ---------- loop ----------

  update() {
    const modal = this.registry.get('modal') as boolean;
    const k = this.keys;
    let vx = 0, vy = 0;
    if (!modal && !this.leaving) {
      if (k.A.isDown || k.LEFT.isDown) vx -= 1;
      if (k.D.isDown || k.RIGHT.isDown) vx += 1;
      if (k.W.isDown || k.UP.isDown) vy -= 1;
      if (k.S.isDown || k.DOWN.isDown) vy += 1;
      if (vx || vy) {
      this.walkTarget = undefined;
      this.mouseMovedAt = -1e9;
    }
      else if (this.walkTarget) {
        const f = this.feet();
        const dx = this.walkTarget.x - f.x, dy = this.walkTarget.y - f.y;
        const dist = Math.hypot(dx, dy);
        const body = this.player.body as Phaser.Physics.Arcade.Body;
        this.stuckFrames = body.blocked.none ? 0 : this.stuckFrames + 1;
        if (dist < 3 || this.stuckFrames > 12) this.walkTarget = undefined;
        else {
          vx = dx / dist;
          vy = dy / dist;
        }
      }
    }
    const len = Math.hypot(vx, vy) || 1;
    this.player.setVelocity((vx / len) * PLAYER_SPEED, (vy / len) * PLAYER_SPEED);
    if (vx || vy) {
      this.facing = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : vy < 0 ? 'up' : 'down';
      this.player.play(`walk-${this.facing}`, true);
    } else this.player.play(`idle-${this.facing}`, true);
    this.player.setDepth(this.feet().y);
    this.fadeCanopies();
    this.updateApollo();
    this.updateCursor();
    this.checkDoors();
    this.updateAudio();
  }

  /** Apollo dozes by the fire and sits up when she comes close. */
  private updateApollo() {
    if (!this.apollo) return;
    const f = this.feet();
    const near = Math.hypot(f.x - this.apollo.x, f.y - this.apollo.y) < 56;
    this.apollo.setFrame(near ? 11 : 15);
  }


  private feet() {
    return { x: this.player.x, y: this.player.y + FEET };
  }

  private front(dist = 22) {
    const f = this.feet();
    const [dx, dy] = DIR[this.facing];
    return { x: f.x + dx * dist, y: f.y + dy * dist - (dy < 0 ? 6 : 0) };
  }

  private fieldTileAt(x: number, y: number) {
    const fr = this.map.field;
    if (!fr) return undefined;
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    return tx >= fr.x && tx < fr.x + fr.w && ty >= fr.y && ty < fr.y + fr.h ? { tx, ty } : undefined;
  }

  private hotspotAt(x: number, y: number, auto = false): Hotspot | undefined {
    return this.map.hotspots.find((h) => !!h.auto === auto && inRect(h.rect, x, y));
  }

  private inReach(x: number, y: number) {
    const f = this.feet();
    return Math.hypot(x - f.x, y - f.y) <= REACH_TILES * TILE;
  }

  /** What she would use right now: under the mouse if it moved recently, otherwise in front of her. */
  private currentTarget(): { t?: Target; byMouse: boolean } {
    const p = this.input.activePointer;
    const byMouse = this.game.loop.time - this.mouseMovedAt < 4000 && !this.overUi(p);
    if (byMouse) {
      const w = this.cameras.main.getWorldPoint(p.x, p.y);
      return { t: this.targetAt(w.x, w.y, this.inReach(w.x, w.y)), byMouse };
    }
    const fr = this.front();
    const f12 = this.front(12);
    return { t: this.targetAt(fr.x, fr.y, true) ?? this.targetAt(f12.x, f12.y, true, true), byMouse };
  }

  private targetAt(x: number, y: number, near: boolean, hotspotsOnly = false): Target | undefined {
    const dog = this.apollo;
    if (dog && !hotspotsOnly && Math.hypot(x - dog.x, y - (dog.y - 6)) < 30)
      return { rect: { x: dog.x - 18, y: dog.y - 26, w: 36, h: 30 }, label: 'Pet Apollo', ready: true, near, colour: CREAM };
    const hs = this.hotspotAt(x, y);
    if (hs && HOTSPOT_LABEL[hs.kind]) return { rect: hs.rect, label: HOTSPOT_LABEL[hs.kind]!, ready: true, near, colour: CREAM };
    if (hotspotsOnly) return undefined;
    const tile = this.fieldTileAt(x, y);
    if (!tile) return undefined;
    const rect = { x: tile.tx * TILE, y: tile.ty * TILE, w: TILE, h: TILE };
    const plot = getPlot(this.state, tile.tx, tile.ty);
    const seedName = CROPS[this.seed].name.toLowerCase();
    switch (actionFor(this.state, tile.tx, tile.ty, this.seed)) {
      case 'till': return { rect, label: 'Till the soil', ready: true, near, colour: CREAM };
      case 'plant': return { rect, label: `Plant ${seedName} seeds`, ready: true, near, colour: CREAM };
      case 'water': return { rect, label: `Water the ${CROPS[plot.crop!.id].name.toLowerCase()}`, ready: true, near, colour: WATER };
      case 'harvest': return { rect, label: `Harvest the ${CROPS[plot.crop!.id].name.toLowerCase()}`, ready: true, near, colour: GOLD };
      default:
        if (plot.tilled && !plot.crop) return { rect, label: `Out of ${seedName} seeds`, ready: false, near, colour: DIM };
        return { rect, label: this.state.weather === 'rain' ? 'The rain watered this today' : 'Watered for today', ready: false, near, colour: WATER };
    }
  }

  private updateCursor() {
    const g = this.highlight;
    g.clear();
    const modal = !!this.registry.get('modal');
    const { t, byMouse } = modal || this.leaving ? { t: undefined, byMouse: false } : this.currentTarget();
    this.input.setDefaultCursor(t && byMouse ? 'pointer' : 'default');
    let prompt: Prompt | null = null;
    if (t) {
      const r = t.rect, len = Math.min(8, r.w / 3, r.h / 3);
      const alpha = !t.near ? 0.45 : 0.8 + 0.2 * Math.sin(this.game.loop.time / 220);
      const corners = (inset: number, colour: number, a: number) => {
        g.lineStyle(2, colour, a);
        const x0 = r.x + inset, y0 = r.y + inset, x1 = r.x + r.w - inset, y1 = r.y + r.h - inset;
        g.beginPath();
        g.moveTo(x0, y0 + len); g.lineTo(x0, y0); g.lineTo(x0 + len, y0);
        g.moveTo(x1 - len, y0); g.lineTo(x1, y0); g.lineTo(x1, y0 + len);
        g.moveTo(x1, y1 - len); g.lineTo(x1, y1); g.lineTo(x1 - len, y1);
        g.moveTo(x0 + len, y1); g.lineTo(x0, y1); g.lineTo(x0, y1 - len);
        g.strokePath();
      };
      corners(2, 0x2a1e22, alpha * 0.5);
      corners(1, t.colour, alpha);
      prompt = t.near
        ? { key: t.ready ? (byMouse ? 'Click' : 'E') : '', label: t.label, ready: t.ready }
        : { key: '', label: `Walk closer to ${t.label[0].toLowerCase()}${t.label.slice(1)}`, ready: false };
    }
    const sig = prompt ? `${prompt.key}|${prompt.label}` : '';
    if (sig !== this.lastPrompt) {
      this.lastPrompt = sig;
      this.game.events.emit(EV.prompt, prompt);
    }
  }


  private checkDoors() {
    if (this.leaving || this.registry.get('modal')) return;
    const f = this.feet();
    const door = this.hotspotAt(f.x, f.y - 4, true) ?? this.hotspotAt(f.x, f.y - 10, true);
    if (door?.target) this.travel(door.target.map, door.target.x, door.target.y, door.target.face);
  }

  private travel(map: MapId, x: number, y: number, face: Face, morning?: MorningReport) {
    this.leaving = true;
    this.player.setVelocity(0, 0);
    this.cameras.main.fadeOut(300, 16, 12, 20);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.state.location = { map, x, y };
      save(this.state, this.store, SAVE_KEY);
      this.scene.restart({ map, x, y, face, morning } satisfies WorldData);
    });
  }

  // ---------- actions ----------

  private canAct() {
    if (this.registry.get('modal') || this.leaving) return false;
    return this.game.loop.time - (this.registry.get('modalClosedAt') as number) > 200;
  }

  private interact() {
    if (!this.canAct()) return;
    const fr = this.front();
    if (this.apollo && Phaser.Math.Distance.Between(fr.x, fr.y, this.apollo.x, this.apollo.y - 6) < 30) return this.petApollo();
    const hs = this.hotspotAt(fr.x, fr.y) ?? this.hotspotAt(this.front(12).x, this.front(12).y);
    if (hs) return this.useHotspot(hs);
    const t = this.fieldTileAt(fr.x, fr.y);
    if (t) this.farmAt(t.tx, t.ty, actionFor(this.state, t.tx, t.ty, this.seed));
  }

  private useHotspot(h: Hotspot) {
    switch (h.kind) {
      case 'ship': return this.ship();
      case 'shop': return this.openShop();
      case 'sleep': return this.askSleep();
      case 'note': {
        const lines = this.state.weather === 'rain' && h.rainLines ? h.rainLines : h.lines ?? [];
        return this.toast(lines.join(' '));
      }
      default:
    }
  }

  private farmAt(tx: number, ty: number, action: FarmAction) {
    if (action === 'none') {
      const p = getPlot(this.state, tx, ty);
      if (p.tilled && !p.crop) this.toast(`Out of ${CROPS[this.seed].name.toLowerCase()} seeds. Rosa sells more at the village shop.`);
      else if (p.watered) this.toast(this.state.weather === 'rain' ? 'The rain has already watered this one.' : 'Already watered today. It will grow overnight.');
      return;
    }
    if (!apply(this.state, tx, ty, action, this.seed)) return;
    this.renderAround(tx, ty);
    this.fx(action, tx * TILE + 16, ty * TILE + 16);
    if (action === 'harvest') this.toast(`Harvested! Your basket: ${this.basketText()}.`);
    this.changed();
  }

  private fx(action: FarmAction, x: number, y: number) {
    const n = action === 'water' ? 6 : 4;
    for (let i = 0; i < n; i++) {
      const s = this.add.image(x, y, action === 'water' ? 'raindrop' : 'sparkle').setDepth(7000);
      if (action !== 'water') s.setTint(action === 'harvest' ? 0x9fd46a : 0x8a6a4a);
      if (action === 'water') s.setPosition(x - 10 + i * 4, y - 16);
      this.tweens.add({
        targets: s, x: action === 'water' ? s.x : x + (i - 1.5) * 10, y: action === 'water' ? y + 4 : y - 16,
        alpha: 0, duration: 450, delay: i * 30, onComplete: () => s.destroy(),
      });
    }
  }

  private basketText() {
    const items = CROP_ORDER.filter((c) => this.state.produce[c] > 0).map((c) => `${this.state.produce[c]} ${CROPS[c].name.toLowerCase()}`);
    return items.length ? items.join(', ') : 'empty';
  }

  private petApollo() {
    const dog = this.apollo;
    if (!dog) return;
    this.state.pettedApolloToday = true;
    for (let i = 0; i < 3; i++) {
      const h = this.add.image(dog.x + (i - 1) * 6, dog.y - 22, 'glow').setScale(0.08).setTint(0xff7090).setDepth(7000).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: h, y: h.y - 18, alpha: 0, duration: 900, delay: i * 120, onComplete: () => h.destroy() });
    }
    this.toast(PET_LINES[Math.floor(Math.random() * PET_LINES.length)]);
    this.changed();
  }

  private ship() {
    const total = shipAll(this.state);
    if (total === 0) this.toast('Your shipping chest. Harvested crops go in here, and you get paid the next morning.');
    else this.toast(`Shipped! You'll receive ${total}g tomorrow morning.`);
    this.changed();
  }

  private openShop(greet = true) {
    const options = CROP_ORDER.map((id, i) => {
      const c = CROPS[id];
      const cost = c.seedPrice * 5;
      return {
        label: `${c.name} seeds x5 (${cost}g)`,
        key: String(i + 1),
        onPick: () => {
          if (buySeeds(this.state, id, 5)) {
            this.toast(`Bought 5 ${c.name.toLowerCase()} seeds.`);
            this.selectSeed(id);
          } else this.toast(`You need ${cost}g for those. Ship some crops and come back any time.`);
          this.changed();
          this.time.delayedCall(250, () => this.openShop(false));
        },
      };
    });
    const lines = CROP_ORDER.map((id) => {
      const c = CROPS[id];
      return `${c.name}: ripe after ${c.days} watered days, sells for ${c.sellPrice}g`;
    });
    const hello = greet ? ROSA_LINES[(this.state.day + this.state.stats.shipped) % ROSA_LINES.length] : '"Anything else, dear?"';
    this.dialog({ title: 'Rosa', body: `${hello}\n\nYou have ${this.state.gold}g.\n${lines.join('\n')}`, options: [...options, { label: 'Goodbye', key: 'ESC' }] });
  }

  private askSleep() {
    this.dialog({
      title: 'Go to bed?',
      body: 'Watered crops grow overnight, shipped crops get paid, and the game saves.',
      options: [
        { label: 'Sleep', key: 'Y', onPick: () => this.doSleep() },
        { label: 'Not yet', key: 'N' },
      ],
    });
  }

  private doSleep() {
    const report = sleep(this.state);
    this.state.location = { ...HOME_SPAWN };
    this.travel(HOME_SPAWN.map, HOME_SPAWN.x, HOME_SPAWN.y, 'right', report);
  }

  private ideas() {
    return goals(this.state).map((g) => `  - ${g}`);
  }

  private morningLetter(report: MorningReport) {
    const lines = [
      report.weather === 'rain' ? 'Rain is drumming softly on the roof. Your crops are watered for you today.' : 'Sunlight peeks through the curtains.',
      report.income ? `Your shipment earned ${report.income}g.` : '',
      report.grew ? `${report.grew} of your crops grew overnight.` : '',
      report.ripe ? `${report.ripe} crops are ripe and ready to harvest.` : '',
      '', 'Ideas for today:', ...this.ideas(),
    ].filter((l, i, a) => l || a[i + 1] === 'Ideas for today:');
    this.dialog({ title: `Good morning! ${dateLabel(this.state.day)}`, body: lines.join('\n'), options: [{ label: 'Start the day', key: 'E' }] });
  }

  private introLetter() {
    this.dialog({
      title: 'A letter on the table',
      body:
        'Dear new neighbour,\n\nWelcome to Meadowlight! The old farm is yours now, and so is Apollo, who has already claimed the spot by the fire.\n\nGrow things at your own pace. Nothing here ever wilts, and nobody is ever in a hurry. Do come and say hello at the shop.\n\nWarmly,\nRosa',
      options: [{ label: 'How do I play?', key: 'E', onPick: () => this.time.delayedCall(250, () => this.howToPlay()) }],
    });
  }

  private howToPlay() {
    this.dialog({
      title: 'How to play',
      body: [
        'Walk: arrow keys or WASD, or click where you want to go.',
        'Use: E or Space, or click. The box at the bottom says what will happen.',
        'Your field is inside the wooden fence, just east of your house.',
        'In the field, use a tile to till it, then again to plant, then again to water.',
        'A blue drop over a crop means it is thirsty. Water it once a day.',
        'Hold the mouse and drag across the field to work a whole row.',
        'Seeds: press 1, 2 or 3, or click the seed bar. Rosa sells more in the village.',
        'Doors: just walk in. Your bed ends the day and saves.',
        'Music: press M to turn sound on or off. Credits: press C.',
        '',
        'Your journal (top right) always has a few ideas for what to do next.',
      ].join('\n'),
      options: [{ label: "Let's go", key: 'E' }],
    });
  }

  private credits() {
    this.dialog({
      title: 'Thank you',
      body: [
        'Meadowlight is made with free, openly licensed art and music.',
        '',
        'Music: cynicmusic, Matthew Pablo, Pyoescd-Association, MouthlessGames.',
        'Sounds: TinyWorlds, Ylmir, AntumDeluge.',
        'Art: the Liberated Pixel Cup community, including bluecarrot16, daneeklu,',
        'adrix89, Reemax, William.Thompsonj, Lanea Zimmerman and many more.',
        '',
        'The full list with licences is in credits.txt beside the game.',
      ].join('\n'),
      options: [{ label: 'Close', key: 'E' }],
    });
  }

  private welcomeBack() {
    const planted = Object.values(this.state.plots).filter((p) => p.crop).length;
    const basket = this.basketText();
    this.dialog({
      title: 'Welcome back!',
      body: [
        `It's ${dateLabel(this.state.day)}${this.state.weather === 'rain' ? ', and it is raining softly' : ''}. You have ${this.state.gold}g.`,
        planted ? `${planted} crops are growing in your field.` : 'Your field is ready for planting.',
        basket !== 'empty' ? `Your basket holds ${basket}.` : '',
        'Apollo missed you!',
        '', 'Ideas for today:', ...this.ideas(),
      ].filter((l, i, a) => l || a[i + 1] === 'Ideas for today:').join('\n'),
      options: [{ label: 'Continue', key: 'E' }],
    });
  }

  // ---------- pointer ----------

  private onPointerDown(p: Phaser.Input.Pointer) {
    if (!this.canAct() || this.overUi(p)) return;
    const wx = p.worldX, wy = p.worldY;
    if (this.inReach(wx, wy)) {
      if (this.apollo && Phaser.Math.Distance.Between(wx, wy, this.apollo.x, this.apollo.y - 8) < 18) return this.petApollo();
      const t = this.fieldTileAt(wx, wy);
      if (t) {
        const action = actionFor(this.state, t.tx, t.ty, this.seed);
        this.farmAt(t.tx, t.ty, action);
        this.dragAction = action === 'none' ? undefined : action;
        this.lastDragTile = plotKey(t.tx, t.ty);
        return;
      }
      const hs = this.hotspotAt(wx, wy);
      if (hs) return this.useHotspot(hs);
    }
    this.walkTarget = new Phaser.Math.Vector2(wx, wy);
    this.stuckFrames = 0;
  }

  private onPointerMove(p: Phaser.Input.Pointer) {
    this.mouseMovedAt = this.game.loop.time;
    if (!p.isDown || !this.dragAction || !this.canAct()) return;
    const t = this.fieldTileAt(p.worldX, p.worldY);
    if (!t) return;
    const key = plotKey(t.tx, t.ty);
    if (key === this.lastDragTile || !this.inReach(p.worldX, p.worldY)) return;
    this.lastDragTile = key;
    if (actionFor(this.state, t.tx, t.ty, this.seed) === this.dragAction) this.farmAt(t.tx, t.ty, this.dragAction);
  }

  private overUi(p: Phaser.Input.Pointer) {
    const rects = (this.registry.get('uiRects') as Phaser.Geom.Rectangle[] | undefined) ?? [];
    return rects.some((r) => r.contains(p.x, p.y));
  }

  // ---------- plumbing ----------

  private selectSeed(id: CropId) {
    this.registry.set('seed', id);
    this.changed();
  }

  private toast(msg: string) {
    this.game.events.emit(EV.toast, msg);
  }

  private dialog(spec: DialogSpec) {
    this.game.events.emit(EV.dialog, spec);
  }

  persist() {
    if (!this.player || this.leaving) return;
    const f = this.feet();
    this.state.location = { map: this.map.id, x: Math.round(f.x), y: Math.round(f.y) };
    save(this.state, this.store, SAVE_KEY);
  }

  private changed() {
    this.persist();
    this.game.events.emit(EV.changed);
  }
}
