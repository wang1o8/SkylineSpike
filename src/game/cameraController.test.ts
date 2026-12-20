import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampCameraToBounds,
  computeCameraTarget,
  stepCamera,
  worldToVisibleBounds,
  type CameraState,
  type CameraTargetInput,
} from './cameraController';
import { CONFIG } from './config';

test('Normal rally camera frames both court boundaries, serving zones, and net cleanly', () => {
  const input: CameraTargetInput = {
    mode: 'rally',
    ballX: 780,
    ballY: 320,
    ballVx: 320,
    ballVy: -180,
    ballLastActionWasSpike: false,
    ballLastServeType: null,
  };
  let cam: CameraState = { x: 0, y: 0, zoom: CONFIG.camera.normalZoom };
  for (let i = 0; i < 120; i++) {
    cam = stepCamera(cam, input, 1 / 60);
  }
  const vis = worldToVisibleBounds(cam.x, cam.y, cam.zoom);

  assert.ok(vis.left <= CONFIG.court.serveLeftX, `Left serve zone (${CONFIG.court.serveLeftX}) must stay visible, got left=${vis.left.toFixed(1)}`);
  assert.ok(vis.right >= CONFIG.court.serveRightX, `Right serve zone (${CONFIG.court.serveRightX}) must stay visible, got right=${vis.right.toFixed(1)}`);
  assert.ok(vis.left < CONFIG.court.leftBoundX && vis.right > CONFIG.court.rightBoundX, 'Both baselines must be inside visible frame');
  assert.ok(vis.top <= 40 && vis.bottom >= CONFIG.court.floorY + 60);
});

test('Serving camera keeps out-of-bounds server, sky-high ball toss, net, and opposing court inside viewport', () => {
  for (const team of ['left', 'right'] as const) {
    const serverX = team === 'left' ? CONFIG.court.serveLeftX : CONFIG.court.serveRightX;
    const highBallY = 105;
    const input: CameraTargetInput = {
      mode: 'serve',
      ballX: serverX + (team === 'left' ? 32 : -32),
      ballY: highBallY,
      ballVx: team === 'left' ? 40 : -40,
      ballVy: -320,
      ballLastActionWasSpike: false,
      ballLastServeType: null,
      serverTeam: team,
      serverX,
      serveState: 'SERVE_TOSS',
      isServeTossed: true,
    };

    let cam: CameraState = { x: 0, y: 0, zoom: CONFIG.camera.normalZoom };
    for (let i = 0; i < 90; i++) {
      cam = stepCamera(cam, input, 1 / 60);
    }
    const vis = worldToVisibleBounds(cam.x, cam.y, cam.zoom);

    assert.ok(vis.left <= CONFIG.court.serveLeftX - 10, `Server ${team}: left serve zone clipped (${vis.left.toFixed(1)})`);
    assert.ok(vis.right >= CONFIG.court.serveRightX + 10, `Server ${team}: right serve zone clipped (${vis.right.toFixed(1)})`);
    assert.ok(vis.top < highBallY - 36, `High ball toss (${highBallY}) clipped at top (${vis.top.toFixed(1)})`);
    assert.ok(vis.bottom > CONFIG.court.floorY + 30, 'Court floor must stay comfortably visible during high toss');
  }
});

