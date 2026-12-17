import Phaser from 'phaser';

// Pixel art généré : chaque sprite est une grille de caractères associés à une palette.
// Le contour sombre est ajouté automatiquement. Échelle d'affichage : 1 pixel d'art = 3 pixels écran.
export const PX = 3;
export const OUTLINE = '#140c1c';

type Pal = Record<string, string>;
interface Art { rows: string[]; pal: Pal }

const SKIN = '#e8b796';

export const ART: Record<string, Art> = {
  guerrier: {
    rows: [
      '.......rr.......',
      '......rhhr......',
      '.....hhhhhh.....',
      '.....hsssshd....',
      '.....svvvvsd....',
      '.....sssssdd....',
      '....gddddddg....',
      '..SSSsrrrrsd.m..',
      '.SSyySrrrrsdmm..',
      '.SyyySrRRrsmd...',
      '.SSySSrrrrsd....',
      '..SSS.dddddd....',
      '......ss..sd....',
      '......dd..dd....',
      '.....bbb..bbb...',
      '................',
    ],
    pal: { r: '#d1364a', h: '#c9d4e3', s: '#8fa3bf', d: '#56657d', v: '#1b2230', g: '#e3b546', S: '#3d5a9e', y: '#e3b546', R: '#8c1f33', m: '#e8eef7', b: '#4a3328' },
  },
  pretre: {
    rows: [
      '.............y..',
      '......wwww..yYy.',
      '.....wwwwww..y..',
      '.....wffffw..o..',
      '.....wfefew..o..',
      '.....wffffw..o..',
      '....gwwwwwwg.o..',
      '....wwwgwwwwfo..',
      '...wwwgggwwwwo..',
      '...wwwwgwwwww.o.',
      '...wwwwgwwwww.o.',
      '...wwwwgwwwwo...',
      '....wwwgwwww....',
      '....cccccccc....',
      '.....bb..bb.....',
      '................',
    ],
    pal: { w: '#eef0f5', c: '#b8bfd0', g: '#e9c25a', f: SKIN, e: '#2b2340', y: '#fff3a8', Y: '#ffffff', o: '#8a6240', b: '#6b5a4a' },
  },
  voleur: {
    rows: [
      '................',
      '......pppp......',
      '.....pppppp.....',
      '....ppkkkkpp....',
      '....pkeffekp....',
      '....pkmmmmkp....',
      '.....pmmmmp.....',
      '..x.lllllll.x...',
      '..x.llllcllll.x.',
      '..f.lllcllll..f.',
      '....lllllll.....',
      '....lbbbbbl.....',
      '.....ll..ll.....',
      '.....ll..ll.....',
      '....kkk..kkk....',
      '................',
    ],
    pal: { p: '#4b2a63', k: '#22162e', e: '#9cf2c4', f: SKIN, m: '#2f8f7a', l: '#3b2f45', c: '#7a5c94', b: '#6e4b2e', x: '#dfe6ee' },
  },
  mage: {
    rows: [
      '........aa......',
      '.......aaa......',
      '......aaaa......',
      '.....aaaaaa..c..',
      '....aaayyaaa.cc.',
      '...aaaaaaaaaacc.',
      '.....fffff...o..',
      '.....fefef...o..',
      '....uuuuuuu.fo..',
      '...uuuyuuuuu.o..',
      '...uuuyuuuuu.o..',
      '...uuuyuuuuu.o..',
      '...uuuyuuuuu.o..',
      '....UUUUUUUU....',
      '.....bb..bb.....',
      '................',
    ],
    pal: { a: '#24356e', y: '#9fd8ff', c: '#bff4ff', f: SKIN, e: '#2b2340', u: '#3e66c4', U: '#2a4790', o: '#7a5a3a', b: '#3a2c4a' },
  },
  chaman: {
    rows: [
      '.....bbbbbb.....',
      '....bBbBbbBb....',
      '....bbffffbb....',
      '.....fefefo.....',
      '.....ffffff.....',
      '.....ttttttt.s..',
      '...ttTtttTttts..',
      '..ttttTTTtttt.s.',
      '..ft.tttttt.tfs.',
      '..f..tttttt...s.',
      '.....ccccccc..s.',
      '.....tt..tt...s.',
      '.....tt..tt.....',
      '....kkk..kkk....',
    ],
    pal: { b: '#2f6f73', B: '#9be7e0', f: '#c99a74', e: '#2b2340', o: '#e3b546', t: '#3d7f8a', T: '#e3b546', c: '#6b4f35', k: '#2a1f18', s: '#8a6240' },
  },
  druide: {
    rows: [
      '..a........a....',
      '..aa......aa..l.',
      '...ahhhhhha..lLl',
      '....hhhhhh....w.',
      '....hffffh....w.',
      '....hfefef....w.',
      '....hffffh....w.',
      '...gggggggg...w.',
      '..ggGggggGgg..w.',
      '..fg.gGGGg.gf.w.',
      '..f..gggggg...w.',
      '.....bbbbbb...w.',
      '.....gg..gg.....',
      '....kkk..kkk....',
    ],
    pal: { a: '#c8b48a', h: '#4d6b24', f: SKIN, e: '#2b2340', g: '#6b7f2a', G: '#f59e0b', b: '#5b4632', k: '#2a1f18', w: '#7a5a3a', l: '#65a30d', L: '#bef264' },
  },
  paladin: {
    rows: [
      '.......yy.......',
      '......hhhh......',
      '.....hhhhhh.....',
      '.....hvvvvh.....',
      '.....hhhhhh.....',
      '....yhhhhhhy..M.',
      '...SSwwyywwh.MMM',
      '..SSSSwyywwh..w.',
      '..SSYSSwwwwh..w.',
      '..SYYYSwwwwhhhw.',
      '..SSYSSttttt....',
      '...SSS.tttt.....',
      '......hh..hh....',
      '......hh..hh....',
      '.....bbb..bbb...',
      '................',
    ],
    pal: { y: '#e3b546', h: '#e8eef7', v: '#1b2230', w: '#b8c4d6', S: '#c9932e', Y: '#fff3a8', M: '#9aa4b5', t: '#db5a9a', b: '#4a3328' },
  },
  totemSoin: {
    rows: [
      '...gggg...',
      '..gGggGg..',
      '..gwggwg..',
      '...gggg...',
      '..wwwwww..',
      '...bbbb...',
      '...bGGb...',
      '...bbbb...',
      '...bbbb...',
      '..kkkkkk..',
    ],
    pal: { g: '#3f9a5a', G: '#a7f3d0', w: '#e8e0c8', b: '#6b4f35', k: '#3a2a1e' },
  },
  totemEntrave: {
    rows: [
      '...cccc...',
      '..cCccCc..',
      '..cwccwc..',
      '...cccc...',
      '..wwwwww..',
      '...bbbb...',
      '...bCCb...',
      '...bbbb...',
      '...bbbb...',
      '..kkkkkk..',
    ],
    pal: { c: '#3b6fa8', C: '#bff4ff', w: '#e8e0c8', b: '#5a5560', k: '#3a2a1e' },
  },
  chasseur: {
    // elfe nocturne : oreilles longues, peau lavande, cheveux argentés, yeux pâles
    rows: [
      '................',
      '......hhhh....w.',
      '.....hhhhhh...Ww',
      '..f.hhffffhh.fWw',
      '...fhfeffefhf.Ww',
      '....hffffffh..Ww',
      '....hhmmmmhh..Ww',
      '..a.mlllllmm..w.',
      '.aaamllcllmmf.w.',
      '..a.mlllllm.....',
      '..f.mlllllm.....',
      '....bbbbbbb.....',
      '.....ll..ll.....',
      '.....ll..ll.....',
      '....kkk..kkk....',
      '................',
    ],
    pal: { h: '#dfe6f2', f: '#b49ad6', e: '#bff4ff', m: '#4f7a5a', l: '#2f4a3c', c: '#c9a46a', b: '#2a1f18', k: '#1e1a24', a: '#cfd6de', w: '#6b4a2f', W: '#e8e0c8' },
  },
  fauve: {
    rows: [
      '..dd............',
      '..ddd.......t...',
      '.dEddd.....tt...',
      'nddddddddddd....',
      '.dddddddddddd...',
      '..dDDDDDDDdd....',
      '...dd.dd..dd.dd.',
      '...dd.dd..dd.dd.',
      '...kk.kk..kk.kk.',
    ],
    pal: { d: '#8a6a4a', D: '#c9a77e', E: '#ffd23f', n: '#2a1f18', t: '#6b4f35', k: '#2a1f18' },
  },
  brute: {
    rows: [
      '................',
      '...h........h...',
      '...hh.MMMM.hh...',
      '....hMMMMMMh....',
      '.....MeMMeM.....',
      '.....MMMMMM.....',
      '...ssssssssss...',
      '..sssOssssOsss..',
      '..ssssOssOssss.x',
      '..ss.ssssss.ssxx',
      '..ff.ssssss.ffx.',
      '.....LLLLLL..x..',
      '.....LL..LL.....',
      '.....ss..ss.....',
      '....bbb..bbb....',
      '................',
    ],
    pal: { h: '#e6dcc4', M: '#d8cdb2', e: '#ff8a1f', s: '#8b8590', O: '#ff6a1f', f: '#6f6975', L: '#4a2e24', b: '#2f2226', x: '#b9c0c8' },
  },
  pyromancien: {
    rows: [
      '................',
      '......rrrr......',
      '.....rrrrrr.....',
      '....rrkkkkrr....',
      '....rkekkekr....',
      '....rkkkkkkr....',
      '.....rrrrrr.....',
      '...F.rrrrrr.F...',
      '..FyfrrgrrrfyF..',
      '...F.rrgrrr..F..',
      '....rrrgrrrr....',
      '....rrrgrrrr....',
      '....rrrrrrrr....',
      '....RRRRRRRR....',
      '.....bb..bb.....',
      '................',
    ],
    pal: { r: '#a3242f', R: '#6e1620', k: '#1d0f14', e: '#ffd23f', F: '#ff7b1c', y: '#ffe86b', f: '#c46b4f', g: '#e3a13a', b: '#2b1a1a' },
  },
  rodeur: {
    rows: [
      '................',
      '................',
      '......nnnn......',
      '.....nnnnnn.....',
      '....nnkkkknn....',
      '....nkEkkEkn....',
      '....nnkkkknn....',
      '...nnnnnnnnnn...',
      '..nnnnnnnnnnnx..',
      '..fnnnnnnnnnfx..',
      '...nnnnnnnnn....',
      '...nnNnnnNnn....',
      '....nnn..nnn....',
      '....kk....kk....',
      '...kkk....kkk...',
      '................',
    ],
    pal: { n: '#433356', N: '#66507e', k: '#1a1222', E: '#ff3b3b', f: '#8a7a96', x: '#cfd6de' },
  },
  acolyte: {
    rows: [
      '................',
      '......aaaa......',
      '.....aaaaaa.....',
      '.....affffa.....',
      '.....afefea.....',
      '.....aaffaa.....',
      '....aaaaaaaa....',
      '...aaaaOaaaaa...',
      '...aafOOOfaa.c..',
      '...aaaaOaaaa.c..',
      '...aaaaaaaaa.C..',
      '...aaaaaaaaa.EE.',
      '....aaaaaaaa.EE.',
      '....AAAAAAAA....',
      '.....bb..bb.....',
      '................',
    ],
    pal: { a: '#6f6a78', A: '#4b4754', f: '#c9a08a', e: '#ff7b1c', O: '#ff8a2a', c: '#9a9aa6', C: '#5a5560', E: '#ffb347', b: '#2b2530' },
  },
  gardienne: {
    rows: [
      '..........FF............',
      '........F.FF.F..........',
      '.........FFFF...........',
      '........cccccc..........',
      '.......cccccccc.........',
      '.......cEcccEcc.........',
      '.......cccccccc.........',
      '........cLLLc...........',
      '.....ppppppppppp........',
      '....ppLpppppppLpp.......',
      '...pppLLppppppLLpp..hh..',
      '...ppppLLppppLLppp.hhhh.',
      '...pp.ppLLLLLLpp.pphLhh.',
      '...pp.pppLLLLppp.pp.hh..',
      '...ff.pppppppppp.ff.oo..',
      '......pppppppppp...oo...',
      '......ppLppppLpp..oo....',
      '......pppp..pppp.oo.....',
      '......ppp....ppp........',
      '......pLp....pLp........',
      '.....pppp....pppp.......',
      '.....kkkk....kkkk.......',
      '........................',
      '........................',
    ],
    pal: { F: '#ffb02e', c: '#2a2330', E: '#ffe45c', L: '#ff6a1f', p: '#3a3040', f: '#4c4152', h: '#55485e', o: '#6e5a48', k: '#1a141f' },
  },
  geolier: {
    rows: [
      '........................',
      '.........hhhhh..........',
      '........hHHHHHh.........',
      '.......hHHHHHHHh........',
      '.......hHkkkkkHh........',
      '.......hHkEkEkHh........',
      '.......hhkkkkkhh........',
      '......mmhhhhhhhmm.......',
      '.....mmaaaaaaaaamm......',
      '....mmaAAaaaaaAAamm.....',
      '....maaAAaaaaaAAaam.cC..',
      '....aa.aaaammaaaa.aacC..',
      '....aa.aaammmmaaa.acC...',
      '....mm.aaaammaaaa.mC....',
      '....cc.aaaaaaaaaa..C....',
      '...cC..kkkkkkkkkk..c....',
      '...C...aaaa..aaaa..C....',
      '..cC...aaaa..aaaa.......',
      '..C....aaa....aaa.......',
      '.......aAa....aAa.......',
      '.......mmm....mmm.......',
      '......bbbb....bbbb......',
      '........................',
      '........................',
    ],
    pal: { h: '#5a1420', H: '#7d1c2c', k: '#1a1014', E: '#ffd23f', m: '#5a5560', a: '#8c2a2a', A: '#b8433a', c: '#9a9aa6', C: '#ff7b1c', b: '#2b1a1a' },
  },
  forgeronne: {
    rows: [
      '........................',
      '........................',
      '........................',
      '..........rrr...........',
      '.........rrrrr..........',
      '........rrsssrr.........',
      '........rsEsEsr.........',
      '........rsssssr.........',
      '.........sssss..........',
      '.......tttssstttt.......',
      '......ttllllllllttt.....',
      '.....sttlLLLLLLlttsMMM..',
      '.....s.tlLLLLLLlt.sMyM..',
      '.....s.tlllllllltssMMM..',
      '....ss.tlLLLLLLlt...m...',
      '.......tllllllllt...m...',
      '.......tllllllllt...m...',
      '.......ttt....ttt...m...',
      '.......ttt....ttt.......',
      '.......lll....lll.......',
      '.......bbb....bbb.......',
      '......bbbb....bbbb......',
      '........................',
      '........................',
    ],
    pal: { r: '#c4552b', s: '#c98a6a', E: '#ffd23f', t: '#3a3040', l: '#6b4630', L: '#8a5d3d', m: '#7d7f8c', M: '#ff8a2a', y: '#ffe86b', b: '#2b1a1a' },
  },
  avatar: {
    rows: [
      '.........F....F.........',
      '........FfF..FfF........',
      '.......FffF.FffF........',
      '.......FfRRRRRfF........',
      '......FfRkkkkkRfF.......',
      '......fRkEkkkEkRf.......',
      '......fRkkkyykkRf.......',
      '.....FfRRkkkkkRRfF......',
      '...FfRRKKKKKKKKKRRfF....',
      '..FfRKKKyKKKKKyKKKRfF...',
      '..fRKK.KKyyyyyKK.KKRf...',
      '..fRK..KKKyyyKKK..KRf...',
      '..FfK..KKKKyKKKK..KfF...',
      '...ff..KKKKKKKKK..ff....',
      '.......KKKKKKKKK........',
      '.......fKKKKKKKf........',
      '......ffKKK.KKKff.......',
      '......fKKK...KKKf.......',
      '.....FfKK.....KKfF......',
      '.....fRKK.....KKRf......',
      '....FfRRR.....RRRfF.....',
      '....ffffff...ffffff.....',
      '........................',
      '........................',
    ],
    pal: { F: '#ffb02e', f: '#ff6a1f', R: '#c4271b', k: '#2a1a1a', K: '#4a2a22', y: '#ffe86b', E: '#ffffff' },
  },
  soufflet: {
    rows: [
      '................',
      '................',
      '................',
      '..WWWWWWWW......',
      '..wllllllw......',
      '.wllllllllw.....',
      '.wlllkllllwmmM..',
      '.wllllllllwmmyM.',
      '.wlllkllllwmmM..',
      '.wllllllllw.....',
      '..wllllllw......',
      '..WWWWWWWW......',
      '....w....w......',
      '....w....w......',
      '...kkk..kkk.....',
      '................',
    ],
    pal: { w: '#6b4630', W: '#8a5d3d', l: '#4a3328', k: '#1a1014', m: '#7d7f8c', M: '#ff8a2a', y: '#ffe86b' },
  },
};

