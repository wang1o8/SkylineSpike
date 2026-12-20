import { useEffect, useState } from 'react';
import { getPrimarySoundEngine, type AudioDebugSnapshot } from '../game/audio';
import type { AudioBusName, SkillAudioElement } from '../game/audioConfig';

// Interactive F3 Audio Debug Panel:
// - Displays live concurrent voice count vs cap (16 mobile / 32 desktop) & pre-baked buffer memory
// - Displays per-bus levels (master, music, sfx, ui, ambience, voice), ducking & rally state
// - Logs last 10 audio events (name, age, priority, bus, status: played / cooldown / voice_cut / muted)
// - Provides audition buttons for individual match/skill/UI events + one-click Simulated Rally escalation

interface AudioDebugPanelProps {
  visible: boolean;
}

const BUS_ORDER: { id: AudioBusName; label: string; color: string }[] = [
  { id: 'master', label: 'MST', color: '#FFD447' },
  { id: 'music', label: 'BGM', color: '#60A5FA' },
  { id: 'sfx', label: 'SFX', color: '#F97316' },
  { id: 'ui', label: 'UI', color: '#A78BFA' },
  { id: 'ambience', label: 'AMB', color: '#34D399' },
  { id: 'voice', label: 'VOX', color: '#FB7185' },
];

const ELEMENTS: { id: SkillAudioElement; label: string; charId: string }[] = [
  { id: 'lightning', label: 'Sét (Nishi)', charId: 'nishikawa' },
  { id: 'fire', label: 'Lửa (Akira)', charId: 'akira' },
  { id: 'star', label: 'Sao (Celeste)', charId: 'celeste' },
  { id: 'shield', label: 'Khiên (Valk)', charId: 'valkyrie' },
  { id: 'ice', label: 'Băng (NC)', charId: 'nc_nhan' },
  { id: 'wind', label: 'Gió (CN)', charId: 'cn_nghiem' },
];

