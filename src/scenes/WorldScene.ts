import Phaser from 'phaser';
import { Audio } from '../audio';
import { PLAYER_SPEED, REACH_TILES, TILE, WELCOME_BACK_MINUTES, ZOOM } from '../config';
import { CROPS, CROP_ORDER, CropId, cropStage, seasonCrops } from '../data/crops';
import { DialogSpec, EV, Prompt } from '../events';
import { GameState, HOME_SPAWN, MapId, Storage, browserStorage, load, newGame, plotKey, save } from '../state/GameState';
import { listSlots, slotKey, slotSummary } from '../state/slots';
import { FESTIVALS, Season, dateLabel, festivalOn, nextFestival, seasonOf } from '../systems/calendar';
import { canJoin, festivalToday, joinFestival } from '../systems/festivals';
import { FarmAction, Held, MorningReport, actionFor, heldOrder, apply, buySeeds, getPlot, isRipe, shipAll, sleep, whyNot } from '../systems/farm';
import { goals } from '../systems/journal';
import { lpcPiece, lpcQuads } from '../world/autotile';
import { NpcId, PEOPLE, PEOPLE_ORDER, spotFor } from '../data/people';
import { ITEM_ORDER, itemName, withArticle } from '../data/items';
import { ensureForage, pickForage } from '../systems/forage';
import { BUILDS, BUILD_ORDER, BuildId, canOrder, collectEggs, eggsWaiting, isBuilt, milk, order, pet } from '../systems/ranch';
import { COOP_AT, HEN_RUN, HEN_YARD, PLACES, PLANTER_AT, POND_BENCH, SHED_AT, planterRect } from '../world/outdoors';
import { DECOR_BY_ID } from '../data/decor';
import { LOST, type LostId, NPCS, canFulfil, describe, fulfil, lostToFind, pickUpLost } from '../systems/requests';
import { BLOOM_DAYS, FLOWERS, FLOWER_ORDER, FLOWER_PRICE, SLOTS_PER_PLANTER, boxState, daysToBloom, pickBox, plantBox, slotsOf, stageOf } from '../systems/planters';
import { discover, exploreHint } from '../systems/places';
import { answer, isWeddingDay, marry, openQuestion } from '../systems/romance';
import { MAX_HEARTS, canGift, cropName, friend, stage, giveGift, hearts, talk } from '../systems/people';
import { getMap } from '../world/maps';
import { Face, Hotspot, MapDef, Rect } from '../world/types';
import { addBunting, addFireflies, addGlow, addMood, addRain, addSeasonDrift, addSnow } from './fx';
import { ApolloPet } from './ApolloPet';
import { Decorator } from './Decorator';
import { canTalkFamily, isBaby, morningBirth, playWith, startExpecting, GIRL_NAMES, BOY_NAMES } from '../systems/family';
import { CHILD_TILES, tileFeet } from '../world/homeLayout';
import type { Child } from '../state/GameState';

const DIR: Record<Face, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const FEET = 26; // player sprite centre to feet
interface Target { rect: Rect; label: string; ready: boolean; near: boolean; colour: number; use: () => void; tile?: { tx: number; ty: number } }
const HOTSPOT_LABEL: Partial<Record<Hotspot['kind'], string>> = {
  ship: 'Sell your crops', shop: 'Buy seeds from Rosa', sleep: 'Sleep until morning', note: 'Look', 'apollo-bed': 'Look', bench: 'Use your workbench', board: 'Read the notice board',
};
const CREAM = 0xfff4d8, WATER = 0x7ec8ff, GOLD = 0xffd36a, DIM = 0xb8a898;

const PET_LINES = [
  'Apollo leans into your hand and wags his tail.',
  'Apollo gives you a happy little woof.',
  'Apollo rolls over for a belly rub.',
  'Apollo nudges your hand for more pats.',
];

export interface WorldData {
  map?: MapId; x?: number; y?: number; face?: Face; morning?: MorningReport;
  /** Behind the title screen: no player control, the camera drifts slowly. */
  title?: boolean;
  /** Just started or loaded from the title screen or the menu. */
  start?: 'new' | 'load';
}
/** The view behind the title screen: the village square. */
export const TITLE_BACKDROP: WorldData = { title: true, map: 'outdoors', x: 1240, y: 520 };

/** Everything she can hold, in tool bar order (keys 1 to 5). */
/** The fountain in the square: where festivals happen. */
const FESTIVAL_TABLE: Rect = { x: 1276, y: 416, w: 104, h: 112 };
const inRect = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

let domHooked = false;

export class WorldScene extends Phaser.Scene {
  private state!: GameState;
  private store: Storage = browserStorage();
  private map!: MapDef;
  private player!: Phaser.Physics.Arcade.Sprite;
  private apollo?: Phaser.GameObjects.Sprite;
  private apolloPet?: ApolloPet;
  private npcs: Array<{ id: NpcId; sprite: Phaser.GameObjects.Sprite; x: number; y: number; face: Face }> = [];
  private soil = new Map<string, Phaser.GameObjects.Image[]>();
  private crops = new Map<string, Phaser.GameObjects.Image>();
  private highlight!: Phaser.GameObjects.Graphics;
  private thirst = new Map<string, Phaser.GameObjects.Image>();
  private lastPrompt = '';
  private mouseMovedAt = -1e9;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private facing: Face = 'down';
  private titleMode = false;
  private busyUntil = 0;
  private dragAction?: FarmAction;
  private lastDragTile = '';
  private leaving = false;
  private musicCheck = 0;
  private tall: Phaser.GameObjects.Image[] = [];
  private forageSprites: Phaser.GameObjects.Image[] = [];
  private animals: Array<{ i: number; sprite: Phaser.GameObjects.Sprite; kind: 'hen' | 'cow'; home: Rect }> = [];
  private coopRect?: Rect;
  private lostSprites: Array<{ id: LostId; img: Phaser.GameObjects.Image }> = [];
  private planterArt: Phaser.GameObjects.Image[] = [];
  private decor!: Decorator;
  private roomTiles: Array<{ img: Phaser.GameObjects.Image; y: number }> = [];
  private kids: Array<{ child: Child; obj: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image; x: number; y: number }> = [];
  private camX = 0;
  private camY = 0;
  private trueX = 0;
  private trueY = 0;

  constructor() {
    super('world');
  }

  private get held(): Held {
    return (this.registry.get('held') as Held) ?? 'hoe';
  }

  private get season(): Season {
    return seasonOf(this.state.day);
  }

  /** Autumn leaves and bare winter branches: same layout, another sheet. */
  private seasonAtlas(atlas: string) {
    if (atlas !== 'decor' || !this.map.outdoor) return atlas;
    return this.season === 'Autumn' ? 'decor_autumn' : this.season === 'Winter' ? 'decor_winter' : atlas;
  }

  private heldName(h = this.held) {
    return h === 'hoe' ? 'hoe' : h === 'can' ? 'watering can' : `${CROPS[h].name.toLowerCase()} seeds`;
  }

  create(data: WorldData) {
    this.soil.clear();
    this.crops.clear();
    this.thirst.clear();
    this.lastPrompt = '(new map)';
    this.tall = [];
    this.trueX = this.trueY = 0;
    this.leaving = false;
    this.titleMode = !!data.title;
    this.busyUntil = 0;
    if (this.titleMode) {
      const backdrop = newGame();
      backdrop.weather = 'clear';
      this.registry.set('state', backdrop);
      this.registry.set('slot', 0);
    }
    if (this.registry.get('held') === undefined) this.registry.set('held', 'hoe');
    this.registry.set('modal', false);
    if (this.registry.get('modalClosedAt') === undefined) this.registry.set('modalClosedAt', 0);
    this.state = this.registry.get('state');
    const loc = data.map ? { map: data.map, x: data.x!, y: data.y! } : this.state.location;
    this.state.location = { ...loc };
    this.map = getMap(loc.map);
    this.facing = data.face ?? 'down';

    this.drawGround();
    if (this.map.id === 'home') this.redrawRoom();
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
    // Apollo greets her when she comes in through the door (not when she wakes up).
    this.apolloPet = this.map.id === 'home'
      ? new ApolloPet(this, () => this.state, () => this.feet(), !this.titleMode && data?.face === 'up')
      : undefined;
    this.apollo = this.apolloPet?.sprite;
    this.spawnPeople();
    this.spawnForage();
    this.spawnLost();
    this.spawnFarmyard();
    this.decor = new Decorator({
      scene: this, state: () => this.state, map: () => this.map, player: () => this.player, feet: () => this.feet(), facing: () => this.facing,
      mouse: () => {
        const p = this.input.activePointer;
        return this.game.loop.time - this.mouseMovedAt < 4000 && !this.overUi(p) ? this.cameras.main.getWorldPoint(p.x, p.y) : undefined;
      },
      weather: () => this.state.weather, toast: (m) => this.toast(m), dialog: (d) => this.dialog(d), changed: () => this.changed(),
      redrawRoom: () => this.redrawRoom(), tall: this.tall,
    });
    if (!this.titleMode) this.decor.render();
    this.spawnChildren();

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
    if (this.titleMode) {
      this.player.setVisible(false);
      this.highlight.setVisible(false);
      this.input.setDefaultCursor('default');
    }
    const awayMinutes = (Date.now() - this.state.lastSavedAt) / 60000;
    const forceWelcome = new URLSearchParams(window.location.search).has('welcome');
    this.time.delayedCall(200, () => {
      if (data.morning) this.morningLetter(data.morning);
      else if (data.start === 'new') this.introLetter();
      else if (data.start === 'load' && (forceWelcome || awayMinutes >= WELCOME_BACK_MINUTES)) this.welcomeBack();
    });
    this.updateAudio(true);
    this.changed();
  }

