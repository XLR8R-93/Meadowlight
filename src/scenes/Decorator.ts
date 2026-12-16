import Phaser from 'phaser';
import { TILE } from '../config';
import { DECOR, DECOR_BY_ID, DecorDef, FLOORS, WALLPAPERS, fitsIndoors, fitsOutdoors } from '../data/decor';
import { DialogOption, DialogSpec } from '../events';
import type { GameState, Placed, Weather } from '../state/GameState';
import { WHY_TEXT, Why, buy, canPlaceIndoors, canPlaceOutdoors, pieceAt, place, setFinish, store, tilesOf } from '../systems/decor';
import { YARD } from '../world/outdoors';
import type { Face, MapDef, Rect } from '../world/types';
import { addGlow } from './fx';

/** What the decorator needs from the world scene. */
export interface DecorHost {
  scene: Phaser.Scene;
  state(): GameState;
  map(): MapDef;
  player(): Phaser.Physics.Arcade.Sprite;
  feet(): { x: number; y: number };
  facing(): Face;
  /** Where the mouse points in the world, if she has used it lately. */
  mouse(): { x: number; y: number } | undefined;
  weather(): Weather;
  toast(msg: string): void;
  dialog(spec: DialogSpec): void;
  changed(): void;
  redrawRoom(): void;
  tall: Phaser.GameObjects.Image[];
}

const DIR: Record<Face, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const PAGE = 7;
const OK = 0x8fd46a, NO = 0xe0705a;

/**
 * Decorating her cottage and garden: buying from Mark's catalogue, placing, moving and putting things away,
 * and choosing wallpaper and floors. Placing shows a see-through preview that is green where it fits.
 */
export class Decorator {
  private objs: Phaser.GameObjects.GameObject[] = [];
  private glows: Phaser.GameObjects.Image[] = [];
  private walls?: Phaser.Physics.Arcade.StaticGroup;
  private collider?: Phaser.Physics.Arcade.Collider;
  private ghost?: Phaser.GameObjects.Image;
  private area?: Phaser.GameObjects.Graphics;
  private placing?: { id: string; moving?: Placed };
  private arranging = false;
  private yardOpen?: Set<string>;

  constructor(private h: DecorHost) {}

  /** 'home' inside her cottage, 'outdoors' outside, otherwise nowhere to decorate. */
  where(): Placed['map'] | undefined {
    const id = this.h.map().id;
    return id === 'home' ? 'home' : id === 'outdoors' ? 'outdoors' : undefined;
  }

  get active() {
    return !!this.placing || this.arranging;
  }

  // ---------- drawing ----------

  render() {
    const sc = this.h.scene;
    for (const o of this.objs) o.destroy();
    for (const g of this.glows) { sc.tweens.killTweensOf(g); g.destroy(); }
    this.objs = [];
    this.glows = [];
    this.collider?.destroy();
    this.walls?.clear(true, true);
    const where = this.where();
    if (!where) return;
    this.walls = sc.physics.add.staticGroup();
    const map = this.h.map();
    for (const p of this.h.state().home.placed) {
      if (p.map !== where || p === this.placing?.moving) continue;
      const def = DECOR_BY_ID[p.id];
      if (!def) continue;
      const img = this.sprite(def, p.x, p.y);
      this.objs.push(img);
      if (def.kind === 'yard' && img.height > 90) this.h.tall.push(img);
      if (def.glow) {
        const gx = (p.x + def.w / 2) * TILE, gy = (p.y + def.h) * TILE - Math.min(img.height * 0.75, 60);
        this.glows.push(addGlow(sc, def.glow, gx, gy, map, this.h.weather()));
      }
      if (!def.walkable && def.kind !== 'rug' && def.kind !== 'wall') {
        const r = this.solidRect(def, p.x, p.y);
        this.walls.add(sc.add.zone(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h));
      }
    }
    this.walls.refresh();
    this.collider = sc.physics.add.collider(this.h.player(), this.walls);
  }

  private sprite(def: DecorDef, x: number, y: number) {
    const sc = this.h.scene;
    const cx = (x + def.w / 2) * TILE;
    if (def.kind === 'rug' || def.id === 'pond')
      return sc.add.image(cx, (y + def.h / 2) * TILE, 'furnish', def.frame).setDepth(0.9);
    if (def.kind === 'wall')
      return sc.add.image(cx, (y + 1) * TILE + (def.id === 'curtain' ? TILE : 0), 'furnish', def.frame).setOrigin(0.5, 1).setDepth(2);
    const bottom = (y + def.h) * TILE - 2;
    return sc.add.image(cx, bottom, 'furnish', def.frame).setOrigin(0.5, 1).setDepth(bottom);
  }

