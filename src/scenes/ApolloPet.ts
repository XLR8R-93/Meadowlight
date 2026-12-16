import Phaser from 'phaser';
import { Audio } from '../audio';
import type { GameState } from '../state/GameState';
import { DogPlan, Tile, dogBlocked, dogPath, nextPlan } from '../systems/apollo';
import { APOLLO_TILE, DOOR_TILE, tileFeet } from '../world/homeLayout';
import type { Sfx } from './BootScene';

const T = 32;
const SPEED = 58;
// Frames in apollo.png: rows right, up, down, left (4 each). 3/15 lying down, 11 sitting side-on, 16 sitting facing us.
const STAND = { right: 0, up: 4, down: 8, left: 12 } as const;
const LIE_LEFT = 15, LIE_RIGHT = 3, SIT_SIDE = 11, SIT_FRONT = 16;
type Dir = keyof typeof STAND;

/** Apollo at home: naps by the fire, watches the garden from the window, chases his tail, greets her at the door. */
export class ApolloPet {
  readonly sprite: Phaser.GameObjects.Sprite;
  private path: Tile[] = [];
  private tile: Tile = [...APOLLO_TILE];
  private mode: 'idle' | 'walk' | 'nap' | 'window' | 'spin' | 'stretch' | 'sit' | 'greet' | 'petted' = 'nap';
  private until = 0;
  private after?: () => void;
  private zzzAt = 0;
  private spinAt = 0;
  private dir: Dir = 'left';
  private lastSound = 0;

  constructor(private scene: Phaser.Scene, private state: () => GameState, private feet: () => { x: number; y: number }, greet: boolean) {
    const at = tileFeet(APOLLO_TILE);
    this.sprite = scene.add.sprite(at.x, at.y, 'apollo', LIE_LEFT).setOrigin(0.5, 0.85).setDepth(at.y);
    this.until = scene.time.now + 4000 + Math.random() * 8000;
    if (greet) scene.time.delayedCall(350, () => this.greet());
  }

  private sound(key: Sfx, vol: number, gap = 2500) {
    const now = this.scene.time.now;
    if (now - this.lastSound < gap) return;
    this.lastSound = now;
    Audio.get(this.scene.game).sfx(key, vol);
  }

  private herTile(): Tile {
    const f = this.feet();
    return [Math.floor(f.x / T), Math.floor((f.y - 4) / T)];
  }

  /** She came in through the door: he trots over to say hello. */
  greet() {
    const [hx, hy] = this.herTile();
    const spot: Tile = [hx, Math.max(3, hy - 1)];
    this.sound('dog_woof', 0.4, 0);
    this.walkTo(spot, () => { this.faceHer(); this.mode = 'greet'; this.until = this.scene.time.now + 3500; this.hop(2); this.sound('dog_bark', 0.35, 600); })
      || this.walkTo([DOOR_TILE[0], DOOR_TILE[1] - 2], () => { this.mode = 'greet'; this.until = this.scene.time.now + 3000; this.hop(2); });
  }

  /** She pets him: he sits up, wiggles, and makes a happy noise. */
  petted() {
    this.path = [];
    this.faceHer();
    this.mode = 'petted';
    this.until = this.scene.time.now + 4000;
    this.hop(3);
    const r = Math.random();
    this.sound(r < 0.45 ? 'dog_whine' : r < 0.8 ? 'dog_pant' : 'dog_woof', r < 0.8 ? 0.4 : 0.35, 800);
  }

  private hop(n: number) {
    const y = this.sprite.y;
    this.scene.tweens.add({ targets: this.sprite, y: y - 3, duration: 110, yoyo: true, repeat: n - 1, onComplete: () => this.sprite.setY(y) });
  }

  private faceHer() {
    const f = this.feet();
    const dx = f.x - this.sprite.x, dy = f.y - this.sprite.y;
    this.sprite.stop();
    if (Math.abs(dx) > Math.abs(dy) * 1.4 && dx < 0) this.sprite.setFrame(SIT_SIDE);
    else this.sprite.setFrame(dy < -8 ? STAND.up : SIT_FRONT);
  }

  private walkTo(to: Tile, then: () => void): boolean {
    const p = dogPath(dogBlocked(this.state()), this.tile, to);
    if (!p) return false;
    this.path = p;
    this.mode = 'walk';
    this.after = then;
    if (!p.length) { this.mode = 'idle'; then(); }
    return true;
  }

