import { useState } from 'react';
import { Check, EyeOff, Star, Trash2 } from 'lucide-react';
import { CustomerFeedback, FeedbackStatus } from '../../types/store';
import { deleteFeedbackAdmin, moderateFeedbackAdmin } from '../../services/storeService';
import { formatShortDate } from '../../lib/format';

interface FeedbackTabProps {
  feedback: CustomerFeedback[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const STATUS_BADGE: Record<FeedbackStatus, { label: string; cls: string }> = {
  pending: { label: 'Pending Review', cls: 'text-gold-accent bg-[#FBF6EB] border-gold-accent/30' },
  approved: { label: 'Approved · Live', cls: 'text-[#14532D] bg-[#F2F6F3] border-[#14532D]/30' },
  rejected: { label: 'Rejected · Hidden', cls: 'text-[#991B1B] bg-[#FEF2F2] border-[#991B1B]/30' },
};

export function FeedbackTab({ feedback, onRefresh, onNotify }: FeedbackTabProps) {
  const [filter, setFilter] = useState<'all' | FeedbackStatus>('pending');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const pendingCount = feedback.filter((f) => f.status === 'pending').length;
  const approvedCount = feedback.filter((f) => f.status === 'approved').length;
  const rejectedCount = feedback.filter((f) => f.status === 'rejected').length;

  const filtered = feedback.filter((f) => (filter === 'all' ? true : f.status === filter));

  const handleModerate = async (item: CustomerFeedback, nextStatus: FeedbackStatus) => {
    setBusyId(item.id);
    try {
      const replyText =
        replyDrafts[item.id] !== undefined ? replyDrafts[item.id] : item.adminReply || '';
      await moderateFeedbackAdmin(item.id, {
        status: nextStatus,
        adminReply: replyText,
      });
      await onRefresh();
      if (nextStatus === 'approved') {
        onNotify('Feedback approved and now visible on the storefront.');
      } else if (nextStatus === 'rejected') {
        onNotify('Feedback rejected and hidden from customers.');
      } else {
        onNotify('Feedback moved back to pending review.');
      }
    } catch {
      onNotify('Could not update feedback status.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteFeedbackAdmin(id);
      await onRefresh();
      onNotify('Feedback permanently deleted.');
    } catch {
      onNotify('Failed to delete feedback.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl text-[#14181F]">Customer Feedback Moderation</h2>
        <p className="text-xs text-[#555963] mt-1">
          Customer reviews stay hidden until you tap Approve. You can also add a store reply or hide any review anytime.
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'pending', label: `Pending (${pendingCount})` },
            { id: 'approved', label: `Approved (${approvedCount})` },
            { id: 'rejected', label: `Rejected (${rejectedCount})` },
            { id: 'all', label: `All (${feedback.length})` },
          ] as Array<{ id: 'all' | FeedbackStatus; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[42px] px-4 text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              filter === tab.id
                ? 'bg-sapphire text-white border-sapphire'
                : 'bg-white text-[#555963] border-[#E4E1DA] hover:text-[#14181F]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E4E1DA] p-10 text-center text-sm text-[#555963]">
          {filter === 'pending'
            ? 'No feedback awaiting approval right now.'
            : 'No reviews in this view.'}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const badge = STATUS_BADGE[item.status];
            const draftReply =
              replyDrafts[item.id] !== undefined ? replyDrafts[item.id] : item.adminReply || '';
            const busy = busyId === item.id;

            return (
              <article
                key={item.id}
                className="bg-white border border-[#E4E1DA] p-4 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-[#14181F]">
                        {item.customerName}
                      </span>
                      {item.city && (
                        <span className="text-xs text-[#555963]">· {item.city}</span>
                      )}
                      <span className="text-xs text-[#555963]">
                        · {formatShortDate(item.createdAt)}
                      </span>
                    </div>
                    {item.productName && (
                      <p className="text-xs text-[#555963] mt-0.5">{item.productName}</p>
                    )}
                    <div className="inline-flex items-center gap-0.5 mt-1.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= item.rating
                              ? 'fill-gold-accent text-gold-accent'
                              : 'text-[#D6D2C9]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <span className={`text-[11px] font-semibold px-2.5 py-1 border ${badge.cls}`}>
                    {badge.label}
                  </span>
                </div>

                <p className="text-sm text-[#14181F] bg-canvas border border-[#EFECE6] p-3.5 leading-relaxed">
                  “{item.comment}”
                </p>

                <div>
                  <label className="block text-[11px] font-medium text-[#555963] mb-1">
                    Optional Store Reply (shown publicly under approved reviews)
                  </label>
                  <input
                    type="text"
                    maxLength={400}
                    value={draftReply}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="e.g. Thank you for choosing our Ceylon sapphire collection!"
                    className="w-full min-h-[42px] px-3 text-xs bg-canvas border border-[#E4E1DA] focus:outline-none focus:border-sapphire"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EFECE6]">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleModerate(item, 'approved')}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 text-xs font-semibold bg-[#14532D] text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {item.status === 'approved' ? 'Save Reply' : 'Approve & Display'}
                  </button>

                  {item.status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleModerate(item, 'rejected')}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 text-xs font-semibold border border-[#991B1B]/40 text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-50 cursor-pointer"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      Reject / Hide
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDelete(item.id)}
                    aria-label="Delete feedback"
                    className="ml-auto inline-flex items-center justify-center gap-1 min-h-[44px] px-3 text-xs text-[#555963] hover:text-[#991B1B] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span className="hidden sm:inline">Delete</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