  private solidRect(def: DecorDef, x: number, y: number): Rect {
    return { x: x * TILE + 3, y: y * TILE + 8, w: def.w * TILE - 6, h: def.h * TILE - 12 };
  }

  // ---------- where pieces may go ----------

  /** Open garden tiles: grass inside her garden, clear of anything solid. Worked out once per visit. */
  private gardenOpen() {
    if (this.yardOpen) return this.yardOpen;
    const map = this.h.map(), open = new Set<string>();
    const solids = [...map.solids, ...map.props.flatMap((p) => (p.solid ? [p.solid] : [])), ...map.hotspots.map((h) => h.rect)];
    for (const r of YARD)
      for (let ty = r.y; ty < r.y + r.h; ty++)
        for (let tx = r.x; tx < r.x + r.w; tx++) {
          if (map.ground?.[ty]?.[tx] !== 'grass') continue;
          const x0 = tx * TILE + 3, y0 = ty * TILE + 3, x1 = x0 + TILE - 6, y1 = y0 + TILE - 6;
          if (solids.some((s) => x0 < s.x + s.w && x1 > s.x && y0 < s.y + s.h && y1 > s.y)) continue;
          open.add(`${tx},${ty}`);
        }
    return (this.yardOpen = open);
  }

  private standingTile(): [number, number] {
    const f = this.h.feet();
    return [Math.floor(f.x / TILE), Math.floor((f.y - 4) / TILE)];
  }

  /** The tile she is aiming at: under the mouse, or just in front of her. */
  private aimTile(): [number, number] {
    const m = this.h.mouse();
    if (m) return [Math.floor(m.x / TILE), Math.floor(m.y / TILE)];
    const [sx, sy] = this.standingTile(), [dx, dy] = DIR[this.h.facing()];
    return [sx + dx, sy + dy];
  }

  /** Big pieces grow away from her (or sit centred on the mouse), so they never land on top of her. */
  private spotFor(def: DecorDef): [number, number] {
    const [tx, ty] = this.aimTile();
    const cx = tx - Math.floor((def.w - 1) / 2), cy = ty - Math.floor((def.h - 1) / 2);
    if (def.kind === 'wall') return [cx, 1];
    if (this.h.mouse()) return [cx, cy];
    switch (this.h.facing()) {
      case 'up': return [cx, ty - (def.h - 1)];
      case 'down': return [cx, ty];
      case 'left': return [tx - (def.w - 1), cy];
      default: return [tx, cy];
    }
  }

  private check(def: DecorDef, x: number, y: number): Why {
    const s = this.h.state(), stand = this.standingTile(), moving = this.placing?.moving;
    if (this.where() === 'home') return canPlaceIndoors(s, def, x, y, moving, stand);
    const open = this.gardenOpen();
    return canPlaceOutdoors(s, def, x, y, (a, b) => open.has(`${a},${b}`), moving, stand);
  }

  // ---------- each frame while decorating ----------

  /** Draws the preview and highlight; returns the prompt for the action box. */
  update(g: Phaser.GameObjects.Graphics): { key: string; label: string; ready: boolean } | null {
    if (this.placing) {
      const def = DECOR_BY_ID[this.placing.id];
      const [x, y] = this.spotFor(def);
      const why = this.check(def, x, y);
      const ok = why === 'ok';
      if (!this.ghost) this.ghost = this.sprite(def, x, y).setAlpha(0.65).setDepth(6900);
      const ref = this.sprite(def, x, y);
      this.ghost.setPosition(ref.x, ref.y).setOrigin(ref.originX, ref.originY);
      ref.destroy();
      this.ghost.setTint(ok ? 0xffffff : 0xff9a8a);
      const r = def.kind === 'wall' ? { x: x * TILE, y: TILE, w: def.w * TILE, h: TILE } : { x: x * TILE, y: y * TILE, w: def.w * TILE, h: def.h * TILE };
      g.lineStyle(2, ok ? OK : NO, 0.9).strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
      return { key: ok ? (this.h.mouse() ? 'Click' : 'E') : '', label: ok ? `Place the ${def.name.toLowerCase()}  (Q puts it away, Esc stops)` : WHY_TEXT[why], ready: ok };
    }
    if (this.arranging) {
      const p = this.pieceAimed();
      if (!p) return { key: '', label: 'Aim at something to move it. Esc when you are done.', ready: false };
      const def = DECOR_BY_ID[p.id];
      const r = def.kind === 'wall' ? { x: p.x * TILE, y: TILE, w: def.w * TILE, h: TILE } : { x: p.x * TILE, y: p.y * TILE, w: def.w * TILE, h: def.h * TILE };
      g.lineStyle(2, 0xf3e2b0, 0.9).strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
      return { key: this.h.mouse() ? 'Click' : 'E', label: `Move the ${def.name.toLowerCase()}  (Q puts it away)`, ready: true };
    }
    return null;
  }

