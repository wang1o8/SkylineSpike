import {
  PC_CONTROL_PRESET_LIST,
  getPcActionLabel,
  getPcMoveLabel,
  sanitizePcControlPreset,
} from '../game/pcControls';
import {
  TOUCH_MODE_LABELS,
  getActiveTouchControlMode,
  switchTouchControlMode,
} from '../game/mobileControls';
import type { SaveData } from '../game/progression';
import type { GameSettings, PcControlPresetId, TouchControlMode } from '../game/types';
import {
  MangaButton,
  MangaCard,
  MangaModal,
  MangaTabBar,
  MangaTag,
} from './ui';

export interface TutorialPromptModalProps {
  isOpen: boolean;
  onDismiss: () => void;
  onAccept: () => void;
}

export function TutorialPromptModal({
  isOpen,
  onDismiss,
  onAccept,
}: TutorialPromptModalProps) {
  return (
    <MangaModal
      isOpen={isOpen}
      onClose={onDismiss}
      title="Làm quen điều khiển & kỹ thuật?"
      kicker="Tân thủ · 6 Bước Tương Tác"
      maxWidthClass="max-w-md"
      showHazard
      testId="tutorial-prompt-modal"
      ariaLabel="Lời mời Hướng dẫn 6 Bước"
      footer={
        <div className="flex items-center justify-end gap-2">
          <MangaButton
            variant="white"
            size="sm"
            data-testid="btn-dismiss-tutorial-prompt"
            onClick={onDismiss}
          >
            Bỏ qua
          </MangaButton>
          <MangaButton
            variant="primary"
            size="sm"
            font="anton"
            data-testid="btn-accept-tutorial-prompt"
            onClick={onAccept}
          >
            Bắt đầu ngay ▸
          </MangaButton>
        </div>
      }
    >
      <p className="text-xs leading-relaxed font-semibold text-[var(--ui-muted)]">
        Thực hành nhanh Đỡ/Slide, 3 kiểu Giao bóng, Đập 3 dải sân, Chắn lưới, Chuyền hai & Kỹ năng đặc trưng (tự động nhận diện bàn phím PC hoặc Cảm ứng).
      </p>
      <MangaCard variant="claimable" shadow="xs" className="mt-3 px-3 py-2">
        <div className="text-[10px] font-black tracking-wider text-[var(--ui-primary)] uppercase">
          Thưởng hoàn thành lần đầu
        </div>
        <div className="font-mono-num mt-0.5 text-xs font-black text-[var(--ui-ink)]">
          +350 Xu · +3 Điểm Chuyên môn (WS / MB / S)
        </div>
      </MangaCard>
    </MangaModal>
  );
}

export interface TutorialSetupModalProps {
  isOpen: boolean;
  device: 'pc' | 'mobile';
  save: SaveData;
  onChangeDevice: (device: 'pc' | 'mobile') => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onCancel: () => void;
  onLaunch: () => void;
}