test('High sets and spike jumps keep full jump height, net, and opponent landing zones visible without excessive zoom-in', () => {
  // 1. High set near top of gym
  const highSetTarget = computeCameraTarget({
    mode: 'rally',
    ballX: 480,
    ballY: 92,
    ballVx: 140,
    ballVy: -300,
    ballLastActionWasSpike: false,
    ballLastServeType: null,
    airborneJumperCount: 1,
    highestJumperY: 420,
  });
  const setVis = worldToVisibleBounds(highSetTarget.x, highSetTarget.y, highSetTarget.zoom);
  assert.ok(highSetTarget.zoom <= CONFIG.camera.normalZoom, 'High set must widen camera, not zoom in');
  assert.ok(setVis.top < 40, `High set apex must remain well inside frame, got top=${setVis.top.toFixed(1)}`);

  // 2. Spike impact beat with skill zoom boost
  const spikeTarget = computeCameraTarget({
    mode: 'rally',
    ballX: 620,
    ballY: 255,
    ballVx: 1100,
    ballVy: 420,
    ballLastActionWasSpike: true,
    ballLastServeType: null,
    spikeZoomActive: true,
    skillZoomBoost: 0.055,
    focusX: 590,
    focusY: 270,
    airborneJumperCount: 2,
    highestJumperY: 365,
  });
  const spikeVis = worldToVisibleBounds(spikeTarget.x, spikeTarget.y, spikeTarget.zoom);
  assert.ok(spikeTarget.zoom <= CONFIG.camera.maxImpactZoom, `Spike zoom (${spikeTarget.zoom}) must never zoom in excessively`);
  assert.ok(spikeVis.left <= CONFIG.court.leftBoundX && spikeVis.right >= CONFIG.court.rightBoundX,
    `Spike camera must still preserve both court baselines (${spikeVis.left.toFixed(1)} .. ${spikeVis.right.toFixed(1)})`);
  assert.ok(spikeVis.top < 365 - 125, 'Full jump height of spiker/blocker must stay inside top edge');
});

test('Backdrop boundary clamping guarantees zero blank canvas areas even at extreme pan/zoom/shake', () => {
  const backdrop = CONFIG.camera.backdropBounds;
  const shake = CONFIG.juice.shakeMaxOffset;

  const extremes: CameraState[] = [
    { x: -500, y: -400, zoom: 0.6 },
    { x: 500, y: 400, zoom: 0.72 },
    { x: 300, y: -300, zoom: 0.8 },
    { x: -300, y: 300, zoom: 0.95 },
    { x: 0, y: 200, zoom: 1.05 },
  ];

  for (const c of extremes) {
    const clamped = clampCameraToBounds(c.x, c.y, c.zoom);
    // Test worst-case shake offsets on all 4 edges
    for (const sx of [-shake, shake]) {
      for (const sy of [-shake, shake]) {
        const vis = worldToVisibleBounds(clamped.x + sx, clamped.y + sy, clamped.zoom);
        assert.ok(vis.left >= backdrop.minX - 0.5, `Blank left canvas exposed: ${vis.left.toFixed(2)} < ${backdrop.minX}`);
        assert.ok(vis.right <= backdrop.maxX + 0.5, `Blank right canvas exposed: ${vis.right.toFixed(2)} > ${backdrop.maxX}`);
        assert.ok(vis.top >= backdrop.minY - 0.5, `Blank top canvas exposed: ${vis.top.toFixed(2)} < ${backdrop.minY}`);
        assert.ok(vis.bottom <= backdrop.maxY + 0.5, `Blank bottom canvas exposed: ${vis.bottom.toFixed(2)} > ${backdrop.maxY}`);
      }
    }
  }
});

test('Camera damping is frame-rate independent between 60Hz and 30Hz steps', () => {
  const input: CameraTargetInput = {
    mode: 'serve',
    ballX: 80,
    ballY: 160,
    ballVx: 36,
    ballVy: -280,
    ballLastActionWasSpike: false,
    ballLastServeType: null,
    serverTeam: 'left',
    serverX: 44,
    isServeTossed: true,
  };

  let cam60: CameraState = { x: 0, y: 0, zoom: 1.0 };
  for (let i = 0; i < 60; i++) cam60 = stepCamera(cam60, input, 1 / 60);

  let cam30: CameraState = { x: 0, y: 0, zoom: 1.0 };
  for (let i = 0; i < 30; i++) cam30 = stepCamera(cam30, input, 1 / 30);

  assert.ok(Math.abs(cam60.x - cam30.x) < 0.05, `60Hz vs 30Hz X mismatch: ${cam60.x} vs ${cam30.x}`);
  assert.ok(Math.abs(cam60.y - cam30.y) < 0.05, `60Hz vs 30Hz Y mismatch: ${cam60.y} vs ${cam30.y}`);
  assert.ok(Math.abs(cam60.zoom - cam30.zoom) < 0.001, `60Hz vs 30Hz zoom mismatch: ${cam60.zoom} vs ${cam30.zoom}`);
});