  // ---------- drawing ----------

  /** Her own wallpaper and floor. */
  private redrawRoom() {
    const { wall, floor } = this.state.home;
    const rows = this.map.room?.wallRows ?? 3;
    for (const t of this.roomTiles) t.img.setTexture('furnish', t.y >= rows ? `floor-${floor}` : `wall-${wall}-${Math.min(t.y, 2)}`);
  }

  private drawGround() {
    const m = this.map;
    this.roomTiles = [];
    if (m.room) {
      const { wallRows } = m.room;
      for (let y = 0; y < m.h; y++)
        for (let x = 0; x < m.w; x++) {
          const frame = y >= wallRows ? 'floor' : ['wall_top', 'wall_mid', 'wall_base'][Math.min(y, 2)];
          const img = this.add.image(x * TILE, y * TILE, 'interior', frame).setOrigin(0).setDepth(0);
          const tint = y >= wallRows ? m.room.floorTint : m.room.wallTint;
          if (tint !== undefined) img.setTint(tint);
          if (m.id === 'home') this.roomTiles.push({ img, y });
        }
      // a soft shadow line where wall meets floor
      this.add.rectangle(0, wallRows * TILE, m.w * TILE, 4, 0x000000, 0.18).setOrigin(0).setDepth(1);
      return;
    }
    const g = m.ground!;
    const is = (kind: string) => (x: number, y: number) => (dx: number, dy: number) => {
      const v = g[y + dy]?.[x + dx];
      return v === undefined ? true : v === kind || (v === 'bridge' && kind !== 'field');
    };
    for (let y = 0; y < m.h; y++)
      for (let x = 0; x < m.w; x++) {
        const k = g[y][x];
        const h = (x * 73856093) ^ (y * 19349663);
        const v = Math.abs(h) % 17;
        const grass = v === 0 && this.season !== 'Winter' ? `flowers-${v % 3}` : v < 4 ? `grass-${v - 1}-5` : 'grass-1-3';
        const base = this.add.image(x * TILE, y * TILE, 'terrain', grass).setOrigin(0).setDepth(0);
        if (k === 'field') base.setTint(0xe6efd2);
        if (k === 'path') {
          const [c, r] = lpcPiece(is('path')(x, y), v);
          this.add.image(x * TILE, y * TILE, 'terrain', `path-${c}-${r}`).setOrigin(0).setDepth(0.5);
        }
        if (k === 'water' || k === 'bridge') {
          const [c, r] = lpcPiece(is('water')(x, y), v);
          const piece = r === 5 ? `water-2-5` : `water-${c}-${r}`;
          this.add.image(x * TILE, y * TILE, 'terrain', piece).setOrigin(0).setDepth(0.5);
        }
        if (k === 'bridge') this.add.image(x * TILE, y * TILE, 'extra', 'planks_v').setOrigin(0).setDepth(0.6);
      }
  }

