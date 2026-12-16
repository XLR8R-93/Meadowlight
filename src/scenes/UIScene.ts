import Phaser from 'phaser';
import { Audio } from '../audio';
import { VIEW_H, VIEW_W } from '../config';
import { CROPS } from '../data/crops';
import { ITEM_ORDER, itemName } from '../data/items';
import { Held, heldOrder, isSeed } from '../systems/farm';
import { DialogSpec, EV, Prompt } from '../events';
import { GameState } from '../state/GameState';
import { dateLabel } from '../systems/calendar';
import { goals } from '../systems/journal';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
const INK = '#4a3442';
const PANEL = 0xfff6e8;
const EDGE = 0xc99a6a;

const text = (scene: Phaser.Scene, x: number, y: number, s: string, size = 16, colour = INK, bold = false) =>
  scene.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color: colour, fontStyle: bold ? 'bold' : 'normal' });

function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, alpha = 0.95) {
  const g = scene.add.graphics();
  g.fillStyle(PANEL, alpha).fillRoundedRect(x, y, w, h, 10);
  g.lineStyle(2, EDGE, 1).strokeRoundedRect(x, y, w, h, 10);
  return g;
}

export class UIScene extends Phaser.Scene {
  private hud?: Phaser.GameObjects.Container;
  private toastText?: Phaser.GameObjects.Container;
  private dialogBox?: Phaser.GameObjects.Container;
  private dialogKeys: Array<{ key: string; pick: () => void }> = [];
  private queue: DialogSpec[] = [];
  private promptBox?: Phaser.GameObjects.Container;

  constructor() {
    super('ui');
  }

