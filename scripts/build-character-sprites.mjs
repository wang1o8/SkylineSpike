// Run with node --import tsx scripts/build-character-sprites.mjs
// Original layered vector artwork. All head layers use the chin as their origin.
import { mkdirSync, writeFileSync } from 'node:fs';
import { ALL_CHARACTERS } from '../src/game/characters.ts';
import { resolveCharacterAppearance } from '../src/data/characters.ts';
import { CHARACTER_CUTOUT_MAP } from '../src/game/characterAssets.ts';
const looks = {
  // hair, trim, jersey ink, silhouette, detail, fringe
  hana: 'd5634b ef7349 26345a bob band sweep',
  mio: '405d9a 4d83cc 203563 pony glasses parted',
  rin: '443258 674390 2b2150 long pin straight',
  sora: '923047 c2424f f8edda twin bow sweep',
  yuki: '455b7a 92263b fff2df braid star parted',
  kaya: '272943 b63048 eadbc6 bun visor sweep',
  aoi: '207166 228374 152d53 pony visor parted',
  nana: 'e19940 e7a122 273866 bob bow sweep',
  kuroe: '342e65 59438f 27244b high tie straight',
  mei: '609237 378963 214d36 crop none short',
  haru: 'd58a64 438563 2d5844 bob pin parted',
  toma: '27453f 2d674f 274937 crop none short',
  kairi: '127884 40b3c0 145670 crop visor short',
  sena: 'd87189 279fb3 125474 buns bow sweep',
  reika: '435777 2d8d99 1f495b pony none parted',
  shiori: '8ca9df 526dbc 25395e wave bow sweep',
  tsubaki: '735790 8970bb 342953 braid none straight',
  fuyumi: 'bdcce7 4b70ab 28406a long star parted',
  kaede: 'c24d30 ed642e 712331 curl none sweep',
  hinata: 'e07d28 f37935 7e2931 buns bow parted',
  renka: '932939 c53b30 771d29 crop none short',
  akira: '42255d f15283 f2d9ff long none sweep',
  celeste: 'e9ae47 b16def f7e6ff wave star parted',
  valkyrie: '3f3787 6062ff f3d8ff high bow straight',
  nishikawa: 'e49725 f6ad24 f6ead5 crop none short',
  nc_nhan: '30232c d1233c ef2739 crop mask short',
  cn_nghiem: '2e2538 b55073 ede2eb buns mask parted',
};
const path = (d, fill, stroke = 'none', w = 0.42) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const g = (transform, art) => `<g transform="${transform}">${art}</g>`;
const at = (x, y, art) => g(`translate(${x} ${y})`, art);
const oval = (x, y, rx, ry, c) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
const grad = (id, a, b, c) =>
  `<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".52" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
const tint = (c, k) =>
  '#' +
  c
    .slice(1)
    .match(/../g)
    .map((v) =>
      Math.round(parseInt(v, 16) * (1 - Math.abs(k)) + Math.max(k, 0) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const ink = '#311f32',
  white = '#fffafa';
for (const d of ALL_CHARACTERS) {
  const a = resolveCharacterAppearance(d);
  const [base, edge, num, shape, extra, bangs] = looks[d.id].split(' ');
  const hair = '#' + base,
    trim = '#' + edge,
    shadow = tint(hair, -0.45),
    line = tint(hair, -0.65),
    shine = tint(hair, 0.46);
  const lock = (s) => path(s, 'url(#hair)', line, 0.54);
  const glint = (s) => path(s, shine);
  const defs =
    grad('hair', tint(hair, 0.16), hair, shadow) +
    grad('skin', '#e18c73', a.palette.skin, '#ffede3') +
    grad('iris', ink, a.palette.eye, tint(a.palette.eye, 0.55));
  const bun =
    lock('M-5 0C-7-5 2-8 5-3Q7 2 2 5Q-4 6-5 0Z') +
    glint('M-4-2Q-1-6 3-4Q0-4-4-2') +
    path('M-4 2Q2 4 4-2Q4 5-4 2', shadow);
  const tail =
    lock(
      'M0 0C-9-8-16 0-17 9C-18 17-20 20-25 22Q-21 22-18 19Q-20 26-26 30Q-18 29-15 24L-17 29Q-10 25-10 17Q-9 21-11 24C-4 17-11 7 0 3Z',
    ) +
    path('M-1 0C-14-3-10 19-21 26C-12 22-15 0-1 0', shadow) +
    glint('M-15 6Q-12-3-4-2Q-11-1-12 5L-13 4Z M-16 9L-14 7Q-15 13-18 17Z');
  const wave =
    lock(
      'M0 0C-16-6-6 9-16 13C-27 17-11 24-24 29Q-17 29-17 24C-13 31-21 35-25 33Q-16 39-12 27C-9 18-22 22-10 15C0 10-8 4 0 3Z',
    ) + glint('M-11 6Q-13 11-17 13Q-14 13-13 12L-14 14Q-10 11-11 6 M-19 17Q-19 21-16 22L-17 18Z');
  const nape =
    shape === 'crop'
      ? lock('M-9-12Q-6-20 0-20Q9-20 8-8L5-4L-5-3L-8-1L-7-4L-10-3L-9-7L-11-6Z')
      : lock(
          'M-9-10Q-11-21 0-21Q11-20 9-8Q9-3 12 0L8-1Q9 1 10 2Q4 1 1-3L-5 1L-5-1L-9 2L-8-2L-12 0Q-9-4-9-10',
        );
  let back = nape;
  if (shape === 'bob')
    back =
      lock(
        'M-9-12Q-12-20 0-21Q9-21 10-11C10-5 14-5 11-2L9-1L10 1Q7 2 5-1L-4 2L-4 0Q-12 4-12-2L-9 0Q-17-4-12-10Q-12-6-11-6Z',
      ) +
      glint('M-12-7Q-11-1-7 0L-10-1Z M-9-8Q-9-4-7-3L-9-4Z') +
      path('M-9-14Q-16-13-14-6Q-17-13-9-14M-9-12Q-13-11-12-4Q-14-12-9-12', hair);
  if (shape === 'long' || shape === 'wave')
    back =
      lock(
        'M-9-15C-9-3-11 18-21 30Q-16 29-13 25L-16 32L-8 27L-10 33Q-1 29 1 20L2 26Q9 19 7 9L10 16L8-14Z',
      ) +
      path('M-8-5Q-9 15-16 26Q-9 20-8-5M-3 1Q-4 24-9 30Q0 22-3 1', hair) +
      nape;
  if (shape === 'wave' || shape === 'curl' || shape === 'twin') {
    const k = shape === 'curl' ? 0.6 : 1;
    back =
      g(`translate(5 -13) scale(-.61 ${k * 0.8})`, wave) +
      g(`translate(-4 -15) scale(1 ${k})`, wave) +
      back;
  }
  if (shape === 'braid')
    for (let i = 0; i < 9; i++)
      back += g(
        `translate(${-7 - i * 0.82} ${-6 + i * 4}) rotate(${i % 2 ? 28 : -24}) scale(${0.7 - i * 0.035})`,
        bun,
      );
  if (shape === 'pony' || shape === 'high') back = at(-4, -17, tail) + back;
  if (['buns', 'bun', 'high'].includes(shape)) back = at(-7, -18, bun) + back;
  if (shape === 'buns') back = at(7, -18, bun) + back;
  const face =
    path(
      'M-6-8Q-10-12-8-6Q-7-4-5-4Q-2-1 2.8 0Q8-2 8.2-8L7-15Q1-21-7-15Z',
      'url(#skin)',
      '#743d40',
      0.54,
    ) +
    path(
      'M-7-8Q-6-5-5-6Q-3-2 3 0Q-2-1-5-4Q-8-4-7-8M-6-10L-2-7L-3-10L2-8L1-11L7-8L6-14L-6-14',
      '#e99b85',
    ) +
    path('M3-6L3.7-5.4L3-5.2', '#ab5e50') +
    oval(-2, -5, 1.5, 0.45, '#f6ac98') +
    oval(6, -5, 0.9, 0.4, '#f6ac98');
  const eye = (flip) =>
    g(
      flip ? 'translate(5.7 -7.6) scale(-.73 1)' : 'translate(-1.3 -7.6)',
      path('M-2.5-1Q0-2 2.1-.25Q1 2-1.5 1.45Z', white) +
        oval(0.36, 0.12, 1.28, 1.52, 'url(#iris)') +
        oval(0.4, -0.12, 0.59, 0.98, ink) +
        oval(-0.1, -0.54, 0.48, 0.41, white) +
        oval(1, 0.86, 0.24, 0.2, white) +
        path(
          'M-3.6-1.8L-2.6-1.5L-3.1-2.1Q-.2-1.85 2.25-.05Q.2-1.14-2-.66L-2.05.45Z M-2.5-3.5Q-1-3.7 2-2L1.5-2Q-1-3-2.5-3.5',
          ink,
        ),
    );
  const [scale, slant] = {
    cool_almond: [0.8, 5],
    sharp_cat: [0.88, 10],
    gentle_droop: [0.96, -6],
    sparkle_wide: [1.14, -2],
    bright_round: [1.04, 1],
  }[a.eyes.shape] ?? [1, 0];
  const eyes = g(
    'translate(0 -7.6) scale(1 ' + scale + ') translate(0 7.6)',
    g('rotate(' + slant + ' -1.3 -7.6)', eye(false)) + g('rotate(' + -slant + ' 5.7 -7.6)', eye(true)),
  );
  const fringe = {
    straight: 'M-8-5L-10-12Q-9-21 0-21Q11-20 9-9L7-13L7-10L3-10L2-14L2-10L-2-10L-2-12L-4-10L-5-13Z',
    short:
      'M-8-6L-10-11L-12-10L-9-15L-12-16L-6-17L-8-21L-3-19L0-23L2-20L7-22L6-19L10-19L8-16L11-12L8-13L8-9L5-13L5-10L1-13L2-9L-2-13L-5-9L-5-12Z',
    sweep:
      'M-8-4Q-15-18-2-21Q10-23 11-8Q7-10 5-14L7-9Q3-10 1-15Q1-11 3-8Q-1-10-3-14L-3-10L-5-12Q-5-7-8-4Z',
    parted: 'M-8-3C-14-11-9-22 0-20Q9-22 11-7Q7-8 3-15Q4-11 6-10Q3-10 1-14Q-1-10-4-9L-3-12Q-7-8-8-3Z',
  }[bangs];
  const temple =
    bangs === 'short'
      ? ''
      : lock('M-9-13Q-5-9-6-3L-5-5Q-4-4-4-2Q-3-9-6-13Z') + glint('M-7-11L-6-7L-5-8Z');
  const front =
    temple +
    lock(fringe) +
    path('M-8-10Q-9-17-3-19Q-7-17-8-10M-4-13Q-4-19 1-20Q-3-18-4-13M3-19Q8-16 9-11Q8-18 3-19', shadow) +
    glint('M-8-14Q-6-18-2-18L-4-16L-3-16L-5-14L-5-15Z M-2-15L0-17L1-15Z M3-17L7-15L6-14L5-15L5-14Z') +
    path('M-3-19Q-8-24-10-18Q-9-23-3-19M1-20Q5-25 9-21Q5-24 1-20', hair);
  let acc = '';
  if (extra === 'band' || extra === 'visor')
    acc =
      path('M-9.6-14Q-1-19 9-15L9.7-12.6Q1-16-9.7-11.4Z', extra === 'band' ? white : trim, ink) +
      path('M-9-13L-5-14L-9-11.8Z', '#85829f');
  if (extra === 'visor') acc += path('M-1-14Q15-15 14-11L8-12Z', trim, line);
  if (extra === 'glasses')
    acc = path('M-7-9L1-9L1-6Q-3-4-4-7L-4-9M1-8L4-8M4-9H8V-7Q7-5 4-6Z', 'none', ink, 0.58);
  if (extra === 'star')
    acc = path('M-7-17L-6-15L-3-15L-5-13L-4-11L-7-12L-9-11L-8-14L-10-15L-8-15Z', '#ffe69a', ink);
  if (extra === 'pin') acc = path('M-9-13L-5-15L-4-14L-8-12Z', '#ffda80', ink);
  if (extra === 'bow' || extra === 'tie')
    acc =
      path(
        'M-8-17L-14-21L-13-14L-9-16L-11-10L-7-15L-4-14L-4-20Z',
        shape === 'twin' || shape === 'high' ? '#ffca57' : trim,
        line,
      ) + oval(-8, -17, 1.25, 1.25, white);
  if (d.id === 'cn_nghiem')
    acc =
      path('M-10-15L-11-23L-4-19L5-20L10-23L9-14Q1-22-10-15', line) +
      path('M-9-18L-10-21L-6-19M6-19L9-21L8-18', '#fd96c2');
  if (extra === 'mask')
    acc += path('M-6-6L4-7L8-6L7-2L3 .4L-4-2Z', '#eeeefa', ink) + path('M-5-5L4-4L7-5L4-3Z', '#b3b8d2');
  // Keep the centre clear for the live jersey number.
  const panel = ['hana','mio','rin','shiori','tsubaki','fuyumi'].includes(d.id)
    ? 'M-9 16L-1 22L8 17L-1 25Z M-9 21L-1 26L5 23L-1 28Z'
    : ['sora','yuki','kaya','kaede','hinata','renka'].includes(d.id)
    ? 'M-8 11Q-5 24 8 18Q-1 24-8 22Z M-8 24L4 22L-8 28Z'
    : ['aoi','nana','kuroe','akira','celeste','valkyrie'].includes(d.id)
    ? 'M-8 5L-4 11L-6 21L-2 29H-9Z M9 5L6 12L7 22L4 29H9Z'
    : 'M-8 24L3 18L0 22L8 19L-5 28L-2 23L-8 27Z';
  const shirt =
    path('M-11 0H-4L-9 8L-6 15Z M11 0H4L9 8L6 15Z', trim) +
    path('M-9 7L-4 1M9 7L4 1','none','#ffffff',.55) +
    path(panel,trim,'#ffffff',.28) +
    path('M-6 27Q0 25 7 27V29H-6Z','#10173355') +
    path('M-6 27Q0 25 7 27','none',trim,.72) +
    path('M-5.8 4.6L-3 4.6L-3.3 6.4L-4.4 7.3L-5.5 6.4Z',trim,'#ffffff',.34) +
    path('M-5.2 5.5L-4.4 6.3L-3.6 5.5','none','#ffffff',.4);
  // The match layer has a clean cheek plane, an ear and a single cast shadow.
  const courtFace =
    path('M-7-12 Q-5-21 5-17 L8-12 Q9-6 7-3 L4 .4 Q0 0-5-4 L-7-5 Q-10-7-8-10 L-6-9Z',
      a.palette.skin, '#583e43', .72) +
    path('M-7-11 L-6-6 Q-3-2 4 .4 L-2-5 L-3-10 L1-8 L0-11 L5-9 L4-12 L8-10 L7-15 L-5-16Z',
      '#ac494a58') +
    path('M-8-9 Q-9-6-6-5 L-6-8Z','#efaf90');
  const atlas = `<svg xmlns="http://www.w3.org/2000/svg" width="1152" height="384" viewBox="0 0 192 64" stroke-linejoin="round"><defs>${defs}</defs>${at(32, 24, back)}${at(80, 24, face)}${at(112, 24, eyes)}${at(144, 24, front)}${at(176, 24, acc)}${at(80, 33, shirt)}${at(112, 56, path('M-4-8Q-1-6 1-8Q0-5-4-8M4-8Q6-6 8-8Q6-5 4-8', ink))}${at(144, 56, courtFace)}</svg>`;
  const dir = 'public/assets/characters/' + d.id;
  mkdirSync(dir, { recursive: true });
  writeFileSync(dir + '/layers.svg', atlas + '\n');
}
mkdirSync('qa-characters', { recursive: true });
writeFileSync(
  'qa-characters/roster.md',
  '# Đối chiếu nhân vật\n\n| Mã | Ảnh chuẩn | Tóc, viền áo, màu số, dáng tóc, phụ kiện, mái | Số áo |\n|---|---|---|---|\n' +
    ALL_CHARACTERS.map(
      (d) =>
        '| ' +
        d.id +
        ' | [PNG](../public' +
        CHARACTER_CUTOUT_MAP[d.id] +
        ') | ' +
        looks[d.id] +
        ' | ' +
        resolveCharacterAppearance(d).number +
        ' |',
    ).join('\n') +
    '\n',
);
writeFileSync(
  'src/game/spritePalette.ts',
  '// Generated by scripts/build-character-sprites.mjs\nexport const spritePalette: Record<string, readonly [string,string]> = ' +
    JSON.stringify(
      Object.fromEntries(
        Object.entries(looks).map(([key, v]) => [
          key,
          v
            .split(' ')
            .slice(1, 3)
            .map((c) => '#' + c),
        ]),
      ),
      null,
      2,
    ) +
    ';\n',
);
