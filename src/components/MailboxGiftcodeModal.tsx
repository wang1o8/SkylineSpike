import { useState, type FormEvent } from 'react';
import {
  formatGrantedSummaryText,
  formatRewardItemLabel,
  type CloudGrantedSummary,
  type CloudMailItem,
} from '../firebase/cloudAdapter';
import type { LocalMailItem, LocalMailRewards } from '../game/types';
import { MangaButton, MangaCard, MangaModal, MangaTag } from './ui';

interface MailboxGiftcodeModalProps {
  isOpen: boolean;
  isSignedIn: boolean;
  mails: CloudMailItem[];
  localMails?: LocalMailItem[];
  onClose: () => void;
  onOpenAuth: () => void;
  onRedeemCode: (code: string) => Promise<{ mailId: string; title: string; code: string }>;
  onMarkRead: (mailId: string) => Promise<void>;
  onClaimMail: (mailId: string) => Promise<{ claimed: boolean; summary: CloudGrantedSummary }>;
  onClaimAllMail: () => Promise<{ claimedCount: number; summary: CloudGrantedSummary }>;
  onMarkLocalMailRead?: (mailId: string) => void;
  onClaimLocalMail?: (mailId: string) => {
    claimed: boolean;
    rewards: LocalMailRewards;
    reason?: string;
  };
  onClaimAllLocalMails?: () => { claimedCount: number; rewards: LocalMailRewards };
}

function formatLocalRewardBadges(rewards: LocalMailRewards): string[] {
  const badges: string[] = [];
  if (rewards.gems && rewards.gems > 0) {
    badges.push(`+${rewards.gems.toLocaleString('vi-VN')} Ngọc`);
  }
  if (rewards.recruitTickets && rewards.recruitTickets > 0) {
    badges.push(`+${rewards.recruitTickets.toLocaleString('vi-VN')} Vé chiêu mộ`);
  }
  if (rewards.specialTickets && rewards.specialTickets > 0) {
    badges.push(`+${rewards.specialTickets.toLocaleString('vi-VN')} Vé Đặc Biệt SS`);
  }
  if (rewards.coins && rewards.coins > 0) {
    badges.push(`+${rewards.coins.toLocaleString('vi-VN')} Vàng`);
  }
  return badges;
}

