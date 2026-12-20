export type UniformSetKey = 'set0' | 'set1' | 'set6';

export type HairFrontArchetypeKey =
  | 'hair_f_swept'
  | 'hair_f_straight'
  | 'hair_f_parted'
  | 'hair_f_spiky'
  | 'hair_f_curtain'
  | 'hair_f_short'
  | 'hair_f_fluffy'
  | 'hair_f_long_side';

export type HairBackArchetypeKey =
  | 'hair_b_ponytail'
  | 'hair_b_twintails'
  | 'hair_b_long'
  | 'hair_b_bob'
  | 'hair_b_high_bun'
  | 'hair_b_braid'
  | 'hair_b_short';

export interface PuppetCharacterSpec {
  uniformSet: UniformSetKey;
  hairFront: HairFrontArchetypeKey;
  hairBack: HairBackArchetypeKey;
  headScale: number;
  hairScale: number;
}

const DEFAULT_SPEC: PuppetCharacterSpec = {
  uniformSet: 'set0',
  hairFront: 'hair_f_swept',
  hairBack: 'hair_b_ponytail',
  headScale: 1,
  hairScale: 1,
};

export const PUPPET_CHARACTER_REGISTRY: Readonly<Record<string, PuppetCharacterSpec>> = {
  // Hinatazaka (classic polo stripe - set0)
  kaede: { uniformSet: 'set0', hairFront: 'hair_f_swept', hairBack: 'hair_b_bob', headScale: 1, hairScale: 1.02 },
  hinata: { uniformSet: 'set0', hairFront: 'hair_f_fluffy', hairBack: 'hair_b_high_bun', headScale: 1, hairScale: 1.04 },
  renka: { uniformSet: 'set0', hairFront: 'hair_f_short', hairBack: 'hair_b_short', headScale: 1, hairScale: 1.0 },

  // Aoba (clean two-tone polo - set1)
  mei: { uniformSet: 'set1', hairFront: 'hair_f_short', hairBack: 'hair_b_short', headScale: 0.98, hairScale: 1.0 },
  haru: { uniformSet: 'set1', hairFront: 'hair_f_straight', hairBack: 'hair_b_bob', headScale: 1, hairScale: 1.02 },
  toma: { uniformSet: 'set1', hairFront: 'hair_f_parted', hairBack: 'hair_b_bob', headScale: 1, hairScale: 1.02 },

  // Kaze (classic polo stripe - set0)
  hana: { uniformSet: 'set0', hairFront: 'hair_f_fluffy', hairBack: 'hair_b_bob', headScale: 0.98, hairScale: 1.02 },
  mio: { uniformSet: 'set0', hairFront: 'hair_f_swept', hairBack: 'hair_b_ponytail', headScale: 1, hairScale: 1.04 },
  rin: { uniformSet: 'set0', hairFront: 'hair_f_straight', hairBack: 'hair_b_long', headScale: 1, hairScale: 1.05 },

  // Akatsuki / Hoshizora Elite (athletic crew panel - set6)
  akira: { uniformSet: 'set6', hairFront: 'hair_f_curtain', hairBack: 'hair_b_long', headScale: 1.02, hairScale: 1.05 },
  celeste: { uniformSet: 'set6', hairFront: 'hair_f_long_side', hairBack: 'hair_b_long', headScale: 1, hairScale: 1.05 },
  valkyrie: { uniformSet: 'set6', hairFront: 'hair_f_spiky', hairBack: 'hair_b_ponytail', headScale: 1.02, hairScale: 1.05 },

  // Hoshizora / Kaze athletic (set1)
  kairi: { uniformSet: 'set1', hairFront: 'hair_f_short', hairBack: 'hair_b_short', headScale: 1, hairScale: 1.0 },
  sena: { uniformSet: 'set1', hairFront: 'hair_f_fluffy', hairBack: 'hair_b_high_bun', headScale: 1, hairScale: 1.04 },
  reika: { uniformSet: 'set1', hairFront: 'hair_f_swept', hairBack: 'hair_b_ponytail', headScale: 1, hairScale: 1.04 },

  // Kurogane (athletic panel - set6)
  sora: { uniformSet: 'set6', hairFront: 'hair_f_straight', hairBack: 'hair_b_twintails', headScale: 0.98, hairScale: 1.05 },
  yuki: { uniformSet: 'set6', hairFront: 'hair_f_curtain', hairBack: 'hair_b_braid', headScale: 1, hairScale: 1.04 },
  kaya: { uniformSet: 'set6', hairFront: 'hair_f_parted', hairBack: 'hair_b_high_bun', headScale: 1, hairScale: 1.04 },

  // Midori (two-tone polo - set1)
  aoi: { uniformSet: 'set1', hairFront: 'hair_f_swept', hairBack: 'hair_b_ponytail', headScale: 1, hairScale: 1.04 },
  nana: { uniformSet: 'set1', hairFront: 'hair_f_fluffy', hairBack: 'hair_b_bob', headScale: 0.98, hairScale: 1.02 },
  kuroe: { uniformSet: 'set1', hairFront: 'hair_f_parted', hairBack: 'hair_b_ponytail', headScale: 1, hairScale: 1.04 },

  // Shirayuki (classic polo stripe - set0)
  shiori: { uniformSet: 'set0', hairFront: 'hair_f_straight', hairBack: 'hair_b_long', headScale: 1, hairScale: 1.05 },
  tsubaki: { uniformSet: 'set0', hairFront: 'hair_f_curtain', hairBack: 'hair_b_braid', headScale: 1, hairScale: 1.04 },
  fuyumi: { uniformSet: 'set0', hairFront: 'hair_f_parted', hairBack: 'hair_b_long', headScale: 1, hairScale: 1.05 },

  // Special
  nishikawa: { uniformSet: 'set0', hairFront: 'hair_f_spiky', hairBack: 'hair_b_short', headScale: 1.04, hairScale: 1.06 },
  nc_nhan: { uniformSet: 'set6', hairFront: 'hair_f_spiky', hairBack: 'hair_b_short', headScale: 1.02, hairScale: 1.04 },
  cn_nghiem: { uniformSet: 'set1', hairFront: 'hair_f_short', hairBack: 'hair_b_short', headScale: 1.02, hairScale: 1.04 },
};

export function resolvePuppetCharacterSpec(characterId: string): PuppetCharacterSpec {
  return PUPPET_CHARACTER_REGISTRY[characterId] ?? DEFAULT_SPEC;
}
