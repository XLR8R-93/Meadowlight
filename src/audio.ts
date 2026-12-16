import type { Sfx } from './scenes/BootScene';
import Phaser from 'phaser';
import { SETTINGS_KEY } from './config';

interface Settings { muted: boolean; music: number }

function loadSettings(): Settings {
  try {
    return { muted: false, music: 0.55, ...JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? '{}') };
  } catch {
    return { muted: false, music: 0.55 };
  }
}

/** One music track and up to a few ambience loops at a time, crossfaded when they change. */
export class Audio {
  private static inst?: Audio;
  static get(game: Phaser.Game) {
    return (Audio.inst ??= new Audio(game));
  }

  settings = loadSettings();
  private music?: { key: string; snd: Phaser.Sound.BaseSound };
  private ambience = new Map<string, { snd: Phaser.Sound.BaseSound; vol: number }>();

  private constructor(private game: Phaser.Game) {
    this.game.sound.mute = this.settings.muted;
  }

  private tweens() {
    return this.game.scene.getScene('audio').tweens;
  }

  playMusic(key: string) {
    if (this.music?.key === key) return;
    const old = this.music;
    if (old) this.tweens().add({ targets: old.snd, volume: 0, duration: 1500, onComplete: () => { this.tweens().killTweensOf(old.snd); old.snd.destroy(); } });
    const snd = this.game.sound.add(key, { loop: true, volume: 0 });
    snd.play();
    this.tweens().add({ targets: snd, volume: this.settings.music, duration: 2000 });
    this.music = { key, snd };
  }

  /** Set which ambience loops play and how loud. Anything not listed fades out. */
  setAmbience(wanted: Record<string, number>) {
    for (const [key, a] of this.ambience) {
      if (!(key in wanted)) {
        this.tweens().add({ targets: a.snd, volume: 0, duration: 1200, onComplete: () => { this.tweens().killTweensOf(a.snd); a.snd.destroy(); } });
        this.ambience.delete(key);
      }
    }
    for (const [key, vol] of Object.entries(wanted)) {
      const cur = this.ambience.get(key);
      if (cur) {
        if (cur.vol !== vol) this.tweens().add({ targets: cur.snd, volume: vol, duration: 1200 });
        cur.vol = vol;
        continue;
      }
      const snd = this.game.sound.add(key, { loop: true, volume: 0 });
      snd.play();
      this.tweens().add({ targets: snd, volume: vol, duration: 1500 });
      this.ambience.set(key, { snd, vol });
    }
  }

  /** A short sound effect, very slightly varied in pitch so repeats don't sound robotic. */
  sfx(key: Sfx, volume = 0.7) {
    if (this.settings.muted) return;
    this.game.sound.play(`sfx-${key}`, { volume, detune: (Math.random() - 0.5) * 160 });
  }

  get muted() {
    return this.settings.muted;
  }

  toggleMute() {
    this.settings.muted = !this.settings.muted;
    this.game.sound.mute = this.settings.muted;
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      /* settings just won't persist */
    }
    return this.settings.muted;
  }
}
