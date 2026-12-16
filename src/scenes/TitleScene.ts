import Phaser from 'phaser';
import { SAVE_KEY, VIEW_H, VIEW_W } from '../config';
import { HOME_SPAWN, Storage, browserStorage, load, newGame, save } from '../state/GameState';
import { SLOT_COUNT, firstEmptySlot, latestSlot, listSlots, migrateLegacySave, slotKey, slotSummary } from '../state/slots';
import type { WorldData } from './WorldScene';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
const INK = '#4a3442';

interface Item {
  label: string;
  sub?: string;
  onPick: () => void;
}

/** The main menu: Continue, New game, Load game and Credits, over a slow view of the village. */
export class TitleScene extends Phaser.Scene {
  private store: Storage = browserStorage();
  private layer?: Phaser.GameObjects.Container;
  private items: Item[] = [];
  private buttons: Phaser.GameObjects.Container[] = [];
  private index = 0;
  private onBack?: () => void;

  constructor() {
    super('title');
  }

  create() {
    migrateLegacySave(this.store, SAVE_KEY);
    this.input.keyboard!.enabled = true;
    this.cameras.main.resetFX();
    this.cameras.main.fadeIn(600, 16, 12, 20);
    this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x1e1428, 0.25).setOrigin(0);
    const shadow = { offsetX: 0, offsetY: 3, color: '#2a1a24', blur: 8, fill: true };
    this.add.text(VIEW_W / 2, 118, 'Meadowlight', { fontFamily: 'Georgia, "Times New Roman", serif', fontSize: '72px', color: '#fff3dc', shadow })
      .setOrigin(0.5);
    this.add.text(VIEW_W / 2, 176, 'a cosy farm life', { fontFamily: 'Georgia, serif', fontSize: '22px', color: '#f3dcb8', fontStyle: 'italic', shadow })
      .setOrigin(0.5);
    const kb = this.input.keyboard!;
    kb.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.mainMenu();
  }

  // ---------- screens ----------

  private mainMenu() {
    const latest = latestSlot(this.store);
    const items: Item[] = [];
    if (latest) {
      const st = load(this.store, slotKey(latest))!;
      items.push({ label: 'Continue', sub: `Slot ${latest}: ${slotSummary(st)}`, onPick: () => this.start(latest, 'load') });
    }
    items.push({ label: 'New game', onPick: () => this.newGameMenu() });
    if (latest) items.push({ label: 'Load game', onPick: () => this.loadMenu() });
    items.push({ label: 'Credits', onPick: () => this.creditsScreen() });
    this.show(items);
  }

  private newGameMenu() {
    const empty = firstEmptySlot(this.store);
    if (empty && listSlots(this.store).every((s) => !s.state)) return this.start(empty, 'new');
    this.show(
      listSlots(this.store).map((s) => ({
        label: `Slot ${s.slot}`,
        sub: s.state ? `Replace: ${slotSummary(s.state)}` : 'Empty',
        onPick: () => (s.state ? this.confirmReplace(s.slot) : this.start(s.slot, 'new')),
      })),
      'Choose a slot for your new farm',
      () => this.mainMenu(),
    );
  }

  private confirmReplace(slot: number) {
    this.show(
      [
        { label: 'Yes, start a new farm here', onPick: () => this.start(slot, 'new') },
        { label: 'No, go back', onPick: () => this.newGameMenu() },
      ],
      `Replace the farm in slot ${slot}? It can't be brought back.`,
      () => this.newGameMenu(),
    );
  }

  private loadMenu() {
    this.show(
      listSlots(this.store)
        .filter((s) => s.state)
        .map((s) => ({ label: `Slot ${s.slot}`, sub: slotSummary(s.state!), onPick: () => this.start(s.slot, 'load') })),
      'Load game',
      () => this.mainMenu(),
    );
  }

  private creditsScreen() {
    this.show(
      [{ label: 'Back', onPick: () => this.mainMenu() }],
      'Made with free, openly licensed art and music by the Liberated Pixel Cup community, cynicmusic, Matthew Pablo, ' +
        'Pyoescd-Association, MouthlessGames, TinyWorlds, Ylmir, AntumDeluge and many more. Full list in credits.txt.',
      () => this.mainMenu(),
    );
  }

  // ---------- starting ----------

  private start(slot: number, how: 'new' | 'load') {
    if (slot < 1 || slot > SLOT_COUNT) return;
    let state = how === 'load' ? load(this.store, slotKey(slot)) : null;
    if (!state) {
      state = newGame();
      state.location = { ...HOME_SPAWN };
      save(state, this.store, slotKey(slot));
      how = 'new';
    }
    this.registry.set('state', state);
    this.registry.set('slot', slot);
    this.registry.set('held', 'hoe');
    this.input.keyboard!.enabled = false;
    const world = this.scene.get('world');
    world.cameras.main.fadeOut(400, 16, 12, 20);
    this.cameras.main.fadeOut(400, 16, 12, 20);
    world.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.launch('ui');
      world.scene.restart({ ...state!.location, start: how } satisfies WorldData);
      this.scene.stop();
    });
  }

  // ---------- drawing and input ----------

  private show(items: Item[], heading?: string, onBack?: () => void) {
    this.layer?.destroy();
    this.items = items;
    this.buttons = [];
    this.index = 0;
    this.onBack = onBack;
    const c = this.add.container(0, 0);
    this.layer = c;
    let y = 232;
    if (heading) {
      const t = this.add.text(VIEW_W / 2, y, heading, { fontFamily: FONT, fontSize: '18px', color: '#fff3dc', align: 'center', wordWrap: { width: 520 } })
        .setOrigin(0.5, 0).setShadow(0, 2, '#2a1a24', 6, true, true);
      c.add(t);
      y += t.height + 18;
    }
    const w = 380;
    items.forEach((it, i) => {
      const h = it.sub ? 58 : 46;
      const b = this.add.container(VIEW_W / 2 - w / 2, y);
      const g = this.add.graphics();
      const label = this.add.text(20, it.sub ? 9 : 12, it.label, { fontFamily: FONT, fontSize: '19px', color: INK, fontStyle: 'bold' });
      b.add([g, label]);
      if (it.sub) b.add(this.add.text(20, 33, it.sub, { fontFamily: FONT, fontSize: '13px', color: '#7a5a4a' }));
      b.setData({ g, h });
      const hit = this.add.zone(0, 0, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => this.select(i));
      hit.on('pointerdown', () => this.pick(i));
      b.add(hit);
      c.add(b);
      this.buttons.push(b);
      y += h + 10;
    });
    this.select(0);
  }

  private select(i: number) {
    this.index = i;
    this.buttons.forEach((b, j) => {
      const g = b.getData('g') as Phaser.GameObjects.Graphics, h = b.getData('h') as number;
      g.clear();
      g.fillStyle(j === i ? 0xffe8b8 : 0xfff6e8, j === i ? 1 : 0.92).fillRoundedRect(0, 0, 380, h, 12);
      g.lineStyle(j === i ? 3 : 2, j === i ? 0xe08a3a : 0xc99a6a, 1).strokeRoundedRect(0, 0, 380, h, 12);
    });
  }

  private pick(i: number) {
    this.items[i]?.onPick();
  }

  private onKey(e: KeyboardEvent) {
    const k = e.key.toLowerCase();
    if (k === 'arrowdown' || k === 's') this.select((this.index + 1) % this.items.length);
    else if (k === 'arrowup' || k === 'w') this.select((this.index - 1 + this.items.length) % this.items.length);
    else if (k === 'enter' || k === 'e' || k === ' ') this.pick(this.index);
    else if (k === 'escape') this.onBack?.();
  }
}
