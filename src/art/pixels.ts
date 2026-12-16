/** Hand-made placeholder pixel art, drawn into canvas textures at boot. Swap for a real art pack later. */

export const PLAYER = [
  '......hhhh......',
  '....hhhhhhhh....',
  '...hhhhhhhhhh...',
  '...hhsssssshh...',
  '...hssesseshh...',
  '...hsssssssshh..',
  '...hhssmmsshh...',
  '....hssssssh....',
  '.....dddddd.....',
  '....dwddddwd....',
  '...sddddddddds..',
  '...sddddddddds..',
  '....dddddddd....',
  '....dddddddd....',
  '.....bb..bb.....',
  '.....bb..bb.....',
];
export const PLAYER_PALETTE: Record<string, string> = {
  h: '#7a4a2a', s: '#f5cfae', e: '#3a2a3a', m: '#e88a9a', d: '#e86a92', w: '#fbe3ec', b: '#5a3a2a',
};

export const APOLLO = [
  '................',
  '................',
  '................',
  '................',
  '...........kk...',
  '..........kkkk..',
  '..........tkktt.',
  '..........tttttk',
  't.kkkkkkkkttt...',
  '.tkkkkkkkkttt...',
  '..ttkkkkkkttt...',
  '..ttttttttttt...',
  '..tt.tt...tt.tt.',
  '..tt.tt...tt.tt.',
  '..kk.kk...kk.kk.',
  '................',
];
export const APOLLO_PALETTE: Record<string, string> = { k: '#2b2228', t: '#c98a4a' };

export const HEART = [
  '.rr.rr.',
  'rrrrrrr',
  'rrrrrrr',
  '.rrrrr.',
  '..rrr..',
  '...r...',
];
export const HEART_PALETTE: Record<string, string> = { r: '#ff5a7a' };

export function checkArt(rows: string[], name: string) {
  const w = rows[0].length;
  rows.forEach((r, i) => {
    if (r.length !== w) throw new Error(`${name} row ${i} is ${r.length} wide, expected ${w}`);
  });
}