  create() {
    this.hud = this.toastText = this.dialogBox = this.promptBox = undefined;
    this.queue = [];
    this.dialogKeys = [];
    this.registry.set('modal', false);
    const handlers: Array<[string, (...a: never[]) => void]> = [
      [EV.changed, () => this.drawHud()],
      [EV.toast, (m: string) => this.toast(m)],
      [EV.prompt, (p: Prompt | null) => this.showPrompt(p)],
      [EV.dialog, (d: DialogSpec) => this.openDialog(d)],
    ];
    for (const [ev, fn] of handlers) this.game.events.on(ev, fn);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const [ev, fn] of handlers) this.game.events.off(ev, fn);
    });
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.drawHud();
  }

  private get state(): GameState {
    return this.registry.get('state');
  }

  // ---------- HUD ----------

  private drawHud() {
    const s = this.state;
    if (!s) return;
    this.hud?.destroy();
    const c = this.add.container(0, 0);
    this.hud = c;

    // Date and gold
    c.add(panel(this, 12, 12, 240, 64));
    c.add(text(this, 26, 20, dateLabel(s.day) + (s.weather === 'rain' ? '  \u00b7  rain' : ''), 18, INK, true));
    const coin = this.add.circle(34, 58, 8, 0xf2c14e).setStrokeStyle(2, 0xc4902a);
    c.add(coin);
    c.add(text(this, 48, 48, `${s.gold}g` + (s.pendingIncome ? `   (+${s.pendingIncome}g tomorrow)` : ''), 16));

    // Journal
    const ideas = goals(s);
    const jh = 44 + ideas.length * 26;
    const jx = VIEW_W - 332;
    c.add(panel(this, jx, 12, 320, jh));
    c.add(text(this, jx + 14, 20, 'Journal', 18, INK, true));
    ideas.forEach((g, i) => c.add(text(this, jx + 14, 48 + i * 26, `• ${g}`, 15)));

    // Tool bar: hoe, watering can, then seed bags
    const order = heldOrder(s);
    const slot = order.length > 7 ? 52 : 60, gap = 8;
    const barW = order.length * slot + (order.length - 1) * gap + 28;
    const bx = (VIEW_W - barW) / 2, by = VIEW_H - slot - 40;
    c.add(panel(this, bx, by, barW, slot + 28));
    const held = (this.registry.get('held') as Held) ?? 'hoe';
    order.forEach((h, i) => {
      const x = bx + 14 + i * (slot + gap), y = by + 8;
      const on = h === held;
      const g = this.add.graphics();
      g.fillStyle(on ? 0xffe2a8 : 0xf3e4cc, 1).fillRoundedRect(x, y, slot, slot, 8);
      g.lineStyle(on ? 3 : 1, on ? 0xe08a3a : EDGE, 1).strokeRoundedRect(x, y, slot, slot, 8);
      c.add(g);
      if (isSeed(h)) {
        c.add(this.add.image(x + slot / 2, y + slot / 2 - 2, 'crops', `${h}-icon`).setScale((slot - 12) / 50));
        c.add(text(this, x + slot - 6, y + slot - 18, `x${s.seeds[h]}`, 14, INK, true).setOrigin(1, 0));
      } else c.add(this.add.image(x + slot / 2, y + slot / 2, 'tool_icons', h === 'hoe' ? 0 : 1).setScale(h === 'hoe' ? 1.3 : 1.6));
      c.add(text(this, x + 5, y + 2, String(i + 1), 12, '#8a6a5a', true));
      const hit = this.add.zone(x, y, slot, slot).setOrigin(0).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => this.game.events.emit(EV.selectSeed, h));
      c.add(hit);
    });
    const heldLabel = held === 'hoe' ? 'Hoe: tills the soil' : held === 'can' ? 'Watering can: waters soil and crops' : `${CROPS[held].name} seeds: plant in tilled soil`;
    c.add(text(this, VIEW_W / 2, by + slot + 10, heldLabel, 13, '#8a6a5a').setOrigin(0.5, 0));

    // Menu button
    c.add(panel(this, 12, 84, 112, 32));
    c.add(text(this, 26, 91, 'Menu  (Esc)', 15, INK, true));
    const mh = this.add.zone(12, 84, 112, 32).setOrigin(0).setInteractive({ useHandCursor: true });
    mh.on('pointerdown', () => !this.registry.get('modal') && this.game.events.emit(EV.menu));
    c.add(mh);

    const basket = ITEM_ORDER.filter((id) => s.produce[id] > 0).map((id) => `${s.produce[id]} ${itemName(id)}`);
    if (basket.length) {
      const bw = 200;
      // Bottom left, clear of the tool bar however many seed bags it holds.
      const label = text(this, 24, VIEW_H - 42, `Basket: ${basket.join(', ')}`, 15).setWordWrapWidth(bw - 24);
      const bh = Math.max(40, label.height + 20);
      label.setY(VIEW_H - 12 - bh + 10);
      c.add(panel(this, 12, VIEW_H - 12 - bh, bw, bh));
      c.add(label);
    }

    this.registry.set('uiRects', [
      new Phaser.Geom.Rectangle(12, 12, 240, 64),
      new Phaser.Geom.Rectangle(jx, 12, 320, jh),
      new Phaser.Geom.Rectangle(bx, by, barW, slot + 28),
      new Phaser.Geom.Rectangle(12, 84, 112, 32),
    ]);
  }

  // ---------- action prompt ----------

  /** A small pill above the seed bar naming what E (or a click) will do. */
  private showPrompt(p: Prompt | null) {
    this.promptBox?.destroy();
    this.promptBox = undefined;
    if (!p) return;
    const c = this.add.container(0, 0);
    const label = text(this, 0, 0, p.label, 15, p.ready ? INK : '#8a6a5a', p.ready);
    let keyW = 0;
    const parts: Phaser.GameObjects.GameObject[] = [];
    if (p.key) {
      const k = text(this, 0, 0, p.key, 13, '#fff6e8', true);
      keyW = Math.max(24, k.width + 14);
      const kg = this.add.graphics();
      kg.fillStyle(0x8a5a3a, 1).fillRoundedRect(0, 0, keyW, 22, 6);
      kg.fillStyle(0x6a422a, 1).fillRoundedRect(0, 18, keyW, 4, { tl: 0, tr: 0, bl: 6, br: 6 });
      k.setPosition(keyW / 2, 10).setOrigin(0.5);
      parts.push(kg, k);
    }
    const w = 24 + (keyW ? keyW + 10 : 0) + label.width, h = 34;
    const x = (VIEW_W - w) / 2, y = VIEW_H - 64 - 40 - h - 8;
    c.add(panel(this, x, y, w, h, 0.92));
    for (const o of parts) {
      (o as Phaser.GameObjects.Graphics).x += x + 12;
      (o as Phaser.GameObjects.Graphics).y += y + 6;
      c.add(o);
    }
    label.setPosition(x + 12 + (keyW ? keyW + 10 : 0), y + 8);
    c.add(label);
    this.promptBox = c;
  }

  // ---------- toast ----------

  private toast(msg: string) {
    this.toastText?.destroy();
    const t = text(this, VIEW_W / 2, 0, msg, 16).setOrigin(0.5, 0).setWordWrapWidth(560);
    const w = Math.min(600, t.width + 32), h = t.height + 18;
    const y = VIEW_H - 160 - h;
    t.setY(y + 9);
    const c = this.add.container(0, 0, [panel(this, VIEW_W / 2 - w / 2, y, w, h), t]);
    this.toastText = c;
    this.tweens.add({ targets: c, alpha: 0, delay: 2600, duration: 500, onComplete: () => c.destroy() });
  }

  // ---------- dialog ----------

  private openDialog(spec: DialogSpec) {
    if (this.dialogBox) {
      this.queue.push(spec);
      return;
    }
    this.registry.set('modal', true);
    const c = this.add.container(0, 0);
    this.dialogBox = c;
    c.add(this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x1e1428, 0.45).setOrigin(0).setInteractive());

    const w = 560;
    const body = text(this, 0, 0, spec.body, 16).setWordWrapWidth(w - 48).setLineSpacing(4);
    const btnH = 40, btnGap = 10;
    const h = 72 + body.height + 24 + spec.options.length * (btnH + btnGap);
    const x = (VIEW_W - w) / 2, y = Math.max(20, (VIEW_H - h) / 2);
    c.add(panel(this, x, y, w, h, 1));
    c.add(text(this, x + 24, y + 20, spec.title, 22, INK, true));
    body.setPosition(x + 24, y + 60);
    c.add(body);

    this.dialogKeys = [];
    spec.options.forEach((o, i) => {
      const by = y + 72 + body.height + 16 + i * (btnH + btnGap);
      const g = this.add.graphics();
      const draw = (hover: boolean) => {
        g.clear();
        g.fillStyle(hover ? 0xffd89a : 0xf6e2c0, 1).fillRoundedRect(x + 24, by, w - 48, btnH, 8);
        g.lineStyle(2, EDGE, 1).strokeRoundedRect(x + 24, by, w - 48, btnH, 8);
      };
      draw(false);
      c.add(g);
      c.add(text(this, x + 40, by + 10, o.label, 17, INK, true));
      const keyLabel = o.key === 'ESC' ? 'Esc' : o.key;
      c.add(text(this, x + w - 40, by + 11, keyLabel, 14, '#8a6a5a', true).setOrigin(1, 0));
      const pick = () => {
        Audio.get(this.game).sfx('click', 0.45);
        this.closeDialog(o.onPick);
      };
      const zone = this.add.zone(x + 24, by, w - 48, btnH).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => draw(true));
      zone.on('pointerout', () => draw(false));
      zone.on('pointerdown', pick);
      c.add(zone);
      this.dialogKeys.push({ key: o.key, pick });
    });
  }

  private onKey(e: KeyboardEvent) {
    if (!this.dialogBox) return;
    const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    const map: Record<string, string> = { Escape: 'ESC', ' ': 'E', Enter: 'E' };
    const want = map[k] ?? k;
    const hit = this.dialogKeys.find((d) => d.key === want) ??
      (want === 'E' && this.dialogKeys.length === 1 ? this.dialogKeys[0] : undefined) ??
      (want === 'ESC' ? this.dialogKeys.at(-1) : undefined);
    hit?.pick();
  }

  private closeDialog(after?: () => void) {
    this.dialogBox?.destroy();
    this.dialogBox = undefined;
    this.dialogKeys = [];
    this.registry.set('modal', false);
    this.registry.set('modalClosedAt', this.game.loop.time);
    after?.();
    const next = this.queue.shift();
    if (next) this.openDialog(next);
  }
}