// Icônes d'intention (8×8).
export const ICONS: Record<string, Art> = {
  sword: { rows: ['......ww', '.....ww.', '....ww..', '.y.ww...', '..yw....', '..yy....', '.y..y...', '........'], pal: { w: '#e8eef7', y: '#e3b546' } },
  heavy: { rows: ['.rr..rr.', 'rrrrrrrr', 'rrwwwwrr', 'rrwrrwrr', '.rrwwrr.', '..rrrr..', '...rr...', '........'], pal: { r: '#ff3b3b', w: '#ffffff' } },
  fire: { rows: ['...o....', '..oo..o.', '..oyo.o.', '.oyyoo..', '.oyyyo..', '.oyyyo..', '..ooo...', '........'], pal: { o: '#ff7b1c', y: '#ffe86b' } },
  heal: { rows: ['........', '...gg...', '...gg...', '.gggggg.', '.gggggg.', '...gg...', '...gg...', '........'], pal: { g: '#5df08a' } },
  shield: { rows: ['.yyyyyy.', '.ywwwwy.', '.ywwwwy.', '.ywwwwy.', '..ywwy..', '..ywwy..', '...yy...', '........'], pal: { y: '#e3b546', w: '#fff3a8' } },
  eruption: { rows: ['r..rr..r', '.r.rr.r.', '..rrrr..', 'rrryyrrr', '..ryyr..', '.r.rr.r.', 'r..rr..r', '........'], pal: { r: '#ff3b3b', y: '#ffe86b' } },
};