  private pieceAimed(): Placed | undefined {
    const where = this.where();
    if (!where) return undefined;
    const [tx, ty] = this.aimTile(), s = this.h.state();
    return pieceAt(s, where, tx, ty) ?? (where === 'home' && ty <= 2 ? pieceAt(s, where, tx, 1) : undefined);
  }

  // ---------- actions ----------

  /** E, Space or a click. */
  use() {
    if (this.placing) return this.confirm();
    if (this.arranging) {
      const p = this.pieceAimed();
      if (p) this.startPlacing(p.id, p);
    }
  }

  /** Q: put the piece being placed (or the one aimed at) back into storage. */
  putAway() {
    const s = this.h.state();
    if (this.placing) {
      const { moving, id } = this.placing;
      if (moving) store(s, moving);
      this.stopPlacing();
      this.h.toast(`The ${DECOR_BY_ID[id].name.toLowerCase()} is in storage. Place it any time from the Decorate menu.`);
      this.h.changed();
      this.render();
      return;
    }
    const p = this.pieceAimed();
    if (this.arranging && p) {
      store(s, p);
      this.h.toast(`Put the ${DECOR_BY_ID[p.id].name.toLowerCase()} in storage.`);
      this.h.changed();
      this.render();
    }
  }

  /** Esc: stop placing (a moved piece stays where it was), or stop arranging. */
  cancel() {
    if (this.placing) {
      const moving = this.placing.moving;
      this.stopPlacing();
      if (moving) this.render();
      else this.h.toast('Still in storage for later.');
      return;
    }
    this.arranging = false;
    this.h.toast('All done decorating.');
  }

  private startPlacing(id: string, moving?: Placed) {
    this.stopPlacing();
    this.placing = { id, moving };
    if (moving) this.render();
    this.showGardenArea();
  }

  private stopPlacing() {
    this.ghost?.destroy();
    this.ghost = undefined;
    this.placing = undefined;
    this.area?.destroy();
    this.area = undefined;
  }

  /** Outside, softly light up her garden so it's clear where garden things can go. */
  private showGardenArea() {
    if (this.where() !== 'outdoors') return;
    const g = this.h.scene.add.graphics().setDepth(0.9);
    g.fillStyle(0xfff2c0, 0.16).lineStyle(1, 0xfff2c0, 0.35);
    for (const k of this.gardenOpen()) {
      const [tx, ty] = k.split(',').map(Number);
      g.fillRect(tx * TILE + 1, ty * TILE + 1, TILE - 2, TILE - 2);
    }
    this.area = g;
  }

  private confirm() {
    const pl = this.placing!;
    const def = DECOR_BY_ID[pl.id];
    const [x, y] = this.spotFor(def);
    const why = this.check(def, x, y);
    if (why !== 'ok') return this.h.toast(WHY_TEXT[why]);
    const s = this.h.state();
    if (pl.moving) {
      pl.moving.x = x;
      pl.moving.y = y;
    } else place(s, pl.id, this.where()!, x, y);
    this.stopPlacing();
    this.h.changed();
    this.render();
    // Keep placing if she has more of the same in storage.
    if (!pl.moving && s.home.stored[pl.id]) this.startPlacing(pl.id);
    else if (!this.arranging) this.h.toast(`Placed! Use your workbench to add or move more.`);
  }

  // ---------- menus ----------

  open() {
    const where = this.where();
    if (!where) return this.h.toast('You can decorate inside your cottage and in your garden.');
    const s = this.h.state(), home = where === 'home';
    const stored = this.storedHere();
    const options: DialogOption[] = [
      { label: home ? "Buy furniture from Mark's catalogue" : "Buy garden things from Mark's catalogue", key: '1', onPick: () => this.later(() => this.groups()) },
      ...(stored.length ? [{ label: `Place something from storage (${stored.reduce((n, d) => n + s.home.stored[d.id], 0)})`, key: '2', onPick: () => this.later(() => this.storage()) }] : []),
      { label: 'Move or put things away', key: '3', onPick: () => { this.arranging = true; this.h.toast('Aim at something and press E (or click) to move it, or Q to put it away. Esc when done.'); } },
      ...(home ? [
        { label: 'Wallpaper', key: '4', onPick: () => this.later(() => this.finishes('wall')) },
        { label: 'Floor', key: '5', onPick: () => this.later(() => this.finishes('floor')) },
      ] : []),
      { label: 'Close', key: 'ESC' },
    ];
    this.h.dialog({
      title: home ? 'Decorate your cottage' : 'Decorate your garden',
      body: home
        ? `Make the cottage yours. Mark delivers straight away, and anything you put away waits in storage.\nYou have ${s.gold}g.`
        : `Your garden is the open grass around your cottage. Benches, a little pond, trees, flowers and more.\nYou have ${s.gold}g.`,
      options,
    });
  }

