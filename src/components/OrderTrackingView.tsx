import { FormEvent, useState } from 'react';
import { MessageCircle, Search, Truck } from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  OrderStatus,
  OrderTrackingRecord,
  PAYMENT_STATUS_LABELS,
  PaymentStatus,
  StoreSettings,
} from '../types/store';
import { trackOrderByCredentials } from '../services/storeService';
import { formatLkr, formatShortDate, resolveWhatsAppContactUrl } from '../lib/format';

interface OrderTrackingViewProps {
  settings: StoreSettings;
  initialOrderNumber?: string;
  initialPhone?: string;
  onBackToShop: () => void;
}

const FULFILLMENT_STEPS: OrderStatus[] = ['new', 'processing', 'packed', 'dispatched', 'delivered'];

function getPaymentTone(status: PaymentStatus): string {
  switch (status) {
    case 'payment_approved':
      return 'text-sapphire';
    case 'payment_rejected':
      return 'text-[#991B1B]';
    case 'verification_pending':
    case 'receipt_uploaded':
      return 'text-[#92400E]';
    default:
      return 'text-[#5C5A55]';
  }
}

export function OrderTrackingView({
  settings,
  initialOrderNumber = '',
  initialPhone = '',
  onBackToShop,
}: OrderTrackingViewProps) {
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [phone, setPhone] = useState(initialPhone);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<OrderTrackingRecord | null>(null);
  const [searched, setSearched] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSearched(false);
    const trimmedOrder = orderNumber.trim().toUpperCase();
    const trimmedPhone = phone.trim();
    if (!trimmedOrder || !trimmedPhone) {
      setError('Enter both your Order Number and the mobile number used at checkout.');
      return;
    }

    setLoading(true);
    try {
      const record = await trackOrderByCredentials(trimmedOrder, trimmedPhone);
      setResult(record);
      setSearched(true);
      if (!record) {
        setError('No matching order found. Please double-check your Order Number and phone number.');
      }
    } catch {
      setError('Unable to check order status right now. Please try again shortly.');
    } finally {
      setLoading(false);
    }
  };

  const activeStepIndex = result ? FULFILLMENT_STEPS.indexOf(result.orderStatus) : -1;

  return (
    <section className="max-w-3xl mx-auto px-4 sm:px-6 pt-10 pb-24 md:py-16">
      <div className="mb-10">
        <p className="text-xs text-[#555963] mb-2">Insured island-wide delivery</p>
        <h1 className="font-display text-3xl sm:text-4xl text-[#14181F] mb-3">Track Your Order</h1>
        <p className="text-sm text-[#555963] leading-relaxed">
          Enter your order number and mobile number to check bank transfer verification and insured courier status.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-[#E5E2DC] p-6 sm:p-8 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="track-order-id" className="block text-xs font-medium text-[#171717] mb-1.5">
              Order Number
            </label>
            <input
              id="track-order-id"
              type="text"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. MOS-2612-8492A"
              className="w-full h-11 px-3.5 text-sm font-mono bg-canvas border border-[#E5E2DC] focus:outline-none focus:border-sapphire"
            />
          </div>
          <div>
            <label htmlFor="track-phone" className="block text-xs font-medium text-[#171717] mb-1.5">
              Mobile Telephone Number
            </label>
            <input
              id="track-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 077 123 4567"
              className="w-full h-11 px-3.5 text-sm font-mono bg-canvas border border-[#E5E2DC] focus:outline-none focus:border-sapphire"
            />
          </div>
        </div>

        {error && <p className="text-sm text-[#991B1B]">{error}</p>}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-sapphire text-white hover:bg-sapphire-hover disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
            {loading ? 'Checking…' : 'Check Status'}
          </button>
          <button
            type="button"
            onClick={onBackToShop}
            className="px-4 py-3 text-sm text-[#5C5A55] hover:text-[#171717] cursor-pointer"
          >
            Return to Shop
          </button>
        </div>
      </form>

      {searched && result && (
        <div className="mt-8 bg-white border border-[#E5E2DC] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#E5E2DC]">
            <div>
              <p className="text-xs text-[#5C5A55]">Order Reference</p>
              <p className="font-mono text-xl font-medium text-[#171717] tabular-nums mt-0.5">
                {result.orderNumber}
              </p>
              <p className="text-xs text-[#5C5A55] mt-1">
                Placed {formatShortDate(result.createdAt)} <span aria-hidden="true">·</span> {result.district} District
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-[#5C5A55]">Payment Verification</p>
              <p className={`text-sm font-semibold mt-0.5 ${getPaymentTone(result.paymentStatus)}`}>
                {PAYMENT_STATUS_LABELS[result.paymentStatus]}
              </p>
              <p className="text-xs text-[#5C5A55] mt-1">
                Order: {ORDER_STATUS_LABELS[result.orderStatus]}
              </p>
            </div>
          </div>

          {result.paymentNote && (
            <div className="bg-canvas px-4 py-3 text-sm text-[#171717]">
              <span className="text-xs font-medium text-[#5C5A55] block mb-0.5">Store Update</span>
              {result.paymentNote}
            </div>
          )}

          {/* Fulfillment Stepper */}
          {result.orderStatus !== 'cancelled' && (
            <div className="pt-2">
              <p className="text-xs font-medium text-[#5C5A55] mb-4">Fulfillment Progress</p>
              <div className="grid grid-cols-5 gap-2">
                {FULFILLMENT_STEPS.map((step, i) => {
                  const done = i <= activeStepIndex;
                  return (
                    <div key={step} className="space-y-2">
                      <div className={`h-1.5 ${done ? 'bg-sapphire' : 'bg-[#E5E2DC]'}`} />
                      <p className={`text-[10px] sm:text-[11px] leading-tight break-words ${done ? 'text-[#171717] font-semibold' : 'text-[#5C5A55]'}`}>
                        {ORDER_STATUS_LABELS[step]}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(result.courierName || result.courierTracking) && (
            <div className="flex items-start gap-3 pt-4 border-t border-[#E5E2DC] text-sm">
              <Truck className="w-4 h-4 text-sapphire mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-[#171717]">
                  Courier: {result.courierName || 'Assigned'}
                </p>
                {result.courierTracking && (
                  <p className="text-xs font-mono text-[#5C5A55] mt-0.5">
                    Tracking #: {result.courierTracking}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-[#E5E2DC] space-y-2 text-sm">
            <p className="text-xs font-medium text-[#5C5A55]">Items ({result.itemCount})</p>
            <p className="text-[#171717]">{result.itemsSummary}</p>
            {result.receiptFileName && (
              <p className="text-xs text-[#5C5A55] pt-1">
                Uploaded receipt: {result.receiptFileName}
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-[#E5E2DC] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 text-sm font-mono tabular-nums">
              <div className="flex gap-6 text-[#5C5A55]">
                <span>Delivery</span>
                <span>{result.deliveryFeeLkr === 0 ? 'Free' : formatLkr(result.deliveryFeeLkr)}</span>
              </div>
              <div className="flex gap-6 font-medium text-[#171717] text-base">
                <span>Total</span>
                <span>{formatLkr(result.totalLkr)}</span>
              </div>
            </div>

            <a
              href={resolveWhatsAppContactUrl(
                settings,
                `Hi ${settings.storeName}, I need help with Order ${result.orderNumber}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-xs font-semibold border border-sapphire text-sapphire hover:bg-sapphire hover:text-white transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp Support
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
