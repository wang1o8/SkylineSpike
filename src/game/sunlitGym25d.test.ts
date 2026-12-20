import { architecture, crowdLayout } from './venue';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from './config';
import { CourtRenderer } from './courtRenderer';
import { getCourtThemeDef } from './courtThemes';
import {
  drawChampionshipLiveLayer,
  drawRegionalArenaLiveLayer,
  paintChampionshipBeams,
  paintChampionshipFarSky,
  paintChampionshipInterior,
  paintRegionalArenaBeams,
  paintRegionalArenaFarSky,
  paintRegionalArenaInterior,
} from './modeArenas25d';
import {
  drawAkatsukiLiveLayer,
  drawAobaLiveLayer,
  drawKazeLiveLayer,
  drawMidoriLiveLayer,
  drawSyncedAnalogClock25d,
  paintAkatsukiBeams,
  paintAkatsukiFarSky,
  paintAkatsukiInterior,
  paintAobaBeams,
  paintAobaFarSky,
  paintAobaInterior,
  paintKazeBeams,
  paintKazeFarSky,
  paintKazeInterior,
  paintMidoriBeams,
  paintMidoriFarSky,
  paintMidoriInterior,
} from './clubSkinsOutdoor25d';
import {
  drawElevatedDigitalBoard25d,
  drawHinatazakaLiveLayer,
  drawHoshizoraLiveLayer,
  drawKuroganeLiveLayer,
  drawShirayukiLiveLayer,
  paintHinatazakaBeams,
  paintHinatazakaFarSky,
  paintHinatazakaInterior,
  paintHoshizoraBeams,
  paintHoshizoraFarSky,
  paintHoshizoraInterior,
  paintKuroganeBeams,
  paintKuroganeFarSky,
  paintKuroganeInterior,
  paintShirayukiBeams,
  paintShirayukiFarSky,
  paintShirayukiInterior,
} from './clubSkinsArena25d';
import {
  type MatchBoardState,
  SUNLIT_GYM_LAYOUT,
  type SchoolGym25dVariant,
  drawStandingFlipScoreboard25d,
  drawSunlitGymNet25d,
  drawSunlitGymSpectatorsAndRailing,
  paintSunlitGymFarSky,
  paintSunlitGymInterior,
  paintSunlitGymSunBeams,
} from './sunlitGym25d';

// Lightweight mock CanvasRenderingContext2D that validates finite geometry and forbids shadowBlur
function createMockCtx() {
  let shadowBlurSetCount = 0;
  const calls: Array<{ name: string; args: unknown[] }> = [];
  const noopGrad = {
    addColorStop: (offset: number, color: string) => {
      assert.ok(Number.isFinite(offset) && offset >= 0 && offset <= 1);
      assert.equal(typeof color, 'string');
    },
  };

  const checkFiniteArgs = (name: string, args: unknown[]) => {
    for (const arg of args) {
      if (typeof arg === 'number') {
        assert.ok(Number.isFinite(arg), `Non-finite numeric arg in ${name}: ${arg}`);
      }
    }
  };

  const state: Record<string, unknown> = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineJoin: 'miter',
    lineCap: 'butt',
    globalAlpha: 1,
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
  };

  const ctx: Record<string, unknown> = {
    get shadowBlur() {
      return 0;
    },
    set shadowBlur(v: number) {
      if (v > 0) shadowBlurSetCount++;
    },
    createLinearGradient: (...args: number[]) => {
      checkFiniteArgs('createLinearGradient', args);
      return noopGrad;
    },
    createRadialGradient: (...args: number[]) => {
      checkFiniteArgs('createRadialGradient', args);
      return noopGrad;
    },
  };

  const methods = [
    'save',
    'restore',
    'translate',
    'scale',
    'rotate',
    'transform',
    'setTransform',
    'beginPath',
    'closePath',
    'moveTo',
    'lineTo',
    'quadraticCurveTo',
    'bezierCurveTo',
    'arc',
    'ellipse',
    'rect',
    'roundRect',
    'clip',
    'fill',
    'stroke',
    'fillRect',
    'strokeRect',
    'clearRect',
    'fillText',
    'strokeText',
    'setLineDash',
  ];

  for (const m of methods) {
    ctx[m] = (...args: unknown[]) => {
      checkFiniteArgs(m, args);
      calls.push({ name: m, args });
    };
  }

  const proxy = new Proxy(ctx, {
    set(target, prop, value) {
      if (prop === 'shadowBlur') {
        if (typeof value === 'number' && value > 0) shadowBlurSetCount++;
        return true;
      }
      state[String(prop)] = value;
      target[String(prop)] = value;
      return true;
    },
    get(target, prop) {
      if (prop in target) return target[String(prop)];
      return state[String(prop)];
    },
  });

  return {
    ctx: proxy as unknown as CanvasRenderingContext2D,
    calls,
    getShadowBlurCount: () => shadowBlurSetCount,
  };
}

