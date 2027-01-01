import { useEffect, useState } from 'react';
import { Check, ExternalLink, FileText, MessageCircle, Phone, X } from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  OrderRecord,
  OrderStatus,
  PAYMENT_STATUS_LABELS,
  PaymentStatus,
  StoreSettings,
} from '../../types/store';
import { buildWhatsAppLink, formatLkr, formatShortDate } from '../../lib/format';
import { auth } from '../../lib/firebase';
import { updateOrderAdmin } from '../../services/storeService';

interface OrdersTabProps {
  orders: OrderRecord[];
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  initialOrderId?: string | null;
}

const PAYMENT_STATUSES: PaymentStatus[] = [
  'pending_payment',
  'receipt_uploaded',
  'verification_pending',
  'payment_approved',
  'payment_rejected',
];

const ORDER_STATUSES: OrderStatus[] = [
  'new',
  'processing',
  'packed',
  'dispatched',
  'delivered',
  'cancelled',
];

function paymentTone(status: PaymentStatus): string {
  if (status === 'payment_approved') return 'text-[#14532D]';
  if (status === 'payment_rejected') return 'text-[#991B1B]';
  if (status === 'verification_pending' || status === 'receipt_uploaded') return 'text-gold-accent';
  return 'text-[#555963]';
}

export function OrdersTab({
  orders,
  settings,
  onRefresh,
  onNotify,
  initialOrderId,
}: OrdersTabProps) {
  const [search, setSearch] = useState('');
  const [payFilter, setPayFilter] = useState<'all' | PaymentStatus>('all');
  const [selected, setSelected] = useState<OrderRecord | null>(null);

  const [editPayStatus, setEditPayStatus] = useState<PaymentStatus>('pending_payment');
  const [editOrderStatus, setEditOrderStatus] = useState<OrderStatus>('new');
  const [editPayNote, setEditPayNote] = useState('');
  const [editCourier, setEditCourier] = useState('');
  const [editTracking, setEditTracking] = useState('');
  const [saving, setSaving] = useState(false);

  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptError, setReceiptError] = useState('');
  const [loadingReceipt, setLoadingReceipt] = useState(false);

  useEffect(() => {
    if (initialOrderId) {
      const target = orders.find((o) => o.id === initialOrderId);
      if (target) setSelected(target);
    }
  }, [initialOrderId, orders]);

  useEffect(() => {
    if (!selected) {
      setReceiptUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setReceiptError('');
      return;
    }

    setEditPayStatus(selected.paymentStatus);
    setEditOrderStatus(selected.orderStatus);
    setEditPayNote(selected.paymentNote || '');
    setEditCourier(selected.courierName || '');
    setEditTracking(selected.courierTracking || '');
    setReceiptError('');

    let active = true;
    let createdBlobUrl: string | null = null;

    const loadReceipt = async () => {
      if (!selected.receiptId) {
        setReceiptUrl(null);
        return;
      }
      setLoadingReceipt(true);
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) throw new Error('Not signed in.');
        const res = await fetch(`/api/receipts/${selected.receiptId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          if (active) setReceiptError('Receipt file could not be retrieved.');
          return;
        }
        const blob = await res.blob();
        createdBlobUrl = URL.createObjectURL(blob);
        if (active) setReceiptUrl(createdBlobUrl);
      } catch {
        if (active) setReceiptError('Unable to load receipt preview.');
      } finally {
        if (active) setLoadingReceipt(false);
      }
    };

    loadReceipt();

    return () => {
      active = false;
      if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
    };
  }, [selected]);

  const filtered = orders.filter((o) => {
    if (payFilter !== 'all' && o.paymentStatus !== payFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      o.orderNumber.toLowerCase().includes(q) ||
      o.customerPhone.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      o.district.toLowerCase().includes(q)
    );
  });

  const handleSave = async (
    overridePay?: PaymentStatus,
    overrideOrder?: OrderStatus,
    overrideNote?: string
  ) => {
    if (!selected) return;
    setSaving(true);
    try {
      const nextPay = overridePay ?? editPayStatus;
      const nextOrder = overrideOrder ?? editOrderStatus;
      const nextNote = overrideNote ?? editPayNote;

      const { hiddenNames, deductedCount } = await updateOrderAdmin(selected, {
        paymentStatus: nextPay,
        orderStatus: nextOrder,
        paymentNote: nextNote,
        courierName: editCourier,
        courierTracking: editTracking,
      });

      setEditPayStatus(nextPay);
      setEditOrderStatus(nextOrder);
      setEditPayNote(nextNote);
      await onRefresh();
      if (hiddenNames.length > 0) {
        onNotify(
          `Payment approved. ${hiddenNames.join(', ')} reached 0 stock and stopped displaying.`
        );
      } else if (deductedCount > 0) {
        onNotify(
          `Order ${selected.orderNumber} approved and stock updated for ${deductedCount} item(s).`
        );
      } else {
        onNotify(`Order ${selected.orderNumber} updated (${PAYMENT_STATUS_LABELS[nextPay]}).`);
      }
      setSelected({
        ...selected,
        paymentStatus: nextPay,
        orderStatus: nextOrder,
        paymentNote: nextNote,
        courierName: editCourier,
        courierTracking: editTracking,
      });
    } catch (err) {
      console.error(err);
      onNotify('Failed to update order.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search Order ID, phone, or name…"
          className="w-full sm:w-80 min-h-[44px] px-3.5 text-sm bg-white border border-[#E4E1DA] focus:outline-none focus:border-sapphire"
        />
        <select
          value={payFilter}
          onChange={(e) => setPayFilter(e.target.value as 'all' | PaymentStatus)}
          className="min-h-[44px] px-3 text-sm bg-white border border-[#E4E1DA] focus:outline-none focus:border-sapphire"
        >
          <option value="all">All payment statuses</option>
          {PAYMENT_STATUSES.map((st) => (
            <option key={st} value={st}>
              {PAYMENT_STATUS_LABELS[st]}
            </option>
          ))}
        </select>
      </div>

      {/* Mobile Tappable Card View (< md) */}
      <div className="md:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E4E1DA] p-8 text-center text-sm text-[#555963]">
            No orders matching this filter.
          </div>
        ) : (
          filtered.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => setSelected(o)}
              className="w-full text-left bg-white border border-[#E4E1DA] p-4 space-y-2 active:bg-canvas cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-xs font-semibold text-[#14181F]">{o.orderNumber}</p>
                  <p className="text-sm font-medium text-[#14181F] mt-0.5">{o.customerName}</p>
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums text-[#14181F]">
                  {formatLkr(o.totalLkr)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-[#EFECE6]">
                <span className={`font-semibold ${paymentTone(o.paymentStatus)}`}>
                  {PAYMENT_STATUS_LABELS[o.paymentStatus]}
                </span>
                <span className="text-[#555963]">
                  {o.district} · {ORDER_STATUS_LABELS[o.orderStatus]}
                </span>
              </div>
            </button>
          ))
        )}
      </div>

      {/* Desktop Table (>= md) */}
      <div className="hidden md:block bg-white border border-[#E4E1DA] overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[800px]">
          <thead className="border-b border-[#E4E1DA] bg-canvas text-xs font-medium text-[#555963]">
            <tr>
              <th className="py-3 px-4">Order ID</th>
              <th className="py-3 px-4">Customer</th>
              <th className="py-3 px-4">District</th>
              <th className="py-3 px-4 text-right">Total</th>
              <th className="py-3 px-4">Payment</th>
              <th className="py-3 px-4">Order Status</th>
              <th className="py-3 px-4 text-right">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE6]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-sm text-[#555963]">
                  No orders found matching this filter.
                </td>
              </tr>
            ) : (
              filtered.map((o) => (
                <tr
                  key={o.id}
                  onClick={() => setSelected(o)}
                  className="hover:bg-canvas cursor-pointer"
                >
                  <td className="py-3.5 px-4 font-mono text-xs font-medium text-[#14181F]">
                    {o.orderNumber}
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="font-medium text-[#14181F]">{o.customerName}</p>
                    <p className="text-xs font-mono text-[#555963]">{o.customerPhone}</p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#555963]">{o.district}</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#14181F]">
                    {formatLkr(o.totalLkr)}
                  </td>
                  <td className={`py-3.5 px-4 text-xs font-semibold ${paymentTone(o.paymentStatus)}`}>
                    {PAYMENT_STATUS_LABELS[o.paymentStatus]}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#555963]">
                    {ORDER_STATUS_LABELS[o.orderStatus]}
                  </td>
                  <td className="py-3.5 px-4 text-right text-xs text-[#555963]">
                    {formatShortDate(o.createdAt)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Order & Receipt Verification Drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex justify-end"
          onClick={() => setSelected(null)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white h-full flex flex-col shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-[#E4E1DA] flex items-center justify-between shrink-0">
              <div>
                <p className="text-[11px] text-[#555963]">Order Review</p>
                <h2 className="font-mono text-lg font-semibold text-[#14181F]">
                  {selected.orderNumber}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#555963] hover:text-[#14181F] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Customer Details + Quick Call / WhatsApp */}
              <div className="bg-canvas border border-[#E4E1DA] p-4 space-y-1.5 text-sm">
                <p className="font-semibold text-[#14181F]">{selected.customerName}</p>
                <p className="font-mono text-xs text-[#555963]">{selected.customerPhone}</p>
                {selected.customerEmail && (
                  <p className="text-xs text-[#555963]">{selected.customerEmail}</p>
                )}
                <p className="text-xs text-[#14181F] pt-1">
                  {selected.deliveryAddress}, {selected.district}
                </p>
                {selected.notes && (
                  <p className="text-xs text-[#555963] pt-1">Note: {selected.notes}</p>
                )}
                <div className="pt-2.5 flex flex-wrap gap-2">
                  <a
                    href={`tel:${selected.customerPhone}`}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 text-xs font-medium border border-[#E4E1DA] bg-white text-[#14181F]"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call
                  </a>
                  <a
                    href={buildWhatsAppLink(
                      selected.customerPhone,
                      `Hi ${selected.customerName}, update on your ${settings.storeName} order ${
                        selected.orderNumber
                      }: Payment is ${PAYMENT_STATUS_LABELS[editPayStatus]}, Status: ${
                        ORDER_STATUS_LABELS[editOrderStatus]
                      }.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 text-xs font-semibold bg-sapphire text-white"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp
                  </a>
                </div>
              </div>

              {/* Items */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[#14181F]">Items Ordered</h3>
                <div className="border border-[#E4E1DA] divide-y divide-[#EFECE6] text-xs">
                  {selected.items.map((item, idx) => (
                    <div key={idx} className="p-3 flex justify-between gap-4">
                      <div>
                        <p className="font-medium text-[#14181F]">{item.name}</p>
                        <p className="text-[#555963]">
                          {item.size} · {item.color} · Qty {item.quantity}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-[#14181F] shrink-0">
                        {formatLkr(item.lineTotalLkr)}
                      </span>
                    </div>
                  ))}
                  <div className="p-3 flex justify-between font-mono tabular-nums bg-canvas font-semibold">
                    <span>Total (incl. insured delivery {formatLkr(selected.deliveryFeeLkr)})</span>
                    <span>{formatLkr(selected.totalLkr)}</span>
                  </div>
                </div>
              </div>

              {/* Private Payment Receipt */}
              <div className="space-y-3 pt-2 border-t border-[#E4E1DA]">
                <h3 className="text-xs font-semibold text-[#14181F]">Uploaded Bank Slip</h3>
                {!selected.receiptId ? (
                  <p className="text-xs text-[#555963] bg-canvas border border-[#E4E1DA] p-4">
                    No receipt uploaded yet.
                  </p>
                ) : (
                  <div className="border border-[#E4E1DA] bg-canvas p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#14181F] truncate">
                        <FileText className="w-4 h-4 text-sapphire shrink-0" />
                        {selected.receiptFileName}
                      </span>
                      {receiptUrl && (
                        <a
                          href={receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sapphire font-semibold hover:underline shrink-0"
                        >
                          Open
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    {selected.receiptRefNote && (
                      <p className="text-xs text-[#555963]">Reference: {selected.receiptRefNote}</p>
                    )}
                    {loadingReceipt && <p className="text-xs text-[#555963]">Loading slip…</p>}
                    {receiptError && <p className="text-xs text-[#991B1B]">{receiptError}</p>}
                    {receiptUrl && selected.receiptMimeType?.startsWith('image/') && (
                      <img
                        src={receiptUrl}
                        alt="Bank transfer payment receipt"
                        className="max-h-72 w-auto mx-auto border border-[#E4E1DA]"
                      />
                    )}
                    {receiptUrl && selected.receiptMimeType === 'application/pdf' && (
                      <iframe
                        title="Payment receipt PDF"
                        src={receiptUrl}
                        className="w-full h-72 border border-[#E4E1DA] bg-white"
                      />
                    )}
                  </div>
                )}
              </div>

              {/* Status & Insured Courier Controls */}
              <div className="space-y-4 pt-3 border-t border-[#E4E1DA]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#14181F] mb-1">
                      Payment Status
                    </label>
                    <select
                      value={editPayStatus}
                      onChange={(e) => setEditPayStatus(e.target.value as PaymentStatus)}
                      className="w-full min-h-[44px] px-2.5 text-xs bg-canvas border border-[#E4E1DA]"
                    >
                      {PAYMENT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {PAYMENT_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#14181F] mb-1">
                      Order Status
                    </label>
                    <select
                      value={editOrderStatus}
                      onChange={(e) => setEditOrderStatus(e.target.value as OrderStatus)}
                      className="w-full min-h-[44px] px-2.5 text-xs bg-canvas border border-[#E4E1DA]"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#14181F] mb-1">
                      Insured Courier
                    </label>
                    <input
                      type="text"
                      value={editCourier}
                      onChange={(e) => setEditCourier(e.target.value)}
                      placeholder="e.g. DHL / Prompt Insured"
                      className="w-full min-h-[44px] px-3 text-xs bg-canvas border border-[#E4E1DA]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#14181F] mb-1">
                      Tracking Number
                    </label>
                    <input
                      type="text"
                      value={editTracking}
                      onChange={(e) => setEditTracking(e.target.value)}
                      placeholder="e.g. SL-884920"
                      className="w-full min-h-[44px] px-3 text-xs font-mono bg-canvas border border-[#E4E1DA]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#14181F] mb-1">
                    Customer Tracking Note
                  </label>
                  <textarea
                    rows={2}
                    value={editPayNote}
                    onChange={(e) => setEditPayNote(e.target.value)}
                    className="w-full p-3 text-xs bg-canvas border border-[#E4E1DA]"
                  />
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave()}
                  className="w-full min-h-[48px] text-xs font-semibold bg-[#14181F] text-white hover:bg-sapphire disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Updating…' : 'Save Order Updates'}
                </button>
              </div>
            </div>

            {/* Sticky Thumb-Zone Approve / Reject Bar */}
            <div className="p-4 pb-safe border-t border-[#E4E1DA] bg-white grid grid-cols-2 gap-3 shrink-0">
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  handleSave(
                    'payment_approved',
                    editOrderStatus === 'new' ? 'processing' : editOrderStatus,
                    editPayNote || 'Bank transfer verified and approved.'
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-3 text-xs font-semibold bg-[#14532D] text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Approve
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  handleSave(
                    'payment_rejected',
                    editOrderStatus,
                    editPayNote || 'Transfer could not be verified. Please contact us on WhatsApp.'
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-3 text-xs font-semibold border border-[#991B1B] text-[#991B1B] hover:bg-red-50 disabled:opacity-50 cursor-pointer"
              >
                Reject
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
