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
/** Name plate colours for each speaker. */
const PLATE: Record<string, number> = { mark: 0x8a5a3a, ivy: 0x5f8a42, tobias: 0x4a6a8a, rosa: 0xa04a5a };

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
    const jx = VIEW_W - 332;
    const jp = panel(this, jx, 12, 320, 10);
    c.add(jp);
    c.add(text(this, jx + 14, 20, 'Journal', 18, INK, true));
    let jy = 48;
    for (const g of ideas) {
      // A bullet with the text wrapped beside it, so long ideas never run off the panel.
      c.add(text(this, jx + 14, jy, '\u2022', 15));
      const t = text(this, jx + 28, jy, g, 15).setWordWrapWidth(278);
      c.add(t);
      jy += t.height + 8;
    }
    const jh = jy + 4 - 12;
    jp.destroy();
    c.addAt(panel(this, jx, 12, 320, jh), 0);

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
        {
          const ic = this.add.image(x + slot / 2, y + slot / 2, 'crops', `${h}-icon`);
          ic.setScale(Math.min((slot - 18) / ic.width, (slot - 18) / ic.height, 1.6));
          c.add(ic);
        }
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

  /** Who is speaking, from the dialog title ("Mark", "Mark, woodworker"), for the portrait and name plate. */
  private speakerOf(title: string): { id: string; name: string } | undefined {
    const m = /^(Mark|Ivy|Tobias|Rosa)(?!')\b/.exec(title);
    return m ? { id: m[1].toLowerCase(), name: m[1] } : undefined;
  }

  /**
   * Dialogue in the style of a classic adventure game. People speak from a box along the bottom of
   * the screen, with their portrait and a name plate, and the words type out. Menus, letters and the
   * shop use a framed window in the middle. Choices sit in a list with a cursor: W/S or the arrows
   * move it, E, Space or Enter pick, number keys and the mouse work too.
   */
  private openDialog(spec: DialogSpec) {
    if (this.dialogBox) {
      this.queue.push(spec);
      return;
    }
    this.registry.set('modal', true);
    const c = this.add.container(0, 0);
    this.dialogBox = c;
    const who = this.speakerOf(spec.title);
    c.add(this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x1e1428, who ? 0.18 : 0.45).setOrigin(0).setInteractive());

    const frame = (x: number, y: number, w: number, h: number) => {
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.25).fillRoundedRect(x + 3, y + 5, w, h, 14);
      g.fillStyle(0x5a3a2c, 1).fillRoundedRect(x, y, w, h, 14);
      g.fillStyle(0x7a5238, 1).fillRoundedRect(x + 3, y + 3, w - 6, h - 6, 12);
      g.fillStyle(PANEL, 1).fillRoundedRect(x + 8, y + 8, w - 16, h - 16, 9);
      g.lineStyle(1, 0xd9b27a, 1).strokeRoundedRect(x + 12, y + 12, w - 24, h - 24, 7);
      return g;
    };
    const plate = (x: number, y: number, label: string, colour: number) => {
      const t = text(this, 0, 0, label, 18, '#fff6e8', true);
      const pw = t.width + 36;
      const g = this.add.graphics();
      g.fillStyle(0x3a2420, 1).fillRoundedRect(x - 2, y - 2, pw + 4, 36, 10);
      g.fillStyle(colour, 1).fillRoundedRect(x, y, pw, 32, 9);
      g.lineStyle(1, 0xffe2b0, 0.7).strokeRoundedRect(x + 3, y + 3, pw - 6, 26, 7);
      t.setPosition(x + 18, y + 6);
      c.add([g, t]);
    };

    const opts = spec.options;
    const big = !who;
    const boxW = big ? 600 : VIEW_W - 80;
    const textX = who ? 196 : 28;
    const body = text(this, 0, 0, '', who ? 18 : 16).setWordWrapWidth(boxW - textX - 36).setLineSpacing(5);
    const full = body.getWrappedText(spec.body).join('\n');
    body.setText(full);
    const bodyH = body.height;
    body.setText('');

    // Choices: under the text in windows; in their own little window above the box when someone speaks.
    const optH = 34, optGap = 6;
    const listH = opts.length * (optH + optGap) - optGap;
    let boxH: number, bx: number, by: number, listX: number, listY: number, listW: number;
    if (who) {
      boxH = Math.max(176, bodyH + 76);
      bx = 40; by = VIEW_H - boxH - 24;
      listW = Math.min(420, Math.max(...opts.map((o) => text(this, 0, 0, o.label, 16, INK, true).setVisible(false).width)) + 90);
      listX = bx + boxW - listW; listY = by - listH - 34;
    } else {
      boxH = 84 + bodyH + (opts.length ? listH + 26 : 0);
      bx = (VIEW_W - boxW) / 2; by = Math.max(24, (VIEW_H - boxH) / 2);
      listW = boxW - 56; listX = bx + 28; listY = by + 66 + bodyH + 18;
    }
    c.add(frame(bx, by, boxW, boxH));
    if (who) {
      // Portrait: the speaker's face, framed, on the left of the box.
      const px = bx + 26, py = by + 24, ps = Math.min(128, boxH - 48);
      const g = this.add.graphics();
      g.fillStyle(0xe9d2ae, 1).fillRoundedRect(px, py, ps, ps, 8);
      g.lineStyle(3, 0x7a5238, 1).strokeRoundedRect(px, py, ps, ps, 8);
      c.add(g);
      const key = who.id === 'rosa' ? 'rosa' : `${who.id}_idle`;
      const img = this.add.image(px + ps / 2, py + ps / 2 + 6, key, 4).setCrop(14, 4, 36, 40);
      img.setScale((ps - 8) / 40);
      c.add(img);
      plate(bx + 26, by - 22, who.name, PLATE[who.id] ?? 0x7a5a6a);
    } else {
      plate(bx + 22, by - 18, spec.title, 0x7a5a6a);
    }
    body.setPosition(bx + textX, by + (who ? 30 : 52));
    c.add(body);

    // Type the words out; any key finishes the line at once.
    let shown = 0;
    this.typing = true;
    const arrow = text(this, bx + boxW - 40, by + boxH - 40, '▼', 16, '#a0704a').setVisible(false);
    c.add(arrow);
    this.tweens.add({ targets: arrow, y: arrow.y + 4, duration: 420, yoyo: true, repeat: -1 });
    const done = () => {
      this.typing = false;
      body.setText(full);
      arrow.setVisible(!!who && opts.length === 1);
      list.setVisible(true);
    };
    this.finishTyping = done;
    const timer = this.time.addEvent({
      delay: 16, loop: true, callback: () => {
        if (!this.typing) return timer.remove();
        shown = Math.min(full.length, shown + 2);
        body.setText(full.slice(0, shown));
        if (shown >= full.length) { done(); timer.remove(); }
      },
    });

    const list = this.add.container(0, 0).setVisible(false);
    c.add(list);
    if (who && opts.length > 1) list.add(frame(listX - 14, listY - 14, listW + 28, listH + 28));
    this.dialogKeys = [];
    this.choiceDraw = [];
    opts.forEach((o, i) => {
      const y = listY + i * (optH + optGap);
      const g = this.add.graphics();
      const label = text(this, listX + 30, y + 7, o.label, 16, INK, true);
      const cursor = text(this, listX + 10, y + 7, '▶', 14, '#c0603a');
      const keyLabel = text(this, listX + listW - 12, y + 8, o.key === 'ESC' ? 'Esc' : o.key, 13, '#a08070', true).setOrigin(1, 0);
      const draw = (on: boolean) => {
        g.clear();
        g.fillStyle(on ? 0xffdca0 : 0xf6e6cc, on ? 1 : 0.9).fillRoundedRect(listX, y, listW, optH, 8);
        g.lineStyle(on ? 2 : 1, on ? 0xd08a4a : EDGE, 1).strokeRoundedRect(listX, y, listW, optH, 8);
        cursor.setVisible(on);
      };
      const pick = () => {
        Audio.get(this.game).sfx('click', 0.45);
        this.closeDialog(o.onPick);
      };
      const zone = this.add.zone(listX, y, listW, optH).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => this.select(i));
      zone.on('pointerdown', () => (this.typing ? done() : pick()));
      list.add([g, cursor, label, keyLabel, zone]);
      this.dialogKeys.push({ key: o.key, pick });
      this.choiceDraw.push(draw);
    });
    // Clicking the speech box itself also moves things along.
    const boxZone = this.add.zone(bx, by, boxW, boxH).setOrigin(0).setInteractive();
    boxZone.on('pointerdown', () => (this.typing ? done() : opts.length === 1 && this.dialogKeys[0].pick()));
    c.add(boxZone);
    const start = Math.max(0, opts.findIndex((o) => o.key === 'E'));
    this.select(start);
  }

  private typing = false;
  private finishTyping?: () => void;
  private choiceDraw: Array<(on: boolean) => void> = [];
  private selected = 0;

  private select(i: number) {
    if (!this.choiceDraw.length) return;
    this.selected = (i + this.choiceDraw.length) % this.choiceDraw.length;
    this.choiceDraw.forEach((d, j) => d(j === this.selected));
  }

  private onKey(e: KeyboardEvent) {
    if (!this.dialogBox) return;
    const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    if (this.typing) {
      if ([' ', 'E', 'Enter'].includes(k)) this.finishTyping?.();
      return;
    }
    if (k === 'W' || k === 'ArrowUp') return this.select(this.selected - 1);
    if (k === 'S' || k === 'ArrowDown') return this.select(this.selected + 1);
    if (k === ' ' || k === 'E' || k === 'Enter') return this.dialogKeys[this.selected]?.pick();
    const want = k === 'Escape' ? 'ESC' : k;
    const hit = this.dialogKeys.find((d) => d.key === want) ?? (want === 'ESC' ? this.dialogKeys.at(-1) : undefined);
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
