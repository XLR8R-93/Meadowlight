import { lpcPiece } from '../src/world/autotile';

const grid = (rows: string[]) => (x: number, y: number) => (dx: number, dy: number) => rows[y + dy]?.[x + dx] === '#';

describe('lpc autotile', () => {
  const g = grid(['.....', '.###.', '.###.', '.###.', '.....']);
  it('picks borders and the centre', () => {
    expect(lpcPiece(g(1, 1))).toEqual([0, 2]);
    expect(lpcPiece(g(2, 1))).toEqual([1, 2]);
    expect(lpcPiece(g(3, 3))).toEqual([2, 4]);
    expect(lpcPiece(g(2, 2), 1)).toEqual([1, 3]);
  });
  it('uses a lone patch for single tiles', () => {
    expect(lpcPiece(grid(['...', '.#.', '...'])(1, 1))).toEqual([0, 1]);
  });
  it('uses inner corners', () => {
    const h = grid(['###', '###', '##.']);
    expect(lpcPiece(h(1, 1))).toEqual([1, 0]);
  });
});

import { lpcQuads } from '../src/world/autotile';

describe('quarter-tile autotile', () => {
  it('builds a single tile from four outer corners', () => {
    expect(lpcQuads(grid(['...', '.#.', '...'])(1, 1))).toEqual([[0, 2, 3], [2, 2, 2], [0, 4, 1], [2, 4, 0]]);
  });
  it('joins a horizontal pair along the middle', () => {
    const g = grid(['....', '.##.', '....']);
    expect(lpcQuads(g(1, 1))).toEqual([[0, 2, 3], [1, 2, 3], [0, 4, 1], [1, 4, 1]]);
  });
  it('fills the middle of a block and uses inner corners', () => {
    expect(lpcQuads(grid(['###', '###', '###'])(1, 1), 1)).toEqual([[1, 3, 0], [1, 3, 1], [1, 3, 2], [1, 3, 3]]);
    expect(lpcQuads(grid(['###', '###', '##.'])(1, 1), 1)[3]).toEqual([1, 0, 3]);
  });
});

describe('soil without inner corners', () => {
  it('keeps soil joined where only a diagonal neighbour is untilled', async () => {
    const { lpcQuads } = await import('../src/world/autotile');
    const g = (rows: string[]) => (x: number, y: number) => (dx: number, dy: number) => rows[y + dy]?.[x + dx] === '#';
    const q = lpcQuads(g(['###', '###', '##.'])(1, 1), 1, false)[3];
    expect([q[0], q[1]]).toEqual([1, 3]);
  });
});
