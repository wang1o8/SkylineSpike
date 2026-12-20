import { HINATA_KIT } from './akatsuki/hinata.ts';
import { KAEDE_KIT } from './akatsuki/kaede.ts';
import { RENKA_KIT } from './akatsuki/renka.ts';
import { HARU_KIT } from './aoba/haru.ts';
import { MEI_KIT } from './aoba/mei.ts';
import { TOMA_KIT } from './aoba/toma.ts';
import { HANA_KIT } from './hinatazaka/hana.ts';
import { MIO_KIT } from './hinatazaka/mio.ts';
import { RIN_KIT } from './hinatazaka/rin.ts';
import { AKIRA_KIT } from './hoshizora/akira.ts';
import { CELESTE_KIT } from './hoshizora/celeste.ts';
import { VALKYRIE_KIT } from './hoshizora/valkyrie.ts';
import { KAIRI_KIT } from './kaze/kairi.ts';
import { REIKA_KIT } from './kaze/reika.ts';
import { SENA_KIT } from './kaze/sena.ts';
import { KAYA_KIT } from './kurogane/kaya.ts';
import { SORA_KIT } from './kurogane/sora.ts';
import { YUKI_KIT } from './kurogane/yuki.ts';
import { AOI_KIT } from './midori/aoi.ts';
import { KUROE_KIT } from './midori/kuroe.ts';
import { NANA_KIT } from './midori/nana.ts';
import { NISHIKAWA_KIT } from './nishikawa.ts';
import { FUYUMI_KIT } from './shirayuki/fuyumi.ts';
import { SHIORI_KIT } from './shirayuki/shiori.ts';
import { TSUBAKI_KIT } from './shirayuki/tsubaki.ts';
import { CN_NGHIEM_KIT } from './special/cnNghiem.ts';
import { NC_NHAN_KIT } from './special/ncNhan.ts';
import type { CharacterKitConfig } from './types';

// Central registry for all 27 playable per-character kits (Characteristics, Condition profiles,
// Breakthrough steps, and AI hints). Both offline VolleyballEngine and online AuthoritativeVolleyballSim
// resolve identical Characteristic kits from this single source of truth.

export const CHARACTER_KIT_BY_ID: Record<string, CharacterKitConfig> = {
  // 1. Hinatazaka High
  [HANA_KIT.characterId]: HANA_KIT,
  [MIO_KIT.characterId]: MIO_KIT,
  [RIN_KIT.characterId]: RIN_KIT,
  // 2. Kurogane Academy
  [SORA_KIT.characterId]: SORA_KIT,
  [YUKI_KIT.characterId]: YUKI_KIT,
  [KAYA_KIT.characterId]: KAYA_KIT,
  // 3. Midori Wind Club
  [AOI_KIT.characterId]: AOI_KIT,
  [NANA_KIT.characterId]: NANA_KIT,
  [KUROE_KIT.characterId]: KUROE_KIT,
  // 4. Aoba High
  [MEI_KIT.characterId]: MEI_KIT,
  [HARU_KIT.characterId]: HARU_KIT,
  [TOMA_KIT.characterId]: TOMA_KIT,
  // 5. Kaze Sports Academy
  [KAIRI_KIT.characterId]: KAIRI_KIT,
  [SENA_KIT.characterId]: SENA_KIT,
  [REIKA_KIT.characterId]: REIKA_KIT,
  // 6. Shirayuki Girls
  [SHIORI_KIT.characterId]: SHIORI_KIT,
  [TSUBAKI_KIT.characterId]: TSUBAKI_KIT,
  [FUYUMI_KIT.characterId]: FUYUMI_KIT,
  // 7. Akatsuki Fire
  [KAEDE_KIT.characterId]: KAEDE_KIT,
  [HINATA_KIT.characterId]: HINATA_KIT,
  [RENKA_KIT.characterId]: RENKA_KIT,
  // 8. Hoshizora National
  [AKIRA_KIT.characterId]: AKIRA_KIT,
  [CELESTE_KIT.characterId]: CELESTE_KIT,
  [VALKYRIE_KIT.characterId]: VALKYRIE_KIT,
  // 9. Raiden Thunder Ace
  [NISHIKAWA_KIT.characterId]: NISHIKAWA_KIT,
  // 10. Multiverse Paradox SS Duo (#36 & #67)
  [NC_NHAN_KIT.characterId]: NC_NHAN_KIT,
  [CN_NGHIEM_KIT.characterId]: CN_NGHIEM_KIT,
};

/**
 * Strips multiplayer seat prefixes (e.g. `seat_0_nishikawa` -> `nishikawa`)
 * so both offline and server-authoritative simulations resolve the exact same kit.
 */
export function normalizeCharacterKitId(characterId: string): string {
  return characterId.replace(/^seat_\d+_/, '');
}

export function registerCharacterKit(kit: CharacterKitConfig): void {
  CHARACTER_KIT_BY_ID[kit.characterId] = kit;
}

export function getCharacterKitById(characterId: string): CharacterKitConfig | null {
  const normalized = normalizeCharacterKitId(characterId);
  return CHARACTER_KIT_BY_ID[normalized] ?? null;
}

export function listRegisteredCharacterKits(): CharacterKitConfig[] {
  return Object.values(CHARACTER_KIT_BY_ID);
}
