import { useState, type FormEvent } from 'react';
import type { CloudPlayerProfile } from '../firebase/cloudAdapter';
import {
  isAdminSeedUid,
  seedInitialGiftcodesAsAdmin,
  validateUsernameClient,
} from '../firebase/cloudService';
import { MangaButton, MangaCard, MangaModal, MangaTabBar, MangaTag } from './ui';

interface AuthAccountModalProps {
  isOpen: boolean;
  uid: string | null;
  username: string | null;
  profile: CloudPlayerProfile | null;
  unclaimedMailCount: number;
  onClose: () => void;
  onLogin: (username: string, password: string) => Promise<void>;
  onRegister: (username: string, password: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onOpenMailbox: () => void;
}

export function AuthAccountModal({
  isOpen,
  uid,
  username,
  profile,
  unclaimedMailCount,
  onClose,
  onLogin,
  onRegister,
  onLogout,
  onOpenMailbox,
}: AuthAccountModalProps) {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [inputUsername, setInputUsername] = useState('');
  const [inputPassword, setInputPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [seedNotice, setSeedNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const isSignedIn = Boolean(uid);
  const hasDebug = Boolean(profile?.unlockedFeatures?.includes('debug'));
  const showAdminSeed = isAdminSeedUid(uid);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (tab === 'register') {
      const check = validateUsernameClient(inputUsername);
      if (!check.ok) {
        setErrorMsg(check.error ?? 'Tên đăng nhập không hợp lệ');
        return;
      }
      if (inputPassword.length < 6) {
        setErrorMsg('Mật khẩu phải có tối thiểu 6 ký tự');
        return;
      }
      if (inputPassword !== confirmPassword) {
        setErrorMsg('Mật khẩu nhập lại không khớp');
        return;
      }
    } else {
      if (!inputUsername.trim() || !inputPassword) {
        setErrorMsg('Sai tên hoặc mật khẩu');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (tab === 'login') {
        await onLogin(inputUsername, inputPassword);
      } else {
        await onRegister(inputUsername, inputPassword);
      }
      setInputPassword('');
      setConfirmPassword('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Có lỗi xảy ra, vui lòng thử lại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogoutClick = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onLogout();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể đăng xuất');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MangaModal
      isOpen={isOpen}
      onClose={onClose}
      kicker="Cloud Account · Firebase"
      title={isSignedIn ? `Tài khoản @${username ?? profile?.username ?? uid}` : 'Đăng nhập tài khoản'}
      ariaLabel="Tài khoản Cloud"
      maxWidthClass="max-w-md"
    >
      {isSignedIn ? (
        <div className="space-y-3.5">
          <MangaCard variant="soft" shadow="xs" className="p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold text-[var(--ui-muted)]">Tên đăng nhập</div>
                <div className="font-mono-num text-base font-black text-[var(--ui-ink)]">
                  @{username ?? profile?.username ?? uid}
                </div>
              </div>
              <MangaTag variant="equipped">Đã đồng bộ Cloud</MangaTag>
            </div>

            {profile && (
              <div className="mt-3 grid grid-cols-3 gap-2 border-t-2 border-[var(--ui-ink)]/15 pt-3 text-center">
                <div className="ui-ink-border bg-white px-2 py-1.5">
                  <div className="text-[10px] font-bold text-[var(--ui-muted)]">Kim cương</div>
                  <div className="font-mono-num text-sm font-black text-[var(--ui-primary)]">
                    {profile.diamonds.toLocaleString('vi-VN')}
                  </div>
                </div>
                <div className="ui-ink-border bg-white px-2 py-1.5">
                  <div className="text-[10px] font-bold text-[var(--ui-muted)]">Vàng</div>
                  <div className="font-mono-num text-sm font-black text-[var(--ui-ink)]">
                    {profile.gold.toLocaleString('vi-VN')}
                  </div>
                </div>
                <div className="ui-ink-border bg-white px-2 py-1.5">
                  <div className="text-[10px] font-bold text-[var(--ui-muted)]">Vé chiêu mộ</div>
                  <div className="font-mono-num text-sm font-black text-[var(--ui-danger)]">
                    {profile.recruitTickets.toLocaleString('vi-VN')}
                  </div>
                </div>
              </div>
            )}

            {hasDebug && (
              <div className="ui-ink-border mt-3 bg-[var(--ui-ink)] px-3 py-1.5 text-xs font-extrabold text-[var(--ui-accent)]">
                Quyền Debug F3 / F4 đã mở khóa
              </div>
            )}

            {showAdminSeed && (
              <div className="ui-ink-border mt-3 bg-white p-3">
                <div className="text-[11px] font-black text-[var(--ui-primary)] uppercase">
                  Admin Seed tạm (Spark)
                </div>
                <p className="mt-0.5 text-[11px] font-semibold text-[var(--ui-muted)]">
                  Ghi 4 giftcode mặc định (welcome, mrbeast, DEBUG, AdminCumming) vào Firestore.
                </p>
                <MangaButton
                  variant="cobalt"
                  size="sm"
                  fullWidth
                  disabled={submitting}
                  className="mt-2"
                  onClick={async () => {
                    setSubmitting(true);
                    setErrorMsg(null);
                    setSeedNotice(null);
                    try {
                      const res = await seedInitialGiftcodesAsAdmin();
                      setSeedNotice(`Đã nạp thành công ${res.seededCount} giftcode vào Firestore!`);
                    } catch (err) {
                      setErrorMsg(err instanceof Error ? err.message : 'Seed giftcode thất bại');
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                >
                  Seed 4 Giftcode lên Firestore
                </MangaButton>
                {seedNotice && (
                  <div className="mt-2 text-[11px] font-bold text-[var(--ui-equipped)]">{seedNotice}</div>
                )}
              </div>
            )}
          </MangaCard>

          {errorMsg && (
            <div className="ui-ink-border bg-[#FFF0EE] px-3 py-2 text-xs font-bold text-[var(--ui-danger)]">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <MangaButton
              variant="primary"
              size="md"
              className="flex-1"
              onClick={() => {
                onClose();
                onOpenMailbox();
              }}
            >
              Hòm thư & Giftcode {unclaimedMailCount > 0 ? `(${unclaimedMailCount})` : ''}
            </MangaButton>
            <MangaButton
              variant="danger"
              size="md"
              disabled={submitting}
              onClick={handleLogoutClick}
            >
              {submitting ? 'Đang xử lý...' : 'Đăng xuất'}
            </MangaButton>
          </div>
        </div>
      ) : (
        <div>
          <MangaTabBar
            className="mb-4 grid w-full grid-cols-2"
            activeId={tab}
            onChange={(nextTab) => {
              setTab(nextTab);
              setErrorMsg(null);
            }}
            items={[
              { id: 'login', label: 'Đăng nhập' },
              { id: 'register', label: 'Đăng ký mới' },
            ]}
          />

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-extrabold text-[var(--ui-ink)]">
                Tên đăng nhập
              </label>
              <input
                type="text"
                value={inputUsername}
                onChange={(e) => setInputUsername(e.target.value)}
                placeholder="vd: hana_ace (3-20 ký tự a-z, 0-9, _)"
                autoComplete="username"
                maxLength={20}
                className="ui-ink-border w-full bg-white px-3 py-2 text-sm font-bold text-[var(--ui-ink)] outline-none focus:border-[var(--ui-primary)]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-extrabold text-[var(--ui-ink)]">
                Mật khẩu
              </label>
              <input
                type="password"
                value={inputPassword}
                onChange={(e) => setInputPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                maxLength={128}
                className="ui-ink-border w-full bg-white px-3 py-2 text-sm font-bold text-[var(--ui-ink)] outline-none focus:border-[var(--ui-primary)]"
              />
            </div>

            {tab === 'register' && (
              <div>
                <label className="mb-1 block text-xs font-extrabold text-[var(--ui-ink)]">
                  Nhập lại mật khẩu
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu"
                  autoComplete="new-password"
                  maxLength={128}
                  className="ui-ink-border w-full bg-white px-3 py-2 text-sm font-bold text-[var(--ui-ink)] outline-none focus:border-[var(--ui-primary)]"
                />
              </div>
            )}

            {errorMsg && (
              <div className="ui-ink-border bg-[#FFF0EE] px-3 py-2 text-xs font-bold text-[var(--ui-danger)]">
                {errorMsg}
              </div>
            )}

            <p className="text-[11px] font-medium text-[var(--ui-muted)]">
              Chỉ nhập tên đăng nhập và mật khẩu (không cần email). Firebase Auth tự động bảo vệ chống thử sai mật khẩu nhiều lần.
            </p>

            <MangaButton type="submit" variant="primary" size="lg" font="anton" fullWidth disabled={submitting}>
              {submitting
                ? 'Đang xác thực...'
                : tab === 'login'
                  ? 'Đăng nhập'
                  : 'Tạo tài khoản'}
            </MangaButton>
          </form>
        </div>
      )}
    </MangaModal>
  );
}