  private start(plan: DogPlan) {
    const now = this.scene.time.now;
    switch (plan.kind) {
      case 'nap': case 'cradle':
        if (!this.walkTo(plan.tile, () => { this.mode = 'nap'; this.sprite.stop().setFrame(this.dir === 'right' ? LIE_RIGHT : LIE_LEFT); this.until = this.scene.time.now + 15000 + Math.random() * 20000; }))
          this.rest(now);
        return;
      case 'window':
        if (!this.walkTo(plan.tile, () => {
          this.mode = 'window'; this.sprite.stop().setFrame(STAND.up); this.until = this.scene.time.now + 7000 + Math.random() * 7000;
          // Now and then a bird lands outside, and he lets it know.
          if (Math.random() < 0.35) this.scene.time.delayedCall(1500 + Math.random() * 3000, () => { if (this.mode === 'window') { this.hop(1); this.sound('dog_woof', 0.3); } });
        })) this.rest(now);
        return;
      case 'sniff':
        if (!this.walkTo(plan.tile, () => { this.mode = 'sit'; this.sprite.stop().setFrame(STAND.down); this.until = this.scene.time.now + 2500 + Math.random() * 2500; }))
          this.rest(now);
        return;
      case 'spin':
        this.mode = 'spin'; this.until = now + 1700; this.spinAt = 0;
        this.sound('dog_paws', 0.35);
        return;
      case 'stretch':
        this.mode = 'stretch'; this.until = now + 1800;
        this.sprite.stop().setFrame(this.dir === 'right' ? LIE_RIGHT : LIE_LEFT);
        this.scene.tweens.add({ targets: this.sprite, scaleX: 1.08, scaleY: 0.92, duration: 450, yoyo: true, onComplete: () => this.sprite.setScale(1).setFrame(STAND[this.dir]) });
        return;
      case 'sit':
        this.mode = 'sit'; this.sprite.stop().setFrame(SIT_FRONT); this.until = now + 5000 + Math.random() * 5000;
        return;
    }
  }

  private rest(now: number) {
    this.mode = 'nap';
    this.sprite.stop().setFrame(LIE_LEFT);
    this.until = now + 8000;
  }

  update(dt: number) {
    const now = this.scene.time.now;
    const s = this.sprite;
    // If furniture was just put where he is lying, he hops back to his spot by the fire.
    if (this.mode !== 'walk' && dogBlocked(this.state()).has(`${this.tile[0]},${this.tile[1]}`)) {
      this.tile = [...APOLLO_TILE];
      const at = tileFeet(APOLLO_TILE);
      s.setPosition(at.x, at.y);
    }
    if (this.mode === 'walk') {
      const next = this.path[0];
      if (!next) { this.mode = 'idle'; s.stop(); this.after?.(); return; }
      const goal = tileFeet(next);
      const dx = goal.x - s.x, dy = goal.y - s.y;
      const d = Math.hypot(dx, dy), step = (SPEED * dt) / 1000;
      const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      if (dir !== this.dir || !s.anims.isPlaying) { this.dir = dir; s.play(`dog-${dir}`, true); }
      if (d <= step) { s.setPosition(goal.x, goal.y); this.tile = next; this.path.shift(); }
      else s.setPosition(s.x + (dx / d) * step, s.y + (dy / d) * step);
      s.setDepth(s.y);
      return;
    }
    if (this.mode === 'spin') {
      if (now > this.spinAt) {
        this.spinAt = now + 90;
        const order: Dir[] = ['right', 'down', 'left', 'up'];
        this.dir = order[(order.indexOf(this.dir) + 1) % 4];
        s.setFrame(STAND[this.dir]);
      }
      if (now > this.until) { this.mode = 'sit'; s.setFrame(SIT_FRONT); this.until = now + 3000; this.sound('dog_pant', 0.35); }
      return;
    }
    const f = this.feet();
    const near = Math.hypot(f.x - s.x, f.y - s.y) < 56;
    // Napping: little z's float up. If she comes close he sits up to look at her.
    if (this.mode === 'nap') {
      if (near) { this.faceHer(); this.mode = 'sit'; this.until = now + 4000; return; }
      if (now > this.zzzAt) {
        this.zzzAt = now + 2600;
        const z = this.scene.add.text(s.x + 8, s.y - 22, 'z', { fontFamily: 'Georgia, serif', fontSize: '9px', color: '#f4ecd8' }).setDepth(s.y + 1).setAlpha(0.9);
        this.scene.tweens.add({ targets: z, x: z.x + 6, y: z.y - 14, alpha: 0, duration: 1800, onComplete: () => z.destroy() });
      }
    } else if (near && (this.mode === 'sit' || this.mode === 'idle' || this.mode === 'window')) {
      this.faceHer();
      this.until = Math.max(this.until, now + 1500);
    }
    if (now < this.until) return;
    const rain = this.state().weather === 'rain';
    this.start(nextPlan(this.state(), dogBlocked(this.state()), Math.random, { rain, night: false }));
  }
}
