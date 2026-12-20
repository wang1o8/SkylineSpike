import { loadSprite } from '../game/characterSprites';
import { useEffect, useRef, useState } from 'react';
import { drawCharacter } from '../game/characterRenderer';
import { getCharacterById } from '../game/characters';
import { createInitialRig, updatePreviewRig } from '../game/rig';
import type { CharacterData, PoseName } from '../game/types';

import {
  CHARACTER_CUTOUT_MAP,
  CLUB_BACKGROUND_MAP,
  GACHA_SPLASH_BANNER_MAP,
} from '../game/characterAssets';

export { CLUB_BACKGROUND_MAP, GACHA_SPLASH_BANNER_MAP };
export const LOBBY_CHARACTER_CUTOUT_MAP = CHARACTER_CUTOUT_MAP;

// In-memory cache of downscaled, background-stripped blob/data URLs so each cutout processes once fast
const processedCutoutCache = new Map<string, string>();
const MAX_CUTOUT_HEIGHT = 560;

function stripCutoutBackgroundFast(img: HTMLImageElement): Promise<string> {
  return new Promise((resolve) => {
    try {
      const natW = img.naturalWidth || img.width;
      const natH = img.naturalHeight || img.height;
      const scale = natH > MAX_CUTOUT_HEIGHT ? MAX_CUTOUT_HEIGHT / natH : 1;
      const w = Math.max(1, Math.round(natW * scale));
      const h = Math.max(1, Math.round(natH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        resolve(img.src);
        return;
      }

      ctx.drawImage(img, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;

      // Sample solid gray backdrop from top-left pixel
      const bgR = data[0];
      const bgG = data[1];
      const bgB = data[2];
      const wmX = Math.floor(w * 0.84);
      const wmY = Math.floor(h * 0.86);

      for (let y = 0; y < h; y++) {
        const rowOffset = y * w * 4;
        const inWmY = y > wmY;
        for (let x = 0; x < w; x++) {
          const i = rowOffset + x * 4;
          if (inWmY && x > wmX) {
            data[i + 3] = 0;
            continue;
          }
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const diff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
          if (diff < 48 && Math.abs(r - g) < 18 && Math.abs(g - b) < 18) {
            data[i + 3] = 0;
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(URL.createObjectURL(blob));
            } else {
              resolve(canvas.toDataURL('image/png'));
            }
          },
          'image/png'
        );
      } else {
        resolve(canvas.toDataURL('image/png'));
      }
    } catch {
      resolve(img.src);
    }
  });
}

export function useProcessedCharacterCutout(characterId: string): {
  cutoutSrc: string | undefined;
  processedSrc: string | null;
  cutoutFailed: boolean;
} {
  const cutoutSrc = LOBBY_CHARACTER_CUTOUT_MAP[characterId];
  const [processedSrc, setProcessedSrc] = useState<string | null>(() =>
    cutoutSrc ? (processedCutoutCache.get(cutoutSrc) ?? null) : null
  );
  const [cutoutFailed, setCutoutFailed] = useState(false);

  useEffect(() => {
    setCutoutFailed(false);
    if (!cutoutSrc) {
      setProcessedSrc(null);
      return;
    }
    const cached = processedCutoutCache.get(cutoutSrc);
    if (cached) {
      setProcessedSrc(cached);
      return;
    }

    setProcessedSrc(null);
    let cancelled = false;
    const img = new Image();
    if (cutoutSrc.startsWith('http')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (cancelled) return;
      void stripCutoutBackgroundFast(img).then((result) => {
        if (cancelled) return;
        processedCutoutCache.set(cutoutSrc, result);
        setProcessedSrc(result);
      });
    };
    img.onerror = () => {
      if (cancelled) return;
      setCutoutFailed(true);
    };
    img.src = cutoutSrc;

    return () => {
      cancelled = true;
    };
  }, [cutoutSrc]);

  return { cutoutSrc, processedSrc: cutoutSrc && processedCutoutCache.get(cutoutSrc) === processedSrc ? processedSrc : null, cutoutFailed };
}

interface LobbyCharacterFigureProps {
  characterId: string;
  pose?: PoseName;
  facing?: 1 | -1;
  /** 'stage' renders full standing figure anchored at feet; 'banner' frames upper/full hero in vertical box */
  variant?: 'stage' | 'banner';
  className?: string;
}

/**
 * Renders a real full-body game character on the Lobby stage or Recruit banner:
 * - Uses fast cached background-stripped character cutout artwork when available
 * - Renders a clean procedural Canvas 2D rig (drawCharacter) if cutout artwork fails to load.
 */
export function LobbyCharacterFigure({
  characterId,
  pose = 'idle',
  facing = 1,
  variant = 'stage',
  className = '',
}: LobbyCharacterFigureProps) {
  const character: CharacterData = getCharacterById(characterId);
  const { cutoutSrc, processedSrc, cutoutFailed } = useProcessedCharacterCutout(character.id);

  // Show the rig during a slow image load and keep it if the illustration fails.
  const useCanvasRig = !processedSrc || !cutoutSrc || cutoutFailed;
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rigRef = useRef(createInitialRig(0));

  useEffect(() => {
    if (!useCanvasRig) return;
    rigRef.current = createInitialRig(0);

    const drawFrame = () => {
      const wrap = wrapRef.current;
      const canvas = canvasRef.current;
      if (!wrap || !canvas) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = Math.max(120, wrap.clientWidth);
      const cssH = Math.max(140, wrap.clientHeight);
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      updatePreviewRig(
        rigRef.current,
        pose,
        1 / 60,
        0.4,
        0,
        0,
        character.rarity === 'S+' ? 0.55 : 0.15,
        pose === 'idle' ? 'determined' : 'happy'
      );

      ctx.save();
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.scale(dpr, dpr);

      const cx = cssW * 0.5;
      const groundY = variant === 'banner' ? cssH * 0.96 : cssH * 0.94;
      const scale =
        variant === 'banner'
          ? Math.min(cssW / 86, cssH / 165) * 1.25
          : Math.min(cssW / 90, cssH / 172) * 1.16;

      ctx.translate(cx, groundY);
      ctx.scale(scale, scale);
      drawCharacter(ctx, rigRef.current, rigRef.current.blendPose, character, {
        detailLevel: 'portrait',
        x: 0,
        y: 0,
        facing,
      });
      ctx.restore();
    };

    let active = true;
    drawFrame();
    void loadSprite(character.id).then(atlas => {
      if (active && atlas) drawFrame();
    });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(drawFrame) : null;
    if (ro && wrapRef.current) {
      ro.observe(wrapRef.current);
    }
    return () => {
      active = false;
      ro?.disconnect();
    };
  }, [useCanvasRig, character, pose, facing, variant]);

  return (
    <div
      ref={wrapRef}
      className={`relative flex items-end justify-center select-none ${className}`}
    >
      {!useCanvasRig ? (
        processedSrc ? (
          <img
            src={processedSrc}
            alt={character.name}
            draggable={false}
            referrerPolicy="no-referrer"
            className={`pointer-events-none select-none object-contain ${
              variant === 'banner'
                ? 'h-[108%] w-full object-bottom'
                : 'h-full w-full object-bottom'
            }`}

          />
        ) : (
          <div className="h-full w-full" aria-hidden="true" />
        )
      ) : (
        <canvas
          ref={canvasRef}
          aria-label={character.name}
          className="pointer-events-none block h-full w-full"
        />
      )}
    </div>
  );
}
