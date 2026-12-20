// Fabric, piping, bottoms and printed ink sampled by eye from each cutout.
// Keep the game data intact for the other rendering styles.

/**
 * Strips online seat prefixes (`seat_0_hana` -> `hana`) so visual registries,
 * uniforms, SVG hair caches, and character-specific rigs resolve cleanly in online & mirror matches.
 */
export function resolveBaseCharacterId(id: string | undefined | null): string {
  const raw = id ?? '';
  const m = /^seat_\d+_(.+)$/.exec(raw);
  return m ? m[1] : raw;
}

export const cutoutUniforms: Partial<Record<string, readonly [string, string, string, string]>> = {
  haru: ['#f2f6eb','#396f62','#274e43','#234a3d'],
  mei: ['#edf5e6','#50885a','#254437','#234536'],
  toma: ['#e9f2dc','#356b4f','#244d3f','#244d3f'],
  aoi: ['#fff1df','#32775b','#303552','#323657'],
  nana: ['#ffebd9','#da9732','#333255','#382f54'],
  kuroe: ['#fff0e1','#55467b','#393655','#333055'],
  celeste: ['#332343','#b271de','#291d3c','#f3deff'],
  valkyrie: ['#29214c','#5861eb','#231d44','#eee4ff'],
  hana: ['#fff1e4','#d85545','#393750','#2f344e'],
  mio: ['#fff1dd','#4b6596','#314574','#354374'],
  rin: ['#fbeadd','#463457','#302740','#352a45'],
  fuyumi: ['#f0f2ff','#536991','#2b3554','#333e62'],
  shiori: ['#f6f5ff','#7697d9','#31416b','#33395a'],
  tsubaki: ['#f0edff','#8575c1','#40436b','#393957'],
  hinata: ['#ffedda','#ee853b','#642e30','#743335'],
  kaede: ['#ffefe7','#da4b30','#5d2930','#752d2b'],
  renka: ['#ffead9','#c94433','#622529','#70272b'],
  kairi: ['#daf5f7','#3d9fa3','#173d4b','#164452'],
  reika: ['#d5f2f5','#336e7d','#1d4350','#234552'],
  sena: ['#ddf6ff','#4d98b1','#203e54','#254658'],
  kaya: ['#29283e','#873544','#612335','#ffeedb'],
  sora: ['#2d293c','#892e40','#62202d','#fff1da'],
  yuki: ['#242537','#793040','#682633','#ffe6c6'],
  nishikawa: ['#242126','#e8a337','#231f24','#fff2db'],
  nc_nhan: ['#1a171e','#d01925','#1c181f','#ff3033'],
  cn_nghiem: ['#28232c','#e9dbe5','#211e26','#eee6ed'],
};