function paint(art: Art, scale: number, outline = true): HTMLCanvasElement {
  const h = art.rows.length, w = Math.max(...art.rows.map(r => r.length));
  const o = outline ? 1 : 0;
  const cv = document.createElement('canvas');
  cv.width = (w + 2 * o) * scale;
  cv.height = (h + 2 * o) * scale;
  const ctx = cv.getContext('2d')!;
  const at = (x: number, y: number) => (y >= 0 && y < h && x >= 0 && x < w ? (art.rows[y][x] ?? '.') : '.');
  if (outline) {
    ctx.fillStyle = OUTLINE;
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
      if (at(x, y) !== '.') continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy) !== '.')) ctx.fillRect((x + o) * scale, (y + o) * scale, scale, scale);
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = at(x, y);
    if (c === '.') continue;
    ctx.fillStyle = art.pal[c] ?? '#ff00ff';
    ctx.fillRect((x + o) * scale, (y + o) * scale, scale, scale);
  }
  return cv;
}

/** Portraits (data URL) pour l'interface HTML. */
export const PORTRAITS: Record<string, string> = {};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function tileCanvas(draw: (ctx: CanvasRenderingContext2D, r: () => number) => void, seed: number, w = 16, h = 16): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = w * PX; cv.height = h * PX;
  const ctx = cv.getContext('2d')!;
  ctx.scale(PX, PX);
  draw(ctx, rng(seed));
  return cv;
}