test('SUNLIT_GYM_LAYOUT aligns 2.5D net top tape and court sidelines with exact CONFIG.court physics', () => {
  const { netX, netTopY, leftBoundX, rightBoundX, floorY } = CONFIG.court;
  const {
    windowBottomY,
    backLineY,
    frontLineY,
    backLeftX,
    backRightX,
    netFrontX,
    netBackX,
    netFrontTopY,
    netBackTopY,
  } = SUNLIT_GYM_LAYOUT;

  assert.ok(windowBottomY < 310, `windowBottomY (${windowBottomY}) must stay within 310px farSkyCache`);

  const uAtNetX = (netX - netFrontX) / (netBackX - netFrontX);
  assert.ok(uAtNetX > 0 && uAtNetX < 1, 'Physical netX must lie between front and back net posts');
  const visualTopAtNetX = netFrontTopY + uAtNetX * (netBackTopY - netFrontTopY);
  assert.ok(
    Math.abs(visualTopAtNetX - netTopY) <= 1.0,
    `Visual net top at netX (${visualTopAtNetX.toFixed(2)}) drifted from netTopY (${netTopY})`
  );

  const tFloor = (floorY - backLineY) / (frontLineY - backLineY);
  const frontLeftX = backLeftX + (leftBoundX - backLeftX) / tFloor;
  const frontRightX = backRightX + (rightBoundX - backRightX) / tFloor;
  const leftAtFloor = backLeftX + (frontLeftX - backLeftX) * tFloor;
  const rightAtFloor = backRightX + (frontRightX - backRightX) * tFloor;
  assert.ok(Math.abs(leftAtFloor - leftBoundX) < 0.001);
  assert.ok(Math.abs(rightAtFloor - rightBoundX) < 0.001);
});

test('all 4 school-gym variants render far sky, 5 window cutouts, beams, and cheering crowd without shadowBlur', () => {
  const variants: SchoolGym25dVariant[] = ['gym_morning', 'gym_sunset', 'night_court', 'sunny_arena'];

  for (const variant of variants) {
    const sky = createMockCtx();
    paintSunlitGymFarSky(sky.ctx, CONFIG.canvas.width, 310, 440, 220, variant);
    assert.equal(sky.getShadowBlurCount(), 0);
    assert.ok(sky.calls.some((c) => c.name === 'fillRect'));

    const interior = createMockCtx();
    paintSunlitGymInterior(
      interior.ctx,
      CONFIG.canvas.width,
      CONFIG.canvas.height,
      CONFIG.court.floorY,
      SUNLIT_GYM_LAYOUT.horizonY,
      360,
      220,
      120,
      variant
    );
    assert.equal(interior.getShadowBlurCount(), 0);
    const cutouts = interior.calls.filter((c) => c.name === 'clearRect');
    assert.equal(cutouts.length, 5, `${variant} should carve 5 transparent window cutouts`);

    const beams = createMockCtx();
    paintSunlitGymSunBeams(beams.ctx, CONFIG.canvas.width, CONFIG.court.floorY, variant);
    assert.equal(beams.getShadowBlurCount(), 0);
    const fills = beams.calls.filter((c) => c.name === 'fill').length;
    if (variant === 'night_court') {
      assert.ok(fills >= 5, 'night_court should draw 5 overhead floodlight cones');
    } else {
      assert.equal(fills, 10, `${variant} should draw 5 outer shafts + 5 inner streaks`);
    }

    const idleCrowd = createMockCtx();
    drawSunlitGymSpectatorsAndRailing(idleCrowd.ctx, CONFIG.canvas.width, 1.5, 0, variant);
    assert.equal(idleCrowd.getShadowBlurCount(), 0);

    const cheerCrowd = createMockCtx();
    drawSunlitGymSpectatorsAndRailing(cheerCrowd.ctx, CONFIG.canvas.width, 1.5, 1.2, variant);
    assert.equal(cheerCrowd.getShadowBlurCount(), 0);
    assert.ok(cheerCrowd.calls.length > idleCrowd.calls.length);
  }
});

