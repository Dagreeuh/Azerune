// Portraits des dialogues : bustes pixel art 32×32. On dessine la moitié gauche (16 colonnes),
// la droite est son miroir, puis quelques retouches asymétriques [ligne, colonne, couleur].
const OUTLINE = '#140c1c';
/** Couleurs communes des visages (chaque portrait peut les remplacer). */
const FACE: Record<string, string> = { f: '#e8b796', F: '#c58a6c', w: '#f4f1ea', e: '#1b2230', m: '#9a5a4a', n: '#4a3328', s: '#e8b796', S: '#c58a6c' };

interface Bust { half: string[]; pal: Record<string, string>; fix?: [number, number, string][] }

const P: Record<string, Bust> = {
  guerrier: {
    half: [
      '...............r', '..............rr', '.............rrR', '...........dhhhh', '.........dshhhhh', '........dshhhhhh',
      '........dshhhhhh', '........dsssssss', '........dsgggggg', '........dsffffff', '........dsfnnnff', '........dsfweeff',
      '........dsfffffF', '........dsfffffF', '........dsfffmmm', '........dsFfffff', '.........dsFFfff', '..........dsssss',
      '....hhhh...dssss', '..hhhhhhhh.dssss', '.hhhhhhhhhhdSSSS', 'hhhhhhhhhhhdSSSS', 'shhhhhhhhhsdSSgg', 'dssssssssssdSSgR',
      '.dddddddddddSSgR', '.....dsssssdSSgg', '.....dshhhsdSSSS', '.....dshhhsdSSSS', '.....dshhhsdSSSS', '.....dshhhsdSSSS',
      '.....dshhhsdSSSS', '.....dshhhsdSSSS',
    ],
    pal: { r: '#d1364a', R: '#8c1f33', h: '#c9d4e3', s: '#8fa3bf', d: '#56657d', g: '#e3b546', S: '#3d5a9e' },
  },
  pretre: {
    half: [
      '................', '................', '............wwww', '..........wwwwww', '.........wwwwwww', '........wwwcwwww',
      '........wwccgggg', '........wwcfffff', '........wcffffff', '........wcfnnnff', '........wcfweeff', '........wcffffff',
      '........wcfffffF', '........wcfffmmm', '........wcFfffff', '.........wcFFfff', '........wwwcFFff', '.......wwwwwcccc',
      '......wwwwwwwggg', '.....wwwwwwwgyyy', '....wwwwwwwwgyYy', '...wwwwwwwwwwggg', '..wwwwcwwwwwwwwg', '..wwwwcwwwwwwwyy',
      '.wwwwwcwwwwwwwyg', '.wwwwcwwwwwwwwyg', '.wwwwcwwwwwwwwyg', 'wwwwwcwwwwwwwwyg', 'wwwwcwwwwwwwwwyg', 'wwwwcwwwwwwwwwyg',
      'wwwwcwwwwwwwwwyg', 'wwwwcwwwwwwwwwyg',
    ],
    pal: { w: '#eef0f5', c: '#b8bfd0', g: '#e9c25a', y: '#fff3a8', Y: '#ffffff', n: '#8a6240' },
  },
  voleur: {
    half: [
      '................', '................', '............pppp', '..........pppppp', '.........ppppppp', '........pppppppp',
      '........ppPppppp', '........pPpkkkkk', '........pPkkffff', '........pPkfnnnf', '........pPkfEEff', '........pPkmmmmm',
      '........pPkmmmmm', '........pPkmMmmm', '........pPkkmmmm', '.........pPkkmmm', '........ppPpkkkk', '.......pppPppppp',
      '.....llllppppppp', '...lllllllpppppp', '..lllllllllppppp', '.llllllllllllppp', '.lllllllllllllll', 'llllllllllllllll',
      'llllllllllllllll', 'llllllllllllllll', 'llllllllllllllll', 'llllllllllllllll', 'llllllllllbbbbbb', 'llllllllllllllll',
      'llllllllllllllll', 'llllllllllllllll',
    ],
    pal: { p: '#4b2a63', P: '#6a3e8a', k: '#22162e', E: '#9cf2c4', m: '#2f8f7a', M: '#246b5c', l: '#3b2f45', b: '#6e4b2e', c: '#7a5c94', x: '#dfe6ee', n: '#22162e' },
    fix: [[19, 9, 'c'], [20, 10, 'c'], [21, 11, 'c'], [22, 12, 'c'], [23, 13, 'c'], [24, 14, 'c'], [25, 15, 'c'], [26, 16, 'c'], [27, 17, 'c'], [28, 18, 'c'],
      [16, 4, 'x'], [17, 4, 'x'], [18, 4, 'b'], [16, 27, 'x'], [17, 27, 'x'], [18, 27, 'b']],
  },
  mage: {
    half: [
      '...............a', '..............aa', '.............aaa', '.............aaa', '............aaaa', '...........aaaya',
      '..........aaaaay', '.........aaaaaaa', '......AAAAAAAAAA', '.....AAAAAAAAAAA', '.........fnnnfff', '.........fweefff',
      '.........ffffffF', '.........ffffffF', '.........ffffmmm', '.........Fffffff', '..........FFffff', '..........uuFFff',
      '........uuuuuccc', '......uuuuuuucyy', '.....uuuuuuuuucy', '....uuuuuuuuuuuc', '...uuuuuuuuuuuuu', '..uuuuuuuuuuuuuc',
      '..uuuuuuuuuuuucy', '.uuuuuuuuuuuucyy', '.uuuuuuuuuuuuucy', 'uuuuuuuuuuuuuuuc', 'uUuuuuuuuuuuuuuu', 'uUuuuuuuuuuuuuuu',
      'uUuuuuuuuuuuuuuu', 'uUuuuuuuuuuuuuuu',
    ],
    pal: { a: '#24356e', A: '#1a2752', y: '#9fd8ff', u: '#3e66c4', U: '#2a4790', c: '#bff4ff', n: '#3a2c4a' },
  },
  chasseur: {
    half: [
      '................', '................', '............gggg', '..........gggggg', '.........ggggggg', '........gggGgggg',
      '........ggGggggg', '........gGgkkkkk', '........gGkfffff', '........gGkfnnnf', '........gGkfweef', '........gGkfffff',
      '........gGkffffF', '........gGkffmmm', '........gGkhhhhh', '.........gGkhhhh', '.......cWccWccWc', '.....cWcccWcccWc',
      '...ccWcccccWcccc', '..llcccWcccccWcc', '.lllllcccccccccc', 'lllllllllggggggg', 'lllllllllggggggg', 'llllllllgggggggg',
      'llllllllgggggggg', 'llllllllgggggggg', 'llllllllgggggggg', 'llllllllgggggggg', 'llllllllbbbbbbbb', 'llllllllgggggggg',
      'llllllllgggggggg', 'llllllllgggggggg',
    ],
    pal: { g: '#3f6b2e', G: '#5a8f43', k: '#2a1f18', n: '#3a2a1e', h: '#9a7356', c: '#c9a46a', W: '#e8e0c8', l: '#5b4632', b: '#3a2a1e', a: '#cfd6de' },
    fix: [[28, 15, 'a'], [28, 16, 'a']],
  },
  chaman: {
    half: [
      '................', '...........B....', '..........BbB...', '..........BbB.kk', '...........b.kkk', '.........kkkkkkk',
      '........kkkkkkkk', '........kooooooo', '........kfffffff', '........kfnnnfff', '........kfweefff', '........kfBfffff',
      '........kfBffffF', '........kffffmmm', '........kFffffff', '........kkFFffff', '........ok.bbbbb', '......bbkbbbWbWb',
      '....bbbbkbbWbbbW', '...bbbbbobbbWbbb', '..bbbbbbbbbbbbbb', '.bbbbbbbbbbbbtbt', '.bbbbbbbbbbbtTtb', 'bbbbbbbbbbbbbtbt',
      'bbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbbb', 'bbbbtbbbbtbbbbtb', 'bbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbbb',
      'bbbbtbbbbtbbbbtb', 'bbbbbbbbbbbbbbbb',
    ],
    pal: { B: '#9be7e0', b: '#2f6f73', t: '#3d7f8a', T: '#e3b546', o: '#e3b546', k: '#2a1f18', f: '#c99a74', F: '#a87a58', n: '#2a1f18', W: '#e8e0c8' },
  },
  druide: {
    half: [
      '....a...........', '....a.a.........', '...aaa.a........', '.....aaa.....hhh', '......aa..hhhhhh', '.......aahhhhhhh',
      '........hhhlhLhh', '........hlllLlll', '........hhffffff', '........hhfnnnff', '........hhfweeff', '........hhffffff',
      '........hhfffffF', '........hhfffmmm', '........hhFfffff', '.........hhFFfff', '........hhhhhllL', '......lLllhhhlll',
      '....lllLlllllLll', '...lLlllLllllllL', '..llllllllLlllll', '.bbbbblllLllllll', 'bbbbbbbbllllllll', 'bbbbbbbbbbllllll',
      'bbbbbbbbbbbbbbbG', 'bgbbbbbbbbbbbbbb', 'bgbbbbbbbbbbbbbb', 'bgbbbbbbbbbbbbbb', 'bgbbbbbbbbbbbbbb', 'bgbbbbbbbbbbbbbb',
      'bgbbbbbbbbbbbbbb', 'bgbbbbbbbbbbbbbb',
    ],
    pal: { a: '#c8b48a', h: '#4d6b24', l: '#65a30d', L: '#bef264', b: '#5b4632', g: '#4a3826', G: '#f59e0b', n: '#5b4632' },
  },
  paladin: {
    half: [
      '................', '..............yY', '.............yyy', '..........kkHHHH', '.........kHHHHHH', '........khHHHHHH',
      '........khHHHHyy', '........khhHHHHH', '........kyyyyyyy', '........kssSssss', '........hsbbbsss', '........hswessss',
      '........hsssssSs', '........hSssssss', '........khssssmm', '........khhSssss', '.........khhhhhh', '..........kkhhhh',
      '....yyyy...kkhhh', '..yYYYYYy..gwwww', '.yYHHHHHHy.kgwww', 'yHHHHHHHHHykkttt', 'yHHHHHHHHHyktttt', 'yhHHHHHHHhykttyy',
      'khhhhhhhhhkkttyY', '.kkhhhhhkkHHttyy', '...kkkkkHHHHtttt', '......kHHHHHtttt', '......kHHHHHTttt', '.....khHHHHHTttt',
      '.....khhHHHHTTtt', '.....khhhhhhTTTt',
    ],
    pal: { y: '#e3b546', Y: '#fff3a8', H: '#e8eef7', h: '#b8c4d6', k: '#7f8ca3', b: '#6b4a2f', g: '#56657d', w: '#9aa4b5', t: '#db5a9a', T: '#a83c74' },
  },
  ysolde: {
    half: [
      '................', '................', '...........aaaaa', '.........aaAAAAA', '........aaAAAaaa', '........aAaaaaaa',
      '.......aaasssaaa', '.......aasssssss', '.......aassssSss', '.......asnnnssss', '.......asewsssss', '.......assssssss',
      '.......aassssSss', '........asssssSS', '........asssmmmm', '.........sSsssss', '..........SSssss', '...........SSsss',
      '......BB....qqqq', '....BBBBb.qPPPPP', '...BBBBBbqPPPPPP', '..BBBBBbqpPPPPPP', '.BBBBBbqppPPPPyy', '.BBBBbqpppPPPyyy',
      'BBBBBbqppppPPPyy', 'BBBBbqqpppppPPPP', 'BBBBbqpppppppPPP', 'BBBbqppppppppppP', 'BBBbqppppppppppp', 'BBBbqppppppppppp',
      'BBbqqppppppppppp', 'BBbqpppppppppppp',
    ],
    pal: { a: '#8c3b23', A: '#b85a32', n: '#5a2a18', p: '#8fa3bf', P: '#c9d4e3', q: '#56657d', B: '#3d5a9e', b: '#283c6e', y: '#e3b546', c: '#b0646a' },
    fix: [[8, 20, 'c'], [9, 20, 'c'], [11, 20, 'c'], [12, 21, 'c'], [4, 22, 'A'], [5, 23, 'A']],
  },
  aubin: {
    half: [
      '................', '................', '................', '...........fffff', '.........fffffff', '........ffffffFf',
      '........ffffffff', '.......Wffffffff', '.......WWfWWWfff', '.......WWfooofff', '.......WWfoeoooo', '.......WWfooofff',
      '.......WWffffffF', '.......WWWWfffFF', '.......WWWWWWWWW', '........WWWWWWWW', '........WWWWWWWW', '.........WWWWWWW',
      '......rrrWWWWWWW', '....rrrrrrWWWWWW', '...rrrrrrrrWWWWW', '..rrrrrrrrrrWWWW', '.rrrRrrrrrrrrWWW', '.rrrRrrrrrrrrrWW',
      'rrrrRrrrrrrrrrrW', 'rrrrRrrrrrrrrrry', 'rrrrRrrrrrrrrrrr', 'rrrrRrrrrrrrrrrr', 'rrrrRrrrrrrrrrrr', 'rrrrRrrrrrrrrrrr',
      'rrrrRrrrrrrrrrrr', 'rrrrRrrrrrrrrrrr',
    ],
    pal: { W: '#ecebe6', o: '#a8741f', r: '#6b4630', R: '#8a5d3d', y: '#e3b546', f: '#e0b090', F: '#c08a68' },
    fix: [[25, 15, 'y'], [25, 16, 'y'], [26, 15, 'y'], [26, 16, 'y']],
  },
  hierophante: {
    half: [
      '................', '...............o', '..............of', '.............dRR', '............dRRR', '...........dRrRR',
      '..........dRrRRR', '.........dRrRRkk', '.........dRrRkkk', '........dRrRkMMM', '........dRrRkMMM', '........dRrRkmMM',
      '........dRrRkMEM', '........dRrRkmMM', '........dRrRkmMM', '........dRrRkkmM', '........dRrRRkmm', '.......dRRrRRkkm',
      '......dRRrrRRRkk', '.....dRRrrRRRRRg', '....dRRrrRRRRRgo', '...dRRrrRRRRRgoo', '..dRRrrRRRRRRgof', '.dRRrrRRRRRRRgof',
      '.dRrrRRRRRRRRgoo', 'dRRrRRRRRRRRRRgo', 'dRrRRRRRRRRRRRRg', 'dRrRRRRRRRRRRRRR', 'dRrRRRRRRRRRRRRR', 'dRRRRRRRRRRRRRRR',
      'dRRRRRRRRRRRRRRR', 'dRRRRRRRRRRRRRRR',
    ],
    pal: { R: '#7a1c2a', r: '#a8323a', d: '#3d0f1a', M: '#cfc6bd', m: '#8f857c', E: '#ffb347', k: '#140c1c', g: '#e3b546', o: '#e3471c', f: '#ff7b1c' },
    fix: [[14, 15, 'm'], [14, 16, 'm'], [15, 15, 'k'], [15, 16, 'k']],
  },
  gardienne: {
    half: [
      '...........F...F', '..........FF..FF', '.........FLF.FLF', '..........FLFFLL', '........pppppppp', '.......ppppppppp',
      '......pppccccccc', '......ppcccccccc', '......ppcccccccc', '......ppccEEcccc', '......ppcccccccc', '......ppcLcccccc',
      '......ppccLccccc', '......ppccccLLLL', '......ppcccccccc', '.......ppccccccc', '......pppppccccc', '....ppppppppppcc',
      '...ppppppppppppp', '..pppLpppppppppp', '.pppLLppppppppLp', '.ppppLLpppppppLL', 'pppppLLLppppppLL', 'ppppppLLppppppLp',
      'pppppppLLpppppLL', 'phpppppppppppppp', 'phpppppppppppppp', 'phpppppppppppppp', 'phpppppppppppppp', 'phpppppppppppppp',
      'phpppppppppppppp', 'phpppppppppppppp',
    ],
    pal: { F: '#ffb02e', L: '#ff6a1f', p: '#3a3040', h: '#55485e', c: '#2a2330', E: '#ffe45c' },
  },
};

