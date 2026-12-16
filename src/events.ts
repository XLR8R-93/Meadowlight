import type { Held } from './systems/farm';

export interface DialogOption {
  label: string;
  /** Keyboard shortcut shown on the button, e.g. "1" or "Y". */
  key: string;
  onPick?: () => void;
}

export interface DialogSpec {
  title: string;
  body: string;
  options: DialogOption[];
}

/** Events shared between the world scene and the interface scene. */
export const EV = {
  changed: 'state-changed',
  toast: 'toast',
  dialog: 'dialog',
  selectSeed: 'select-seed',
  prompt: 'prompt',
  menu: 'open-menu',
} as const;

/** The hint above the seed bar for whatever she is about to use. */
export interface Prompt {
  key: string;
  label: string;
  ready: boolean;
}

export type SelectHeld = (h: Held) => void;