  private drawProps() {
    const winter = this.map.outdoor && this.season === 'Winter';
    for (const p of this.map.props) {
      if (winter && p.atlas === 'decor' && /flower/.test(p.frame ?? '')) continue;
      const img = p.atlas.startsWith('house_')
        ? this.add.image(p.x, p.y, p.atlas)
        : this.add.image(p.x, p.y, this.seasonAtlas(p.atlas), p.frame);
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
    if (p.tilled) {
      // Built from four quarters so the soil always fills exactly its own square.
      const same = (dx: number, dy: number) => getPlot(this.state, tx + dx, ty + dy).tilled;
      // No inner corners: soil touching on two sides stays joined, so no grass peeks through between beds.
      const quads = lpcQuads(same, (tx * 7 + ty * 3) % 5, false);
      const tex = p.watered ? 'soil_wet' : 'soil';
      let parts = this.soil.get(key);
      if (!parts) {
        parts = quads.map((_, q) => this.add.image(tx * TILE + (q % 2) * 16, ty * TILE + Math.floor(q / 2) * 16, tex).setOrigin(0).setDepth(1));
        this.soil.set(key, parts);
      }
      quads.forEach(([c, r, from], q) => parts![q].setTexture(tex, `soilq-${c}-${r}-${from}`));
    }
    const existing = this.crops.get(key);
    if (p.crop) {
      const stage = cropStage(p.crop.growth, CROPS[p.crop.id]);
      const frame = `${p.crop.id}-${stage}`;
      let img = existing;
      if (img) img.setFrame(frame);
      else {
        img = this.add.image(tx * TILE, ty * TILE + TILE, 'crops', frame).setOrigin(0, 1).setDepth(ty * TILE + TILE - 2);
        this.crops.set(key, img);
      }
      // Freshly sown seeds sit on a little mound of earth: darken it too when watered.
      if (stage === 0 && p.watered) img.setTint(0x8a7068);
      else img.clearTint();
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
    const fest0 = festivalToday(this.state);
    // Lantern Night is an evening do: a dusky light so the lanterns shine.
    addMood(this, this.map, w, this.season, fest0?.id === 'lantern' && this.map.id === 'outdoors' ? 0x9c8cb0 : undefined);
    if (this.map.outdoor) {
      const winter = this.season === 'Winter';
      // A soft frost over the ground in winter, a warm hint of gold in autumn (under the soil and props).
      if (winter || this.season === 'Autumn')
        this.add.rectangle(0, 0, this.map.w * TILE, this.map.h * TILE, winter ? 0xf4f8ff : 0xe0a050)
          .setOrigin(0).setDepth(0.7).setAlpha(winter ? 0.3 : 0.07);
      if (this.map.fireflies && !winter) addFireflies(this, this.map.fireflies, w === 'rain' ? 10 : this.season === 'Summer' ? 46 : 34);
      if (w === 'rain') (winter ? addSnow(this) : addRain(this));
      else addSeasonDrift(this, this.season);
      const fest = festivalToday(this.state);
      if (fest && this.map.id === 'outdoors') this.decorateFestival(fest.id);
    }
  }

  private updateAudio(force = false) {
    if (!force && this.time.now < this.musicCheck) return;
    this.musicCheck = this.time.now + 500;
    const a = Audio.get(this.game);
    const rain = this.state.weather === 'rain' && this.season !== 'Winter';
    let music = rain ? this.map.music.rain : this.map.music.clear;
    const f = this.feet();
    for (const z of this.map.musicZones ?? []) if (inRect(z.rect, f.x, f.y)) music = z.music;
    a.playMusic(music);
    if (this.map.outdoor) a.setAmbience(rain ? { rain: 0.5 } : { forest_ambience: 0.22 });
    else a.setAmbience({ ...(this.map.props.some((p) => p.frame === 'fire1') ? { fire: 0.3 } : {}), ...(rain ? { rain: 0.14 } : {}) });
  }

  private setupInput() {
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown-E', () => this.interact());
    kb.on('keydown-SPACE', () => this.interact());
    if (this.titleMode) return;
    ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE'].forEach((k, i) =>
      kb.on(`keydown-${k}`, () => { if (this.registry.get('modal')) return; const o = heldOrder(this.state); if (o[i]) this.selectHeld(o[i]); }));
    kb.on('keydown-Q', () => { if (this.registry.get('modal')) return; if (this.decor.active) this.decor.putAway(); else this.cycleHeld(-1); });
    kb.on('keydown-TAB', (e: KeyboardEvent) => { e.preventDefault(); this.cycleHeld(1); });
    kb.on('keydown-ESC', () => this.canAct() && (this.decor.active ? this.decor.cancel() : this.openMenu()));
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.cycleHeld(dy > 0 ? 1 : -1));
    kb.on('keydown-C', () => !this.registry.get('modal') && this.credits());
    kb.on('keydown-M', () => this.toast(Audio.get(this.game).toggleMute() ? 'Sound off. Press M to turn it back on.' : 'Sound on.'));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onPointerDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onPointerMove(p));
    this.input.on('pointerup', () => (this.dragAction = undefined));
    const onHeld = (h: Held) => this.selectHeld(h);
    const onMenu = () => this.openMenu();
    this.game.events.on(EV.selectSeed, onHeld);
    this.game.events.on(EV.menu, onMenu);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(EV.selectSeed, onHeld);
      this.game.events.off(EV.menu, onMenu);
    });
  }

  // ---------- loop ----------

  update() {
    const modal = this.registry.get('modal') as boolean;
    const k = this.keys;
    let vx = 0, vy = 0;
    const busy = this.game.loop.time < this.busyUntil;
    if (this.titleMode) return this.driftCamera();
    if (!modal && !this.leaving && !busy) {
      if (k.A.isDown || k.LEFT.isDown) vx -= 1;
      if (k.D.isDown || k.RIGHT.isDown) vx += 1;
      if (k.W.isDown || k.UP.isDown) vy -= 1;
      if (k.S.isDown || k.DOWN.isDown) vy += 1;
      if (vx || vy) this.mouseMovedAt = -1e9;
    }
    const len = Math.hypot(vx, vy) || 1;
    this.player.setVelocity((vx / len) * PLAYER_SPEED, (vy / len) * PLAYER_SPEED);
    if (busy) {
      // the tool animation is playing
    } else if (vx || vy) {
      this.facing = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : vy < 0 ? 'up' : 'down';
      this.player.play(`walk-${this.facing}`, true);
    } else this.player.play(`idle-${this.facing}`, true);
    this.player.setDepth(this.feet().y);
    this.fadeCanopies();
    this.updateApollo();
    this.updatePeople();
    this.updateKids();
    this.updateCursor();
    this.checkDoors();
    this.checkPlaces();
    this.updateAudio();
  }

  // ---------- villagers ----------

  /** Everyone whose spot today is on this map. They stand, breathe and turn to look at her. */
  private spawnPeople() {
    this.npcs = [];
    const walls = this.physics.add.staticGroup();
    for (const id of PEOPLE_ORDER) {
      const spot = spotFor(id, this.state.day, this.state.weather, this.state.family.romance);
      if (!spot || spot.map !== this.map.id) continue;
      const sprite = this.add.sprite(spot.x, spot.y - FEET, id === 'rosa' ? 'rosa' : `${id}_idle`).setDepth(spot.y);
      sprite.play(`npc-${id}-${spot.face}`);
      this.npcs.push({ id, sprite, x: spot.x, y: spot.y, face: spot.face });
      if (id !== 'rosa') walls.add(this.add.zone(spot.x, spot.y - 4, 22, 10));
    }
    walls.refresh();
    this.physics.add.collider(this.player, walls);
  }

  private updatePeople() {
    const f = this.feet();
    for (const n of this.npcs) {
      const dx = f.x - n.x, dy = f.y - n.y;
      const face: Face = Math.hypot(dx, dy) > 70 ? n.face : Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      n.sprite.play(`npc-${n.id}-${face}`, true);
    }
  }

  /** Whatever Mark has built so far: flower boxes, a bench, the coop and hens, the shed and cow. */
  private spawnFarmyard() {
    this.animals = [];
    this.coopRect = undefined;
    if (this.titleMode && this.state.farm.built.length === 0) return;
    if (this.map.id !== 'outdoors') return;
    const walls = this.physics.add.staticGroup();
    const wall = (r: Rect) => walls.add(this.add.zone(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h));
    const winter = this.season === 'Winter';
    void winter;
    if (isBuilt(this.state, 'flowerboxes')) {
      PLANTER_AT.forEach((at) => wall({ x: at.x - 19, y: at.y - 16, w: 38, h: 14 }));
      this.drawPlanters();
    }
    if (isBuilt(this.state, 'garden')) {
      const { x: bx, y: by } = POND_BENCH;
      this.add.image(bx, by, 'village', 'bench').setOrigin(0.5, 1).setDepth(by);
      wall({ x: bx - 24, y: by - 16, w: 48, h: 14 });
      for (const x of [bx - 40, bx + 40]) {
        this.add.image(x, by - 6, 'village', 'lantern').setOrigin(0.5, 1).setDepth(by - 6).setScale(0.7);
        addGlow(this, 'lantern', x, by - 20, this.map, this.state.weather);
      }
    }
    if (isBuilt(this.state, 'coop')) {
      this.add.image(COOP_AT.x, COOP_AT.y, 'coop_small').setOrigin(0.5, 1).setDepth(COOP_AT.y);
      wall({ x: COOP_AT.x - 44, y: COOP_AT.y - 52, w: 88, h: 46 });
      this.coopRect = { x: COOP_AT.x - 46, y: COOP_AT.y - 110, w: 92, h: 112 };
      this.henRunFence(wall);
    }
    if (isBuilt(this.state, 'shed')) {
      this.add.image(SHED_AT.x, SHED_AT.y, 'shed').setOrigin(0.5, 1).setDepth(SHED_AT.y - 40);
      wall({ x: SHED_AT.x - 66, y: SHED_AT.y - 70, w: 10, h: 60 });
      wall({ x: SHED_AT.x + 56, y: SHED_AT.y - 70, w: 10, h: 60 });
      wall({ x: SHED_AT.x - 66, y: SHED_AT.y - 84, w: 132, h: 16 });
    }
    walls.refresh();
    this.physics.add.collider(this.player, walls);
    this.state.farm.animals.forEach((a, i) => {
      const home: Rect = a.kind === 'hen'
        ? HEN_YARD
        // The cow stands in the open right-hand stall, facing out, so she never pokes through the walls.
        : { x: SHED_AT.x + 26, y: SHED_AT.y - 14, w: 8, h: 4 };
      const x = home.x + Math.random() * home.w, y = home.y + Math.random() * home.h;
      const sprite = this.add.sprite(x, y, `${a.kind}_walk`, 8).setDepth(y + 8);
      if (a.kind === 'cow') sprite.setOrigin(0.5, 0.7);
      sprite.play(`${a.kind}-eat-down`);
      const an = { i, sprite, kind: a.kind, home };
      this.animals.push(an);
      this.time.delayedCall(Math.random() * 2000, () => this.wander(an));
    });
  }

  /** Animals potter about their patch: walk a little, then peck or graze. */
  private wander(an: WorldScene['animals'][number]) {
    if (!an.sprite.active) return;
    const tx = an.home.x + Math.random() * an.home.w, ty = an.home.y + Math.random() * an.home.h;
    const dx = tx - an.sprite.x, dy = ty - an.sprite.y;
    const face: Face = an.kind === 'cow' ? 'down' : Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    const speed = an.kind === 'hen' ? 26 : 12;
    an.sprite.play(`${an.kind}-walk-${face}`, true);
    this.tweens.add({
      targets: an.sprite, x: tx, y: ty, duration: (Math.hypot(dx, dy) / speed) * 1000 + 50,
      onUpdate: () => an.sprite.setDepth(an.sprite.y + 8),
      onComplete: () => {
        an.sprite.play(`${an.kind}-eat-${face}`, true);
        this.time.delayedCall(2500 + Math.random() * 4000, () => this.wander(an));
      },
    });
  }

  private animalAt(x: number, y: number) {
    return this.animals.find((a) => (a.kind === 'hen'
      ? Math.abs(a.sprite.x - x) < 16 && Math.abs(a.sprite.y - y) < 16
      : Math.abs(a.sprite.x - x) < 40 && y > a.sprite.y - 34 && y < a.sprite.y + 42));
  }

  private useAnimal(i: number) {
    const a = this.state.farm.animals[i];
    const an = this.animals.find((x) => x.i === i);
    if (a.kind === 'cow' && milk(this.state, i)) {
      pet(this.state, i);
      Audio.get(this.game).sfx('water', 0.4);
      this.toast(`You give ${a.name} a scratch and fill a pail of fresh milk.`);
    } else {
      pet(this.state, i);
      this.toast(a.kind === 'hen' ? `${a.name} clucks softly and fluffs up her feathers.` : `${a.name} leans into your hand with a happy low moo.`);
    }
    if (an) this.hearts(an.sprite.x, an.sprite.y - (a.kind === 'hen' ? 14 : 34));
    this.changed();
  }

  private gatherEggs() {
    const n = collectEggs(this.state);
    if (!n) return this.toast('The hens are pecking happily. More eggs tomorrow.');
    Audio.get(this.game).sfx('harvest', 0.5);
    this.toast(`You collect ${n === 1 ? 'a warm egg' : `${n} warm eggs`}. Your basket: ${this.basketText()}.`);
    this.changed();
  }

  /** Little hearts floating up, as when she pets Apollo. */
  private hearts(x: number, y: number) {
    for (let i = 0; i < 3; i++) {
      const h = this.add.image(x + (i - 1) * 6, y, 'glow').setScale(0.08).setTint(0xff7090).setDepth(7000).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: h, y: y - 20 - i * 4, alpha: 0, duration: 900, delay: i * 120, onComplete: () => h.destroy() });
    }
  }

  /** Mark's building list: pay now, he builds it overnight. */
  private buildMenu() {
    const rows = BUILD_ORDER.map((id) => {
      const b = BUILDS[id], st = canOrder(this.state, id);
      const note = st === 'built' ? ' (built)' : this.state.farm.building?.id === id ? ' (building now)' : '';
      return `${b.name}, ${b.price}g${note}: ${b.blurb}`;
    });
    const busy = this.state.farm.building;
    const options = BUILD_ORDER.filter((id) => canOrder(this.state, id) === 'ok').map((id, i) => ({
      label: `Build the ${BUILDS[id].name.toLowerCase()} (${BUILDS[id].price}g)`, key: String(i + 1), onPick: () => this.orderBuild(id),
    }));
    this.dialog({
      title: 'Mark, woodworker',
      body: `${busy ? `"I'm working on your ${BUILDS[busy.id].name.toLowerCase()}. It'll be ready in the morning."` : '"What shall I build for you? Whatever you pick, I\'ll have it ready by morning."'}\n\nYou have ${this.state.gold}g.\n${rows.join('\n')}`,
      options: [...options, { label: 'Maybe later', key: 'ESC' }],
    });
  }

  private orderBuild(id: BuildId) {
    if (!order(this.state, id)) return;
    Audio.get(this.game).sfx('coins', 0.5);
    this.changed();
    this.time.delayedCall(180, () => this.dialog({
      title: 'Mark',
      body: `"Lovely choice. I'll start right away, so look for your ${BUILDS[id].name.toLowerCase()} tomorrow morning."`,
      options: [{ label: 'Thank you, Mark', key: 'E' }],
    }));
  }

  /** Today's wild finds: placed fresh each morning on open ground in the grove and by the pond. */
  private spawnForage() {
    this.forageSprites = [];
    if (this.titleMode || this.map.id !== 'outdoors' || !this.map.forage) return;
    if (ensureForage(this.state, this.map.forage)) this.persist();
    for (const it of this.state.forage.items) {
      const img = this.add.image(it.x, it.y + 6, 'forage', it.id).setOrigin(0.5, 1).setDepth(it.y);
      this.tweens.add({ targets: img, y: img.y - 1.5, duration: 900 + Math.random() * 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.forageSprites.push(img);
    }
  }

  private forageAt(x: number, y: number) {
    if (this.map.id !== 'outdoors') return -1;
    return this.state.forage.items.findIndex((it) => Math.abs(it.x - x) < 20 && y > it.y - 36 && y < it.y + 18);
  }

  private pickUp(i: number) {
    const id = pickForage(this.state, i);
    if (!id) return;
    const [img] = this.forageSprites.splice(i, 1);
    if (img) this.tweens.add({ targets: img, y: img.y - 18, alpha: 0, duration: 260, onComplete: () => img.destroy() });
    Audio.get(this.game).sfx('harvest', 0.5);
    this.toast(`You found ${withArticle(id)}! Your basket: ${this.basketText()}.`);
    this.changed();
  }

  private npcAt(x: number, y: number) {
    return this.npcs.find((n) => n.id !== 'rosa' && x > n.x - 20 && x < n.x + 20 && y > n.y - 54 && y < n.y + 14);
  }

  private heartRow(id: NpcId) {
    const h = hearts(this.state, id);
    return `${'\u2665'.repeat(h)}${'\u2661'.repeat(MAX_HEARTS - h)}`;
  }

  private talkTo(id: NpcId) {
    if (isWeddingDay(this.state) && this.state.family.romance?.id === id) return this.wedding();
    if (canJoin(this.state) && this.map.id === 'outdoors') return this.festival();
    const p = PEOPLE[id];
    const r = talk(this.state, id);
    this.changed();
    const open = openQuestion(this.state, id);
    const chat = () => this.dialog({
      title: p.name,
      body: `"${r.lines.join(' ')}"${this.requestNote(id)}\n\n${this.heartRow(id)}${this.stageNote(id)}`,
      options: [
        ...this.requestOptions(id),
        ...this.giftOptions(id),
        ...(open ? [{ label: open.ask!.leads === 'dating' ? `Ask ${p.name} about that walk` : `Tell ${p.name} you're ready to say yes`, key: 'Y', onPick: () => this.time.delayedCall(180, () => this.sayYes(id, open.ask!.leads)) }] : []),
        ...(id === 'mark' ? [{ label: 'Ask Mark to build something', key: 'B', onPick: () => this.time.delayedCall(180, () => this.buildMenu()) }] : []),
        ...(this.state.family.spouse === id && canTalkFamily(this.state) ? [{ label: 'Talk about a little one', key: 'F', onPick: () => this.time.delayedCall(180, () => this.familyTalk(id)) }] : []),
        { label: 'Goodbye', key: 'ESC' },
      ],
    });
    if (!r.scene) return chat();
    const sc = r.scene;
    const last = sc.pages.length - 1;
    const show = (i: number) => this.dialog({
      title: sc.title,
      body: i === last && sc.ask ? `${sc.pages[i]}\n\n${sc.ask.question}` : sc.pages[i],
      options: i === last && sc.ask
        ? [
          { label: sc.ask.yes, key: '1', onPick: () => this.time.delayedCall(180, () => this.sayYes(id, sc.ask!.leads)) },
          { label: sc.ask.no, key: '2', onPick: () => this.time.delayedCall(180, () => this.dialog({
            title: p.name, body: '"Of course. Whenever you like. I\'m not going anywhere."', options: [{ label: 'Close', key: 'E' }],
          })) },
        ]
        : [{ label: 'Next', key: 'E', onPick: () => this.time.delayedCall(180, () => (i < last ? show(i + 1) : chat())) }],
    });
    show(0);
  }

  /** "Dating", "Engaged" or "Your husband", under the hearts. */
  private stageNote(id: NpcId) {
    const st = stage(this.state, id);
    if (st === 'friend') return '';
    const r = this.state.family.romance!;
    return st === 'dating' ? '\nYou are sweethearts.' : st === 'engaged' ? `\nEngaged! The wedding is ${dateLabel(r.weddingDay!)}.` : '\nYour husband.';
  }

  private sayYes(id: NpcId, leads: 'dating' | 'engaged') {
    answer(this.state, id, leads);
    this.changed();
    this.hearts(this.player.x, this.player.y - 30);
    const r = this.state.family.romance;
    const body = leads === 'dating'
      ? '"Really? I mean... wonderful." Mark is grinning like the sun just came out. "Tomorrow evening, then. I know a good path."'
      : `"Yes?" He laughs, a little teary, and pulls you into a hug. "Then let's marry under the oak, ${dateLabel(r?.weddingDay ?? this.state.day)}. Everyone will come."`;
    this.dialog({ title: PEOPLE[id].name, body, options: [{ label: 'Close', key: 'E' }] });
  }

  /** The wedding under the old oak, with the whole village. */
  private wedding() {
    const r = this.state.family.romance!;
    const name = PEOPLE[r.id as NpcId].name;
    const pages = [
      'Ivy has woven flowers through the low branches of the old oak. Lanterns hang from every twig.',
      'Rosa is already dabbing her eyes. Tobias has found a waistcoat from somewhere. Apollo wears a blue ribbon and looks very proud of it.',
      `${name} takes your hands. "I promise to build you a home, and to keep it warm, for every season we get."`,
      'You make your promise too, and everyone cheers, and somewhere above you a bird joins in.',
      `You walk home together through the grove, married. Welcome home, ${name}.`,
    ];
    const show = (i: number) => this.dialog({
      title: 'Your wedding',
      body: pages[i],
      options: [{ label: i < pages.length - 1 ? 'Next' : 'Close', key: 'E', onPick: () => {
        if (i < pages.length - 1) this.time.delayedCall(180, () => show(i + 1));
        else { marry(this.state); this.changed(); this.toast(`You and ${name} are married. He will be at home some mornings, and at his workshop on others.`); }
      } }],
    });
    Audio.get(this.game).sfx('coins', 0.3);
    show(0);
  }

  // ---------- neighbours' requests ----------

  private requestNote(id: NpcId) {
    const o = this.state.requests.open[id];
    if (!o) return '';
    const d = describe(o);
    return canFulfil(this.state, id) ? '' : `\n\n"${d.ask}"`;
  }

  private requestOptions(id: NpcId) {
    if (!canFulfil(this.state, id)) return [];
    const d = describe(this.state.requests.open[id]!);
    const label = d.lost ? `Give back ${LOST[d.lost].name}` : `Give ${PEOPLE[id].name} ${d.what.replace(/^bring /, '')} (for the request)`;
    return [{ label, key: 'R', onPick: () => {
      const res = fulfil(this.state, id);
      if (!res) return;
      Audio.get(this.game).sfx('coins', 0.5);
      this.changed();
      const got = [res.decor ? `${DECOR_BY_ID[res.decor].name} (waiting in storage: use a workbench to place it)` : '', res.gold ? `${res.gold}g` : ''].filter(Boolean).join(' and ');
      this.time.delayedCall(180, () => this.dialog({
        title: PEOPLE[id].name,
        body: `"${res.thanks}"\n\nYou received ${got}.\n\n${this.heartRow(id)}`,
        options: [{ label: 'Goodbye', key: 'E' }],
      }));
    } }];
  }

  /** The board in the square: what everyone has asked for, and how she's getting on. */
  private noticeBoard() {
    const open = NPCS.filter((n) => this.state.requests.open[n]);
    const lines = open.map((n) => {
      const d = describe(this.state.requests.open[n]!);
      const have = d.lost ? (this.state.requests.carrying.includes(d.lost) ? '  (found it!)' : '') : `  (you have ${Math.min(this.state.produce[d.item!], d.n!)} of ${d.n})`;
      return `${PEOPLE[n].name}: ${d.title}\n   Please ${d.what}.${have}`;
    });
    const done = this.state.requests.done.length;
    this.dialog({
      title: 'Village notice board',
      body: (lines.length ? lines.join('\n') : 'Nothing pinned up today. Neighbours post new notes now and then.')
        + `\n\nHelp whenever you like: there's never a deadline. Talk to them to hand things over.${done ? `\nRequests you've helped with: ${done}` : ''}`,
      options: [{ label: 'Close', key: 'E' }],
    });
  }

  private spawnLost() {
    this.lostSprites = [];
    if (this.titleMode || this.map.id !== 'outdoors') return;
    for (const id of lostToFind(this.state)) {
      const l = LOST[id];
      const img = this.add.image(l.x, l.y, 'furnish', l.frame).setOrigin(0.5, 1).setDepth(l.y).setScale(1.4);
      this.tweens.add({ targets: img, y: img.y - 1.5, duration: 1000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.lostSprites.push({ id, img });
    }
  }

  private lostAt(x: number, y: number): LostId | undefined {
    return this.lostSprites.find(({ id }) => Math.abs(LOST[id].x - x) < 20 && y > LOST[id].y - 30 && y < LOST[id].y + 14)?.id;
  }

  private pickUpLost(id: LostId) {
    pickUpLost(this.state, id);
    const i = this.lostSprites.findIndex((l) => l.id === id);
    if (i >= 0) {
      const { img } = this.lostSprites.splice(i, 1)[0];
      this.tweens.add({ targets: img, y: img.y - 18, alpha: 0, duration: 260, onComplete: () => img.destroy() });
    }
    Audio.get(this.game).sfx('harvest', 0.5);
    const owner = NPCS.find((n) => { const o = this.state.requests.open[n]; return o && describe(o).lost === id; });
    this.toast(`You found ${LOST[id].name}!${owner ? ` Take it back to ${PEOPLE[owner].name}.` : ''}`);
    this.changed();
  }

  /** "Give a pumpkin" and so on, for whatever is in her basket. One gift a day per person. */
  private giftOptions(id: NpcId) {
    if (!canGift(this.state, id)) return [];
    return ITEM_ORDER.filter((c) => this.state.produce[c] > 0).slice(0, 6).map((c, i) => ({
      label: `Give ${PEOPLE[id].name} ${withArticle(c)} (you have ${this.state.produce[c]})`,
      key: String(i + 1),
      onPick: () => {
        const g = giveGift(this.state, id, c);
        if (!g) return;
        Audio.get(this.game).sfx('plant', 0.6);
        this.changed();
        this.time.delayedCall(180, () => this.dialog({
          title: PEOPLE[id].name,
          body: `"${g.line}"\n\n${this.heartRow(id)}`,
          options: [{ label: 'Goodbye', key: 'E' }],
        }));
      },
    }));
  }

  /** The first time she walks into a named place, it goes in her list of places found. */
  private checkPlaces() {
    if (this.titleMode || this.map.id !== 'outdoors' || this.game.loop.frame % 15 !== 0) return;
    const f = this.feet();
    const p = discover(this.state, f.x, f.y);
    if (!p) return;
    Audio.get(this.game).sfx('harvest', 0.4);
    this.toast(`New place found: ${p.name} (${this.state.places.length} of ${PLACES.length})`);
    this.changed();
  }

  private placesPage() {
    const found = PLACES.filter((p) => this.state.places.includes(p.id));
    const hint = exploreHint(this.state);
    const body = [
      `You have found ${found.length} of ${PLACES.length} places around the valley.`,
      '',
      ...PLACES.map((p) => (this.state.places.includes(p.id) ? `  ${p.name}` : '  ???')),
      ...(hint ? ['', `Hint: ${hint}.`] : ['', 'You have found every place. What a lovely valley!']),
    ];
    this.dialog({ title: 'Places', body: body.join('\n'), options: [{ label: 'Close', key: 'E' }] });
  }

  private peoplePage() {
    const lines = PEOPLE_ORDER.map((id) => {
      const p = PEOPLE[id], f = friend(this.state, id);
      if (!f.met) return `${p.name}: not met yet.`;
      const st = stage(this.state, id);
      const tag = st === 'dating' ? '  (sweetheart)' : st === 'engaged' ? '  (engaged)' : st === 'married' ? '  (your husband)' : '';
      return `${p.name}${tag}  ${this.heartRow(id)}\n   ${p.about}${f.talkedDay === this.state.day ? '  (talked today)' : ''}`;
    });
    this.dialog({ title: 'People', body: lines.join('\n'), options: [{ label: 'Close', key: 'E' }] });
  }

  /** Apollo dozes by the fire and sits up when she comes close. */
  private updateApollo() {
    this.apolloPet?.update(this.game.loop.delta);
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
    if (this.game.loop.time - this.mouseMovedAt < 4000 && !this.overUi(p)) {
      const w = this.cameras.main.getWorldPoint(p.x, p.y);
      const mt = this.targetAt(w.x, w.y, true);
      if (mt && this.inReach(w.x, w.y)) return { t: mt, byMouse: true };
    }
    return { t: this.keyboardTarget(), byMouse: false };
  }

  /** In front of her: people and objects first, then the field tile right next to the one she stands on. */
  private keyboardTarget(): Target | undefined {
    const fr = this.front();
    const f12 = this.front(12);
    const thing = this.targetAt(fr.x, fr.y, true, 'things') ?? this.targetAt(f12.x, f12.y, true, 'things');
    if (thing) return thing;
    const f = this.feet();
    const [dx, dy] = DIR[this.facing];
    const tx = Math.floor(f.x / TILE) + dx, ty = Math.floor((f.y - 4) / TILE) + dy;
    return this.targetAt(tx * TILE + 16, ty * TILE + 16, true, 'field');
  }

  private targetAt(x: number, y: number, near: boolean, only?: 'things' | 'field'): Target | undefined {
    const dog = this.apollo;
    if (only !== 'field') {
      if (dog && Math.hypot(x - dog.x, y - (dog.y - 6)) < 30)
        return { rect: { x: dog.x - 18, y: dog.y - 26, w: 36, h: 30 }, label: 'Pet Apollo', ready: true, near, colour: CREAM, use: () => this.petApollo() };
      const fest = festivalToday(this.state);
      if (fest && this.map.id === 'outdoors' && canJoin(this.state) && inRect(FESTIVAL_TABLE, x, y))
        return { rect: FESTIVAL_TABLE, label: `Join ${fest.name}`, ready: true, near, colour: GOLD, use: () => this.festival() };
      const lost = this.lostAt(x, y);
      if (lost) return { rect: { x: LOST[lost].x - 16, y: LOST[lost].y - 22, w: 32, h: 30 }, label: `Pick up ${LOST[lost].name}`, ready: true, near, colour: GOLD, use: () => this.pickUpLost(lost) };
      const box = this.planterAt(x, y);
      if (box !== undefined) return { rect: planterRect(box), label: this.planterLabel(box), ready: true, near, colour: GOLD, use: () => this.usePlanter(box) };
      const an = this.animalAt(x, y);
      if (an) {
        const a = this.state.farm.animals[an.i];
        const milking = a.kind === 'cow' && a.collectedDay !== this.state.day;
        const r = an.kind === 'hen' ? { x: an.sprite.x - 14, y: an.sprite.y - 14, w: 28, h: 26 } : { x: an.sprite.x - 34, y: an.sprite.y - 26, w: 68, h: 50 };
        return { rect: r, label: milking ? `Milk ${a.name}` : `Pat ${a.name}`, ready: true, near, colour: milking ? GOLD : CREAM, use: () => this.useAnimal(an.i) };
      }
      if (this.coopRect && inRect(this.coopRect, x, y)) {
        const n = eggsWaiting(this.state);
        return { rect: this.coopRect, label: n ? `Collect ${n === 1 ? 'the egg' : `${n} eggs`}` : 'The hens are pecking happily', ready: n > 0, near, colour: n ? GOLD : DIM, use: () => this.gatherEggs() };
      }
      const fi = this.forageAt(x, y);
      if (fi >= 0) {
        const it = this.state.forage.items[fi];
        return { rect: { x: it.x - 14, y: it.y - 26, w: 28, h: 30 }, label: `Pick up ${withArticle(it.id)}`, ready: true, near, colour: GOLD, use: () => this.pickUp(fi) };
      }
      const kid = this.kidAt(x, y);
      if (kid) {
        const baby = isBaby(this.state, kid.child);
        return { rect: { x: kid.x - 16, y: kid.y - (baby ? 32 : 44), w: 32, h: baby ? 36 : 48 }, label: baby ? `Cuddle ${kid.child.name}` : `Play with ${kid.child.name}`, ready: true, near, colour: CREAM,
          use: () => { this.toast(playWith(this.state, kid.child)); this.changed(); } };
      }
      const n = this.npcAt(x, y);
      if (n) return { rect: { x: n.x - 16, y: n.y - 50, w: 32, h: 56 }, label: `Talk to ${PEOPLE[n.id].name}`, ready: true, near, colour: CREAM, use: () => this.talkTo(n.id) };
      const hs = this.hotspotAt(x, y);
      if (hs && HOTSPOT_LABEL[hs.kind]) return { rect: hs.rect, label: hs.kind === 'bench' ? (this.map.id === 'home' ? 'Decorate your cottage' : 'Decorate your garden') : HOTSPOT_LABEL[hs.kind]!, ready: true, near, colour: CREAM, use: () => this.useHotspot(hs) };
    }
    if (only === 'things') return undefined;
    const tile = this.fieldTileAt(x, y);
    if (!tile) return undefined;
    const rect = { x: tile.tx * TILE, y: tile.ty * TILE, w: TILE, h: TILE };
    const plot = getPlot(this.state, tile.tx, tile.ty);
    const held = this.held;
    const action = actionFor(this.state, tile.tx, tile.ty, held);
    const base = { rect, near, tile, use: () => this.farmAt(tile.tx, tile.ty, actionFor(this.state, tile.tx, tile.ty, this.held)) };
    switch (action) {
      case 'till': return { ...base, label: 'Till the soil with your hoe', ready: true, colour: CREAM };
      case 'plant': return { ...base, label: `Plant ${this.heldName()}`, ready: true, colour: CREAM };
      case 'water': return { ...base, label: 'Water with your watering can', ready: true, colour: WATER };
      case 'harvest': return { ...base, label: `Harvest the ${CROPS[plot.crop!.id].name.toLowerCase()}`, ready: true, colour: GOLD };
      default:
        return { ...base, label: whyNot(this.state, tile.tx, tile.ty, held, (id) => CROPS[id].name.toLowerCase()), ready: false, colour: DIM };
    }
  }

  private updateCursor() {
    const g = this.highlight;
    g.clear();
    const modal = !!this.registry.get('modal');
    if (this.decor?.active && !modal && !this.leaving) {
      const pr = this.decor.update(g);
      const sig = pr ? `${pr.key}|${pr.label}` : '';
      if (sig !== this.lastPrompt) { this.lastPrompt = sig; this.game.events.emit(EV.prompt, pr); }
      return;
    }
    const { t, byMouse } = modal || this.leaving ? { t: undefined, byMouse: false } : this.currentTarget();
    this.input.setDefaultCursor(t && byMouse && t.near && t.ready ? 'pointer' : 'default');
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
      prompt = { key: t.ready ? (byMouse ? 'Click' : 'E') : '', label: t.label, ready: t.ready };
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
    if (!morning) Audio.get(this.game).sfx('door', 0.45);
    this.cameras.main.fadeOut(300, 16, 12, 20);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.state.location = { map, x, y };
      this.saveNow();
      this.scene.restart({ map, x, y, face, morning } satisfies WorldData);
    });
  }

  // ---------- actions ----------

  private canAct() {
    if (this.registry.get('modal') || this.leaving) return false;
    return this.game.loop.time - (this.registry.get('modalClosedAt') as number) > 200;
  }

  /** E or Space: use exactly what the highlight is showing. */
  private interact() {
    if (!this.canAct()) return;
    if (this.decor.active) return this.decor.use();
    this.currentTarget().t?.use();
  }

  private useHotspot(h: Hotspot) {
    switch (h.kind) {
      case 'ship': return this.ship();
      case 'shop': return this.openShop();
      case 'sleep': return this.askSleep();
      case 'bench': return this.decor.open();
      case 'board': return this.noticeBoard();
      case 'note': {
        const lines = this.state.weather === 'rain' && h.rainLines ? h.rainLines : h.lines ?? [];
        return this.toast(lines.join(' '));
      }
      default:
    }
  }

  private farmAt(tx: number, ty: number, action: FarmAction, fromDrag = false) {
    if (action === 'none') {
      if (!fromDrag) this.toast(whyNot(this.state, tx, ty, this.held, (id) => CROPS[id].name.toLowerCase()));
      return;
    }
    if (!apply(this.state, tx, ty, action, this.held)) return;
    this.faceTile(tx, ty);
    this.useToolAnim(action);
    this.playActionSound(action);
    this.renderAround(tx, ty);
    this.fx(action, tx * TILE + 16, ty * TILE + 16);
    if (action === 'harvest') this.toast(`Harvested! Your basket: ${this.basketText()}.`);
    this.changed();
  }

  private playActionSound(action: FarmAction) {
    const a = Audio.get(this.game);
    // Tool sounds land on the swing and the pour, a moment after the button press.
    if (action === 'till') this.time.delayedCall(200, () => a.sfx('till', 0.6));
    else if (action === 'water') this.time.delayedCall(120, () => a.sfx('water', 0.7));
    else if (action === 'plant') a.sfx('plant', 0.6);
    else if (action === 'harvest') a.sfx('harvest', 0.8);
  }

  /** Turn to face the tile she is working on (matters for mouse clicks). */
  private faceTile(tx: number, ty: number) {
    const f = this.feet();
    const dx = tx * TILE + 16 - f.x, dy = ty * TILE + 16 - (f.y - 6);
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    this.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
  }

  /** The hoe swing or the watering can pour. She stands still while it plays. */
  private useToolAnim(action: FarmAction) {
    const anim = action === 'till' ? 'hoe' : action === 'water' ? 'can' : undefined;
    if (!anim) return;
    this.player.setVelocity(0, 0);
    this.player.play(`${anim}-${this.facing}`, true);
    this.busyUntil = this.game.loop.time + (anim === 'hoe' ? 520 : 620);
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
    const items = ITEM_ORDER.filter((c) => this.state.produce[c] > 0).map((c) => `${this.state.produce[c]} ${itemName(c)}`);
    return items.length ? items.join(', ') : 'empty';
  }

  /** A little wooden fence round the hens' run, with a gap at the front for her to walk in. */
  private henRunFence(wall: (r: Rect) => void) {
    const { x0, y0, x1, y1, gate } = HEN_RUN;
    // Frames in fence.png: 1 rail, 3 post, 4 post with rail down, 6/8 top corners, 12/14 bottom corners.
    const put = (tx: number, ty: number, frame: number) =>
      this.add.image(tx * TILE + 16, ty * TILE + 32, 'fence', String(frame)).setOrigin(0.5, 1).setDepth(ty * TILE + 32);
    for (let tx = x0; tx <= x1; tx++) {
      put(tx, y0, tx === x0 ? 6 : tx === x1 ? 8 : 1);
      if (tx !== gate) put(tx, y1, tx === x0 ? 12 : tx === x1 ? 14 : tx === gate - 1 || tx === gate + 1 ? 3 : 1);
    }
    for (let ty = y0 + 1; ty < y1; ty++) { put(x0, ty, 4); put(x1, ty, 4); }
    const top = y0 * TILE + 18, bottom = y1 * TILE + 18;
    wall({ x: x0 * TILE + 8, y: top, w: (x1 - x0) * TILE + 16, h: 10 });
    wall({ x: x0 * TILE + 10, y: top, w: 12, h: bottom - top + 10 });
    wall({ x: x1 * TILE + 10, y: top, w: 12, h: bottom - top + 10 });
    wall({ x: x0 * TILE + 8, y: bottom, w: (gate - x0) * TILE - 8, h: 10 });
    wall({ x: (gate + 1) * TILE, y: bottom, w: (x1 - gate) * TILE + 8, h: 10 });
  }

  // ---------- flower planters ----------

  /** The two planter boxes by her door, with whatever is growing in them. */
  private drawPlanters() {
    this.planterArt.forEach((o) => o.destroy());
    this.planterArt = [];
    PLANTER_AT.forEach((at, box) => {
      this.planterArt.push(this.add.image(at.x, at.y, 'planter', 'planter').setOrigin(0.5, 1).setDepth(at.y));
      slotsOf(box).forEach((i, j) => {
        const b = this.state.planters[i];
        if (!b) return;
        const st = stageOf(b, this.state.day);
        const frame = st === 'bloom' ? `bloom_${b.kind === 'sunny' ? 'daisy' : b.kind}` : st;
        this.planterArt.push(this.add.image(at.x + (j ? 9 : -9), at.y - 20, 'planter', frame).setOrigin(0.5, 1).setDepth(at.y + 0.1));
      });
    });
  }

  private planterAt(x: number, y: number): number | undefined {
    if (this.map.id !== 'outdoors' || !isBuilt(this.state, 'flowerboxes')) return undefined;
    const i = PLANTER_AT.findIndex((_, box) => inRect(planterRect(box), x, y));
    return i < 0 ? undefined : i;
  }

  private planterLabel(box: number) {
    const st = boxState(this.state, box);
    return st === 'empty' ? 'Plant flowers' : st === 'bloom' ? 'Your flowers' : 'Look at your flowers';
  }

  private usePlanter(box: number) {
    const st = boxState(this.state, box);
    const b = this.state.planters[slotsOf(box)[0]] ?? this.state.planters[slotsOf(box)[1]];
    if (st === 'growing' && b) {
      const n = daysToBloom(this.state, box);
      return this.toast(`Your ${FLOWERS[b.kind].plural} are coming along. They'll bloom ${n <= 1 ? 'tomorrow' : `in ${n} days`}. No watering needed.`);
    }
    const choose = () => this.dialog({
      title: 'Plant flowers',
      body: `Which flowers would you like in this box? ${FLOWER_PRICE * SLOTS_PER_PLANTER}g for a pair. They bloom in ${BLOOM_DAYS} days and never wilt.`,
      options: [
        ...FLOWER_ORDER.map((k, i) => ({ label: FLOWERS[k].name, key: String(i + 1), onPick: () => {
          if (!plantBox(this.state, box, k)) return this.toast(`You need ${FLOWER_PRICE * SLOTS_PER_PLANTER}g for a pair of ${FLOWERS[k].plural}.`);
          Audio.get(this.game).sfx('plant', 0.6);
          this.drawPlanters();
          this.toast(`You plant ${FLOWERS[k].plural}. They'll bloom in ${BLOOM_DAYS} days.`);
          this.changed();
        } })),
        { label: 'Not now', key: 'ESC' },
      ],
    });
    if (st === 'empty') return choose();
    this.dialog({
      title: 'Your flowers',
      body: `Your ${b ? FLOWERS[b.kind].plural : 'flowers'} are in full bloom.`,
      options: [
        { label: 'Pick a posy (they grow back)', key: '1', onPick: () => {
          pickBox(this.state, box);
          Audio.get(this.game).sfx('harvest', 0.6);
          this.drawPlanters();
          this.toast('You pick a little posy. Lovely as a gift, and the flowers will be back in a couple of days.');
          this.changed();
        } },
        { label: 'Plant something else', key: '2', onPick: () => this.time.delayedCall(200, choose) },
        { label: 'Leave them be', key: 'ESC' },
      ],
    });
  }

  private petApollo() {
    const dog = this.apollo;
    if (!dog) return;
    this.state.pettedApolloToday = true;
    this.apolloPet?.petted();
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
    else {
      Audio.get(this.game).sfx('coins', 0.6);
      this.toast(`Shipped! You'll receive ${total}g tomorrow morning.`);
    }
    this.changed();
  }

  /** Ribbons, lanterns and a long table around the fountain on festival days. */
  private decorateFestival(id: string) {
    const left = { x: 1104, y: 432 }, right = { x: 1360, y: 432 }, top = { x: 1152, y: 290 };
    const colours: Record<string, number[]> = {
      blossom: [0xf6a8c0, 0xfff2a8, 0xb8e0a8, 0xffffff],
      lantern: [0xe86a4a, 0xf2b84a, 0x6aa0d8],
      supper: [0xd8782c, 0xe8b040, 0x9a4a2a],
      frost: [0xffffff, 0x9ec8e8, 0xd84a4a],
    };
    addBunting(this, left, right, colours[id], 480);
    addBunting(this, top, left, colours[id], 420);
    const lanterns = id === 'lantern' ? [1140, 1180, 1220, 1270, 1310, 1340] : [1160, 1240, 1320];
    lanterns.forEach((x, i) => {
      const t = (x - left.x) / (right.x - left.x);
      const y = left.y + Math.sin(Math.PI * t) * 26 + 10;
      this.add.image(x, y, 'village', 'lantern').setOrigin(0.5, 0).setDepth(490).setScale(0.6);
      addGlow(this, 'lantern', x, y + 10 + (i % 2), this.map, 'clear');
    });
    if (id === 'blossom') for (let i = 0; i < 10; i++)
      this.add.image(1240 + (i % 5) * 40 + (i > 4 ? 18 : 0), 420 + (i > 4 ? 110 : 0), 'decor', ['flower1', 'flower2', 'flower3'][i % 3]).setOrigin(0.5, 1).setDepth(420 + (i > 4 ? 110 : 0));
    if (id === 'supper') {
      this.add.image(1226, 528, 'interior', 'long_table').setOrigin(0.5, 1).setDepth(528);
      (['pumpkin', 'squash', 'beet'] as CropId[]).forEach((c, i) => this.add.image(1204 + i * 22, 512, 'crops', `${c}-icon`).setDepth(529).setScale(0.5));
    }
  }

  /** Join today's festival: a short scene, a little friendship with everyone, and a small gift. */
  private festival(share?: CropId) {
    const f = festivalToday(this.state);
    if (!f) return;
    if (f.id === 'supper' && share === undefined) {
      const crops = CROP_ORDER.filter((c) => this.state.produce[c] > 0);
      if (crops.length) {
        this.dialog({
          title: f.name,
          body: 'Everyone is bringing a dish to share. Would you like to add something from your basket?\nSharing is optional; you are welcome either way.',
          options: [
            ...crops.slice(0, 5).map((c, i) => ({ label: `Share a ${cropName(c)}`, key: String(i + 1), onPick: () => this.time.delayedCall(180, () => this.festival(c)) })),
            { label: 'Just come as I am', key: 'E', onPick: () => this.time.delayedCall(180, () => this.festival('' as CropId)) },
          ],
        });
        return;
      }
    }
    const r = joinFestival(this.state, share || undefined);
    if (!r) return;
    this.changed();
    Audio.get(this.game).sfx('coins', 0.4);
    const show = (i: number) => this.dialog({
      title: r.title,
      body: r.pages[i],
      options: [{ label: i < r.pages.length - 1 ? 'Next' : 'Close', key: 'E', onPick: () => i < r.pages.length - 1 && this.time.delayedCall(180, () => show(i + 1)) }],
    });
    show(0);
  }

  private calendar() {
    const day = this.state.day;
    const next = nextFestival(day);
    const lines = FESTIVALS.map((f) => `${f.season}, Day ${f.day}: ${f.name}. ${f.blurb}`);
    const seeds = seasonCrops(this.season).map((c) => CROPS[c].name.toLowerCase()).join(', ');
    this.dialog({
      title: `Calendar: ${dateLabel(day)}`,
      body: [
        next.inDays === 0 ? `Today is ${next.festival.name}!` : `Next festival: ${next.festival.name}, in ${next.inDays} day${next.inDays === 1 ? '' : 's'}.`,
        ...(this.state.family.romance?.stage === 'engaged' ? [`Your wedding: ${dateLabel(this.state.family.romance.weddingDay!)}, under the old oak.`] : []),
        `Rosa's seeds this season: ${seeds}.`,
        'Planted crops keep growing whatever the season.',
        '',
        ...lines,
      ].join('\n'),
      options: [{ label: 'Close', key: 'E' }],
    });
  }

  private openShop(greet = true) {
    const stock = seasonCrops(this.season);
    const options = stock.map((id, i) => {
      const c = CROPS[id];
      const cost = c.seedPrice * 5;
      return {
        label: `${c.name} seeds x5 (${cost}g)`,
        key: String(i + 1),
        onPick: () => {
          if (buySeeds(this.state, id, 5)) {
            Audio.get(this.game).sfx('coins', 0.5);
            this.toast(`Bought 5 ${c.name.toLowerCase()} seeds.`);
            this.selectHeld(id);
          } else this.toast(`You need ${cost}g for those. Ship some crops and come back any time.`);
          this.changed();
          this.time.delayedCall(250, () => this.openShop(false));
        },
      };
    });
    const lines = stock.map((id) => {
      const c = CROPS[id];
      return `${c.name}: ripe after ${c.days} watered days, sells for ${c.sellPrice}g`;
    });
    let hello = '"Anything else, dear?"';
    const away = spotFor('rosa', this.state.day, this.state.weather, this.state.family.romance)?.map !== 'shop';
    if (away) hello = festivalOn(this.state.day)
      ? 'A note on the counter: "At the festival! Take what you need and leave the coins in the jar. - Rosa"'
      : 'A note on the counter: "Resting at home today. Take what you need and leave the coins in the jar. - Rosa"';
    else if (greet) {
      const r = talk(this.state, 'rosa');
      hello = `"${r.lines.join(' ')}"  ${this.heartRow('rosa')}`;
    }
    const gifts = (away ? [] : [...this.requestOptions('rosa'), ...this.giftOptions('rosa')]).map((g, i) => ({ ...g, key: g.key === 'R' ? 'R' : String(options.length + i + 1) }));
    this.dialog({ title: away ? "Rosa's shop" : 'Rosa', body: `${hello}\n\nYou have ${this.state.gold}g.\n${lines.join('\n')}`, options: [...options, ...gifts, { label: 'Goodbye', key: 'ESC' }] });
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
    report.born = morningBirth(this.state);
    this.state.location = { ...HOME_SPAWN };
    this.travel(HOME_SPAWN.map, HOME_SPAWN.x, HOME_SPAWN.y, 'right', report);
  }

  private ideas() {
    return goals(this.state).map((g) => `  - ${g}`);
  }

  private morningLetter(report: MorningReport) {
    const lines = [
      report.newSeason ? `${report.newSeason} has arrived! Rosa has new seeds in the shop.` : '',
      report.gift ? `${PEOPLE[this.state.family.romance!.id as NpcId].name} left ${withArticle(report.gift)} on the table for you.` : '',
      isWeddingDay(this.state) ? `Today is your wedding day! Everyone is gathering at the old oak.` : '',
      report.built ? `Mark has finished your ${BUILDS[report.built].name.toLowerCase()}!${report.built === 'coop' ? ' Two hens, Clover and Pip, have moved in.' : report.built === 'shed' ? ' A gentle cow called Buttercup is settling in.' : ''}` : '',
      report.weather === 'rain'
        ? this.season === 'Winter' ? 'Snow is falling softly outside. It melts into your soil, so your crops are watered today.' : 'Rain is drumming softly on the roof. Your crops are watered for you today.'
        : this.season === 'Winter' ? 'Frost on the window, and a pale winter sun.' : 'Sunlight peeks through the curtains.',
      festivalOn(this.state.day) ? `Today is ${festivalOn(this.state.day)!.name}! Everyone is gathering at the fountain.` : '',
      festivalOn(this.state.day + 1) ? `Tomorrow is ${festivalOn(this.state.day + 1)!.name} in the village square.` : '',
      report.income ? `Your shipment earned ${report.income}g.` : '',
      report.grew ? `${report.grew} of your crops grew overnight.` : '',
      report.ripe ? `${report.ripe} crops are ripe and ready to harvest.` : '',
      this.state.day === 2 ? 'Smoke is rising from the cottage east of the square. Someone has come home.' : '',
      '', 'Ideas for today:', ...this.ideas(),
    ].filter((l, i, a) => l || a[i + 1] === 'Ideas for today:');
    if (report.born) return this.birthLetter(report.born, lines);
    this.dialog({ title: `Good morning! ${dateLabel(this.state.day)}`, body: lines.join('\n'), options: [{ label: 'Start the day', key: 'E' }] });
  }

  // ---------- family ----------

  private familyTalk(id: NpcId) {
    const name = PEOPLE[id].name;
    const first = this.state.family.children.length === 0;
    this.dialog({
      title: name,
      body: first
        ? `"I've been carving something in the workshop. A little cradle. Just in case."\n${name} looks at you, hopeful and a bit shy. "Would you like a baby?"`
        : `"The cradle is still by the window," ${name} says softly. "Room for one more, do you think?"`,
      options: [
        { label: "Yes, I'd love that", key: 'Y', onPick: () => {
          startExpecting(this.state);
          this.changed();
          this.time.delayedCall(180, () => this.toast(`${name} lifts you off your feet. A baby is on the way, in about two weeks!`));
        } },
        { label: 'Not just yet', key: 'N', onPick: () => this.toast(`"Whenever you're ready. Or never. I'm happy either way."`) },
      ],
    });
  }

  /** A new baby! She can keep the first name or pick another. */
  private birthLetter(child: Child, lines: string[]) {
    const names = child.sex === 'girl' ? GIRL_NAMES : BOY_NAMES;
    const taken = new Set(this.state.family.children.filter((c) => c !== child).map((c) => c.name));
    this.dialog({
      title: `A baby ${child.sex}!`,
      body: `In the early hours, your little ${child.sex === 'girl' ? 'daughter' : 'son'} arrived. Mark hasn't stopped smiling, and Apollo has appointed himself guard of the cradle.\n\nWhat would you like to call ${child.sex === 'girl' ? 'her' : 'him'}?`,
      options: names.filter((n) => !taken.has(n)).slice(0, 6).map((n, i) => ({
        label: n, key: String(i + 1), onPick: () => {
          child.name = n;
          this.changed();
          this.spawnChildren();
          this.time.delayedCall(220, () => this.dialog({ title: `Good morning! ${dateLabel(this.state.day)}`, body: [`Welcome to the world, ${n}.`, ...lines].join('\n'), options: [{ label: 'Start the day', key: 'E' }] }));
        },
      })),
    });
  }

  /** Babies sleep in the cradle; older children stand in their spot and turn to look at her. */
  private spawnChildren() {
    for (const k of this.kids) k.obj.destroy();
    this.kids = [];
    if (this.map.id !== 'home' || this.titleMode) return;
    this.state.family.children.slice(0, CHILD_TILES.length).forEach((child, i) => {
      const f = tileFeet(CHILD_TILES[i]);
      const obj = isBaby(this.state, child)
        ? this.add.image(f.x, f.y + 4, 'furnish', 'cradle').setOrigin(0.5, 1).setDepth(f.y + 4)
        : this.add.sprite(f.x, f.y - 26, `child_${child.sex}`, 18).setDepth(f.y);
      this.kids.push({ child, obj, x: f.x, y: f.y });
    });
  }

  private kidAt(x: number, y: number) {
    return this.kids.find((k) => Math.abs(x - k.x) < 18 && y > k.y - 40 && y < k.y + 6);
  }

  private updateKids() {
    const f = this.feet();
    for (const k of this.kids) {
      if (!(k.obj instanceof Phaser.GameObjects.Sprite)) continue;
      const dx = f.x - k.x, dy = f.y - k.y;
      const face: Face = Math.hypot(dx, dy) > 80 ? 'down' : Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      k.obj.setFrame({ up: 0, left: 9, down: 18, right: 27 }[face]);
    }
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
        'Walk: WASD or the arrow keys.',
        'Use: E or Space on what is in front of you, or click it with the mouse.',
        'The box above the tool bar always says what will happen.',
        'Tools: 1 hoe, 2 watering can, 3 and up are seed bags. Q or the mouse wheel switches.',
        'Seasons: each one brings new seeds at Rosa\'s. Planted crops keep growing whatever the season.',
        'Festivals: one a season in the square. Esc, then Calendar, shows when.',
        'Romance: Mark may grow fond of you. Chat and bring gifts, and his heart scenes will lead the way.',
        'Mark can build for your farm: talk to him and pick Ask Mark to build something. Hens lay eggs and the cow gives milk every day.',
        'Wild finds: berries, mushrooms, nuts and flowers turn up in the grove and by the pond each morning. Press E to pick them up, then sell or gift them.',
        'Farming: till soil with the hoe, plant seeds, then water with the can.',
        'Wet soil looks dark. A blue drop means a crop still needs water today.',
        'Hold the mouse and drag across the field to work a whole row.',
        'Rosa sells seeds in the village. Your bed ends the day.',
        'Neighbours: walk up and press E to chat. Give them crops as gifts to grow your friendship.',
        'Esc, then People, shows everyone you have met and their hearts.',
        'Wander off the paths: there are places to find all around the valley (Esc, then Places).',
        'Decorate: use the workbench in your cottage (or the one in your garden). E or click places, Q puts away, Esc stops.',
        'Family: once you are married, your husband may ask about a little one. There is never any rush.',
        'Esc opens the menu to save, load or go back to the title screen.',
        'Music: press M to turn sound on or off.',
        '',
        'Your journal (top right) always has a few ideas for what to do next.',
      ].join('\n'),
      options: [{ label: "Let's go", key: 'E' }],
    });
  }

  // ---------- menu, saving and loading ----------

  private openMenu() {
    if (this.titleMode || this.leaving) return;
    const slot = this.registry.get('slot') as number;
    const muted = Audio.get(this.game).muted;
    this.dialog({
      title: 'Menu',
      body: `Save slot ${slot}: ${dateLabel(this.state.day)}, ${this.state.gold}g.\nYour farm also saves itself as you play and every night when you sleep.`,
      options: [
        { label: 'People', key: '1', onPick: () => this.time.delayedCall(200, () => this.peoplePage()) },
        { label: 'Calendar', key: '8', onPick: () => this.time.delayedCall(200, () => this.calendar()) },
        { label: 'Places', key: '9', onPick: () => this.time.delayedCall(200, () => this.placesPage()) },
        { label: 'Save game', key: '2', onPick: () => { this.persist(); this.toast(`Saved to slot ${slot}.`); } },
        { label: 'Load game', key: '3', onPick: () => this.time.delayedCall(200, () => this.loadMenu()) },
        { label: muted ? 'Turn sound on' : 'Turn sound off', key: '4', onPick: () => Audio.get(this.game).toggleMute() },
        { label: 'How to play', key: '5', onPick: () => this.time.delayedCall(200, () => this.howToPlay()) },
        { label: 'Credits', key: '6', onPick: () => this.time.delayedCall(200, () => this.credits()) },
        { label: 'Save and go to the title screen', key: '7', onPick: () => this.toTitle() },
        { label: 'Back to the game', key: 'ESC' },
      ],
    });
  }

  private loadMenu() {
    const slots = listSlots(this.store);
    const current = this.registry.get('slot') as number;
    this.persist();
    this.dialog({
      title: 'Load game',
      body: slots.map((s) => `Slot ${s.slot}: ${s.state ? slotSummary(s.state) : 'empty'}${s.slot === current ? '  (playing now)' : ''}`).join('\n'),
      options: [
        ...slots.filter((s) => s.state).map((s) => ({ label: `Load slot ${s.slot}`, key: String(s.slot), onPick: () => this.loadSlot(s.slot) })),
        { label: 'Back', key: 'ESC' },
      ],
    });
  }

  private loadSlot(slot: number) {
    const st = load(this.store, slotKey(slot));
    if (!st) return this.toast('That save could not be read.');
    this.leaving = true;
    this.cameras.main.fadeOut(300, 16, 12, 20);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.registry.set('state', st);
      this.registry.set('slot', slot);
      this.scene.restart({ ...st.location, start: 'load' } satisfies WorldData);
    });
  }

  private toTitle() {
    this.persist();
    this.leaving = true;
    this.cameras.main.fadeOut(400, 16, 12, 20);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.game.events.emit(EV.prompt, null);
      this.scene.stop('ui');
      this.scene.launch('title');
      this.scene.restart(TITLE_BACKDROP);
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
    this.mouseMovedAt = this.game.loop.time;
    if (this.decor.active) return this.decor.use();
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    if (!this.inReach(w.x, w.y)) return;
    const t = this.targetAt(w.x, w.y, true);
    if (!t) return;
    if (t.tile) {
      const action = actionFor(this.state, t.tile.tx, t.tile.ty, this.held);
      this.dragAction = action === 'none' ? undefined : action;
      this.lastDragTile = plotKey(t.tile.tx, t.tile.ty);
    }
    t.use();
  }

  private onPointerMove(p: Phaser.Input.Pointer) {
    this.mouseMovedAt = this.game.loop.time;
    if (!p.isDown || !this.dragAction || !this.canAct()) return;
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    const t = this.fieldTileAt(w.x, w.y);
    if (!t) return;
    const key = plotKey(t.tx, t.ty);
    if (key === this.lastDragTile || !this.inReach(w.x, w.y)) return;
    this.lastDragTile = key;
    if (actionFor(this.state, t.tx, t.ty, this.held) === this.dragAction) this.farmAt(t.tx, t.ty, this.dragAction, true);
  }

  private overUi(p: Phaser.Input.Pointer) {
    const rects = (this.registry.get('uiRects') as Phaser.Geom.Rectangle[] | undefined) ?? [];
    return rects.some((r) => r.contains(p.x, p.y));
  }

  // ---------- plumbing ----------

  private selectHeld(h: Held) {
    if (this.titleMode) return;
    if (this.registry.get('held') !== h) Audio.get(this.game).sfx('click', 0.5);
    this.registry.set('held', h);
    this.lastPrompt = '(changed)';
    this.game.events.emit(EV.changed);
  }

  private cycleHeld(dir: number) {
    if (this.titleMode || this.registry.get('modal')) return;
    const order = heldOrder(this.state);
    const i = order.indexOf(this.held);
    this.selectHeld(order[(i + dir + order.length) % order.length]);
  }

  /** A slow drift across the village behind the title screen. */
  private driftCamera() {
    const cam = this.cameras.main;
    const t = this.game.loop.time / 1000;
    cam.centerOn(Math.round(this.camX + Math.sin(t / 9) * 160), Math.round(this.camY + Math.sin(t / 13) * 40));
  }

  private toast(msg: string) {
    this.game.events.emit(EV.toast, msg);
  }

  private dialog(spec: DialogSpec) {
    this.game.events.emit(EV.dialog, spec);
  }

  /** Saves into the current slot. Nothing is saved behind the title screen. */
  persist() {
    if (!this.player || this.leaving || this.titleMode) return;
    const f = this.feet();
    this.state.location = { map: this.map.id, x: Math.round(f.x), y: Math.round(f.y) };
    this.saveNow();
  }

  private saveNow() {
    const slot = this.registry.get('slot') as number;
    if (!slot || this.titleMode) return;
    save(this.state, this.store, slotKey(slot));
  }

  private changed() {
    this.persist();
    this.game.events.emit(EV.changed);
  }
}
