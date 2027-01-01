import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  FileText,
  MessageCircle,
  Upload,
  X,
} from 'lucide-react';
import {
  CartItem,
  PAYMENT_STATUS_LABELS,
  PaymentStatus,
  Promotion,
  StoreSettings,
  UploadedReceiptInfo,
} from '../types/store';
import { SRI_LANKA_DISTRICTS } from '../data/sriLanka';
import {
  fileToBase64,
  formatLkr,
  isValidSriLankaPhone,
  normalizeSriLankaPhone,
  resolveWhatsAppContactUrl,
} from '../lib/format';
import { submitCustomerOrder } from '../services/storeService';
import { SafeImage } from './SafeImage';

interface CheckoutViewProps {
  items: CartItem[];
  settings: StoreSettings;
  promotions: Promotion[];
  initialPromoCode?: string;
  onBack: () => void;
  onOrderComplete: (result: { orderNumber: string; phone: string }) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
  onTrackOrder: (orderNumber: string, phone: string) => void;
}

export function CheckoutView({
  items,
  settings,
  promotions,
  initialPromoCode = '',
  onBack,
  onOrderComplete,
  onNotify,
  onTrackOrder,
}: CheckoutViewProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [district, setDistrict] = useState('Colombo');
  const [notes, setNotes] = useState('');
  const [promoInput, setPromoInput] = useState(initialPromoCode);
  const [appliedPromo, setAppliedPromo] = useState<Promotion | null>(null);
  const [promoMessage, setPromoMessage] = useState('');
  const [receiptRefNote, setReceiptRefNote] = useState('');

  useEffect(() => {
    const code = initialPromoCode.trim().toUpperCase();
    if (!code) return;
    setPromoInput(code);
    const found = promotions.find(
      (p) => p.active && p.discountCode && p.discountCode.toUpperCase() === code
    );
    if (found) {
      setAppliedPromo(found);
      setPromoMessage(`${found.discountPercent}% off applied (${found.discountCode}).`);
    }
  }, [initialPromoCode, promotions]);

  const [uploading, setUploading] = useState(false);
  const [receipt, setReceipt] = useState<UploadedReceiptInfo | null>(null);
  const [uploadError, setUploadError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [confirmed, setConfirmed] = useState<{
    orderNumber: string;
    phone: string;
    totalLkr: number;
    paymentStatus: PaymentStatus;
  } | null>(null);

  const subtotalLkr = useMemo(
    () => items.reduce((sum, item) => sum + item.unitPriceLkr * item.quantity, 0),
    [items]
  );

  const discountLkr = useMemo(() => {
    if (!appliedPromo || appliedPromo.discountPercent <= 0) return 0;
    return Math.round((subtotalLkr * appliedPromo.discountPercent) / 100);
  }, [appliedPromo, subtotalLkr]);

  const rawDistrictFee = settings.districtFees[district] ?? 500;
  const qualifiesFreeDelivery =
    settings.freeDeliveryThresholdLkr > 0 &&
    subtotalLkr - discountLkr >= settings.freeDeliveryThresholdLkr;
  const deliveryFeeLkr = items.length === 0 || qualifiesFreeDelivery ? 0 : rawDistrictFee;
  const totalLkr = Math.max(0, subtotalLkr - discountLkr + deliveryFeeLkr);

  const districtEta =
    SRI_LANKA_DISTRICTS.find((d) => d.name === district)?.eta || '2–4 working days';

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromo(null);
      setPromoMessage('');
      return;
    }
    const found = promotions.find(
      (p) => p.active && p.discountCode && p.discountCode.toUpperCase() === code
    );
    if (!found) {
      setAppliedPromo(null);
      setPromoMessage('Promo code not found or inactive.');
      return;
    }
    setAppliedPromo(found);
    setPromoMessage(`${found.discountPercent}% off applied (${found.discountCode}).`);
  };

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(settings.accountNumber);
      setCopiedAccount(true);
      onNotify('Bank account number copied.');
      window.setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      onNotify('Copy failed — please note the account number manually.', 'error');
    }
  };

  const handleReceiptChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');

    const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      setUploadError('Please upload a JPG, PNG, or PDF file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Receipt file must be 5 MB or smaller.');
      return;
    }

    setUploading(true);
    try {
      const dataBase64 = await fileToBase64(file);
      const res = await fetch('/api/uploads/receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type,
          dataBase64,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<UploadedReceiptInfo> & {
        error?: string;
      };
      if (!res.ok) {
        setUploadError(data.error || 'Upload failed. Please try again.');
        return;
      }
      setReceipt(data as UploadedReceiptInfo);
      onNotify('Payment receipt uploaded securely.');
    } catch {
      setUploadError('Network error while uploading receipt.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmitOrder = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (items.length === 0) {
      setFormError('Your shopping bag is empty.');
      return;
    }
    if (customerName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!isValidSriLankaPhone(customerPhone)) {
      setFormError('Enter a valid 10-digit Sri Lankan phone number (e.g. 077 123 4567).');
      return;
    }
    if (deliveryAddress.trim().length < 5) {
      setFormError('Please enter your complete delivery street address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitCustomerOrder({
        customerName,
        customerPhone,
        customerEmail: customerEmail || undefined,
        deliveryAddress,
        district,
        notes: notes || undefined,
        promoCode: appliedPromo?.discountCode || undefined,
        discountLkr,
        deliveryFeeLkr,
        items,
        receipt,
        receiptRefNote: receiptRefNote || undefined,
      });

      const normPhone = normalizeSriLankaPhone(customerPhone);
      setConfirmed({
        orderNumber: res.orderNumber,
        phone: normPhone,
        totalLkr: res.totalLkr,
        paymentStatus: res.paymentStatus,
      });
      onOrderComplete({ orderNumber: res.orderNumber, phone: normPhone });
      onNotify(`Order ${res.orderNumber} placed successfully.`);
    } catch (err) {
      console.error('Order submission error:', err);
      setFormError('Could not submit your order right now. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    const waText = `Hi ${settings.storeName}, I just placed Order *${confirmed.orderNumber}* for *${formatLkr(
      confirmed.totalLkr
    )}* (${PAYMENT_STATUS_LABELS[confirmed.paymentStatus]}). Phone: ${confirmed.phone}`;
    return (
      <section className="max-w-2xl mx-auto px-4 sm:px-6 pt-12 pb-24 md:py-16 text-center">
        <div className="w-12 h-12 mx-auto mb-6 bg-sapphire text-white flex items-center justify-center">
          <Check className="w-6 h-6" />
        </div>
        <p className="text-xs text-[#5C5A55] mb-2">Order confirmed</p>
        <h1 className="font-display text-3xl sm:text-4xl text-[#171717] mb-3">
          Thank you for your order
        </h1>
        <p className="text-sm text-[#5C5A55] max-w-md mx-auto leading-relaxed mb-8">
          Save your order reference below to track payment verification and insured island-wide delivery anytime.
        </p>

        <div className="bg-white border border-[#E5E2DC] p-6 sm:p-8 text-left space-y-4 mb-8">
          <div className="flex items-center justify-between border-b border-[#EFECE6] pb-3">
            <span className="text-xs text-[#5C5A55]">Order Number</span>
            <span className="font-mono text-base font-medium text-[#171717] tabular-nums">
              {confirmed.orderNumber}
            </span>
          </div>
          <div className="flex items-center justify-between border-b border-[#EFECE6] pb-3">
            <span className="text-xs text-[#5C5A55]">Total Amount</span>
            <span className="font-mono text-base font-medium text-[#171717] tabular-nums">
              {formatLkr(confirmed.totalLkr)}
            </span>
          </div>
          <div className="flex items-center justify-between border-b border-[#EFECE6] pb-3">
            <span className="text-xs text-[#5C5A55]">Payment Status</span>
            <span className="text-sm font-semibold text-[#92400E]">
              {PAYMENT_STATUS_LABELS[confirmed.paymentStatus]}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#5C5A55]">Mobile Number</span>
            <span className="font-mono text-sm text-[#171717]">{confirmed.phone}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onTrackOrder(confirmed.orderNumber, confirmed.phone)}
            className="px-6 py-3 text-sm font-semibold bg-sapphire text-white hover:bg-sapphire-hover transition-colors cursor-pointer"
          >
            Track This Order
          </button>
          <a
            href={resolveWhatsAppContactUrl(settings, waText)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold border border-[#171717] text-[#171717] hover:bg-[#EFECE6] transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            Notify on WhatsApp
          </a>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-24 md:py-14">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5A55] hover:text-[#171717] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Shopping
      </button>

      <h1 className="font-display text-3xl sm:text-4xl text-[#171717] mb-8">Checkout</h1>

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Left: Delivery & Bank Transfer Receipt */}
        <div className="lg:col-span-7 space-y-8">
          <div className="bg-white border border-[#E5E2DC] p-6 sm:p-8 space-y-5">
            <h2 className="font-display text-xl text-[#171717]">1. Delivery Details</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="chk-name" className="block text-xs font-medium text-[#171717] mb-1.5">
                  Full Name *
                </label>
                <input
                  id="chk-name"
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Nimal Perera"
                  className="w-full h-11 px-3.5 text-sm bg-canvas border border-[#E5E2DC] focus:outline-none focus:border-sapphire"
                />
              </div>

              <div>
                <label htmlFor="chk-phone" className="block text-xs font-medium text-[#171717] mb-1.5">
                  Mobile Telephone *
                </label>
                <input
                  id="chk-phone"
                  required
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="077 123 4567"
                  className="w-full h-11 px-3.5 text-sm font-mono bg-canvas border border-[#E5E2DC] focus:outline-none focus:border-sapphire"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="chk-district" className="block text-xs font-medium text-[#171717] mb-1.5">
                  District (Sri Lanka) *
                </label>
                <select
                  id="chk-district"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full h-11 px-3.5 text-sm bg-canvas border border-[#E5E2DC] focus:outline-none focus:border-sapphire"
                >
                  {SRI_LANKA_DISTRICTS.map((d) => {
                    const fee = settings.districtFees[d.name] ?? d.defaultFeeLkr;
                    return (
                      <option key={d.name} value={d.name}>
                        {d.name} — {formatLkr(fee)}
                      </option>
                    );
                  })}
                </select>
                <p className="text-[11px] text-[#5C5A55] mt-1">Estimated insured delivery: {districtEta}</p>
              </div>

              <div>
                <label htmlFor="chk-email" className="block text-xs font-medium text-[#171717] mb-1.5">
                  Email Address (optional)
                </label>
                <input
                  id="chk-email"
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 text-sm bg-canvas border border-[#E5E2DC] focus:outline-none focus:border-sapphire"
                />
              </div>
            </div>

            <div>
              <label htmlFor="chk-address" className="block text-xs font-medium text-[#171717] mb-1.5">
                Delivery Address *
              </label>
              <textarea
                id="chk-address"
                required
                rows={3}
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="House No, Street Name, Town / City"
                className="w-full p-3.5 text-sm bg-canvas border border-[#E5E2DC] focus:outline-none focus:border-sapphire resize-none"
              />
            </div>

            <div>
              <label htmlFor="chk-notes" className="block text-xs font-medium text-[#171717] mb-1.5">
                Delivery Notes (optional)
              </label>
              <input
                id="chk-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Landmark, preferred delivery time, or gift note"
                className="w-full h-11 px-3.5 text-sm bg-canvas border border-[#E5E2DC] focus:outline-none focus:border-sapphire"
              />
            </div>
          </div>

          {/* Bank Transfer Payment & Receipt Upload */}
          <div className="bg-white border border-[#E5E2DC] p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="font-display text-xl text-[#171717]">2. Bank Transfer Payment</h2>
              <p className="text-xs text-[#5C5A55] mt-1">
                Transfer the exact total of <strong className="font-mono text-[#171717]">{formatLkr(totalLkr)}</strong> to the account below, then upload your slip or online transfer screenshot.
              </p>
            </div>

            <div className="bg-canvas border border-[#E5E2DC] p-5 space-y-2.5 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-[#5C5A55]">Bank</span>
                <span className="font-medium text-[#171717]">{settings.bankName}</span>
              </div>
              {settings.bankBranch && (
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[#5C5A55]">Branch</span>
                  <span className="font-medium text-[#171717]">{settings.bankBranch}</span>
                </div>
              )}
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-[#5C5A55]">Account Name</span>
                <span className="font-medium text-[#171717]">{settings.accountName}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E2DC]">
                <span className="text-[#5C5A55]">Account Number</span>
                <div className="inline-flex items-center gap-2">
                  <span className="font-mono text-base font-medium text-[#171717] tabular-nums">
                    {settings.accountNumber}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyAccount}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#E5E2DC] bg-white hover:border-[#171717] cursor-pointer"
                  >
                    {copiedAccount ? <Check className="w-3 h-3 text-sapphire" /> : <Copy className="w-3 h-3" />}
                    {copiedAccount ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
              {settings.bankInstructions && (
                <p className="text-xs text-[#5C5A55] pt-2 leading-relaxed">
                  {settings.bankInstructions}
                </p>
              )}
            </div>

            {/* Receipt Uploader */}
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-2">
                Upload Payment Receipt (JPG, PNG, or PDF · Max 5 MB)
              </label>

              {!receipt ? (
                <label className="block border border-dashed border-[#B7B2A8] bg-canvas hover:bg-[#F3F1EC] transition-colors p-6 text-center cursor-pointer">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf"
                    onChange={handleReceiptChange}
                    className="sr-only"
                    disabled={uploading}
                  />
                  <Upload className="w-5 h-5 mx-auto text-sapphire mb-2" />
                  <p className="text-sm font-medium text-[#171717]">
                    {uploading ? 'Uploading receipt securely…' : 'Tap to snap photo or upload receipt'}
                  </p>
                  <p className="text-xs text-[#5C5A55] mt-1">
                    Camera photo, screenshot, or PDF · stored privately for verification only.
                  </p>
                </label>
              ) : (
                <div className="border border-sapphire/40 bg-[#F0F4F8] p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="w-5 h-5 text-sapphire shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#171717] truncate">
                        {receipt.fileName}
                      </p>
                      <p className="text-xs text-[#5C5A55] font-mono tabular-nums">
                        {Math.max(1, Math.round(receipt.sizeBytes / 1024))} KB · Uploaded
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <a
                      href={`/api/receipts/${receipt.receiptId}?previewToken=${encodeURIComponent(
                        receipt.previewToken
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-sapphire hover:underline"
                    >
                      Preview
                    </a>
                    <button
                      type="button"
                      onClick={() => setReceipt(null)}
                      aria-label="Remove uploaded receipt"
                      className="text-[#5C5A55] hover:text-[#991B1B] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {uploadError && <p className="text-xs text-[#991B1B] mt-2">{uploadError}</p>}
            </div>

            <div>
              <label htmlFor="chk-ref" className="block text-xs font-medium text-[#171717] mb-1.5">
                Transfer Reference / Depositor Name (optional)
              </label>
              <input
                id="chk-ref"
                type="text"
                value={receiptRefNote}
                onChange={(e) => setReceiptRefNote(e.target.value)}
                placeholder="e.g. ComBank Ref #48219 or sender account name"
                className="w-full h-11 px-3.5 text-sm bg-canvas border border-[#E5E2DC] focus:outline-none focus:border-sapphire"
              />
            </div>
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-[#E5E2DC] p-6 sm:p-8 lg:sticky lg:top-28 space-y-6">
            <h2 className="font-display text-xl text-[#171717]">Order Summary</h2>

            <div className="divide-y divide-[#EFECE6] max-h-72 overflow-y-auto pr-1">
              {items.map((item) => (
                <div key={`${item.productId}-${item.size}-${item.color}`} className="py-3 flex gap-3">
                  <div className="w-16 h-20 bg-[#EFECE6] shrink-0 overflow-hidden">
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.name}
                      fallbackLabel={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#171717] truncate">{item.name}</p>
                    <p className="text-xs text-[#5C5A55] mt-0.5">
                      {item.size} · {item.color} · Qty {item.quantity}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-[#171717] mt-1.5">
                      {formatLkr(item.unitPriceLkr * item.quantity)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Promo code */}
            <div className="pt-2 border-t border-[#E5E2DC]">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="Promo code (e.g. CEYLON5)"
                  className="flex-1 h-10 px-3 text-xs font-mono uppercase bg-canvas border border-[#E5E2DC] focus:outline-none focus:border-sapphire"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="px-4 h-10 text-xs font-semibold border border-[#171717] text-[#171717] hover:bg-[#EFECE6] transition-colors cursor-pointer"
                >
                  Apply
                </button>
              </div>
              {promoMessage && (
                <p
                  className={`text-xs mt-1.5 ${
                    appliedPromo ? 'text-sapphire' : 'text-[#991B1B]'
                  }`}
                >
                  {promoMessage}
                </p>
              )}
            </div>

            <div className="space-y-2.5 text-sm border-t border-[#E5E2DC] pt-4">
              <div className="flex justify-between">
                <span className="text-[#5C5A55]">Subtotal</span>
                <span className="font-mono tabular-nums text-[#171717]">
                  {formatLkr(subtotalLkr)}
                </span>
              </div>
              {discountLkr > 0 && (
                <div className="flex justify-between text-sapphire">
                  <span>Discount ({appliedPromo?.discountCode})</span>
                  <span className="font-mono tabular-nums">−{formatLkr(discountLkr)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#5C5A55]">Delivery ({district})</span>
                <span className="font-mono tabular-nums text-[#171717]">
                  {deliveryFeeLkr === 0 ? 'Free' : formatLkr(deliveryFeeLkr)}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold pt-3 border-t border-[#E5E2DC]">
                <span className="text-[#171717]">Total</span>
                <span className="font-mono tabular-nums text-[#171717]">
                  {formatLkr(totalLkr)}
                </span>
              </div>
            </div>

            {formError && <p className="text-xs text-[#991B1B]">{formError}</p>}

            <button
              type="submit"
              disabled={submitting || uploading || items.length === 0}
              className="w-full min-h-[48px] py-3.5 px-6 text-sm font-semibold bg-sapphire text-white hover:bg-sapphire-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {submitting
                ? 'Placing Order…'
                : receipt
                ? 'Submit Order with Receipt'
                : 'Submit Order (Upload Receipt Later)'}
            </button>

            <p className="text-[11px] text-[#5C5A55] leading-relaxed text-center">
              Payment status will show as{' '}
              <strong>{receipt ? 'Verification pending' : 'Pending payment'}</strong> until our
              team verifies your bank transfer.
            </p>
          </div>
        </div>
      </form>
    </section>
  );
}
