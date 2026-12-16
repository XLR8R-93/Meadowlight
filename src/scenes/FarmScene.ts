import Phaser from 'phaser';
import { MAP_H, MAP_W, PLAYER_SPEED, REACH_TILES, SAVE_KEY, TILE, WELCOME_BACK_MINUTES, ZOOM } from '../config';
import { CROPS, CROP_ORDER, CropId, cropStage } from '../data/crops';
import { DialogSpec, EV } from '../events';
import { GameState, Storage, browserStorage, load, newGame, plotKey, save } from '../state/GameState';
import { dateLabel } from '../systems/calendar';
import { FarmAction, actionFor, apply, buySeeds, getPlot, shipAll, sleep } from '../systems/farm';
import { goals } from '../systems/journal';
import { BLOCKING, CRATE, DOOR, HOUSE, INTERACTIVE, STAND, TileKind, buildMap } from '../world/map';

type Dir = 'up' | 'down' | 'left' | 'right';
const DIR: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

const PET_LINES = [
  'Apollo leans into your hand and wags his tail.',
  'Apollo gives you a happy little woof.',
  'Apollo rolls over for a belly rub.',
  'Apollo nudges your hand for more pats.',
];

export class FarmScene extends Phaser.Scene {
  private state!: GameState;
  private map!: TileKind[][];
  private player!: Phaser.Physics.Arcade.Sprite;
  private apollo!: Phaser.GameObjects.Image;
  private soil = new Map<string, Phaser.GameObjects.Image>();
  private crops = new Map<string, Phaser.GameObjects.Image>();
  private cursorBox!: Phaser.GameObjects.Rectangle;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private facing: Dir = 'down';
  private seed: CropId = 'turnip';
  private walkTarget?: Phaser.Math.Vector2;
  private stuckFrames = 0;
  private dragAction?: FarmAction;
  private lastDragTile = '';
  private store: Storage = browserStorage();

  constructor() {
    super('farm');
  }

