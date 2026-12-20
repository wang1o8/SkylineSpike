import { drawRevealCharacterWithSilhouette, getGlowOrbSprite, renderParticles, type GachaRevealCanvasState } from './gachaRevealStage';
import type { CharacterData, CharacterRarity, CharacterRig } from './types';

/**
 * Contract Signing -> Red Volleyball Stamp -> Rarity-Colored Paper Burn -> Energy Vortex
 * Canvas 2D renderer for the Skyline Spike Gacha Pull Stage 1 sequence.
 * Strictly zero ctx.shadowBlur; uses pre-baked glow sprites + bounded particle pool.
 */

export interface ContractFlamePalette {
  sealPrimary: string;
  sealBorder: string;
  flameOuter: string;
  flameMid: string;
  flameCore: string;
  vortexA: string;
  vortexB: string;
  rainbow: boolean;
  flameIntensity: number;
  label: string;
}

const RAINBOW_STOPS = ['#FF4F7B', '#FB923C', '#FDE047', '#34D399', '#38BDF8', '#A855F7'];

export function getContractFlamePalette(rarity: CharacterRarity): ContractFlamePalette {
  switch (rarity) {
    case 'SS':
      return {
        sealPrimary: '#38BDF8',
        sealBorder: '#FDE047',
        flameOuter: '#EC4899',
        flameMid: '#38BDF8',
        flameCore: '#FEF9C3',
        vortexA: '#F472B6',
        vortexB: '#38BDF8',
        rainbow: true,
        flameIntensity: 1.35,
        label: 'HỢP ĐỒNG HUYỀN THOẠI SS · LỬA CẦU VỒNG',
      };
    case 'S+':
      return {
        sealPrimary: '#F59E0B',
        sealBorder: '#FEF08A',
        flameOuter: '#EA580C',
        flameMid: '#FBBF24',
        flameCore: '#FFFBEB',
        vortexA: '#FBBF24',
        vortexB: '#FB923C',
        rainbow: false,
        flameIntensity: 1.18,
        label: 'HỢP ĐỒNG S+ · LỬA VÀNG RỰC RỠ',
      };
    case 'S':
      return {
        sealPrimary: '#9333EA',
        sealBorder: '#E9D5FF',
        flameOuter: '#6D28D9',
        flameMid: '#C084FC',
        flameCore: '#FAF5FF',
        vortexA: '#A855F7',
        vortexB: '#818CF8',
        rainbow: false,
        flameIntensity: 1.0,
        label: 'HỢP ĐỒNG HẠNG S · LỬA TÍM HUYỀN ẢO',
      };
    case 'A':
      return {
        sealPrimary: '#2563EB',
        sealBorder: '#BAE6FD',
        flameOuter: '#1D4ED8',
        flameMid: '#38BDF8',
        flameCore: '#F0F9FF',
        vortexA: '#38BDF8',
        vortexB: '#60A5FA',
        rainbow: false,
        flameIntensity: 0.82,
        label: 'HỢP ĐỒNG HẠNG A · LỬA XANH DƯƠNG',
      };
    case 'B':
      return {
        sealPrimary: '#10B981',
        sealBorder: '#A7F3D0',
        flameOuter: '#059669',
        flameMid: '#34D399',
        flameCore: '#ECFDF5',
        vortexA: '#34D399',
        vortexB: '#6EE7B7',
        rainbow: false,
        flameIntensity: 0.45,
        label: 'HỢP ĐỒNG HẠNG B',
      };
    default:
      return {
        sealPrimary: '#64748B',
        sealBorder: '#CBD5E1',
        flameOuter: '#475569',
        flameMid: '#94A3B8',
        flameCore: '#F8FAFC',
        vortexA: '#94A3B8',
        vortexB: '#CBD5E1',
        rainbow: false,
        flameIntensity: 0.25,
        label: 'HỢP ĐỒNG CHIÊU MỘ',
      };
  }
}

export function getContractImpactDurationSec(rarity: CharacterRarity): number {
  switch (rarity) {
    case 'SS':
      return 3.25;
    case 'S+':
      return 2.95;
    case 'S':
      return 2.65;
    case 'A':
      return 2.3;
    default:
      return 1.55;
  }
}

export interface ContractImpactCallbacks {
  onPenSign?: () => void;
  onStampSlam?: () => void;
  onFlameIgnite?: () => void;
}

/**
 * Renders the complete Frame 01 -> Frame 07 contract ritual for Stage 1 of Gacha Pull.
 */
