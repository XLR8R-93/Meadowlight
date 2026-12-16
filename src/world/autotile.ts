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

/**
 * Quarter-tile autotiling: each 32px tile is built from four 16px quarters, so any shape,
 * even a single tile or a one-tile-wide row, gets rounded edges that fill exactly its own square.
 * In the LPC block the soil's edge runs along the middle of the border pieces, so outer corners and
 * edges are copied from the inner half of those pieces.
 * Returns [column, row, quarter] for the top-left, top-right, bottom-left and bottom-right quarters,
 * where quarter is 0 to 3 in the same order.
 */
export function lpcQuads(same: Same, variant = 0, innerCorners = true): Array<[number, number, number]> {
  const corners: Array<[number, number]> = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  // Inner-corner pieces whose matching quarter has grass only in its outer corner.
  const inner: Array<[number, number]> = [[2, 1], [1, 1], [2, 0], [1, 0]];
  return corners.map(([sx, sy], q) => {
    const h = same(sx, 0), v = same(0, sy), d = same(sx, sy);
    const col = sx < 0 ? 0 : 2, row = sy < 0 ? 2 : 4;
    const qx = q % 2, qy = Math.floor(q / 2);
    if (!h && !v) return [col, row, 3 - q];
    if (h && !v) return [1, row, (1 - qy) * 2 + qx];
    if (!h && v) return [col, 3, qy * 2 + (1 - qx)];
    if (!d && innerCorners) return [...inner[q], q];
    return variant % 4 === 0 ? [variant % 3, 5, q] : [1, 3, q];
  });
}