export function AudioDebugPanel({ visible }: AudioDebugPanelProps) {
  const [snap, setSnap] = useState<AudioDebugSnapshot | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [tab, setTab] = useState<'log' | 'match' | 'skill' | 'ui'>('log');
  const [selectedElem, setSelectedElem] = useState<SkillAudioElement>('lightning');
  const [nowMs, setNowMs] = useState(() =>
    typeof performance !== 'undefined' ? performance.now() : Date.now()
  );

  useEffect(() => {
    if (!visible) return;
    const poll = () => {
      const eng = getPrimarySoundEngine();
      if (eng) {
        setSnap(eng.getDebugSnapshot());
        setNowMs(typeof performance !== 'undefined' ? performance.now() : Date.now());
      }
    };
    poll();
    const id = setInterval(poll, 120);
    return () => clearInterval(id);
  }, [visible]);

  if (!visible || !snap) return null;

  const runAudio = (fn: (eng: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => void) => {
    const eng = getPrimarySoundEngine();
    if (!eng) return;
    eng.unlock();
    fn(eng);
    setSnap(eng.getDebugSnapshot());
  };

  const ramMb =
    snap.bufferStats.isWarmedUp && snap.bufferStats.estimatedBytes > 0
      ? snap.bufferStats.estimatedMB.toFixed(2)
      : snap.plannedMemory.estimatedMB.toFixed(2);
  const bufCount = snap.bufferStats.isWarmedUp
    ? snap.bufferStats.totalBuffers
    : snap.plannedMemory.bufferCount;

  return (
    <div
      data-testid="f3-audio-debug-panel"
      className="pointer-events-auto fixed right-2 bottom-2 z-50 w-[338px] max-w-[92vw] border-2 border-[#FFD447] bg-[#14101A]/94 font-mono text-[10px] text-[#F8FAFC] shadow-[4px_4px_0_#000] backdrop-blur-xs select-none"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/15 bg-[#1F172A] px-2 py-1">
        <div className="flex items-center gap-1.5">
          <span className="font-black tracking-wide text-[#FFD447]">F3 AUDIO</span>
          <span className="border border-white/25 bg-black/40 px-1 py-0.5 text-[9px] font-bold">
            V:{snap.activeVoices}/{snap.maxVoices} {snap.isMobile ? 'MOB' : 'DSK'}
          </span>
          <span className="text-[9px] text-emerald-300">
            {bufCount}b · {ramMb}MB
          </span>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="cursor-pointer border border-white/30 bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-white hover:bg-white/20"
        >
          {collapsed ? 'MỞ' : 'THU'}
        </button>
      </div>

      {!collapsed && (
        <div className="flex flex-col gap-1.5 p-2">
          {/* Status Strip + Simulated Rally CTA */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1 text-[9px] text-white/80">
              <span>CTX:{snap.contextState}</span>
              <span>· DUCK:{Math.round(snap.duckLevel * 100)}%</span>
              <span>
                · RALLY:{snap.rallyCount}
                {snap.rallyDrumActive ? ' [DRUM]' : ''}
              </span>
              {snap.hitStopActive && <span className="font-bold text-amber-300">· HITSTOP</span>}
            </div>
            <button
              type="button"
              data-testid="btn-f3-sim-rally"
              onClick={() => runAudio((e) => e.playSimulatedRally())}
              className="shrink-0 cursor-pointer border border-[#FFD447] bg-[#FFD447] px-2 py-0.5 text-[9px] font-black text-[#14101A] hover:brightness-110"
            >
              ▶ RALLY GIẢ
            </button>
          </div>

          {/* Bus Level Meters */}
          <div className="grid grid-cols-6 gap-1 border border-white/12 bg-black/35 p-1">
            {BUS_ORDER.map((b) => {
              const lvl = Math.max(0, Math.min(1, snap.busLevels[b.id] ?? 0));
              return (
                <div key={b.id} className="flex flex-col items-center gap-0.5">
                  <div className="h-1.5 w-full overflow-hidden bg-white/12">
                    <div
                      className="h-full transition-all duration-100"
                      style={{ width: `${Math.round(lvl * 100)}%`, backgroundColor: b.color }}
                    />
                  </div>
                  <span className="text-[8px] font-bold text-white/80">
                    {b.label} {Math.round(lvl * 100)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Sub-Tabs */}
          <div className="grid grid-cols-4 gap-1">
            {(
              [
                { id: 'log', label: 'LOG (10)' },
                { id: 'match', label: 'SÂN ĐẤU' },
                { id: 'skill', label: 'SKILL 5GĐ' },
                { id: 'ui', label: 'UI/GACHA' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`cursor-pointer border px-1 py-0.5 text-[9px] font-bold ${
                  tab === t.id
                    ? 'border-[#38BDF8] bg-[#38BDF8] text-[#14101A]'
                    : 'border-white/20 bg-white/5 text-white/80 hover:bg-white/15'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab 1: Last 10 Audio Events */}
          {tab === 'log' && (
            <div className="max-h-[152px] overflow-y-auto border border-white/12 bg-black/45 p-1">
              {snap.recentEvents.length === 0 ? (
                <div className="py-3 text-center text-[9px] text-white/50">
                  Chưa có sự kiện âm thanh. Bấm ▶ RALLY GIẢ để nghe thử.
                </div>
              ) : (
                <table className="w-full border-collapse text-[9px]">
                  <thead>
                    <tr className="border-b border-white/15 text-left text-white/50">
                      <th className="py-0.5 pr-1">Event</th>
                      <th className="py-0.5 pr-1">t</th>
                      <th className="py-0.5 pr-1">P</th>
                      <th className="py-0.5 text-right">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snap.recentEvents.slice(0, 10).map((ev) => {
                      const ageSec = Math.max(0, (nowMs - ev.timeMs) / 1000).toFixed(1);
                      const statusColor =
                        ev.status === 'played'
                          ? 'text-emerald-300'
                          : ev.status === 'cooldown'
                            ? 'text-amber-300'
                            : ev.status === 'voice_cut'
                              ? 'text-rose-400'
                              : 'text-slate-400';
                      const statusLabel =
                        ev.status === 'played'
                          ? `OK#${ev.variant}`
                          : ev.status === 'cooldown'
                            ? 'COOLDOWN'
                            : ev.status === 'voice_cut'
                              ? 'VOICE_CUT'
                              : 'MUTED';
                      return (
                        <tr key={ev.seq} className="border-b border-white/8 last:border-b-0">
                          <td className="max-w-[148px] truncate py-0.5 pr-1 font-bold text-white">
                            {ev.event}
                            {ev.detail ? (
                              <span className="font-normal text-white/50"> ({ev.detail})</span>
                            ) : null}
                          </td>
                          <td className="py-0.5 pr-1 text-white/60">-{ageSec}s</td>
                          <td className="py-0.5 pr-1 text-cyan-300">{ev.priority}</td>
                          <td className={`py-0.5 text-right font-bold ${statusColor}`}>
                            {statusLabel}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* Tab 2: Individual Match & Ball Event Audition */}
          {tab === 'match' && (
            <div className="grid grid-cols-3 gap-1">
              {[
                { label: 'Phát nhẹ', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playContact('serve_standing', 0.6, 180) },
                { label: 'Phát nhảy', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playContact('serve_jump', 0.92, 180) },
                { label: 'Nhận sạch', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playContact('receive', 0.7, 420) },
                { label: 'Hụt tay', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playContact('receive', 0.7, 420, { isMishit: true }) },
                { label: 'Chuyền', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playContact('set', 0.55, 560) },
                { label: 'Đập thường', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playContact('spike', 0.55, 700) },
                { label: 'Đập mạnh', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playContact('spike', 0.92, 720) },
                { label: 'Đập Skill', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playContact('spike', 1.0, 740, { isSkill: true }) },
                { label: 'Chắn thường', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playContact('block_normal', 0.78, 640) },
                { label: 'Chắn Kill', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playContact('block_perfect', 0.98, 640) },
                { label: 'Chạm lưới', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playNetHit(640) },
                { label: 'Sân TRONG', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playFloorBounce(0.9, 960, true) },
                { label: 'Sân NGOÀI', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playFloorBounce(0.8, 1220, false) },
                { label: 'Bóng OUT', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playBallOut(1220) },
                { label: 'Giày/Nhảy', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => { e.playShoeSqueak(0.9, 500); e.playJump(520); } },
                { label: 'Còi Phát', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playWhistleVariant('serve') },
                { label: 'Điểm / Mất', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => { e.playScoreCue('point'); e.playCrowdCheer(0.85); } },
                { label: 'Thở dài', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => { e.playScoreCue('lost'); e.playCrowdSigh(0.85); } },
                { label: 'Set Point', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playScoreCue('set_point') },
                { label: 'Match Pt', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.playScoreCue('match_point') },
                { label: 'Rally Drum', fn: (e: NonNullable<ReturnType<typeof getPrimarySoundEngine>>) => e.setRallyEscalation(snap.rallyCount >= 6 ? 0 : 8) },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={() => runAudio(btn.fn)}
                  className="cursor-pointer border border-white/20 bg-white/8 px-1 py-1 text-[9px] font-bold text-white hover:border-[#FFD447] hover:bg-white/16"
                >
                  {btn.label}
                </button>
              ))}
            </div>
          )}

          {/* Tab 3: 5-Stage Elemental Skill & Exclusive S+/SS Stingers */}
          {tab === 'skill' && (
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-3 gap-1">
                {ELEMENTS.map((el) => (
                  <button
                    key={el.id}
                    type="button"
                    onClick={() => setSelectedElem(el.id)}
                    className={`cursor-pointer border px-1 py-0.5 text-[9px] font-bold ${
                      selectedElem === el.id
                        ? 'border-[#FFD447] bg-[#FFD447] text-[#14101A]'
                        : 'border-white/20 bg-white/5 text-white/80'
                    }`}
                  >
                    {el.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-5 gap-1">
                {(['windup', 'release', 'flight', 'impact', 'aftermath'] as const).map((stage) => {
                  const charId = ELEMENTS.find((x) => x.id === selectedElem)?.charId ?? 'nishikawa';
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() =>
                        runAudio((e) =>
                          e.playSkillStage(stage, {
                            element: selectedElem,
                            characterId: charId,
                            rarity: 'S+',
                            worldX: 720,
                            dopplerDir: 1,
                          })
                        )
                      }
                      className="cursor-pointer border border-cyan-400/50 bg-cyan-500/15 px-1 py-1 text-[8px] font-black text-cyan-200 uppercase hover:bg-cyan-500/30"
                    >
                      {stage.slice(0, 5)}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-3 gap-1 border-t border-white/12 pt-1">
                {ELEMENTS.map((el) => (
                  <button
                    key={`stg-${el.charId}`}
                    type="button"
                    onClick={() =>
                      runAudio((e) =>
                        e.playSkillActivate('spike', 640, {
                          characterId: el.charId,
                          rarity: 'SS',
                        })
                      )
                    }
                    className="cursor-pointer border border-amber-400/50 bg-amber-500/15 px-1 py-1 text-[8px] font-bold text-amber-200 hover:bg-amber-500/30"
                  >
                    ★ SS {el.charId.slice(0, 6)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Tab 4: Cohesive UI Family */}
          {tab === 'ui' && (
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  ['click', 'Bấm'],
                  ['hover', 'Hover'],
                  ['tab', 'Chuyển Tab'],
                  ['open_modal', 'Mở Modal'],
                  ['close_modal', 'Đóng Modal'],
                  ['confirm', 'Xác nhận'],
                  ['back', 'Quay lại'],
                  ['error', 'Lỗi/Thiếu'],
                  ['reward', 'Nhận quà'],
                  ['level_up', 'Lên cấp'],
                  ['mail', 'Nhận Mail'],
                  ['equip', 'Trang bị'],
                ] as const
              ).map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => runAudio((e) => e.playUiSfx(kind))}
                  className="cursor-pointer border border-violet-400/40 bg-violet-500/15 px-1 py-1 text-[9px] font-bold text-violet-100 hover:bg-violet-500/30"
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