function floor(ctx: CanvasRenderingContext2D, r: () => number, base: string, dark: string, light: string, crack?: string) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, 16, 16);
  // dalles
  ctx.fillStyle = dark;
  ctx.fillRect(0, 15, 16, 1); ctx.fillRect(15, 0, 1, 16);
  const split = 5 + Math.floor(r() * 6);
  ctx.fillRect(0, split, 16, 1);
  ctx.fillRect(Math.floor(r() * 12) + 2, 0, 1, split);
  ctx.fillRect(Math.floor(r() * 12) + 2, split, 1, 15 - split);
  ctx.fillStyle = light;
  for (let i = 0; i < 7; i++) ctx.fillRect(Math.floor(r() * 15), Math.floor(r() * 15), 1, 1);
  ctx.fillRect(0, 0, 15, 1);
  if (crack && r() < 0.3) {
    ctx.fillStyle = crack;
    let x = Math.floor(r() * 12) + 2, y = Math.floor(r() * 12) + 2;
    for (let i = 0; i < 6; i++) { ctx.fillRect(x, y, 1, 1); x += r() < 0.5 ? 1 : 0; y += r() < 0.6 ? 1 : -1; if (x > 14 || y > 14 || y < 1) break; }
  }
}

export function generateTextures(scene: Phaser.Scene) {
  const add = (key: string, cv: HTMLCanvasElement) => { if (!scene.textures.exists(key)) scene.textures.addCanvas(key, cv); };
  for (const [k, art] of Object.entries(ART)) {
    add(`unit-${k}`, paint(art, PX));
    PORTRAITS[k] = paint(art, 3).toDataURL();
  }
  for (const [k, art] of Object.entries(ICONS)) add(`icon-${k}`, paint(art, 2));

  for (let i = 0; i < 4; i++) {
    add(`floor-${i}`, tileCanvas((c, r) => floor(c, r, '#3a3442', '#2a2531', '#4a4354'), 11 + i * 7));
    add(`ash-${i}`, tileCanvas((c, r) => floor(c, r, '#2e2729', '#1f1a1c', '#40363a', '#ff6a1f'), 101 + i * 13));
  }
  add('pillar', tileCanvas(c => {
    c.fillStyle = '#1b1620'; c.fillRect(2, 20, 12, 4);
    c.fillStyle = '#5b5368'; c.fillRect(3, 4, 10, 17);
    c.fillStyle = '#6f6680'; c.fillRect(3, 4, 3, 17);
    c.fillStyle = '#433c4e'; c.fillRect(11, 4, 2, 17);
    c.fillStyle = '#2c2634'; for (let y = 8; y < 20; y += 4) c.fillRect(3, y, 10, 1);
    c.fillStyle = '#857b96'; c.fillRect(1, 1, 14, 4);
    c.fillStyle = '#a69bb8'; c.fillRect(1, 1, 14, 1);
    c.fillStyle = '#4c4458'; c.fillRect(1, 4, 14, 1);
    c.fillStyle = '#4c4458'; c.fillRect(2, 20, 12, 2);
  }, 1, 16, 24));
  add('brazier', tileCanvas(c => {
    c.fillStyle = '#1b1620'; c.fillRect(3, 14, 10, 2);
    c.fillStyle = '#3c3440'; c.fillRect(5, 9, 1, 6); c.fillRect(10, 9, 1, 6); c.fillRect(7, 10, 2, 5);
    c.fillStyle = '#5d5462'; c.fillRect(2, 6, 12, 4);
    c.fillStyle = '#7a6f80'; c.fillRect(2, 6, 12, 1);
    c.fillStyle = '#ff6a1f'; c.fillRect(4, 5, 8, 1);
    c.fillStyle = '#ffd23f'; c.fillRect(6, 4, 4, 1);
  }, 1));
  add('wall', tileCanvas((c, r) => {
    c.fillStyle = '#211b28'; c.fillRect(0, 0, 16, 24);
    for (let y = 0; y < 24; y += 6) {
      const off = (y / 6) % 2 ? 4 : 0;
      for (let x = -off; x < 16; x += 8) {
        c.fillStyle = r() < 0.5 ? '#2f2838' : '#342c3e';
        c.fillRect(x + 1, y + 1, 7, 5);
        c.fillStyle = '#3d3548'; c.fillRect(x + 1, y + 1, 7, 1);
      }
    }
    c.fillStyle = '#120e16'; c.fillRect(0, 22, 16, 2);
  }, 5, 16, 24));
  // particules et halos
  add('px', tileCanvas(c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 1, 1); }, 1, 1, 1));
  add('px2', tileCanvas(c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 2, 2); }, 1, 2, 2));
  add('shard', tileCanvas(c => { c.fillStyle = '#fff'; c.fillRect(1, 0, 1, 3); c.fillRect(0, 1, 3, 1); }, 1, 3, 3));
  const glow = document.createElement('canvas');
  glow.width = glow.height = 128;
  const g = glow.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  add('glow', glow);
}
