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
