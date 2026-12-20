import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { MangaButton, MangaModal } from './ui';

interface PwaInstallHintProps {
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  compact?: boolean;
}

export function detectIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function detectStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: fullscreen), (display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

interface PwaInstallGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
}

export function PwaInstallGuideModal({
  isOpen,
  onClose,
  canInstallPwa = false,
  onInstallPwa,
}: PwaInstallGuideModalProps) {
  const isIos = useMemo(() => detectIosDevice(), []);

  return (
    <MangaModal
      isOpen={isOpen}
      onClose={onClose}
      title="Tải & Cài đặt Ứng dụng (PWA)"
      kicker="SKYLINE SPIKE · TOÀN MÀN HÌNH"
      maxWidthClass="max-w-md"
      zIndexClass="z-[110]"
      backdropClose
      footer={
        <div className="flex items-center justify-end gap-2">
          {canInstallPwa && onInstallPwa && (
            <MangaButton
              variant="primary"
              size="sm"
              font="anton"
              onClick={() => {
                onInstallPwa();
                onClose();
              }}
            >
              CÀI ĐẶT NGAY
            </MangaButton>
          )}
          <MangaButton variant="dark" size="sm" onClick={onClose}>
            Đã hiểu
          </MangaButton>
        </div>
      }
    >
      <div className="flex flex-col gap-2.5 text-xs leading-relaxed text-[var(--ui-ink)]">
        <p className="font-bold text-[var(--ui-muted)]">
          Cài đặt <strong className="text-[var(--ui-ink)]">Skyline Spike</strong> làm ứng dụng PWA để chơi toàn màn hình, tự xoay ngang và ẩn hoàn toàn thanh địa chỉ trình duyệt:
        </p>

        {isIos ? (
          <div className="ui-ink-border bg-[var(--ui-claimable)] p-2.5">
            <div className="font-extrabold text-[var(--ui-ink)] uppercase">
              Trên iPhone / iPad (Safari):
            </div>
            <ol className="mt-1 list-inside list-decimal space-y-1 font-semibold text-[var(--ui-ink)]">
              <li>
                Nhấn nút <strong>Chia sẻ (Share)</strong> trên thanh công cụ Safari.
              </li>
              <li>
                Cuộn xuống và chọn <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong>.
              </li>
            </ol>
          </div>
        ) : (
          <div className="ui-ink-border bg-[var(--ui-claimable)] p-2.5">
            <div className="font-extrabold text-[var(--ui-ink)] uppercase">
              Trên Android / PC (Chrome, Edge, Cốc Cốc):
            </div>
            <ol className="mt-1 list-inside list-decimal space-y-1 font-semibold text-[var(--ui-ink)]">
              <li>
                Nhấn biểu tượng <strong>Cài đặt ứng dụng</strong> ở bên phải thanh địa chỉ trình duyệt (hoặc mở menu <strong>⋮</strong>).
              </li>
              <li>
                Chọn <strong>Cài đặt ứng dụng</strong> / <strong>Thêm vào Màn hình chính</strong>.
              </li>
            </ol>
          </div>
        )}

        <div className="ui-ink-border bg-[var(--ui-soft)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ui-muted)]">
          Mẹo: Nếu đang mở trong khung xem trước (iframe), hãy mở liên kết trực tiếp của trò chơi trên tab trình duyệt độc lập để hiển thị hộp thoại cài đặt PWA tự động.
        </div>
      </div>
    </MangaModal>
  );
}

export function PwaInstallHint({
  canInstallPwa,
  onInstallPwa,
  compact = false,
}: PwaInstallHintProps) {
  const [showGuide, setShowGuide] = useState(false);

  const isStandalone = useMemo(() => detectStandalonePwa(), []);

  // Already running installed as fullscreen/standalone app
  if (isStandalone) return null;

  const handleTriggerInstall = () => {
    if (canInstallPwa) {
      onInstallPwa();
    } else {
      setShowGuide(true);
    }
  };

  if (compact) {
    return (
      <>
        <button
          type="button"
          data-testid="btn-pwa-install-hint"
          onClick={handleTriggerInstall}
          title="Tải ứng dụng (PWA)"
          className="ui-pressable flex h-8 cursor-pointer items-center gap-1 border-2 border-[var(--ui-accent)] bg-[var(--ui-ink-elevated)] px-2 text-[11px] font-extrabold text-[var(--ui-accent)] hover:bg-[var(--ui-ink-hover)] sm:h-9 sm:px-2.5"
        >
          <Download className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} aria-hidden="true" />
          <span className="hidden whitespace-nowrap sm:inline">Tải ứng dụng</span>
          <span className="whitespace-nowrap sm:hidden">Tải app</span>
        </button>

        <PwaInstallGuideModal
          isOpen={showGuide}
          onClose={() => setShowGuide(false)}
          canInstallPwa={canInstallPwa}
          onInstallPwa={onInstallPwa}
        />
      </>
    );
  }

  return (
    <>
      <div
        data-testid="pwa-install-card"
        className="ui-ink-border bg-[var(--ui-claimable)] p-2.5 text-[var(--ui-ink)]"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[var(--ui-ink)]">
              Tải &amp; Cài đặt Ứng dụng (PWA)
            </div>
            <div className="text-[11px] font-semibold text-[var(--ui-muted)]">
              {canInstallPwa
                ? 'Cài thành ứng dụng toàn màn hình (không thanh trình duyệt).'
                : 'Cài đặt trò chơi ra màn hình chính để chơi toàn màn hình.'}
            </div>
          </div>
          <MangaButton variant="cobalt" size="sm" onClick={handleTriggerInstall}>
            {canInstallPwa ? 'Tải PWA' : 'Hướng dẫn cài'}
          </MangaButton>
        </div>
      </div>

      <PwaInstallGuideModal
        isOpen={showGuide}
        onClose={() => setShowGuide(false)}
        canInstallPwa={canInstallPwa}
        onInstallPwa={onInstallPwa}
      />
    </>
  );
}
