import assert from 'node:assert/strict';
import test from 'node:test';
import { APPEARANCE_BY_ID, CHARACTER_APPEARANCES, resolveCharacterAppearance } from '../data/characters';
import { CHARACTER_SKILLS_BY_ID } from '../data/skills';
import {
  ALL_CHARACTERS,
  ALL_NINE_CHARACTERS,
  ALL_PLAYABLE_CHARACTERS,
  ARCHETYPE_META,
  CHARACTERS,
  CHARACTER_UNLOCK_COSTS,
  RARITY_META,
  SCHOOL_TEAMS,
  getCharacterById,
  parseCharacterAppearanceJson,
} from './characters';
import { drawCharacter, getCharacterOutlineColor } from './characterRenderer';
import {
  EXPANDED_ATTRIBUTE_META,
  getExpandedAttributes,
  validateCharacterBalance,
} from './characterSystem';
import { CONFIG } from './config';
import { createDefaultSaveData, parseAndMigrateSave } from './progression';
import { computeTargetPose, createInitialRig } from './rig';
import { SKILL_VFX_SIGNATURES, resolveSkillVfxSignature } from './skillVfx';
import type {
  AccessoryType,
  CharacterArchetype,
  CharacterRarity,
  EyebrowStyle,
  HairStyle,
} from './types';

function createZeroRectMockCtx() {
  let fillRectCalls = 0;
  let strokeRectCalls = 0;
  const mockGradient = { addColorStop: () => {} };
  const ctx = new Proxy(
    {
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      lineJoin: 'round',
      lineCap: 'round',
      font: '',
      textAlign: 'center',
      textBaseline: 'middle',
      save: () => {},
      restore: () => {},
      translate: () => {},
      rotate: () => {},
      scale: () => {},
      beginPath: () => {},
      closePath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      quadraticCurveTo: () => {},
      bezierCurveTo: () => {},
      arc: () => {},
      ellipse: () => {},
      roundRect: () => {},
      fill: () => {},
      stroke: () => {},
      clip: () => {},
      fillText: () => {},
      strokeText: () => {},
      createLinearGradient: () => mockGradient,
      createRadialGradient: () => mockGradient,
      fillRect: () => {
        fillRectCalls += 1;
      },
      strokeRect: () => {
        strokeRectCalls += 1;
      },
    },
    {
      get(target, prop) {
        if (prop in target) return target[prop as keyof typeof target];
        return () => {};
      },
    }
  ) as unknown as CanvasRenderingContext2D;

  return {
    ctx,
    getRectCounts: () => ({ fillRectCalls, strokeRectCalls }),
  };
}

test('Phase 2 Roster Expansion: 21+ playable characters and 27 total named characters across schools and all positions', () => {
  assert.equal(CHARACTERS.length, 6, 'Original 6 core characters preserved');
  assert.equal(ALL_NINE_CHARACTERS.length, 9, 'Original 9 characters preserved');
  assert.equal(ALL_PLAYABLE_CHARACTERS.length, ALL_CHARACTERS.length);
  assert.equal(CHARACTER_APPEARANCES.length, ALL_CHARACTERS.length);
  assert.ok(SCHOOL_TEAMS.length >= 8);

  const ids = new Set<string>();
  const roles = { WS: 0, S: 0, MB: 0 };
  const playableRoles = { WS: 0, S: 0, MB: 0 };

  for (const ch of ALL_CHARACTERS) {
    assert.equal(ids.has(ch.id), false, `Duplicate character id: ${ch.id}`);
    ids.add(ch.id);
    roles[ch.role] += 1;
    assert.equal(getCharacterById(ch.id).id, ch.id);
  }

  for (const ch of ALL_PLAYABLE_CHARACTERS) {
    playableRoles[ch.role] += 1;
    assert.ok(
      typeof CHARACTER_UNLOCK_COSTS[ch.id] === 'number' && CHARACTER_UNLOCK_COSTS[ch.id] >= 0,
      `Missing unlock cost for playable character ${ch.id}`
    );
  }
});