/** Grille complète 32×32 d'un portrait. */
export function portraitGrid(id: string): string[][] {
  const d = P[id];
  const g = d.half.map(h => (h + [...h].reverse().join('')).split(''));
  for (const [y, x, c] of d.fix ?? []) g[y][x] = c;
  return g;
}

export const PORTRAIT_IDS = Object.keys(P);

const cache: Record<string, string> = {};
/** Image (data URL) d'un portrait, contour sombre compris ; `flip` : tourné vers la gauche. */
export function portraitUrl(id: string, scale = 4, flip = false): string {
  const key = `${id}:${scale}:${flip}`;
  if (cache[key]) return cache[key];
  const d = P[id] ?? P.guerrier;
  const g = portraitGrid(P[id] ? id : 'guerrier');
  const n = 32;
  const cv = document.createElement('canvas');
  cv.width = cv.height = (n + 2) * scale;
  const cx = cv.getContext('2d')!;
  const col = (c: string) => d.pal[c] ?? FACE[c] ?? '#ff00ff';
  const on = (x: number, y: number) => y >= 0 && y < n && x >= 0 && x < n && g[y][x] !== '.';
  const px = (x: number, y: number, c: string) => { cx.fillStyle = c; cx.fillRect(((flip ? n - 1 - x : x) + 1) * scale, (y + 1) * scale, scale, scale); };
  for (let y = -1; y <= n; y++) for (let x = -1; x <= n; x++) {
    if (!on(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => on(x + dx, y + dy))) px(x, y, OUTLINE);
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (on(x, y)) px(x, y, col(g[y][x]));
  return (cache[key] = cv.toDataURL());
}
