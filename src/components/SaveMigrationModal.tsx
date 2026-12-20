import { useState } from 'react';
import type { SaveData } from '../game/progression';
import { MangaButton, MangaCard, MangaModal } from './ui';

export interface CloudOverwriteSummary {
  level: number;
  diamonds: number;
  gold: number;
  recruitTickets: number;
  characterCount: number;
}

interface SaveMigrationModalProps {
  isOpen: boolean;
  localSave: SaveData;
  cloudConflictSummary: CloudOverwriteSummary | null;
  onConfirmMigrate: (overwriteCloud: boolean) => Promise<void>;
  onKeepCloud: () => void;
}

export function SaveMigrationModal({
  isOpen,
  localSave,
  cloudConflictSummary,
  onConfirmMigrate,
  onKeepCloud,
}: SaveMigrationModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const isOverwriteStep = Boolean(cloudConflictSummary);

  const handleMigrateClick = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onConfirmMigrate(isOverwriteStep);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Chuyển tiến trình thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MangaModal
      isOpen={isOpen}
      kicker="Đồng bộ tiến trình"
      title={
        isOverwriteStep
          ? 'Tài khoản Cloud đã có dữ liệu — Xác nhận ghi đè?'
          : 'Chuyển tiến trình lên tài khoản?'
      }
      ariaLabel="Chuyển tiến trình lên tài khoản"
      maxWidthClass="max-w-lg"
      showHazard={isOverwriteStep}
    >
      <div className="space-y-4">
        <p className="text-xs font-semibold text-[var(--ui-muted)]">
          {isOverwriteStep
            ? 'Tài khoản Cloud của bạn đã lưu tiến trình trước đó. Bạn có chắc muốn ghi đè bằng dữ liệu trên thiết bị này không? Sau khi chọn, Cloud sẽ là nguồn dữ liệu chính.'
            : 'Phát hiện dữ liệu chơi cục bộ trên thiết bị này. Máy chủ sẽ kiểm tra tính hợp lệ (nhân vật, giới hạn chỉ số/tài nguyên) trước khi lưu lên Cloud.'}
        </p>

        <div className={`grid gap-3 ${isOverwriteStep ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
          <MangaCard variant="claimable" shadow="xs" className="p-3">
            <div className="text-[11px] font-black text-[var(--ui-ink)] uppercase">
              Tiến trình cục bộ (Thiết bị)
            </div>
            <ul className="font-mono-num mt-2 space-y-1 text-xs font-bold text-[var(--ui-ink)]">
              <li>Cấp độ: Lv.{localSave.level}</li>
              <li>Kim cương: {localSave.gems.toLocaleString('vi-VN')}</li>
              <li>Vàng: {localSave.coins.toLocaleString('vi-VN')}</li>
              <li>Vé chiêu mộ: {localSave.recruitTickets.toLocaleString('vi-VN')}</li>
              <li>Nhân vật mở khóa: {localSave.unlockedCharacterIds.length}</li>
            </ul>
          </MangaCard>

          {cloudConflictSummary && (
            <MangaCard variant="soft" shadow="xs" className="p-3">
              <div className="text-[11px] font-black text-[var(--ui-primary)] uppercase">
                Tiến trình Cloud hiện có
              </div>
              <ul className="font-mono-num mt-2 space-y-1 text-xs font-bold text-[var(--ui-ink)]">
                <li>Cấp độ: Lv.{cloudConflictSummary.level}</li>
                <li>Kim cương: {cloudConflictSummary.diamonds.toLocaleString('vi-VN')}</li>
                <li>Vàng: {cloudConflictSummary.gold.toLocaleString('vi-VN')}</li>
                <li>Vé chiêu mộ: {cloudConflictSummary.recruitTickets.toLocaleString('vi-VN')}</li>
                <li>Nhân vật mở khóa: {cloudConflictSummary.characterCount}</li>
              </ul>
            </MangaCard>
          )}
        </div>

        {errorMsg && (
          <div className="ui-ink-border bg-[#FFF0EE] px-3 py-2 text-xs font-bold text-[var(--ui-danger)]">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <MangaButton
            variant={isOverwriteStep ? 'danger' : 'primary'}
            size="md"
            className="flex-1"
            disabled={submitting}
            onClick={handleMigrateClick}
          >
            {submitting
              ? 'Đang kiểm tra & đồng bộ...'
              : isOverwriteStep
                ? 'Xác nhận ghi đè Cloud'
                : 'Chuyển tiến trình lên tài khoản'}
          </MangaButton>
          <MangaButton variant="white" size="md" disabled={submitting} onClick={onKeepCloud}>
            {isOverwriteStep ? 'Giữ dữ liệu Cloud' : 'Bỏ qua, dùng dữ liệu Cloud'}
          </MangaButton>
        </div>
      </div>
    </MangaModal>
  );
}