  private later(fn: () => void) {
    this.h.scene.time.delayedCall(180, fn);
  }

  private fits(d: DecorDef) {
    return this.where() === 'home' ? fitsIndoors(d) : fitsOutdoors(d);
  }

  private storedHere() {
    const s = this.h.state();
    return Object.keys(s.home.stored).map((id) => DECOR_BY_ID[id]).filter((d) => d && s.home.stored[d.id] > 0 && this.fits(d));
  }

  private groups() {
    const names = [...new Set(DECOR.filter((d) => this.fits(d)).map((d) => d.group))];
    this.h.dialog({
      title: "Mark's catalogue",
      body: `Pick a page. You have ${this.h.state().gold}g.`,
      options: [
        ...names.map((n, i) => ({ label: n, key: String(i + 1), onPick: () => this.later(() => this.catalogue(n, 0)) })),
        { label: 'Back', key: 'ESC', onPick: () => this.later(() => this.open()) },
      ],
    });
  }

  private catalogue(group: string, page: number) {
    const s = this.h.state();
    const all = DECOR.filter((d) => d.group === group && this.fits(d));
    const shown = all.slice(page * PAGE, page * PAGE + PAGE);
    const more = all.length > (page + 1) * PAGE;
    this.h.dialog({
      title: group,
      body: `Buy something and place it straight away. You have ${s.gold}g.`,
      options: [
        ...shown.map((d, i) => ({
          label: `${d.name}  ${d.price}g${s.home.stored[d.id] ? `  (${s.home.stored[d.id]} in storage)` : ''}`,
          key: String(i + 1),
          onPick: () => {
            if (!buy(s, d.id)) { this.h.toast(`You need ${d.price}g for that. Ship some crops and come back any time.`); return this.later(() => this.catalogue(group, page)); }
            this.h.changed();
            this.startPlacing(d.id);
          },
        })),
        ...(more ? [{ label: 'More...', key: '9', onPick: () => this.later(() => this.catalogue(group, page + 1)) }] : []),
        { label: 'Back', key: 'ESC', onPick: () => this.later(() => (page ? this.catalogue(group, page - 1) : this.groups())) },
      ],
    });
  }

  private storage(page = 0) {
    const s = this.h.state(), all = this.storedHere();
    const shown = all.slice(page * PAGE, page * PAGE + PAGE);
    this.h.dialog({
      title: 'Storage',
      body: 'Pick something to place.',
      options: [
        ...shown.map((d, i) => ({ label: `${d.name}  x${s.home.stored[d.id]}`, key: String(i + 1), onPick: () => this.startPlacing(d.id) })),
        ...(all.length > (page + 1) * PAGE ? [{ label: 'More...', key: '9', onPick: () => this.later(() => this.storage(page + 1)) }] : []),
        { label: 'Back', key: 'ESC', onPick: () => this.later(() => this.open()) },
      ],
    });
  }

  private finishes(what: 'wall' | 'floor') {
    const s = this.h.state(), list = what === 'wall' ? WALLPAPERS : FLOORS, owned = what === 'wall' ? s.home.walls : s.home.floors;
    this.h.dialog({
      title: what === 'wall' ? 'Wallpaper' : 'Floor',
      body: `Buy once, then switch back and forth for free. You have ${s.gold}g.`,
      options: [
        ...list.map((f, i) => ({
          label: `${f.name}  ${s.home[what] === f.id ? '(now)' : owned.includes(f.id) ? '(yours)' : `${f.price}g`}`,
          key: String(i + 1),
          onPick: () => {
            const r = setFinish(s, what, f.id);
            if (r === 'poor') this.h.toast(`You need ${f.price}g for that one.`);
            else { this.h.redrawRoom(); this.h.changed(); }
            this.later(() => this.finishes(what));
          },
        })),
        { label: 'Back', key: 'ESC', onPick: () => this.later(() => this.open()) },
      ],
    });
  }
}

export { tilesOf };
