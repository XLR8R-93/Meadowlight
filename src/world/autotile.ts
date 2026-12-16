/**
 * Picks the piece of a standard LPC terrain block (3 columns x 6 rows of 32px tiles) for one tile,
 * from which of its neighbours are the same terrain. Returns [column, row] inside the block.
 */
export type Same = (dx: number, dy: number) => boolean;

export function lpcPiece(same: Same, variant = 0): [number, number] {
  const n = same(0, -1), s = same(0, 1), w = same(-1, 0), e = same(1, 0);
  if ((!n && !s) || (!w && !e)) return [0, 1]; // too thin for borders: a lone patch
  if (!n && !w) return [0, 2];
  if (!n && !e) return [2, 2];
  if (!s && !w) return [0, 4];
  if (!s && !e) return [2, 4];
  if (!n) return [1, 2];
  if (!s) return [1, 4];
  if (!w) return [0, 3];
  if (!e) return [2, 3];
  if (!same(1, 1)) return [1, 0];
  if (!same(-1, 1)) return [2, 0];
  if (!same(1, -1)) return [1, 1];
  if (!same(-1, -1)) return [2, 1];
  return variant % 4 === 0 ? [variant % 3, 5] : [1, 3];
}