test('drawStandingFlipScoreboard25d draws live unpadded score cards and set counter', () => {
  const { ctx, calls, getShadowBlurCount } = createMockCtx();
  const board: MatchBoardState = {
    leftScore: 4,
    rightScore: 3,
    targetScore: 5,
    leftSets: 1,
    rightSets: 0,
    elapsedSec: 42,
    servingTeam: 'right',
  };
  drawStandingFlipScoreboard25d(ctx, 790, SUNLIT_GYM_LAYOUT.horizonY, board);
  assert.equal(getShadowBlurCount(), 0);

  const texts = calls.filter((c) => c.name === 'fillText').map((c) => String(c.args[0]));
  assert.ok(texts.includes('4'));
  assert.ok(texts.includes('3'));
  assert.ok(texts.includes('1-0'));
});

test('regional_arena renders 7 transparent cutouts (2 skylights + 5 windows) and live LED scoreboard', () => {
  const sky = createMockCtx();
  paintRegionalArenaFarSky(sky.ctx, CONFIG.canvas.width, 310, 440, 220);
  assert.equal(sky.getShadowBlurCount(), 0);

  const interior = createMockCtx();
  paintRegionalArenaInterior(
    interior.ctx,
    CONFIG.canvas.width,
    CONFIG.canvas.height,
    CONFIG.court.floorY,
    SUNLIT_GYM_LAYOUT.horizonY,
    360,
    220,
    120
  );
  assert.equal(interior.getShadowBlurCount(), 0);
  const cutouts = interior.calls.filter((c) => c.name === 'clearRect');
  assert.equal(cutouts.length, 7, 'Regional arena should carve 2 skylights + 5 clerestory windows');

  const beams = createMockCtx();
  paintRegionalArenaBeams(beams.ctx, CONFIG.canvas.width, CONFIG.court.floorY);
  assert.equal(beams.getShadowBlurCount(), 0);
  assert.ok(beams.calls.filter((c) => c.name === 'fill').length >= 4);

  const live = createMockCtx();
  drawRegionalArenaLiveLayer(live.ctx, CONFIG.canvas.width, 2.0, 1.0, {
    leftScore: 4,
    rightScore: 2,
    targetScore: 5,
    leftSets: 1,
    rightSets: 0,
    elapsedSec: 95,
    servingTeam: 'left',
  });
  assert.equal(live.getShadowBlurCount(), 0);
  const texts = live.calls.filter((c) => c.name === 'fillText').map((c) => String(c.args[0]));
  assert.ok(texts.includes('04'));
  assert.ok(texts.includes('02'));
  assert.ok(texts.includes('1:0'));
});

test('championship_hall renders coliseum dome, beams, and Jumbotron with MM:SS clock and SETS', () => {
  const sky = createMockCtx();
  paintChampionshipFarSky(sky.ctx, CONFIG.canvas.width, 310, 440, 220);
  assert.equal(sky.getShadowBlurCount(), 0);

  const interior = createMockCtx();
  paintChampionshipInterior(
    interior.ctx,
    CONFIG.canvas.width,
    CONFIG.canvas.height,
    CONFIG.court.floorY,
    SUNLIT_GYM_LAYOUT.horizonY,
    360,
    220,
    120
  );
  assert.equal(interior.getShadowBlurCount(), 0);

  const beams = createMockCtx();
  paintChampionshipBeams(beams.ctx, CONFIG.canvas.width, CONFIG.court.floorY);
  assert.equal(beams.getShadowBlurCount(), 0);

  const live = createMockCtx();
  drawChampionshipLiveLayer(live.ctx, CONFIG.canvas.width, 1.2, 1.4, {
    leftScore: 14,
    rightScore: 11,
    targetScore: 15,
    leftSets: 2,
    rightSets: 1,
    elapsedSec: 83,
    servingTeam: 'right',
  });
  assert.equal(live.getShadowBlurCount(), 0);
  const texts = live.calls.filter((c) => c.name === 'fillText').map((c) => String(c.args[0]));
  assert.ok(texts.includes('01:23'));
  assert.ok(texts.includes('14'));
  assert.ok(texts.includes('11'));
  assert.ok(texts.includes('SETS 2 - 1'));
});

test('drawSunlitGymNet25d renders 2.5D perspective net and responds cleanly to flexOffset', () => {
  const rest = createMockCtx();
  drawSunlitGymNet25d(rest.ctx, 0);
  assert.equal(rest.getShadowBlurCount(), 0);

  const flexed = createMockCtx();
  drawSunlitGymNet25d(flexed.ctx, 18, { shadowTint: 'rgba(84, 34, 18, 0.24)', shadowShiftX: 54 });
  assert.equal(flexed.getShadowBlurCount(), 0);

  const restCurves = rest.calls.filter((c) => c.name === 'quadraticCurveTo');
  const flexedCurves = flexed.calls.filter((c) => c.name === 'quadraticCurveTo');
  assert.ok(restCurves.length > 10);
  assert.equal(restCurves.length, flexedCurves.length);
  assert.notDeepEqual(restCurves[0].args, flexedCurves[0].args);
});