  create() {
    const loaded = load(this.store, SAVE_KEY);
    const awayMinutes = loaded ? (Date.now() - loaded.lastSavedAt) / 60000 : 0;
    this.state = loaded ?? newGame();
    this.registry.set('state', this.state);
    this.registry.set('seed', this.seed);
    this.registry.set('modal', false);
    this.registry.set('modalClosedAt', 0);

    this.map = buildMap();
    this.drawWorld();
    for (const key of Object.keys(this.state.plots)) {
      const [x, y] = key.split(',').map(Number);
      this.renderPlot(x, y);
    }

    this.player = this.physics.add.sprite(this.state.player.x, this.state.player.y, 'player');
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(8, 5).setOffset(4, 11);
    this.player.setCollideWorldBounds(true);
    this.physics.world.setBounds(0, 0, MAP_W * TILE, MAP_H * TILE);
    this.physics.add.collider(this.player, this.buildWalls());

    this.apollo = this.add.image(this.player.x + 18, this.player.y + 4, 'apollo');
    this.tweens.add({ targets: this.apollo, angle: { from: -2, to: 2 }, duration: 400, yoyo: true, repeat: -1 });

    this.cursorBox = this.add.rectangle(0, 0, TILE, TILE).setStrokeStyle(1, 0xffffff, 0.9).setDepth(9999).setVisible(false);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, MAP_W * TILE, MAP_H * TILE);
    cam.setZoom(ZOOM);
    cam.startFollow(this.player, true, 0.15, 0.15);
    cam.setRoundPixels(true);
    cam.setBackgroundColor('#86c26a');

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,E,SPACE,ONE,TWO,THREE') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown-E', () => this.interact());
    kb.on('keydown-SPACE', () => this.interact());
    kb.on('keydown-ONE', () => this.selectSeed(CROP_ORDER[0]));
    kb.on('keydown-TWO', () => this.selectSeed(CROP_ORDER[1]));
    kb.on('keydown-THREE', () => this.selectSeed(CROP_ORDER[2]));

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onPointerDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onPointerMove(p));
    this.input.on('pointerup', () => (this.dragAction = undefined));

    this.game.events.on(EV.selectSeed, (id: CropId) => this.selectSeed(id));
    const persist = () => this.persist();
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && persist());
    window.addEventListener('beforeunload', persist);

    const forceWelcome = new URLSearchParams(window.location.search).has('welcome');
    this.time.delayedCall(150, () => {
      if (!loaded) this.introLetter();
      else if (forceWelcome || awayMinutes >= WELCOME_BACK_MINUTES) this.welcomeBack();
    });
    this.changed();
  }

  // ---------- world ----------

  private drawWorld() {
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const k = this.map[y][x];
        const base = k === 'path' ? 'path' : k === 'field' ? 'field' : k === 'water' ? 'water' : (x * 7 + y * 13) % 5 === 0 ? 'grass1' : 'grass0';
        this.add.image(x * TILE, y * TILE, base).setOrigin(0).setDepth(0);
        if (k === 'tree') this.add.image(x * TILE, y * TILE, 'tree').setOrigin(0).setDepth(y * TILE + TILE);
        if (k === 'grass' && (x * 31 + y * 17) % 23 === 0)
          this.add.image(x * TILE, y * TILE, `flower${(x + y) % 3}`).setOrigin(0).setDepth(1);
      }
    }
    this.add.image(HOUSE.x * TILE, HOUSE.y * TILE, 'house').setOrigin(0).setDepth((HOUSE.y + HOUSE.h) * TILE);
    this.add.image(CRATE.x * TILE, CRATE.y * TILE, 'crate').setOrigin(0).setDepth((CRATE.y + 1) * TILE);
    this.add.image(STAND.x * TILE, STAND.y * TILE, 'stand').setOrigin(0).setDepth((STAND.y + 1) * TILE);
  }

  /** One static body per horizontal run of blocking tiles. */
  private buildWalls() {
    const walls = this.physics.add.staticGroup();
    for (let y = 0; y < MAP_H; y++) {
      let start = -1;
      for (let x = 0; x <= MAP_W; x++) {
        const blocked = x < MAP_W && BLOCKING.includes(this.map[y][x]);
        if (blocked && start < 0) start = x;
        if (!blocked && start >= 0) {
          const w = (x - start) * TILE;
          const zone = this.add.zone(start * TILE + w / 2, y * TILE + TILE / 2, w, TILE);
          walls.add(zone);
          start = -1;
        }
      }
    }
    walls.refresh();
    return walls;
  }

  private renderPlot(tx: number, ty: number) {
    const key = plotKey(tx, ty);
    const p = getPlot(this.state, tx, ty);
    const px = tx * TILE, py = ty * TILE;
    let soil = this.soil.get(key);
    if (p.tilled) {
      if (!soil) {
        soil = this.add.image(px, py, 'soil').setOrigin(0).setDepth(1);
        this.soil.set(key, soil);
      }
      soil.setTexture(p.watered ? 'soilWet' : 'soil');
    }
    const existing = this.crops.get(key);
    if (p.crop) {
      const tex = `${p.crop.id}-${cropStage(p.crop.growth, CROPS[p.crop.id])}`;
      if (existing) existing.setTexture(tex);
      else this.crops.set(key, this.add.image(px, py, tex).setOrigin(0).setDepth(py + TILE - 1));
    } else if (existing) {
      existing.destroy();
      this.crops.delete(key);
    }
  }

  // ---------- loop ----------

  update(_t: number, dtMs: number) {
    const modal = this.registry.get('modal') as boolean;
    const k = this.keys;
    let vx = 0, vy = 0;
    if (!modal) {
      if (k.A.isDown || k.LEFT.isDown) vx -= 1;
      if (k.D.isDown || k.RIGHT.isDown) vx += 1;
      if (k.W.isDown || k.UP.isDown) vy -= 1;
      if (k.S.isDown || k.DOWN.isDown) vy += 1;
      if (vx || vy) this.walkTarget = undefined;
      else if (this.walkTarget) {
        const dx = this.walkTarget.x - this.player.x, dy = this.walkTarget.y - this.player.y;
        const dist = Math.hypot(dx, dy);
        const body = this.player.body as Phaser.Physics.Arcade.Body;
        this.stuckFrames = body.blocked.none ? 0 : this.stuckFrames + 1;
        if (dist < 2 || this.stuckFrames > 10) this.walkTarget = undefined;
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
      this.player.setFlipX(vx < 0);
      this.player.setAngle(Math.sin(this.time.now / 70) * 5);
    } else this.player.setAngle(0);
    this.player.setDepth(this.player.y + 8);
    this.followApollo(dtMs / 1000);
    this.updateCursor();
  }

  private followApollo(dt: number) {
    const behind = DIR[this.facing];
    const tx = this.player.x - behind[0] * 16 + (behind[1] ? 14 : 0);
    const ty = this.player.y - behind[1] * 12 + 4;
    const dx = tx - this.apollo.x, dy = ty - this.apollo.y;
    const d = Math.hypot(dx, dy);
    if (d > 6) {
      const speed = d > 60 ? 140 : 70;
      const step = Math.min(d, speed * dt);
      this.apollo.x += (dx / d) * step;
      this.apollo.y += (dy / d) * step;
      if (Math.abs(dx) > 1) this.apollo.setFlipX(dx < 0);
    }
    this.apollo.setDepth(this.apollo.y + 8);
  }

  private feet() {
    return { x: this.player.x, y: this.player.y + 5 };
  }

  private facingTile() {
    const f = this.feet();
    const [dx, dy] = DIR[this.facing];
    return { tx: Math.floor((f.x + dx * 12) / TILE), ty: Math.floor((f.y + dy * 12) / TILE) };
  }

  private kindAt(tx: number, ty: number): TileKind | undefined {
    return this.map[ty]?.[tx];
  }

  private inReach(tx: number, ty: number) {
    const f = this.feet();
    return Math.hypot(tx * TILE + 8 - f.x, ty * TILE + 8 - f.y) <= REACH_TILES * TILE;
  }

  private updateCursor() {
    if (this.registry.get('modal')) return void this.cursorBox.setVisible(false);
    const { tx, ty } = this.facingTile();
    const kind = this.kindAt(tx, ty);
    const show = kind === 'field' || (kind !== undefined && INTERACTIVE.includes(kind));
    this.cursorBox.setVisible(show).setPosition(tx * TILE + 8, ty * TILE + 8);
  }

  // ---------- actions ----------

  private canAct() {
    if (this.registry.get('modal')) return false;
    return this.game.loop.time - (this.registry.get('modalClosedAt') as number) > 200;
  }

  private interact() {
    if (!this.canAct()) return;
    const { tx, ty } = this.facingTile();
    const target = { x: tx * TILE + 8, y: ty * TILE + 8 };
    if (Phaser.Math.Distance.Between(target.x, target.y, this.apollo.x, this.apollo.y + 4) < 14) return this.petApollo();
    this.useTile(tx, ty);
  }

  private useTile(tx: number, ty: number) {
    const kind = this.kindAt(tx, ty);
    if (kind === 'door') return this.askSleep();
    if (kind === 'crate') return this.ship();
    if (kind === 'stand') return this.openShop();
    if (kind === 'field') return this.farmAt(tx, ty, actionFor(this.state, tx, ty, this.seed));
  }

  private farmAt(tx: number, ty: number, action: FarmAction) {
    if (action === 'none') {
      const p = getPlot(this.state, tx, ty);
      if (p.tilled && !p.crop) this.toast(`Out of ${CROPS[this.seed].name.toLowerCase()} seeds. The seed stand by the house has more.`);
      else if (p.watered) this.toast('Already watered today. It will grow overnight.');
      return;
    }
    if (!apply(this.state, tx, ty, action, this.seed)) return;
    this.renderPlot(tx, ty);
    this.fx(action, tx * TILE + 8, ty * TILE + 8);
    if (action === 'harvest') {
      const p = Object.entries(this.state.produce).find(([, n]) => n > 0);
      if (p) this.toast(`Harvested! Your basket: ${this.basketText()}.`);
    }
    this.changed();
  }

  private fx(action: FarmAction, x: number, y: number) {
    if (action === 'water') {
      for (let i = 0; i < 4; i++) {
        const d = this.add.image(x - 4 + i * 3, y - 8, 'drop').setDepth(10000);
        this.tweens.add({ targets: d, y: y + 2, alpha: 0, duration: 350, delay: i * 40, onComplete: () => d.destroy() });
      }
    } else if (action === 'harvest' || action === 'plant') {
      for (let i = 0; i < 3; i++) {
        const s = this.add.image(x, y, 'sparkle').setDepth(10000);
        this.tweens.add({ targets: s, x: x + (i - 1) * 8, y: y - 10, alpha: 0, duration: 500, onComplete: () => s.destroy() });
      }
    }
  }

  private basketText() {
    const items = CROP_ORDER.filter((c) => this.state.produce[c] > 0).map((c) => `${this.state.produce[c]} ${CROPS[c].name.toLowerCase()}`);
    return items.length ? items.join(', ') : 'empty';
  }

  private petApollo() {
    this.state.pettedApolloToday = true;
    const h = this.add.image(this.apollo.x, this.apollo.y - 10, 'heart').setDepth(10000);
    this.tweens.add({ targets: h, y: h.y - 14, alpha: 0, duration: 900, onComplete: () => h.destroy() });
    this.toast(PET_LINES[Math.floor(Math.random() * PET_LINES.length)]);
    this.changed();
  }

  private ship() {
    const total = shipAll(this.state);
    if (total === 0) this.toast('Nothing to ship yet. Harvested crops go in here, and you get paid the next morning.');
    else this.toast(`Shipped! You'll receive ${total}g tomorrow morning.`);
    this.changed();
  }

  private openShop() {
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
          this.time.delayedCall(250, () => this.openShop());
        },
      };
    });
    const lines = CROP_ORDER.map((id) => {
      const c = CROPS[id];
      return `${c.name}: ripe after ${c.days} watered days, sells for ${c.sellPrice}g`;
    });
    this.dialog({
      title: 'Seed stand',
      body: `You have ${this.state.gold}g.\n\n${lines.join('\n')}`,
      options: [...options, { label: 'Leave', key: 'ESC' }],
    });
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
    this.registry.set('modal', true);
    const cam = this.cameras.main;
    cam.fadeOut(600, 20, 16, 30);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      const report = sleep(this.state);
      for (const key of Object.keys(this.state.plots)) {
        const [x, y] = key.split(',').map(Number);
        this.renderPlot(x, y);
      }
      this.player.setPosition(DOOR.x * TILE + 8, (DOOR.y + 1) * TILE + 6);
      this.apollo.setPosition(this.player.x + 18, this.player.y + 4);
      this.facing = 'down';
      this.changed();
      cam.fadeIn(600, 20, 16, 30);
      cam.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => {
        this.registry.set('modal', false);
        const lines = [
          report.income ? `Your shipment earned ${report.income}g.` : '',
          report.grew ? `${report.grew} of your crops grew overnight.` : '',
          report.ripe ? `${report.ripe} crops are ripe and ready to harvest.` : '',
          '',
          'Ideas for today:',
          ...goals(this.state).map((g) => `  - ${g}`),
        ].filter((l, i) => l || i === 3);
        this.dialog({ title: `Good morning! ${dateLabel(this.state.day)}`, body: lines.join('\n'), options: [{ label: 'Start the day', key: 'E' }] });
      });
    });
  }

  private introLetter() {
    this.dialog({
      title: 'A letter on the doormat',
      body:
        'Dear new neighbour,\n\nWelcome to Meadowlight! The old farm is yours now, and so is Apollo, who has been waiting by the gate for you all morning.\n\nGrow things at your own pace. Nothing here ever wilts, and nobody is in a hurry.\n\nWarmly,\nRosa, at the village hall',
      options: [{ label: 'How do I play?', key: 'E', onPick: () => this.time.delayedCall(250, () => this.howToPlay()) }],
    });
  }

  private howToPlay() {
    this.dialog({
      title: 'How to play',
      body: [
        'Walk: arrow keys or WASD, or click where you want to go.',
        'Use: E or Space on the tile in front of you, or click a nearby tile.',
        'Hold the mouse and drag to till, plant or water a whole row.',
        'Seeds: press 1, 2 or 3, or click the seed bar at the bottom.',
        'Shipping crate: next to the house. You get paid each morning.',
        'Seed stand: left of the house.',
        'Bed: use your front door to end the day and save.',
        '',
        'Your journal (top right) always shows a few ideas for what to do next.',
      ].join('\n'),
      options: [{ label: "Let's go", key: 'E' }],
    });
  }

  private welcomeBack() {
    const planted = Object.values(this.state.plots).filter((p) => p.crop).length;
    const basket = this.basketText();
    this.dialog({
      title: 'Welcome back!',
      body: [
        `It's ${dateLabel(this.state.day)} and you have ${this.state.gold}g.`,
        planted ? `${planted} crops are growing in your field.` : 'Your field is ready for planting.',
        basket !== 'empty' ? `Your basket holds ${basket}.` : '',
        'Apollo missed you!',
        '',
        'Ideas for today:',
        ...goals(this.state).map((g) => `  - ${g}`),
      ].filter((l, i) => l || i === 4).join('\n'),
      options: [{ label: 'Continue', key: 'E' }],
    });
  }

  // ---------- pointer ----------

  private onPointerDown(p: Phaser.Input.Pointer) {
    if (!this.canAct() || this.overUi(p)) return;
    const tx = Math.floor(p.worldX / TILE), ty = Math.floor(p.worldY / TILE);
    const kind = this.kindAt(tx, ty);
    if (kind === undefined) return;
    const nearApollo = Phaser.Math.Distance.Between(p.worldX, p.worldY, this.apollo.x, this.apollo.y) < 10;
    if (this.inReach(tx, ty)) {
      if (nearApollo) return this.petApollo();
      if (kind === 'field') {
        const action = actionFor(this.state, tx, ty, this.seed);
        this.farmAt(tx, ty, action);
        this.dragAction = action === 'none' ? undefined : action;
        this.lastDragTile = plotKey(tx, ty);
        return;
      }
      if (INTERACTIVE.includes(kind)) return this.useTile(tx, ty);
    }
    if (!BLOCKING.includes(kind)) {
      this.walkTarget = new Phaser.Math.Vector2(p.worldX, p.worldY - 5);
      this.stuckFrames = 0;
    }
  }

  private onPointerMove(p: Phaser.Input.Pointer) {
    if (!p.isDown || !this.dragAction || !this.canAct()) return;
    const tx = Math.floor(p.worldX / TILE), ty = Math.floor(p.worldY / TILE);
    const key = plotKey(tx, ty);
    if (key === this.lastDragTile) return;
    this.lastDragTile = key;
    if (this.kindAt(tx, ty) !== 'field' || !this.inReach(tx, ty)) return;
    if (actionFor(this.state, tx, ty, this.seed) === this.dragAction) this.farmAt(tx, ty, this.dragAction);
  }

  private overUi(p: Phaser.Input.Pointer) {
    const rects = (this.registry.get('uiRects') as Phaser.Geom.Rectangle[] | undefined) ?? [];
    return rects.some((r) => r.contains(p.x, p.y));
  }

  // ---------- plumbing ----------

  private selectSeed(id: CropId) {
    this.seed = id;
    this.registry.set('seed', id);
    this.changed();
  }

  private toast(msg: string) {
    this.game.events.emit(EV.toast, msg);
  }

  private dialog(spec: DialogSpec) {
    this.game.events.emit(EV.dialog, spec);
  }

  private persist() {
    this.state.player = { x: Math.round(this.player.x), y: Math.round(this.player.y) };
    save(this.state, this.store, SAVE_KEY);
  }

  private changed() {
    if (this.player) this.persist();
    this.game.events.emit(EV.changed);
  }
}