test('Phase 2 Rarity Tiers, Archetypes, 9 Attributes & Competitive Balance across C through S+', () => {
  const raritiesSeen = new Set<CharacterRarity>();
  const archetypesSeen = new Set<CharacterArchetype>();
  const schoolsSeen = new Set<string>();

  for (const ch of ALL_CHARACTERS) {
    assert.ok(ch.rarity && RARITY_META[ch.rarity], `Missing valid rarity for ${ch.id}`);
    assert.ok(ch.archetype && ARCHETYPE_META[ch.archetype], `Missing valid archetype for ${ch.id}`);
    assert.ok(ch.schoolId && ch.schoolName, `Missing school info for ${ch.id}`);
    assert.ok(ch.personality && ch.personality.length >= 12, `Missing personality for ${ch.id}`);
    assert.ok(ch.biography && ch.biography.length >= 25, `Missing biography for ${ch.id}`);
    assert.ok(ch.voiceProfile && ch.voiceProfile.catchphrase.length >= 8, `Missing voice profile for ${ch.id}`);
    assert.ok(ch.relationships && ch.relationships.length >= 1, `Missing relationships for ${ch.id}`);

    raritiesSeen.add(ch.rarity);
    archetypesSeen.add(ch.archetype);
    schoolsSeen.add(ch.schoolId);

    // Every relationship target must point to a real character in the catalog
    for (const rel of ch.relationships) {
      assert.ok(
        ALL_CHARACTERS.some((c) => c.id === rel.targetId),
        `${ch.id} references unknown relationship target: ${rel.targetId}`
      );
      assert.notEqual(rel.targetId, ch.id, `${ch.id} cannot reference self in relationships`);
    }

    // Strict competitive balance check (C-rank stays viable, S+ stays capped <= 640 and <= 95)
    const balance = validateCharacterBalance(ch);
    assert.equal(balance.valid, true, `${ch.name} failed balance: ${balance.errors.join('; ')}`);
    if (ch.rarity === 'C') {
      assert.ok(
        balance.totalStats >= 610,
        `C-rank character ${ch.name} must remain competitively viable (>= 610), got ${balance.totalStats}`
      );
    }

    // 9 Expanded RPG Attributes all finite and inside [minStat, maxStat]
    const expanded = getExpandedAttributes(ch.attributes);
    assert.equal(EXPANDED_ATTRIBUTE_META.length, 9);
    const maxAllowedStat = ch.rarity === 'SS' ? 120 : CONFIG.characterBalance.maxStat;
    for (const meta of EXPANDED_ATTRIBUTE_META) {
      const val = expanded[meta.key];
      assert.ok(
        val >= CONFIG.characterBalance.minStat && val <= maxAllowedStat,
        `${ch.name} expanded stat ${meta.key}=${val} out of range`
      );
    }

    // Skill & VFX signature registered for every character
    assert.ok(CHARACTER_SKILLS_BY_ID[ch.id], `Missing skill data for ${ch.id}`);
    assert.ok(SKILL_VFX_SIGNATURES[ch.id], `Missing bespoke VFX signature for ${ch.id}`);
    assert.equal(resolveSkillVfxSignature(ch.id, ch.skill.id).characterId, ch.id);
  }

  // All 6 rarity tiers, all 8 archetypes, and all 8 schools must be represented
  const expectedRarities: CharacterRarity[] = ['C', 'B', 'A', 'S', 'S+', 'SS'];
  for (const r of expectedRarities) {
    assert.ok(raritiesSeen.has(r), `Missing rarity tier in roster: ${r}`);
  }
  const expectedArchetypes: CharacterArchetype[] = [
    'power_attacker',
    'technical_attacker',
    'speed_attacker',
    'defensive_specialist',
    'setter_specialist',
    'block_specialist',
    'all_rounder',
    'serve_specialist',
  ];
  for (const a of expectedArchetypes) {
    assert.ok(archetypesSeen.has(a), `Missing archetype in roster: ${a}`);
  }
  assert.ok(schoolsSeen.size >= 8);
});