test('CourtRenderer tracks live matchBoardState and sunny_arena matches red-trim school gym theme', () => {
  const sunnyDef = getCourtThemeDef('sunny_arena');
  assert.equal(sunnyDef.architecture, 'school_gym');
  assert.equal(sunnyDef.name, 'Đấu Trường Rực Nắng');

  const renderer = new CourtRenderer('championship_hall');
  renderer.setMatchBoardState({
    leftScore: 4,
    rightScore: 2,
    leftSets: 1,
    rightSets: 0,
    elapsedSec: 65,
    servingTeam: 'right',
  });
  const state = renderer.getMatchBoardState();
  assert.equal(state.leftScore, 4);
  assert.equal(state.rightScore, 2);
  assert.equal(state.elapsedSec, 65);
  assert.equal(state.servingTeam, 'right');

  const { ctx, getShadowBlurCount } = createMockCtx();
  renderer.drawNet(ctx, 8);
  assert.equal(getShadowBlurCount(), 0);
});

test('all 8 rebuilt 2.5D Club Court Skins render expanded 480px FarSky, Interior, Beams, crowdless layout, and synced LiveLayer without shadowBlur', () => {
  const board: MatchBoardState = {
    leftScore: 9,
    rightScore: 7,
    targetScore: 15,
    leftSets: 2,
    rightSets: 1,
    elapsedSec: 184,
    servingTeam: 'left',
  };

  const skins = [
    {
      id: 'skin_hinatazaka' as const,
      farSky: paintHinatazakaFarSky,
      interior: paintHinatazakaInterior,
      beams: paintHinatazakaBeams,
      live: drawHinatazakaLiveLayer,
      expectedTexts: ['9', '7', '2-1'],
    },
    {
      id: 'skin_aoba' as const,
      farSky: paintAobaFarSky,
      interior: paintAobaInterior,
      beams: paintAobaBeams,
      live: drawAobaLiveLayer,
      expectedTexts: ['9', '7', '2-1'],
    },
    {
      id: 'skin_midori' as const,
      farSky: paintMidoriFarSky,
      interior: paintMidoriInterior,
      beams: paintMidoriBeams,
      live: drawMidoriLiveLayer,
      expectedTexts: ['9', '7', '2-1'],
    },
    {
      id: 'skin_kaze' as const,
      farSky: paintKazeFarSky,
      interior: paintKazeInterior,
      beams: paintKazeBeams,
      live: drawKazeLiveLayer,
      expectedTexts: ['9', '7', '2-1'],
    },
    {
      id: 'skin_akatsuki' as const,
      farSky: paintAkatsukiFarSky,
      interior: paintAkatsukiInterior,
      beams: paintAkatsukiBeams,
      live: drawAkatsukiLiveLayer,
      expectedTexts: ['9', '7', '2-1'],
    },
    {
      id: 'skin_shirayuki' as const,
      farSky: paintShirayukiFarSky,
      interior: paintShirayukiInterior,
      beams: paintShirayukiBeams,
      live: drawShirayukiLiveLayer,
      expectedTexts: ['9', '7', '2-1'],
    },
    {
      id: 'skin_kurogane' as const,
      farSky: paintKuroganeFarSky,
      interior: paintKuroganeInterior,
      beams: paintKuroganeBeams,
      live: drawKuroganeLiveLayer,
      expectedTexts: ['9', '7', 'S 2-1', '03:04'],
    },
    {
      id: 'skin_hoshizora' as const,
      farSky: paintHoshizoraFarSky,
      interior: paintHoshizoraInterior,
      beams: paintHoshizoraBeams,
      live: drawHoshizoraLiveLayer,
      expectedTexts: ['9', '7', 'S 2-1', '03:04'],
    },
  ];

  for (const skin of skins) {
    const layout=crowdLayout(skin.id,false);
    assert.ok(layout.base<474 && layout.rows<=4);
    assert.equal(crowdLayout(skin.id,true).rows,0);
    assert.equal(layout.rows,skin.id==='skin_kurogane'?4:skin.id==='skin_akatsuki'?0:1);

    const sky = createMockCtx();
    skin.farSky(sky.ctx, CONFIG.canvas.width, 480, 440, 220);
    assert.equal(sky.getShadowBlurCount(), 0, `${skin.id} farSky used shadowBlur`);
    assert.ok(sky.calls.length > 0, `${skin.id} farSky drew nothing`);

    const interior = createMockCtx();
    skin.interior(
      interior.ctx,
      CONFIG.canvas.width,
      CONFIG.canvas.height,
      CONFIG.court.floorY,
      SUNLIT_GYM_LAYOUT.horizonY,
      360,
      220,
      120
    );
    assert.equal(interior.getShadowBlurCount(), 0, `${skin.id} interior used shadowBlur`);
    assert.ok(interior.calls.length > 20, `${skin.id} interior drew unexpectedly few primitives`);

    const beams = createMockCtx();
    skin.beams(beams.ctx, CONFIG.canvas.width, CONFIG.court.floorY);
    assert.equal(beams.getShadowBlurCount(), 0, `${skin.id} beams used shadowBlur`);
    assert.ok(beams.calls.length > 0, `${skin.id} beams drew nothing`);

    const live = createMockCtx();
    skin.live(live.ctx, CONFIG.canvas.width, 2.4, 1.1, board);
    assert.equal(live.getShadowBlurCount(), 0, `${skin.id} live layer used shadowBlur`);
    assert.ok(live.calls.length > 10, `${skin.id} live layer drew nothing`);

    const texts = live.calls.filter((c) => c.name === 'fillText').map((c) => String(c.args[0]));
    for (const expected of skin.expectedTexts) {
      assert.ok(texts.includes(expected), `${skin.id} missing live telemetry text "${expected}" (got ${texts.join(', ')})`);
    }
  }
});