export function MailboxGiftcodeModal({
  isOpen,
  isSignedIn,
  mails,
  localMails = [],
  onClose,
  onOpenAuth,
  onRedeemCode,
  onMarkRead,
  onClaimMail,
  onClaimAllMail,
  onMarkLocalMailRead,
  onClaimLocalMail,
  onClaimAllLocalMails,
}: MailboxGiftcodeModalProps) {
  const [codeInput, setCodeInput] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  if (!isOpen) return null;

  const unclaimedLocalCount = localMails.filter((m) => !m.claimed).length;
  const unclaimedCloudCount = isSignedIn ? mails.filter((m) => !m.claimed).length : 0;
  const unclaimedCount = unclaimedLocalCount + unclaimedCloudCount;
  const totalMailCount = localMails.length + (isSignedIn ? mails.length : 0);

  const handleRedeem = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const trimmed = codeInput.trim();
    if (!trimmed) {
      setFeedback({ kind: 'err', text: 'Vui lòng nhập mã Giftcode' });
      return;
    }
    setBusyAction('redeem');
    try {
      const res = await onRedeemCode(trimmed);
      setCodeInput('');
      setFeedback({
        kind: 'ok',
        text: `Đã đổi mã "${res.code}" thành công! Quà đã được gửi vào Hòm thư bên dưới.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Đổi mã thất bại',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleClaimLocalOne = (mail: LocalMailItem) => {
    if (!onClaimLocalMail) return;
    setFeedback(null);
    const res = onClaimLocalMail(mail.id);
    if (res.claimed) {
      const parts = formatLocalRewardBadges(res.rewards);
      setFeedback({
        kind: 'ok',
        text: `Đã nhận thư "${mail.title}": ${parts.join(', ')}`,
      });
    } else {
      setFeedback({
        kind: 'err',
        text: res.reason ?? 'Thư này đã được nhận rồi.',
      });
    }
  };

  const handleClaimOne = async (mail: CloudMailItem) => {
    setFeedback(null);
    setBusyAction(`claim_${mail.id}`);
    try {
      const res = await onClaimMail(mail.id);
      setFeedback({
        kind: 'ok',
        text: `Đã nhận thư "${mail.title}": ${formatGrantedSummaryText(res.summary)}`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể nhận quà thư này',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleClaimAll = async () => {
    setFeedback(null);
    setBusyAction('claim_all');
    try {
      const messages: string[] = [];
      let totalClaimed = 0;

      if (unclaimedLocalCount > 0 && onClaimAllLocalMails) {
        const localRes = onClaimAllLocalMails();
        if (localRes.claimedCount > 0) {
          totalClaimed += localRes.claimedCount;
          const badges = formatLocalRewardBadges(localRes.rewards);
          if (badges.length > 0) {
            messages.push(badges.join(', '));
          }
        }
      }

      if (isSignedIn && unclaimedCloudCount > 0) {
        const cloudRes = await onClaimAllMail();
        if (cloudRes.claimedCount > 0) {
          totalClaimed += cloudRes.claimedCount;
          messages.push(formatGrantedSummaryText(cloudRes.summary));
        }
      }

      setFeedback({
        kind: 'ok',
        text:
          totalClaimed > 0
            ? `Đã nhận ${totalClaimed} thư: ${messages.join(' · ')}`
            : 'Không còn thư chưa nhận.',
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể nhận tất cả thư',
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <MangaModal
      isOpen={isOpen}
      onClose={onClose}
      kicker="Hòm Thư Hệ Thống & Giftcode"
      title="Hòm Thư & Mã Quà Tặng"
      ariaLabel="Hòm thư và Giftcode"
      maxWidthClass="max-w-2xl"
    >
      <div className="flex flex-col gap-3">
        {/* Giftcode Redemption Form (Cloud) or Compact Sign-in Banner */}
        {isSignedIn ? (
          <form
            onSubmit={handleRedeem}
            className="ui-ink-border ui-shadow-xs flex flex-col gap-2 bg-[var(--ui-soft)] p-3 sm:flex-row sm:items-center"
          >
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Nhập mã Giftcode (không phân biệt hoa thường)..."
              maxLength={64}
              className="ui-ink-border flex-1 bg-white px-3 py-2 text-sm font-bold text-[var(--ui-ink)] outline-none focus:border-[var(--ui-primary)]"
            />
            <MangaButton type="submit" variant="dark" size="md" disabled={busyAction !== null}>
              {busyAction === 'redeem' ? 'Đang gửi thư...' : 'Đổi Giftcode'}
            </MangaButton>
          </form>
        ) : (
          <div className="ui-ink-border flex flex-wrap items-center justify-between gap-2 bg-[var(--ui-soft)] px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-black text-[var(--ui-ink)]">
                Quà tân thủ & thư hệ thống có thể nhận ngay bên dưới
              </div>
              <div className="text-[11px] font-semibold text-[var(--ui-muted)]">
                Đăng nhập tài khoản Cloud để nhập mã Giftcode và đồng bộ nhiều thiết bị.
              </div>
            </div>
            <MangaButton
              variant="dark"
              size="sm"
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
            >
              Đăng nhập Cloud
            </MangaButton>
          </div>
        )}

        {feedback && (
          <div
            className={`ui-ink-border px-3 py-2 text-xs font-bold ${
              feedback.kind === 'ok'
                ? 'bg-[#E9FBF3] text-[var(--ui-equipped)]'
                : 'bg-[#FFF0EE] text-[var(--ui-danger)]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Mail Toolbar */}
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-extrabold text-[var(--ui-muted)]">
            Hòm thư ({totalMailCount}) · Chưa nhận:{' '}
            <span className="font-mono-num text-[var(--ui-ink)]">{unclaimedCount}</span>
          </div>
          <MangaButton
            variant="primary"
            size="sm"
            data-testid="btn-claim-all-mail"
            disabled={unclaimedCount === 0 || busyAction !== null}
            onClick={() => void handleClaimAll()}
          >
            {busyAction === 'claim_all' ? 'Đang nhận...' : `Nhận tất cả (${unclaimedCount})`}
          </MangaButton>
        </div>

        {/* Mail List: Local / System Mails first, then Cloud Mails */}
        <div className="ui-scroll-pad space-y-2.5">
          {totalMailCount === 0 ? (
            <div className="border-2 border-dashed border-[var(--ui-ink)]/30 bg-[var(--ui-soft)] py-8 text-center text-xs font-bold text-[var(--ui-muted)]">
              Hòm thư hiện đang trống.
            </div>
          ) : (
            <>
              {localMails.map((mail) => {
                const rewardBadges = formatLocalRewardBadges(mail.rewards);
                return (
                  <MangaCard
                    key={mail.id}
                    variant={mail.claimed ? 'soft' : 'claimable'}
                    shadow={mail.claimed ? 'none' : 'xs'}
                    onClick={() => {
                      if (!mail.read) onMarkLocalMailRead?.(mail.id);
                    }}
                    className={`p-3 ${mail.claimed ? 'opacity-75' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {!mail.read && !mail.claimed && (
                            <span
                              className="h-2.5 w-2.5 shrink-0 border border-[var(--ui-ink)] bg-[var(--ui-danger)]"
                              title="Chưa đọc"
                            />
                          )}
                          <h3 className="truncate text-sm font-black text-[var(--ui-ink)]">
                            {mail.title}
                          </h3>
                          <MangaTag variant="primary" size="xs">
                            Hệ thống
                          </MangaTag>
                        </div>
                        <p className="mt-1 text-xs leading-snug font-semibold text-[var(--ui-ink-muted)]">
                          {mail.body}
                        </p>
                        <div className="font-mono-num mt-0.5 text-[10px] font-semibold text-[var(--ui-muted)]">
                          {new Date(mail.createdAt).toLocaleString('vi-VN')}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {rewardBadges.map((label) => (
                            <MangaTag key={label} variant="white" mono>
                              {label}
                            </MangaTag>
                          ))}
                        </div>
                      </div>

                      <div className="shrink-0">
                        {mail.claimed ? (
                          <MangaTag variant="soft">Đã nhận</MangaTag>
                        ) : (
                          <MangaButton
                            variant="primary"
                            size="sm"
                            data-testid={`btn-claim-local-mail-${mail.id}`}
                            disabled={busyAction !== null}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleClaimLocalOne(mail);
                            }}
                          >
                            Nhận quà
                          </MangaButton>
                        )}
                      </div>
                    </div>
                  </MangaCard>
                );
              })}

              {isSignedIn &&
                mails.map((mail) => (
                  <MangaCard
                    key={mail.id}
                    variant={mail.claimed ? 'soft' : 'claimable'}
                    shadow={mail.claimed ? 'none' : 'xs'}
                    onClick={() => {
                      if (!mail.read) void onMarkRead(mail.id);
                    }}
                    className={`p-3 ${mail.claimed ? 'opacity-75' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {!mail.read && (
                            <span
                              className="h-2.5 w-2.5 shrink-0 border border-[var(--ui-ink)] bg-[var(--ui-danger)]"
                              title="Chưa đọc"
                            />
                          )}
                          <h3 className="truncate text-sm font-black text-[var(--ui-ink)]">
                            {mail.title}
                          </h3>
                        </div>
                        <div className="font-mono-num mt-0.5 text-[11px] font-semibold text-[var(--ui-muted)]">
                          {new Date(mail.createdAt).toLocaleString('vi-VN')}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(mail.rewards ?? []).map((rw, idx) => (
                            <MangaTag key={idx} variant="white">
                              {formatRewardItemLabel(rw)}
                            </MangaTag>
                          ))}
                        </div>
                      </div>

                      <div className="shrink-0">
                        {mail.claimed ? (
                          <MangaTag variant="soft">Đã nhận</MangaTag>
                        ) : (
                          <MangaButton
                            variant="primary"
                            size="sm"
                            disabled={busyAction !== null}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleClaimOne(mail);
                            }}
                          >
                            {busyAction === `claim_${mail.id}` ? 'Đang nhận...' : 'Nhận quà'}
                          </MangaButton>
                        )}
                      </div>
                    </div>
                  </MangaCard>
                ))}
            </>
          )}
        </div>
      </div>
    </MangaModal>
  );
}