export function renderContractPullImpact(
  ctx: CanvasRenderingContext2D,
  cssW: number,
  cssH: number,
  t: number,
  rarity: CharacterRarity,
  leadChar: CharacterData,
  leadRig: CharacterRig,
  fxState: GachaRevealCanvasState,
  callbacks: ContractImpactCallbacks
): { phaseLabel: string; done: boolean } {
  const dur = getContractImpactDurationSec(rarity);
  const u = Math.max(0, Math.min(1, t / dur));
  const pal = getContractFlamePalette(rarity);

  // Normalized phase boundaries matching storyboard frames 01..07
  const signEnd = 0.25; // Frame 01: Pen signing
  const stampHit = 0.34; // Frame 02: Red brass stamp slams down
  const burnStart = 0.44; // Frame 03-06: Paper chars & flames ignite by highest rarity
  const vortexStart = 0.78; // Frame 07: Energy vortex + spiker silhouette flash

  // One-shot audio & particle triggers (reuses fxState flags cleanly)
  if (!fxState.swoopFired && u >= 0.03) {
    fxState.swoopFired = true;
    callbacks.onPenSign?.();
  }
  if (!fxState.impactFired && u >= stampHit) {
    fxState.impactFired = true;
    callbacks.onStampSlam?.();
    fxState.triggerShake(rarity === 'SS' || rarity === 'S+' ? 10 : 6, 220);
  }
  if (!fxState.shatterFired && u >= burnStart) {
    fxState.shatterFired = true;
    callbacks.onFlameIgnite?.();
    if (rarity === 'S+' || rarity === 'SS') {
      fxState.triggerShake(rarity === 'SS' ? 12 : 8, 360);
    }
  }

  const cx = cssW * 0.5;
  const cy = cssH * 0.5;
  const deskDarkness =
    u < burnStart
      ? 0
      : u < vortexStart
        ? Math.min(0.76, ((u - burnStart) / (vortexStart - burnStart)) * 0.85)
        : 0.92;

  // =========================================================================
  // 1. CLUB WOODEN DESK BACKGROUND (Frames 01..06)
  // =========================================================================
  if (u < vortexStart + 0.08) {
    const deskGrad = ctx.createLinearGradient(0, 0, cssW, cssH);
    deskGrad.addColorStop(0, '#5E3D26');
    deskGrad.addColorStop(0.5, '#7A5033');
    deskGrad.addColorStop(1, '#4A2F1C');
    ctx.fillStyle = deskGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Subtle wooden plank lines
    ctx.strokeStyle = 'rgba(42, 24, 12, 0.26)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      const y = (cssH / 6) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(cssW, y + 18);
      ctx.stroke();
    }

    // Dim desk dramatically once rarity flames ignite
    if (deskDarkness > 0.01) {
      ctx.fillStyle = `rgba(10, 8, 22, ${deskDarkness.toFixed(3)})`;
      ctx.fillRect(0, 0, cssW, cssH);
    }

    // =======================================================================
    // 2. CLIPBOARD + "HỢP ĐỒNG CHIÊU MỘ CẦU THỦ" PAPER
    // =======================================================================
    const boardW = Math.min(cssW * 0.56, 360);
    const boardH = Math.min(cssH * 0.68, 430);
    const tilt = -0.14;
    const burnU = u >= burnStart ? Math.min(1, (u - burnStart) / (vortexStart - burnStart)) : 0;
    const zoomScale =
      u < stampHit
        ? 1.0
        : u < burnStart
          ? 1.0 + Math.sin(((u - stampHit) / (burnStart - stampHit)) * Math.PI) * 0.05
          : 1.0 + burnU * 0.14;

    ctx.save();
    ctx.translate(cx, cy + 8);
    ctx.rotate(tilt);
    ctx.scale(zoomScale, zoomScale);

    // Clipboard drop shadow
    ctx.fillStyle = 'rgba(12, 8, 6, 0.42)';
    ctx.beginPath();
    ctx.roundRect(-boardW * 0.5 + 10, -boardH * 0.5 + 14, boardW, boardH, 14);
    ctx.fill();

    // Clipboard backing
    ctx.fillStyle = u >= burnStart ? '#2F384A' : '#8B6244';
    ctx.strokeStyle = '#231C2D';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-boardW * 0.5, -boardH * 0.5, boardW, boardH, 12);
    ctx.fill();
    ctx.stroke();

    // Top metallic clip
    ctx.fillStyle = '#CBD5E1';
    ctx.strokeStyle = '#231C2D';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-boardW * 0.22, -boardH * 0.5 - 12, boardW * 0.44, 28, 6);
    ctx.fill();
    ctx.stroke();

    // Cream contract paper (shrinks slightly at bottom-right as flames char edges)
    const pad = 16;
    const pw = boardW - pad * 2;
    const ph = boardH - pad * 2 - 8;
    const px = -pw * 0.5;
    const py = -ph * 0.5 + 8;

    const paperGrad = ctx.createLinearGradient(px, py, px + pw, py + ph);
    paperGrad.addColorStop(0, '#FFFDF7');
    paperGrad.addColorStop(0.75, '#F6EFE1');
    paperGrad.addColorStop(1, burnU > 0 ? '#E2D0B8' : '#EFE5D1');
    ctx.fillStyle = paperGrad;
    ctx.strokeStyle = burnU > 0.1 ? '#3A2318' : '#3B302A';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 4);
    ctx.fill();
    ctx.stroke();

    // Contract Header Typography
    ctx.fillStyle = '#1E293B';
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(boardW * 0.056)}px "Be Vietnam Pro", Outfit, sans-serif`;
    ctx.fillText('HỢP ĐỒNG', 0, py + ph * 0.14);
    ctx.fillText('CHIÊU MỘ CẦU THỦ', 0, py + ph * 0.21);

    // Subtle Skyline Spike sub-header & clause lines
    ctx.fillStyle = '#64748B';
    ctx.font = `800 ${Math.round(boardW * 0.028)}px "JetBrains Mono", monospace`;
    ctx.fillText('SKYLINE SPIKE · OFFICIAL CONTRACT', 0, py + ph * 0.265);

    ctx.strokeStyle = 'rgba(30, 41, 59, 0.24)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 6; row++) {
      const ly = py + ph * (0.34 + row * 0.062);
      const rightEdge = row === 5 ? px + pw * 0.58 : px + pw * 0.86;
      ctx.beginPath();
      ctx.moveTo(px + pw * 0.14, ly);
      ctx.lineTo(rightEdge, ly);
      ctx.stroke();
    }

    // Signature baseline
    const sigY = py + ph * 0.82;
    const sigX0 = px + pw * 0.14;
    const sigX1 = px + pw * 0.56;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sigX0, sigY);
    ctx.lineTo(sigX1, sigY);
    ctx.stroke();

    // Animated cursive signature stroke (Frame 01)
    const signProgress = Math.max(0, Math.min(1, u / signEnd));
    if (signProgress > 0.02) {
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const steps = Math.max(2, Math.floor(signProgress * 28));
      for (let i = 0; i <= steps; i++) {
        const s = i / 28;
        const sx = sigX0 + 6 + s * (sigX1 - sigX0 - 14);
        const sy =
          sigY -
          8 +
          Math.sin(s * Math.PI * 5.2) * (9 * (1 - s * 0.45)) -
          Math.cos(s * Math.PI * 2.1) * 3;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      // Draw animated fountain pen while signing
      if (u < signEnd + 0.04) {
        const tipS = signProgress;
        const tipX = sigX0 + 6 + tipS * (sigX1 - sigX0 - 14);
        const tipY = sigY - 8 + Math.sin(tipS * Math.PI * 5.2) * (9 * (1 - tipS * 0.45));
        const liftOff = u > signEnd ? ((u - signEnd) / 0.04) * 26 : 0;
        ctx.save();
        ctx.translate(tipX + liftOff, tipY - liftOff);
        ctx.rotate(-0.62);
        // Gold nib + dark body
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(14, -4);
        ctx.lineTo(14, 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(13, -5, 76, 10, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FBBF24';
        ctx.fillRect(28, -5, 5, 10);
        ctx.restore();
      }
    }

    // Stamp target circle (bottom-right)
    const sealX = px + pw * 0.74;
    const sealY = py + ph * 0.78;
    const sealR = Math.round(boardW * 0.105);

    if (u >= stampHit) {
      // Stamped Seal Mark: starts red volleyball seal -> transforms to Rarity Crest on burn!
      const isRarityLit = u >= burnStart;
      const sealColor = isRarityLit
        ? pal.rainbow
          ? RAINBOW_STOPS[Math.floor(t * 10) % RAINBOW_STOPS.length]
          : pal.sealPrimary
        : '#DC2626';

      ctx.save();
      ctx.translate(sealX, sealY);
      ctx.strokeStyle = sealColor;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, sealR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, sealR - 5, 0, Math.PI * 2);
      ctx.stroke();

      if (isRarityLit) {
        // Glowing rarity badge inside stamped seal (A / S / S+ / SS)
        ctx.fillStyle = sealColor;
        ctx.font = `900 ${Math.round(sealR * 1.05)}px "Anton", Outfit, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rarity, 0, 2);
      } else {
        // Red volleyball seam emblem on initial stamp
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, sealR * 0.56, 0, Math.PI * 2);
        ctx.moveTo(-sealR * 0.45, -sealR * 0.25);
        ctx.quadraticCurveTo(0, 0, sealR * 0.45, -sealR * 0.25);
        ctx.moveTo(-sealR * 0.45, sealR * 0.25);
        ctx.quadraticCurveTo(0, 0, sealR * 0.45, sealR * 0.25);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Frame 02: Wooden-handled brass stamp slamming down & lifting away
    if (u >= signEnd && u < burnStart + 0.04) {
      const slamU =
        u < stampHit
          ? (u - signEnd) / (stampHit - signEnd)
          : Math.max(0, 1 - (u - stampHit) / (burnStart - stampHit));
      const dropDist = u < stampHit ? (1 - slamU * slamU) * 140 : (1 - slamU) * 160;
      const stampAlpha = u >= burnStart ? Math.max(0, 1 - (u - burnStart) / 0.04) : 1;

      ctx.save();
      ctx.globalAlpha = stampAlpha;
      ctx.translate(sealX + dropDist * 0.25, sealY - dropDist);
      // Brass base
      ctx.fillStyle = '#D99B38';
      ctx.strokeStyle = '#231C2D';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, sealR * 0.95, sealR * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Turned wood handle
      ctx.fillStyle = '#8C522B';
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.quadraticCurveTo(-18, -36, -12, -56);
      ctx.quadraticCurveTo(0, -68, 12, -56);
      ctx.quadraticCurveTo(18, -36, 10, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Stamp Red Shockwave + Comic Speedlines (Frame 02 impact)
    if (u >= stampHit && u < stampHit + 0.14) {
      const su = (u - stampHit) / 0.14;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#EF4444';
      ctx.globalAlpha = (1 - su) * 0.9;
      ctx.lineWidth = Math.max(2, (1 - su) * 10);
      ctx.beginPath();
      ctx.arc(sealX, sealY, sealR + su * boardW * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const r1 = sealR + 12 + su * 28;
        const r2 = r1 + 36 + (i % 3) * 18;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(sealX + Math.cos(ang) * r1, sealY + Math.sin(ang) * r1);
        ctx.lineTo(sealX + Math.cos(ang) * r2, sealY + Math.sin(ang) * r2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // =======================================================================
    // 3. RARITY FLAME IGNITION AROUND CONTRACT EDGES (Frames 03..06)
    // =======================================================================
    if (burnU > 0) {
      // Charred scorching perimeter along paper edges
      ctx.save();
      ctx.strokeStyle = `rgba(38, 22, 16, ${Math.min(0.85, burnU * 1.1).toFixed(3)})`;
      ctx.lineWidth = 6 + burnU * 12;
      ctx.beginPath();
      ctx.roundRect(px + 2, py + 2, pw - 4, ph - 4, 6);
      ctx.stroke();
      ctx.restore();

      // Dynamic multi-tongue rarity flames licking upward around the paper perimeter
      const flameCount = Math.round(18 + pal.flameIntensity * 14);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < flameCount; i++) {
        const frac = i / flameCount;
        // Distribute along bottom, left, and right edges of paper
        let fx: number;
        let fy: number;
        if (frac < 0.36) {
          const k = frac / 0.36;
          fx = px + k * pw;
          fy = py + ph;
        } else if (frac < 0.68) {
          const k = (frac - 0.36) / 0.32;
          fx = px;
          fy = py + ph - k * ph * Math.min(1, burnU * 1.25);
        } else {
          const k = (frac - 0.68) / 0.32;
          fx = px + pw;
          fy = py + ph - k * ph * Math.min(1, burnU * 1.25);
        }
        const wave = Math.sin(t * 14 + i * 2.1);
        const h = (26 + (i % 4) * 14 + wave * 10) * burnU * pal.flameIntensity;
        const w = (10 + (i % 3) * 5) * (0.65 + burnU * 0.5);
        const outerCol = pal.rainbow
          ? RAINBOW_STOPS[(i + Math.floor(t * 8)) % RAINBOW_STOPS.length]
          : pal.flameOuter;
        const midCol = pal.rainbow
          ? RAINBOW_STOPS[(i + 2 + Math.floor(t * 8)) % RAINBOW_STOPS.length]
          : pal.flameMid;

        // Outer flame tongue
        ctx.fillStyle = outerCol;
        ctx.globalAlpha = 0.65 * Math.min(1, burnU * 2.2);
        ctx.beginPath();
        ctx.moveTo(fx - w, fy + 4);
        ctx.quadraticCurveTo(fx - w * 0.5 + wave * 5, fy - h * 0.65, fx + wave * 7, fy - h);
        ctx.quadraticCurveTo(fx + w * 0.5 + wave * 4, fy - h * 0.55, fx + w, fy + 4);
        ctx.closePath();
        ctx.fill();

        // Bright inner flame tongue
        ctx.fillStyle = midCol;
        ctx.globalAlpha = 0.78 * Math.min(1, burnU * 2.2);
        ctx.beginPath();
        ctx.moveTo(fx - w * 0.52, fy + 2);
        ctx.quadraticCurveTo(fx + wave * 3, fy - h * 0.5, fx + wave * 4, fy - h * 0.68);
        ctx.quadraticCurveTo(fx + w * 0.4, fy - h * 0.4, fx + w * 0.52, fy + 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Spawn rising flame sparks into shared bounded particle pool
      if (Math.random() < 0.45 * pal.flameIntensity) {
        const sparkCol = pal.rainbow
          ? RAINBOW_STOPS[Math.floor(Math.random() * RAINBOW_STOPS.length)]
          : Math.random() < 0.5
            ? pal.flameCore
            : pal.flameMid;
        fxState.spawnParticle({
          kind: 'spark',
          x: cx + (Math.random() - 0.5) * boardW * 0.95,
          y: cy + (Math.random() - 0.2) * boardH * 0.6,
          vx: (Math.random() - 0.5) * 90,
          vy: -120 - Math.random() * 140 * pal.flameIntensity,
          gravity: -25,
          size: 6 + Math.random() * 7,
          rot: Math.random() * Math.PI,
          vRot: 3.5,
          life: 0.65,
          color: sparkCol,
          alpha: 0.95,
        });
      }
    }

    ctx.restore();

    // Soft additive rarity aura glow behind burning clipboard
    if (burnU > 0.05) {
      const orb = getGlowOrbSprite(pal.flameMid);
      if (orb) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(0.62, burnU * 0.65);
        const orbSize = Math.min(cssW, cssH) * (0.72 + burnU * 0.35);
        ctx.drawImage(orb, cx - orbSize * 0.5, cy - orbSize * 0.5, orbSize, orbSize);
        ctx.restore();
      }
    }
  }

  // =========================================================================
  // 4. FRAME 07 — KÍCH HOẠT HỢP ĐỒNG (ENERGY VORTEX + SILHOUETTE LEAP + FLASH)
  // =========================================================================
  if (u >= vortexStart) {
    const vu = Math.min(1, (u - vortexStart) / (1 - vortexStart));
    ctx.fillStyle = '#090D1A';
    ctx.fillRect(0, 0, cssW, cssH);

    // Swirling energy ribbons colored by highest rarity
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rings = pal.rainbow ? 12 : 8;
    const maxR = Math.min(cssW, cssH) * 0.52;
    for (let i = 0; i < rings; i++) {
      const startAng = vu * 5.2 + (i / rings) * Math.PI * 2;
      const rad = maxR * (0.28 + (i % 4) * 0.19) * (0.65 + vu * 0.45);
      ctx.strokeStyle = pal.rainbow
        ? RAINBOW_STOPS[i % RAINBOW_STOPS.length]
        : i % 2 === 0
          ? pal.vortexA
          : pal.vortexB;
      ctx.lineWidth = 4 + (i % 3) * 2.5;
      ctx.globalAlpha = (1 - vu * 0.35) * 0.72;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, startAng, startAng + Math.PI * 0.78);
      ctx.stroke();
    }
    ctx.restore();

    // Glowing spiker silhouette leaping in center of vortex
    const sScale = (cssH / 235) * (0.98 + vu * 0.24);
    drawRevealCharacterWithSilhouette(
      ctx,
      leadRig,
      leadChar,
      cx,
      cy + cssH * 0.24,
      sScale,
      1,
      1,
      vu > 0.7 ? (vu - 0.7) / 0.3 : 0,
      pal.rainbow ? '#FEF08A' : pal.flameMid
    );

    // Final climax flash transitioning smoothly into Banner Reveal
    if (vu > 0.68) {
      const flashA = Math.min(1, (vu - 0.68) / 0.32);
      ctx.fillStyle = pal.flameCore;
      ctx.globalAlpha = flashA * 0.94;
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.globalAlpha = 1;
    }
  }

  renderParticles(ctx, fxState);

  const phaseLabel =
    u < signEnd
      ? 'Đang ký hợp đồng chiêu mộ...'
      : u < burnStart
        ? 'Đóng mộc xác nhận hợp đồng!'
        : u < vortexStart
          ? pal.label
          : 'Kích hoạt hợp đồng — Chuẩn bị xuất hiện!';

  return { phaseLabel, done: u >= 1 };
}