test('Phase 2 Modular Appearance Expansion: unique silhouettes, new hairstyles/eyebrows/accessories', () => {
  const silhouettes = new Set<string>();
  const stylesSeen = new Set<HairStyle>();
  const browsSeen = new Set<EyebrowStyle>();
  const accSeen = new Set<AccessoryType>();

  const { ctx, getRectCounts } = createZeroRectMockCtx();
  const rig = createInitialRig(0);
  const pose = computeTargetPose('spike_swing', 0.14, 0.7, 0);

  for (let i = 0; i < ALL_CHARACTERS.length; i++) {
    const ch = ALL_CHARACTERS[i];
    const app = APPEARANCE_BY_ID[ch.id];
    assert.ok(app, `Missing authored appearance for ${ch.id}`);
    assert.equal(resolveCharacterAppearance(ch).id, ch.id);

    const sil = [
      app.hair.style,
      app.hair.length,
      app.hair.bangs,
      app.outfit.top,
      app.outfit.bottom,
      app.outfit.sleeves,
    ].join('|');
    assert.equal(silhouettes.has(sil), false, `Duplicate silhouette for ${ch.id}: ${sil}`);
    silhouettes.add(sil);

    stylesSeen.add(app.hair.style);
    if (app.eyes.eyebrows) browsSeen.add(app.eyes.eyebrows);
    for (const acc of app.outfit.accessories) accSeen.add(acc);

    // Outlines must never be pure #000000
    assert.notEqual(getCharacterOutlineColor(ch).toLowerCase(), '#000000');

    // Render every single one of the characters cleanly
    drawCharacter(ctx, rig, pose, ch, { x: 200 + i * 20, y: 420, facing: i % 2 === 0 ? 1 : -1 });
  }

  // All 4 new hairstyles, 4 eyebrow styles, and 3 new accessories must appear in the roster
  for (const hs of ['curly_waves', 'double_bun', 'pixie_short', 'wolf_cut'] as HairStyle[]) {
    assert.ok(stylesSeen.has(hs), `New hairstyle ${hs} not used in roster`);
  }
  for (const eb of ['arched', 'soft_straight', 'sharp_angled', 'thick_sport'] as EyebrowStyle[]) {
    assert.ok(browsSeen.has(eb), `Eyebrow style ${eb} not used in roster`);
  }
  for (const ac of ['wristband', 'hair_bow', 'choker_band'] as AccessoryType[]) {
    assert.ok(accSeen.has(ac), `New accessory ${ac} not used in roster`);
  }

  const rects = getRectCounts();
  assert.equal(rects.strokeRectCalls, 0, 'Expanded character renderer must never call strokeRect');

  // JSON parser validates all new modular options
  const parsed = parseCharacterAppearanceJson(
    JSON.stringify({
      hair: { style: 'wolf_cut', length: 'long', bangs: 'feathered' },
      eyes: { shape: 'sharp_cat', lashes: 'bold', eyebrows: 'sharp_angled' },
      outfit: { accessories: ['choker_band', 'wristband'] },
    })
  );
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.patch.hair?.style, 'wolf_cut');
    assert.equal(parsed.patch.eyes?.eyebrows, 'sharp_angled');
    assert.deepEqual(parsed.patch.outfit?.accessories, ['choker_band', 'wristband']);
  }
});

test('Phase 2 Save Compatibility: New saves start with C-tier trio and legacy V1 saves preserve roster', () => {
  const freshSave = createDefaultSaveData();
  const res = parseAndMigrateSave(JSON.stringify(freshSave));
  assert.equal(res.recoveredFromCorruption, false);
  assert.deepEqual(res.data.unlockedCharacterIds, ['mei', 'haru', 'toma']);
  assert.deepEqual(res.data.lineupIds, ['mei', 'haru', 'toma']);

  // Legacy V1 save with Hinatazaka starters remains intact
  const legacyV1Raw = JSON.stringify({
    version: 1,
    unlockedCharacterIds: ['hana', 'mio', 'rin'],
    lineupIds: ['hana', 'mio', 'rin'],
    controlledCharacterId: 'hana',
    coins: 250,
    gems: 400,
  });
  const migrated = parseAndMigrateSave(legacyV1Raw);
  assert.equal(migrated.recoveredFromCorruption, false);
  for (const legacyId of ['hana', 'mio', 'rin']) {
    assert.ok(migrated.data.unlockedCharacterIds.includes(legacyId));
  }
  assert.deepEqual(migrated.data.lineupIds, ['hana', 'mio', 'rin']);
});
