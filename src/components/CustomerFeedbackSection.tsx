import { FormEvent, useMemo, useState } from 'react';
import { MessageSquarePlus, Star, X } from 'lucide-react';
import { CustomerFeedback, Product } from '../types/store';
import { submitCustomerFeedback } from '../services/storeService';
import { formatShortDate } from '../lib/format';
import { SRI_LANKA_DISTRICTS } from '../data/sriLanka';

interface CustomerFeedbackSectionProps {
  feedbackList: CustomerFeedback[];
  products: Product[];
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

function StarRow({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'md' }) {
  const iconClass = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${iconClass} ${
            n <= rating ? 'fill-gold-accent text-gold-accent' : 'text-[#D6D2C9]'
          }`}
        />
      ))}
    </div>
  );
}

export function CustomerFeedbackSection({
  feedbackList,
  products,
  onNotify,
}: CustomerFeedbackSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [customerName, setCustomerName] = useState('');
  const [city, setCity] = useState('Colombo');
  const [productName, setProductName] = useState('General Store Experience');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  // Double-guard: only display approved feedback publicly
  const approvedList = useMemo(
    () => feedbackList.filter((item) => item.status === 'approved'),
    [feedbackList]
  );

  const avgRating = useMemo(() => {
    if (approvedList.length === 0) return 0;
    const total = approvedList.reduce((sum, item) => sum + item.rating, 0);
    return Math.round((total / approvedList.length) * 10) / 10;
  }, [approvedList]);

  const openModal = () => {
    setError('');
    setSubmitted(false);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (customerName.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (comment.trim().length < 10) {
      setError('Please share at least 10 characters about your experience.');
      return;
    }

    setSubmitting(true);
    try {
      await submitCustomerFeedback({
        customerName: customerName.trim(),
        city,
        productName,
        rating,
        comment: comment.trim(),
      });
      setCustomerName('');
      setComment('');
      setRating(5);
      setSubmitted(true);
      onNotify('Thank you! Your review will appear once approved by our team.');
    } catch {
      setError('Unable to submit your feedback right now. Please try again shortly.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="feedback" className="border-t border-[#E4E1DA] bg-white py-12 sm:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs text-[#555963] mb-1">Verified client impressions</p>
            <h2 className="font-display text-3xl text-[#14181F]">Customer Reviews</h2>
            {approvedList.length > 0 && (
              <div className="flex items-center gap-2 mt-2 text-xs text-[#555963]">
                <StarRow rating={Math.round(avgRating)} size="md" />
                <span className="font-mono font-semibold text-[#14181F]">
                  {avgRating.toFixed(1)}
                </span>
                <span>
                  based on {approvedList.length} approved{' '}
                  {approvedList.length === 1 ? 'review' : 'reviews'}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={openModal}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 text-xs font-semibold bg-sapphire text-white hover:bg-sapphire-hover transition-colors cursor-pointer whitespace-nowrap"
          >
            <MessageSquarePlus className="w-4 h-4" />
            Write a Review
          </button>
        </div>

        {approvedList.length === 0 ? (
          <div className="border border-[#E4E1DA] bg-canvas p-8 sm:p-10 text-center space-y-3">
            <p className="font-display text-xl text-[#14181F]">
              Share your experience with our collection
            </p>
            <p className="text-xs text-[#555963] max-w-md mx-auto leading-relaxed">
              Every customer review is carefully verified and approved by our administrator before appearing on this page.
            </p>
            <button
              type="button"
              onClick={openModal}
              className="mt-2 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 text-xs font-semibold border border-sapphire text-sapphire bg-white hover:bg-sapphire hover:text-white transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4" />
              Leave Feedback
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {approvedList.map((item) => (
              <article
                key={item.id}
                className="border border-[#E4E1DA] bg-canvas p-5 sm:p-6 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <StarRow rating={item.rating} />
                  <span className="text-[11px] text-[#555963]">
                    {formatShortDate(item.createdAt)}
                  </span>
                </div>

                <p className="text-sm text-[#14181F] leading-relaxed">“{item.comment}”</p>

                {item.adminReply && (
                  <div className="bg-white border-l-2 border-sapphire px-3 py-2 text-xs text-[#555963]">
                    <span className="font-semibold text-sapphire block mb-0.5">
                      Store Response
                    </span>
                    {item.adminReply}
                  </div>
                )}

                <div className="mt-auto pt-3 border-t border-[#E4E1DA] text-xs">
                  <p className="font-semibold text-[#14181F]">
                    {item.customerName}
                    {item.city ? (
                      <span className="font-normal text-[#555963]"> · {item.city}</span>
                    ) : null}
                  </p>
                  {item.productName && (
                    <p className="text-[11px] text-[#555963] mt-0.5 truncate">{item.productName}</p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Mobile Bottom Sheet / Desktop Modal for Submitting Feedback */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-t-2xl sm:rounded-none p-5 sm:p-7 max-h-[92vh] overflow-y-auto shadow-2xl pb-safe space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#E4E1DA] pb-3.5">
              <h3 className="font-display text-2xl text-[#14181F]">Leave Customer Feedback</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close review form"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#555963] hover:text-[#14181F] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {submitted ? (
              <div className="py-6 text-center space-y-4">
                <div className="w-12 h-12 mx-auto bg-sapphire text-white flex items-center justify-center">
                  <Star className="w-6 h-6 fill-current" />
                </div>
                <p className="font-display text-2xl text-[#14181F]">Thank you for sharing</p>
                <p className="text-sm text-[#555963] leading-relaxed">
                  Your feedback has been received and is awaiting admin approval before it is displayed publicly on the store.
                </p>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] px-7 text-xs font-semibold bg-sapphire text-white cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#14181F] mb-2">
                    Your Rating *
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(n)}
                        aria-label={`Rate ${n} stars`}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center border border-[#E4E1DA] bg-canvas cursor-pointer"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            n <= rating
                              ? 'fill-gold-accent text-gold-accent'
                              : 'text-[#C8C3B8]'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="ml-2 text-xs font-mono text-[#555963]">{rating}/5</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="fb-name"
                      className="block text-xs font-medium text-[#14181F] mb-1"
                    >
                      Your Name *
                    </label>
                    <input
                      id="fb-name"
                      required
                      type="text"
                      maxLength={80}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Nimali P."
                      className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA] focus:outline-none focus:border-sapphire"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="fb-city"
                      className="block text-xs font-medium text-[#14181F] mb-1"
                    >
                      District / City
                    </label>
                    <select
                      id="fb-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA] focus:outline-none focus:border-sapphire"
                    >
                      {SRI_LANKA_DISTRICTS.map((d) => (
                        <option key={d.name} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="fb-item"
                    className="block text-xs font-medium text-[#14181F] mb-1"
                  >
                    Piece / Experience
                  </label>
                  <select
                    id="fb-item"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA] focus:outline-none focus:border-sapphire"
                  >
                    <option value="General Store Experience">General Store Experience</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="fb-comment"
                      className="block text-xs font-medium text-[#14181F]"
                    >
                      Your Feedback *
                    </label>
                    <span className="text-[11px] font-mono text-[#555963]">
                      {comment.length}/800
                    </span>
                  </div>
                  <textarea
                    id="fb-comment"
                    required
                    rows={4}
                    maxLength={800}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Tell others about gemstone quality, certification, packaging, or delivery…"
                    className="w-full p-3 text-sm bg-canvas border border-[#E4E1DA] focus:outline-none focus:border-sapphire"
                  />
                </div>

                <p className="text-[11px] text-[#555963] leading-relaxed">
                  For your privacy, please do not include phone numbers or addresses. Reviews appear publicly only after administrator approval.
                </p>

                {error && <p className="text-xs text-[#991B1B]">{error}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] text-sm font-semibold bg-sapphire text-white hover:bg-sapphire-hover disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Submitting…' : 'Submit Feedback'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
