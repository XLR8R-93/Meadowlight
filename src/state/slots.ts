import { dateLabel } from '../systems/calendar';
import { GameState, Storage, load } from './GameState';

/** Three save slots, like pages in a diary. */
export const SLOT_COUNT = 3;
export const slotKey = (slot: number) => `meadowlight-slot-${slot}`;

export interface SlotInfo {
  slot: number;
  state: GameState | null;
}

export function listSlots(store: Storage): SlotInfo[] {
  return Array.from({ length: SLOT_COUNT }, (_, i) => ({ slot: i + 1, state: load(store, slotKey(i + 1)) }));
}

/** The slot saved most recently, for "Continue". */
export function latestSlot(store: Storage): number | null {
  const used = listSlots(store).filter((s) => s.state);
  if (!used.length) return null;
  return used.reduce((a, b) => (b.state!.lastSavedAt > a.state!.lastSavedAt ? b : a)).slot;
}

export function firstEmptySlot(store: Storage): number | null {
  return listSlots(store).find((s) => !s.state)?.slot ?? null;
}

/** Earlier builds kept one save under a single key. Move it into slot 1 so nothing is lost. */
export function migrateLegacySave(store: Storage, legacyKey: string) {
  const raw = store.getItem(legacyKey);
  if (!raw) return;
  if (!store.getItem(slotKey(1))) store.setItem(slotKey(1), raw);
  store.removeItem(legacyKey);
}

export function slotSummary(s: GameState, now = Date.now()): string {
  const mins = Math.round((now - s.lastSavedAt) / 60000);
  const when = mins < 1 ? 'just now' : mins < 60 ? `${mins} min ago` : mins < 60 * 24 ? `${Math.round(mins / 60)} h ago` : `${Math.round(mins / 1440)} days ago`;
  return `${dateLabel(s.day)} · ${s.gold}g · saved ${when}`;
}
