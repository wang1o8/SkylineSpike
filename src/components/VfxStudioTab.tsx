import { useState, useRef, useEffect } from 'react';
import { catalog, LabDirector, tabs } from '../game/vfx/labDirector';
import { getCharacterById, createAppearanceTunedCharacter } from '../game/characters';
import { CHARACTER_VFX_SPECS, getCharacterVfxSpec } from '../game/vfx/characterVfxSpec';
import type { CharacterData, VfxQualityPreset } from '../game/types';
import type { AppearanceOverridesMap } from './CharacterPreviewOverlay';
import './vfxLab.css';

interface Props {
  selectedId: string;
  onSelectCharacter: (id: string) => void;
  tunedChar: CharacterData;
  appearanceOverrides: AppearanceOverridesMap;
}
const startTab = () =>
  new URLSearchParams(location.search).get('devPreview')?.startsWith('charvfx') ? 2 : 0;
export function VfxStudioTab({
  selectedId,
  onSelectCharacter,
  tunedChar,
  appearanceOverrides,
}: Props) {
  const [tab, setTab] = useState(startTab),
    [index, setIndex] = useState(0);
  const [paused, pause] = useState(false),
    [speed, rate] = useState(1);
  const [solo, isolate] = useState(false);
  const [quality, level] = useState<VfxQualityPreset>('high');
  const [meter, setMeter] = useState({ frame: 0, total: 1, fps: 0 });
  const canvas = useRef<HTMLCanvasElement>(null),
    clock = useRef({ paused: false, speed: 1, step: 0, restart: false });
  const item = catalog[tab][index],
    id = item.owner ?? selectedId;
  const ch =
    id === tunedChar.id
      ? tunedChar
      : appearanceOverrides[id]
        ? createAppearanceTunedCharacter(getCharacterById(id), appearanceOverrides[id])
        : getCharacterById(id);
  const pick = (t: number, n: number) => {
    setTab(t);
    setIndex(n);
    const owner = catalog[t][n].owner;
    if (owner) onSelectCharacter(owner);
    clock.current.restart = true;
    clock.current.step = 0;
  };
  const toggle = () => {
    clock.current.paused = !clock.current.paused;
    pause(clock.current.paused);
  };
  const step = () => {
    clock.current.paused = true;
    pause(true);
    clock.current.step++;
  };
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    const director = new LabDirector(tab, index, ch, quality, solo);
    let last = performance.now(),
      acc = 0,
      request = 0,
      frames = 0,
      interval = last,
      fps = 0;
    const options = clock.current;
    const frame = (now: number) => {
      const elapsed = Math.min(80, Math.max(0, now - last));
      last = now;
      if (options.restart) {
        director.reset();
        acc = 0;
        options.restart = false;
      }
      if (!options.paused) acc += elapsed * options.speed * 0.06;
      const advance = director.frame === 0 || options.step > 0 || acc >= 1;
      if (advance) {
        if (options.step > 0) options.step--;
        // Never drop the one-frame contact beats, even on slower machines.
        acc = Math.max(0, Math.min(acc - 1, 1));
        director.advance(c);
        frames++;
        if (now - interval >= 500) {
          fps = Math.round((frames * 1000) / (now - interval));
          frames = 0;
          interval = now;
        }
        setMeter({ frame: director.frame, total: director.length, fps });
      }
      request = requestAnimationFrame(frame);
    };
    request = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(request);
      director.dispose();
    };
  }, [tab, index, id, quality, tunedChar, appearanceOverrides, solo]);
  const spec = getCharacterVfxSpec(id);
  return (
    <section className="fxlab" aria-label="Anime Next VFX Lab">
      <nav aria-label="VFX Lab">
        {tabs.map((label, t) => (
          <button
            key={label}
            aria-pressed={t === tab}
            onClick={() =>
              pick(
                t,
                t === 2
                  ? Math.max(
                      0,
                      catalog[t].findIndex((a) => a.owner === selectedId),
                    )
                  : 0,
              )
            }
          >
            {label}
          </button>
        ))}
      </nav>
      <div className="fxgrid">
        <aside>
          <div className="fxhead">
            {tabs[tab]} <span>{catalog[tab].length}</span>
          </div>
          <div className="fxlist">
            {catalog[tab].map((o, i) => (
              <button key={tab + '-' + i} aria-pressed={i === index} onClick={() => pick(tab, i)}>
                <b>{String(i + 1).padStart(2, '0')}</b>
                <span>
                  {o.name}
                  {o.note && tab !== 5 && <small>{o.note}</small>}
                </span>
              </button>
            ))}
          </div>
        </aside>
        <article>
          <header>
            <div>
              <small>ANIME NEXT　 /　{tabs[tab].toUpperCase()}</small>
              <h2>{item.name}</h2>
            </div>
            {(tab === 0 || tab === 1 || (tab === 6 && index < 4)) && (
              <select
                value={selectedId}
                aria-label="Nhân vật"
                onChange={(e) => onSelectCharacter(e.target.value)}
              >
                {CHARACTER_VFX_SPECS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.displayName}
                  </option>
                ))}
              </select>
            )}
            {tab === 2 && (
              <button aria-pressed={solo} onClick={() => isolate(!solo)}>
                Chỉ VFX
              </button>
            )}
            <select
              value={quality}
              aria-label="Chất lượng"
              onChange={(e) => level(e.target.value as VfxQualityPreset)}
            >
              <option value="low">Thấp</option>
              <option value="medium">Vừa</option>
              <option value="high">Cao</option>
            </select>
          </header>
          <div className="fxstage">
            <canvas ref={canvas} width={1280} height={720} aria-label={item.name} />
          </div>
          <div className="fxprogress">
            <div
              style={{
                width: (100 * meter.frame) / meter.total + '%',
                background: spec.palette[0],
              }}
            />
          </div>
          <footer>
            <button onClick={() => (clock.current.restart = true)} title="Phát lại">
              ↺
            </button>
            <button className="fxplay" onClick={toggle}>
              {paused ? '▶ Phát' : 'Ⅱ Tạm dừng'}
            </button>
            <button onClick={step}>+1F</button>
            {[0.1, 0.25, 0.5, 1].map((n) => (
              <button
                key={n}
                aria-pressed={n === speed}
                onClick={() => {
                  clock.current.speed = n;
                  rate(n);
                }}
              >
                {n}×
              </button>
            ))}
            <output>
              {meter.frame} / {meter.total} F　{paused ? 'Ⅱ' : meter.fps + ' FPS'}
            </output>
          </footer>
        </article>
      </div>
    </section>
  );
}
