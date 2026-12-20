import fs from 'node:fs';
import path from 'node:path';

/**
 * Generates 12 clean, simple anime NPC SVG hairstyles in public/assets/npc-hair/.
 * Coordinate contract matches lineless head-local space: viewBox="-24 -24 48 64".
 * Palette tokens: #__HAIR_BASE__, #__HAIR_SHADE__, #__HAIR_DEEP__, #__HAIR_LIGHT__,
 * #__ACC_MAIN__, #__ACC_SHADE__, and optional #__OUTLINE__ (transparent in Lineless, #231C2D in The Spike).
 */

const OUT_DIR = path.resolve(process.cwd(), 'public', 'assets', 'npc-hair');
fs.mkdirSync(OUT_DIR, { recursive: true });

function wrapSvg({ back, front, acc = '', backTurn = '' }) {
  const bt = backTurn || back;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-24 -24 48 64">
  <g id="back-hair">
${back}
  </g>
  <g id="front-hair">
${front}
  </g>
  <g id="accessory">
${acc}
  </g>
  <g id="back-turn">
${bt}
  </g>
</svg>
`;
}

const HAIR_SPECS = {
  // 1. Main Referee: clean shoulder-length bob + white athletic headband (ref image left stand)
  npc_ref_headband: {
    back: `    <path fill="#__HAIR_SHADE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-9 -6 C-12 2 -11 10 -7 13 L3 12 C6 9 6 2 5 -5 Z"/>`,
    front: `    <path fill="#__HAIR_BASE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-9 -2 C-11 -11 -4 -14 2 -13 C8 -12 10 -6 9 -1 L6 -4 L4 -1 L2 -5 L-2 1 L-4 -3 L-6 9 C-9 6 -10 2 -9 -2 Z"/>
    <path fill="#__HAIR_LIGHT__" opacity="0.45" d="M-6 -9 Q0 -12 6 -8 Q1 -9 -6 -7 Z"/>`,
    acc: `    <path fill="#FFFFFF" stroke="#__OUTLINE__" stroke-width="1.05" stroke-linejoin="round" d="M-9 -6 Q0 -11 9 -6 L8 -3 Q0 -8 -8 -3 Z"/>`,
  },

  // 2. Coach: short slicked-back spiky hair + sleek rectangular glasses (ref image coach)
  npc_coach_slick: {
    back: `    <path fill="#__HAIR_DEEP__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-9 -5 C-11 0 -9 6 -5 8 L1 7 L3 -5 Z"/>`,
    front: `    <path fill="#__HAIR_BASE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-9 1 C-11 -6 -8 -13 -1 -14 L-3 -16 L2 -14 L5 -16 L6 -12 C10 -10 10 -5 8 -2 L4 -6 L1 -4 L-2 -6 L-4 2 Z"/>
    <path fill="#__HAIR_LIGHT__" opacity="0.38" d="M-5 -10 Q1 -13 6 -9 Q1 -10 -4 -8 Z"/>`,
    acc: `    <rect x="2.2" y="-1.8" width="6.2" height="3.8" rx="1" fill="rgba(232,245,255,0.45)" stroke="#231C2D" stroke-width="1.15"/>
    <path fill="none" stroke="#231C2D" stroke-width="1.1" d="M-2.2 -0.2 L2.2 -0.2"/>`,
  },

  // 3. Bench Sub 1: lively twin-tails with hair ties (ref image bench sub left)
  npc_twintails: {
    back: `    <path fill="#__HAIR_SHADE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-9 -6 C-17 -5 -21 4 -17 14 C-14 11 -13 14 -11 11 C-10 6 -8 2 -7 -4 Z"/>
    <path fill="#__HAIR_DEEP__" stroke="#__OUTLINE__" stroke-width="1.05" d="M2 -7 C7 -5 10 3 8 11 C6 9 4 5 2 -3 Z"/>`,
    front: `    <path fill="#__HAIR_BASE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-9 0 C-11 -9 -5 -14 1 -13 C7 -13 10 -7 9 -1 L6 -4 L4 0 L1 -5 L-1 0 L-4 -4 L-6 6 C-8 4 -9 2 -9 0 Z"/>
    <path fill="#__HAIR_LIGHT__" opacity="0.46" d="M-6 -9 Q0 -12 6 -8 Q0 -10 -6 -7 Z"/>`,
    acc: `    <circle cx="-9.5" cy="-5.2" r="2.3" fill="#__ACC_MAIN__" stroke="#__OUTLINE__" stroke-width="1.0"/>`,
  },

  // 4. Bench Sub 2: straight blunt hime-bob with crisp bangs (ref image bench sub center)
  npc_blunt_bob: {
    back: `    <path fill="#__HAIR_SHADE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-10 -5 L-11 12 L4 12 L5 -5 Z"/>`,
    front: `    <path fill="#__HAIR_BASE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-10 2 C-11 -9 -6 -14 1 -14 C7 -14 10 -8 9 -2 L2 -2 L1 -4 L-1 -2 L-4 -2 L-4 11 L-9 11 Z"/>
    <path fill="#__HAIR_LIGHT__" opacity="0.45" d="M-7 -8 Q0 -11 7 -7 L7 -5 Q0 -8 -7 -6 Z"/>`,
  },

  // 5. Bench Sub 3: sporty high ponytail + team sun visor (ref image bench sub right)
  npc_visor_ponytail: {
    back: `    <path fill="#__HAIR_SHADE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-8 -8 C-17 -9 -22 1 -19 15 C-15 11 -13 6 -10 1 C-9 -2 -7 -4 -6 -6 Z"/>`,
    front: `    <path fill="#__HAIR_BASE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-9 -1 C-10 -10 -4 -14 2 -13 C8 -12 10 -6 8 -1 L5 -4 L2 -1 L-1 -4 L-4 5 C-7 3 -8 1 -9 -1 Z"/>
    <path fill="#__HAIR_LIGHT__" opacity="0.42" d="M-6 -9 Q0 -11 5 -8 Q0 -9 -5 -7 Z"/>`,
    acc: `    <path fill="#__ACC_MAIN__" stroke="#__OUTLINE__" stroke-width="1.1" stroke-linejoin="round" d="M-9 -6 Q0 -9 9 -6 L14 -3.2 Q8 -2 2 -3.2 L-8 -3.5 Z"/>
    <path fill="#__ACC_SHADE__" d="M4 -5.4 L13 -3.3 L7 -2.8 Z"/>`,
  },

  // 6. Cameraman / Press: short hair + baseball cap (ref image cameraman)
  npc_cap_crew: {
    back: `    <path fill="#__HAIR_DEEP__" stroke="#__OUTLINE__" stroke-width="1.1" d="M-9 -3 C-10 2 -8 6 -4 7 L1 6 L2 -3 Z"/>`,
    front: `    <path fill="#__HAIR_BASE__" stroke="#__OUTLINE__" stroke-width="1.1" d="M-8 -2 L-7 3 L-4 4 L-3 -1 L3 -2 L6 -2 L5 -5 L-7 -5 Z"/>`,
    acc: `    <path fill="#__ACC_MAIN__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-9 -4 C-10 -12 -3 -15 3 -14 C8 -13 10 -8 9 -4 Z"/>
    <path fill="#__ACC_SHADE__" stroke="#__OUTLINE__" stroke-width="1.1" stroke-linejoin="round" d="M-9 -4 L15 -3.6 Q11 -1.5 3 -2.2 L-9 -2.5 Z"/>`,
  },

  // 7. Assistant / Scorer: neat side-swept low bun (ref image clipboard staff)
  npc_low_bun: {
    back: `    <circle cx="-11" cy="4" r="4.5" fill="#__HAIR_SHADE__" stroke="#__OUTLINE__" stroke-width="1.15"/>
    <path fill="#__HAIR_DEEP__" stroke="#__OUTLINE__" stroke-width="1.05" d="M-9 -5 C-11 1 -9 7 -5 8 L2 7 L4 -5 Z"/>`,
    front: `    <path fill="#__HAIR_BASE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-9 1 C-11 -9 -5 -14 2 -13 C8 -13 10 -7 9 -2 Q5 -5 1 -4 Q-3 -3 -5 5 C-8 4 -9 2 -9 1 Z"/>
    <path fill="#__HAIR_LIGHT__" opacity="0.44" d="M-6 -9 Q1 -12 7 -8 Q1 -10 -6 -7 Z"/>`,
    acc: `    <path fill="#__ACC_MAIN__" stroke="#__OUTLINE__" stroke-width="0.95" d="M-9.2 0.2 L-7.2 0.8 L-7.8 5.2 L-9.8 4.6 Z"/>`,
  },

  // 8. Line Judge: fluffy layered short wolf-bob (ref image pink-haired line judge)
  npc_fluffy_bob: {
    back: `    <path fill="#__HAIR_SHADE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-9 -5 C-13 1 -14 8 -10 11 L-6 9 L-3 12 L2 9 L6 10 C8 5 7 -2 5 -6 Z"/>`,
    front: `    <path fill="#__HAIR_BASE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-9 0 C-11 -9 -5 -14 1 -13 C8 -13 11 -6 9 0 L6 -4 L4 1 L1 -4 L-1 1 L-4 -3 L-6 7 L-9 4 Z"/>
    <path fill="#__HAIR_LIGHT__" opacity="0.46" d="M-6 -9 Q0 -12 6 -8 Q0 -9 -6 -7 Z"/>`,
  },

  // 9. Ball Girl / Crew: twin odango buns with small side braids (ref image ball girl)
  npc_odango_braid: {
    back: `    <circle cx="-10" cy="-9" r="4.2" fill="#__HAIR_SHADE__" stroke="#__OUTLINE__" stroke-width="1.15"/>
    <circle cx="5" cy="-10.5" r="3.4" fill="#__HAIR_DEEP__" stroke="#__OUTLINE__" stroke-width="1.05"/>
    <path fill="#__HAIR_SHADE__" stroke="#__OUTLINE__" stroke-width="1.1" stroke-linejoin="round" d="M-11 -4 C-13 3 -12 10 -9 14 C-7 11 -7 4 -7 -3 Z"/>`,
    front: `    <path fill="#__HAIR_BASE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-9 0 C-10 -9 -4 -14 2 -13 C8 -12 10 -7 9 -1 L5 -3 L3 0 L0 -4 L-2 0 L-5 -3 L-6 8 C-8 6 -9 3 -9 0 Z"/>
    <path fill="#__HAIR_LIGHT__" opacity="0.44" d="M-6 -9 Q0 -12 6 -8 Q0 -9 -6 -7 Z"/>`,
    acc: `    <circle cx="-8.8" cy="-6.8" r="1.7" fill="#__ACC_MAIN__" stroke="#__OUTLINE__" stroke-width="0.9"/>`,
  },

  // 10. Spectator: clean short athletic crop
  npc_short_crop: {
    back: `    <path fill="#__HAIR_DEEP__" stroke="#__OUTLINE__" stroke-width="1.1" d="M-9 -4 C-10 1 -8 6 -5 7 L1 6 L2 -4 Z"/>`,
    front: `    <path fill="#__HAIR_BASE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-9 0 C-10 -9 -4 -14 2 -13 C8 -12 10 -7 8 -2 L5 -5 L2 -3 L-1 -5 L-4 -2 L-5 3 Z"/>
    <path fill="#__HAIR_LIGHT__" opacity="0.38" d="M-6 -9 Q0 -12 6 -8 Q0 -9 -5 -7 Z"/>`,
  },

  // 11. Spectator: soft shoulder-length wavy hair
  npc_wavy_mid: {
    back: `    <path fill="#__HAIR_SHADE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-9 -6 C-14 0 -13 9 -11 16 C-6 17 0 15 4 14 C7 8 7 0 5 -6 Z"/>`,
    front: `    <path fill="#__HAIR_BASE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-9 1 C-11 -9 -5 -14 2 -13 C8 -12 10 -6 9 -1 Q5 -4 2 -2 Q-2 -4 -5 8 C-8 6 -9 3 -9 1 Z"/>
    <path fill="#__HAIR_LIGHT__" opacity="0.45" d="M-6 -9 Q0 -12 6 -8 Q0 -9 -6 -7 Z"/>`,
  },

  // 12. Spectator: classic student side-parted short hair
  npc_side_part: {
    back: `    <path fill="#__HAIR_SHADE__" stroke="#__OUTLINE__" stroke-width="1.1" d="M-9 -5 C-11 1 -9 7 -5 9 L2 8 L4 -5 Z"/>`,
    front: `    <path fill="#__HAIR_BASE__" stroke="#__OUTLINE__" stroke-width="1.15" stroke-linejoin="round" d="M-9 1 C-10 -9 -4 -14 2 -13 C8 -12 10 -6 8 -1 Q4 -6 -1 -4 L-4 5 C-7 4 -9 2 -9 1 Z"/>
    <path fill="#__HAIR_LIGHT__" opacity="0.42" d="M-5 -9 Q1 -12 6 -8 Q0 -10 -5 -7 Z"/>`,
  },
};

for (const [id, spec] of Object.entries(HAIR_SPECS)) {
  const outPath = path.join(OUT_DIR, `${id}.svg`);
  fs.writeFileSync(outPath, wrapSvg(spec), 'utf8');
}

console.log(`Generated ${Object.keys(HAIR_SPECS).length} simple NPC SVG hairstyles in ${OUT_DIR}`);
