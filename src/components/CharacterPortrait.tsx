import { useEffect, useRef, useState } from 'react';
import { loadSprite } from '../game/characterSprites';
import { ALL_PLAYABLE_CHARACTERS, RIGHT_TEAM_CHARACTERS, getCharacterById } from '../game/characters';
import { drawCharacterPortrait } from '../game/characterRenderer';
import { RIVAL_CLUBS } from '../game/modes';
import type { BaseAction, BaseEmotion } from '../game/storyEmotionMapper';
import type { CharacterData, ExpressionName } from '../game/types';

export type PortraitExpression = ExpressionName | BaseEmotion;

const BASE_TO_EXPRESSION_NAME: Readonly<Record<PortraitExpression, ExpressionName>> = {
  normal: 'normal',
  focused: 'focused',
  determined: 'determined',
  effort: 'effort',
  happy: 'happy',
  shocked: 'shocked',
  neutral: 'normal',
  smile: 'normal',
  proud: 'determined',
  surprised: 'shocked',
  nervous: 'shocked',
  shy: 'normal',
  tired: 'effort',
  sad_reflective: 'focused',
  annoyed: 'effort',
};

export function resolvePortraitExpression(expression?: PortraitExpression): ExpressionName {
  if (!expression) return 'determined';
  return BASE_TO_EXPRESSION_NAME[expression] ?? 'normal';
}

// Resolves any playable, default rival, or story/tournament club character by ID.
export function resolveAnyCharacter(id: string): CharacterData {
  const playable = ALL_PLAYABLE_CHARACTERS.find((c) => c.id === id);
  if (playable) return playable;
  const rightDefault = RIGHT_TEAM_CHARACTERS.find((c) => c.id === id);
  if (rightDefault) return rightDefault;
  for (const club of RIVAL_CLUBS) {
    const found = club.roster.find((c) => c.id === id);
    if (found) return found;
  }
  return getCharacterById(id);
}

interface CharacterPortraitProps {
  data?: CharacterData;
  characterId?: string;
  size?: number;
  expression?: PortraitExpression;
  action?: BaseAction;
  className?: string;
  ringColor?: string;
}

/**
 * Reusable crisp high-DPI procedural anime portrait canvas.
 * Preserves 1:1 aspect ratio so portraits never distort across desktop or mobile viewports.
 */
export function CharacterPortrait({
  data,
  characterId,
  size,
  expression = 'determined',
  action,
  className = '',
  ringColor,
}: CharacterPortraitProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [readyId, setReadyId] = useState('');
  const resolved = data ?? resolveAnyCharacter(characterId ?? 'hana');
  const canvasExpression = resolvePortraitExpression(expression);

  useEffect(() => {
    let active = true;
    void loadSprite(resolved.id).then(atlas => {
      if (active && atlas) setReadyId(resolved.id);
    });
    return () => { active = false; };
  }, [resolved.id]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const px = Math.max(96, (size ?? 64) * 2);
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, px, px);
    drawCharacterPortrait(ctx, resolved, px, px, canvasExpression);
  }, [resolved, size, canvasExpression, readyId]);

  const scaledSize = size
    ? `max(${Math.round(size * 0.85)}px, calc(var(--ui) * ${size}px))`
    : undefined;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-emotion={expression}
      data-action={action}
      className={`block aspect-square shrink-0 bg-[var(--ui-soft)] ${className}`}
      style={{
        ...(scaledSize ? { width: scaledSize, height: scaledSize } : {}),
        ...(ringColor ? { boxShadow: `0 0 0 2px ${ringColor}` } : {}),
      }}
    />
  );
}
