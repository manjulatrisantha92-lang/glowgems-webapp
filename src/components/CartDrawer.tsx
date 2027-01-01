import { ArrowRight, Minus, Plus, Trash2, X } from 'lucide-react';
import { CartItem, StoreSettings } from '../types/store';
import { formatLkr } from '../lib/format';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  settings: StoreSettings;
  onClose: () => void;
  onUpdateQty: (index: number, delta: number) => void;
  onRemoveItem: (index: number) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  settings,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPriceLkr * item.quantity, 0);
  const threshold = settings.freeDeliveryThresholdLkr || 150000;
  const remaining = Math.max(0, threshold - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / Math.max(1, threshold)) * 100));

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Bag">
      <div className="fixed inset-0 bg-black/45" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-md bg-canvas h-full flex flex-col shadow-2xl">
        <div className="px-5 h-14 sm:h-16 border-b border-[#E4E1DA] flex items-center justify-between">
          <h2 className="font-display text-xl text-[#14181F]">Your Bag</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#555963] hover:text-[#14181F] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {items.length > 0 && (
          <div className="px-5 py-3 bg-[#F2F0EB] border-b border-[#E4E1DA]">
            <p className="text-xs text-[#555963] mb-1.5">
              {remaining === 0
                ? 'Your order qualifies for complimentary insured delivery.'
                : `Add ${formatLkr(remaining)} more for complimentary insured delivery.`}
            </p>
            <div className="h-1 bg-[#D8D4CB] overflow-hidden">
              <div
                className="h-full bg-sapphire transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4 divide-y divide-[#E4E1DA]">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <p className="font-display text-xl text-[#14181F] mb-2">Your bag is empty</p>
              <p className="text-sm text-[#555963] mb-6 max-w-xs">
                Explore certified Ceylon sapphires, natural loose gems, and handcrafted fine jewelry.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] px-6 text-sm font-semibold bg-[#14181F] text-white hover:bg-sapphire transition-colors cursor-pointer"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            items.map((item, idx) => (
              <div key={`${item.productId}-${item.size}-${item.color}`} className="py-4 flex gap-4">
                <div className="w-20 h-20 bg-[#EFECE6] shrink-0 overflow-hidden">
                  <SafeImage
                    src={item.imageUrl}
                    alt={item.name}
                    fallbackLabel={item.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#14181F] leading-snug line-clamp-2">
                        {item.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(idx)}
                        aria-label={`Remove ${item.name}`}
                        className="text-[#555963] hover:text-[#991B1B] min-w-[36px] min-h-[36px] flex items-center justify-center -mr-2 -mt-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#555963] mt-0.5">
                      {item.size} <span aria-hidden="true">·</span> {item.color}
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-[#E4E1DA] bg-white">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(idx, -1)}
                        aria-label="Decrease quantity"
                        className="w-10 h-10 flex items-center justify-center text-[#14181F] hover:bg-[#EFECE6] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-mono tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(idx, 1)}
                        aria-label="Increase quantity"
                        className="w-10 h-10 flex items-center justify-center text-[#14181F] hover:bg-[#EFECE6] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-mono tabular-nums font-medium text-[#14181F]">
                      {formatLkr(item.unitPriceLkr * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="p-5 pb-safe border-t border-[#E4E1DA] bg-white space-y-4">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-[#555963]">Subtotal (insured delivery at checkout)</span>
              <span className="text-lg font-mono tabular-nums font-medium text-[#14181F]">
                {formatLkr(subtotal)}
              </span>
            </div>
            <button
              type="button"
              onClick={onCheckout}
              className="w-full min-h-[48px] px-6 text-sm font-semibold bg-sapphire text-white hover:bg-sapphire-hover transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              Proceed to Checkout
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