test('drawSyncedAnalogClock25d moves minute/second hands with elapsedSec and drawElevatedDigitalBoard25d formats MM:SS', () => {
  const c0 = createMockCtx();
  drawSyncedAnalogClock25d(c0.ctx, 640, 120, 22, 0, '#FFFFFF', '#2F4838');
  assert.equal(c0.getShadowBlurCount(), 0);

  const c1 = createMockCtx();
  drawSyncedAnalogClock25d(c1.ctx, 640, 120, 22, 95, '#FFFFFF', '#2F4838');
  assert.equal(c1.getShadowBlurCount(), 0);

  const lines0 = c0.calls.filter((c) => c.name === 'lineTo').map((c) => c.args);
  const lines1 = c1.calls.filter((c) => c.name === 'lineTo').map((c) => c.args);
  assert.ok(lines0.length >= 2);
  assert.notDeepEqual(lines0, lines1, 'Analog clock hands should rotate as elapsedSec advances');

  const led = createMockCtx();
  drawElevatedDigitalBoard25d(
    led.ctx,
    640,
    80,
    180,
    64,
    {
      leftScore: 11,
      rightScore: 8,
      targetScore: 15,
      leftSets: 2,
      rightSets: 1,
      elapsedSec: 125,
      servingTeam: 'right',
    },
    '#FF5C8D',
    '#1B2438',
    'STADIUM'
  );
  assert.equal(led.getShadowBlurCount(), 0);
  const ledTexts = led.calls.filter((c) => c.name === 'fillText').map((c) => String(c.args[0]));
  assert.ok(ledTexts.includes('02:05'));
  assert.ok(ledTexts.includes('11'));
  assert.ok(ledTexts.includes('8'));
  assert.ok(ledTexts.includes('S 2-1'));
});

test('CourtRenderer switches cleanly across all 8 club court skins and draws net without shadowBlur', () => {
  const clubSkinIds = [
    'skin_hinatazaka',
    'skin_aoba',
    'skin_midori',
    'skin_kaze',
    'skin_akatsuki',
    'skin_shirayuki',
    'skin_kurogane',
    'skin_hoshizora',
  ] as const;

  const renderer = new CourtRenderer('skin_aoba');
  for (const skinId of clubSkinIds) {
    renderer.setTheme(skinId);
    renderer.setMatchBoardState({
      leftScore: 6,
      rightScore: 5,
      leftSets: 1,
      rightSets: 0,
      elapsedSec: 75,
      servingTeam: 'left',
    });
    renderer.update(0.016);
    const { ctx, calls, getShadowBlurCount } = createMockCtx();
    renderer.drawNet(ctx, 4);
    assert.equal(getShadowBlurCount(), 0, `${skinId} net used shadowBlur`);
    assert.ok(calls.length > 0, `${skinId} net drew nothing`);

    const arch = createMockCtx();
    architecture(arch.ctx, skinId);
    assert.equal(arch.getShadowBlurCount(), 0, `${skinId} architecture used shadowBlur`);
    const clearCalls = arch.calls.filter((c) => c.name === 'clearRect');
    assert.equal(
      clearCalls.length,
      0,
      `${skinId} architecture must not clearRect procedural 2.5D background`
    );
  }
});