export function TutorialSetupModal({
  isOpen,
  device,
  save,
  onChangeDevice,
  onUpdateSettings,
  onCancel,
  onLaunch,
}: TutorialSetupModalProps) {
  return (
    <MangaModal
      isOpen={isOpen}
      onClose={onCancel}
      title="Chọn kiểu điều khiển trước khi vào sân"
      kicker="Bước 0 · Thiết lập điều khiển"
      maxWidthClass="max-w-xl"
      showHazard
      testId="tutorial-setup-modal"
      ariaLabel="Bước 0: Chọn Kiểu Điều Khiển Hướng Dẫn"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[var(--ui-muted)]">
            Có thể đổi bất kỳ lúc nào trong Cài đặt.
          </span>
          <div className="flex items-center gap-2">
            <MangaButton
              variant="white"
              size="sm"
              data-testid="btn-cancel-tutorial-setup"
              onClick={onCancel}
            >
              Đóng
            </MangaButton>
            <MangaButton
              variant="primary"
              size="sm"
              font="anton"
              data-testid="btn-confirm-tutorial-setup"
              onClick={onLaunch}
            >
              Vào Bước 1 ▸
            </MangaButton>
          </div>
        </div>
      }
    >
      <div className="mb-3 flex justify-end">
        <MangaTabBar
          size="sm"
          activeId={device}
          onChange={(id) => onChangeDevice(id as 'pc' | 'mobile')}
          items={[
            { id: 'pc', label: 'Bàn phím PC', testId: 'tutorial-setup-tab-pc' },
            { id: 'mobile', label: 'Cảm ứng Mobile', testId: 'tutorial-setup-tab-mobile' },
          ]}
        />
      </div>

      {device === 'pc' ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {PC_CONTROL_PRESET_LIST.map((preset) => {
            const active = sanitizePcControlPreset(save.settings.pcControlPreset) === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`tutorial-pc-preset-${preset.id}`}
                onClick={() =>
                  onUpdateSettings({
                    pcControlPreset: preset.id as PcControlPresetId,
                  })
                }
                className={`ui-pressable cursor-pointer p-3 text-left ${
                  active
                    ? 'ui-ink-border-thick ui-shadow-sm bg-[var(--ui-claimable)]'
                    : 'ui-ink-border bg-[var(--ui-soft)] hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-anton text-sm tracking-wide text-[var(--ui-ink)]">
                    {preset.shortName}
                  </span>
                  {active && <MangaTag variant="equipped">ĐANG CHỌN</MangaTag>}
                </div>
                <div className="mt-2 space-y-1 text-[11px] font-semibold text-[var(--ui-muted)]">
                  <div className="flex justify-between gap-1">
                    <span>Di chuyển:</span>
                    <strong className="font-mono-num text-[var(--ui-ink)]">
                      {getPcMoveLabel(preset.id)}
                    </strong>
                  </div>
                  <div className="flex justify-between gap-1">
                    <span>Nhảy/Đập:</span>
                    <strong className="font-mono-num text-[var(--ui-ink)]">
                      {getPcActionLabel(preset.id, 'spike')}
                    </strong>
                  </div>
                  <div className="flex justify-between gap-1">
                    <span>Đỡ/Chuyền:</span>
                    <strong className="font-mono-num text-[var(--ui-ink)]">
                      {getPcActionLabel(preset.id, 'rcv')}
                    </strong>
                  </div>
                  <div className="flex justify-between gap-1">
                    <span>Cứu / Chắn:</span>
                    <strong className="font-mono-num text-[var(--ui-ink)]">
                      {getPcActionLabel(preset.id, 'slide', true)} /{' '}
                      {getPcActionLabel(preset.id, 'block', true)}
                    </strong>
                  </div>
                  <div className="flex justify-between gap-1">
                    <span>Kỹ năng:</span>
                    <strong className="font-mono-num text-[var(--ui-ink)]">
                      {getPcActionLabel(preset.id, 'skill', true)}
                    </strong>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {(
            [
              {
                mode: 'basic' as TouchControlMode,
                desc: 'Trái ◀▶ · Phải 3 nút: SPIKE, RCV (gần lưới tự CHẮN), SLIDE.',
              },
              {
                mode: 'detailed' as TouchControlMode,
                desc: 'Trái ◀▶ · Phải 4 nút tách biệt: SPIKE, RCV, SLIDE, BLOCK.',
              },
              {
                mode: 'auto' as TouchControlMode,
                desc: 'Tự di chuyển đón bóng · Trái SLIDE + GẦN · Phải RCV/CHẮN + XA.',
              },
            ] as const
          ).map((item) => {
            const active = getActiveTouchControlMode(save.settings.mobileControls) === item.mode;
            return (
              <button
                key={item.mode}
                type="button"
                data-testid={`tutorial-mobile-mode-${item.mode}`}
                onClick={() =>
                  onUpdateSettings({
                    mobileControls: switchTouchControlMode(save.settings.mobileControls, item.mode),
                    touchControlsMode: 'on',
                  })
                }
                className={`ui-pressable cursor-pointer p-3 text-left ${
                  active
                    ? 'ui-ink-border-thick ui-shadow-sm bg-[var(--ui-claimable)]'
                    : 'ui-ink-border bg-[var(--ui-soft)] hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-anton text-sm tracking-wide text-[var(--ui-ink)]">
                    {TOUCH_MODE_LABELS[item.mode]}
                  </span>
                  {active && <MangaTag variant="equipped">ĐANG CHỌN</MangaTag>}
                </div>
                <p className="mt-2 text-[11px] leading-relaxed font-semibold text-[var(--ui-muted)]">
                  {item.desc}
                </p>
              </button>
            );
          })}
        </div>
      )}
    </MangaModal>
  );
}

export interface TutorialCompleteModalProps {
  isOpen: boolean;
  rewardSummary: { firstClear: boolean; coinsAdded: number; specPointsAdded: number } | null;
  onReplay: () => void;
  onFinish: () => void;
}

export function TutorialCompleteModal({
  isOpen,
  rewardSummary,
  onReplay,
  onFinish,
}: TutorialCompleteModalProps) {
  return (
    <MangaModal
      isOpen={isOpen}
      title="Sẵn sàng ra sân!"
      kicker="Hoàn thành 6/6 Bước"
      maxWidthClass="max-w-md"
      showHazard
      testId="tutorial-complete-modal"
      ariaLabel="Hoàn thành Hướng dẫn 6 Bước"
      footer={
        <div className="flex items-center justify-center gap-2.5">
          <MangaButton
            variant="white"
            size="sm"
            data-testid="btn-tutorial-replay"
            onClick={onReplay}
          >
            Tập lại
          </MangaButton>
          <MangaButton
            variant="equipped"
            size="sm"
            font="anton"
            data-testid="btn-tutorial-finish"
            onClick={onFinish}
          >
            Về Trang chủ
          </MangaButton>
        </div>
      }
    >
      <div className="text-center">
        <p className="text-xs leading-relaxed font-semibold text-[var(--ui-muted)]">
          Bạn đã nắm vững toàn bộ kỹ thuật cơ bản và nâng cao của CLB Hinatazaka.
        </p>
        <MangaCard variant="claimable" shadow="xs" className="mt-3 px-3.5 py-2.5">
          <div className="font-mono-num text-xs font-extrabold text-[var(--ui-ink)]">
            {rewardSummary?.firstClear
              ? `Đã nhận thưởng: +${rewardSummary.coinsAdded} Xu & +${rewardSummary.specPointsAdded} Điểm Chuyên môn (WS / MB / S)!`
              : 'Đã hoàn tất ôn luyện 6/6 bước Hướng dẫn!'}
          </div>
        </MangaCard>
      </div>
    </MangaModal>
  );
}
