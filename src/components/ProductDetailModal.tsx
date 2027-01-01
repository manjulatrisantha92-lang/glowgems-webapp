import { useEffect, useState } from 'react';
import { Check, Copy, MessageCircle, Share2, ShieldCheck, X } from 'lucide-react';
import { Product, StoreSettings } from '../types/store';
import {
  buildFacebookShareUrl,
  formatLkr,
  parseColorToken,
  resolveWhatsAppContactUrl,
} from '../lib/format';
import { SafeImage } from './SafeImage';

interface ProductDetailModalProps {
  product: Product | null;
  settings: StoreSettings;
  onClose: () => void;
  onAddToCart: (product: Product, size: string, color: string, quantity: number) => void;
  onBuyNow: (product: Product, size: string, color: string, quantity: number) => void;
  onNotify: (message: string) => void;
}

export function ProductDetailModal({
  product,
  settings,
  onClose,
  onAddToCart,
  onBuyNow,
  onNotify,
}: ProductDetailModalProps) {
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!product) return;
    setSelectedSize(product.sizes[0] || 'Standard');
    setSelectedColor(parseColorToken(product.colors[0] || '18K Yellow Gold|#D4AF37').name);
    setQuantity(1);
    setCopiedLink(false);
  }, [product]);

  if (!product || !product.active || Number(product.stockQty ?? 0) <= 0) return null;

  const isOutOfStock = Number(product.stockQty ?? 0) <= 0;
  const shareUrl = `${window.location.origin}/product/${product.slug}`;
  const whatsappShareMsg = `View *${product.name}*${
    product.caratWeight ? ` (${product.caratWeight})` : ''
  } — ${formatLkr(product.salePriceLkr)} at ${settings.storeName}: ${shareUrl}`;
  const whatsappInquiryMsg = `Hi ${settings.storeName}, I would like to inquire about *${
    product.name
  }* (${selectedSize}, ${selectedColor}) priced at ${formatLkr(product.salePriceLkr)}.${
    product.certification ? ` Cert: ${product.certification}.` : ''
  }\nLink: ${shareUrl}`;

  const specs = [
    { label: 'Gemstone', value: product.gemstone },
    { label: 'Carat / Weight', value: product.caratWeight },
    { label: 'Metal / Setting', value: product.metal },
    { label: 'Clarity / Treatment', value: product.clarity },
    { label: 'Origin', value: product.origin },
    { label: 'Certification', value: product.certification },
  ].filter((s) => s.value);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      onNotify('Shareable piece link copied.');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onNotify('Could not copy link automatically.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="bg-canvas w-full max-w-4xl max-h-[94vh] rounded-t-2xl sm:rounded-none flex flex-col md:grid md:grid-cols-2 relative shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-canvas shrink-0">
          <div className="w-10 h-1 rounded-full bg-[#CFCBC2]" />
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close item details"
          className="absolute right-3 top-3 z-20 min-w-[44px] min-h-[44px] bg-white/90 text-[#14181F] flex items-center justify-center hover:bg-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Scrollable Content Wrapper on mobile */}
        <div className="flex-1 overflow-y-auto md:contents">
          {/* Product Image */}
          <div className="bg-[#EFECE6] relative aspect-[4/3] md:aspect-auto md:min-h-[520px]">
            <SafeImage
              src={product.imageUrl}
              alt={product.name}
              fallbackLabel={product.name}
              className="w-full h-full object-cover"
            />
            {product.discountPercent > 0 && !isOutOfStock && (
              <span className="absolute top-4 left-4 bg-sapphire text-white text-xs font-medium px-2.5 py-1 tabular-nums">
                −{product.discountPercent}%
              </span>
            )}
            {isOutOfStock && (
              <span className="absolute top-4 left-4 bg-[#14181F] text-white text-xs font-medium px-2.5 py-1">
                Sold out
              </span>
            )}
          </div>

          {/* Contiguous Purchase Module */}
          <div className="p-5 sm:p-8 flex flex-col gap-5 pb-6 md:pb-8 md:overflow-y-auto md:max-h-[90vh]">
            <div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#555963] mb-2">
                <span>{product.category}</span>
                {product.caratWeight && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{product.caratWeight}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{isOutOfStock ? 'Reserved / Sold' : `${product.stockQty} available`}</span>
              </div>

              <h2 id="pdp-title" className="font-display text-2xl sm:text-3xl text-[#14181F] leading-tight mb-3">
                {product.name}
              </h2>

              <div className="flex items-baseline gap-3 mb-4 font-mono tabular-nums">
                <span className="text-xl font-medium text-[#14181F]">
                  {formatLkr(product.salePriceLkr)}
                </span>
                {product.discountPercent > 0 && (
                  <span className="text-sm text-[#555963] line-through">
                    {formatLkr(product.priceLkr)}
                  </span>
                )}
              </div>

              <p className="text-sm text-[#555963] leading-relaxed mb-5">{product.description}</p>

              {/* Gemological Specifications Table */}
              {specs.length > 0 && (
                <div className="border-t border-b border-[#E4E1DA] py-3 mb-5 divide-y divide-[#EFECE6]">
                  {specs.map((spec) => (
                    <div key={spec.label} className="flex items-center justify-between py-2 text-xs gap-4">
                      <span className="text-[#555963]">{spec.label}</span>
                      <span className="font-medium text-[#14181F] text-right">{spec.value}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Metal / Finish Selection */}
              <div className="mb-4">
                <div className="flex items-center justify-between text-xs text-[#555963] mb-2">
                  <span>Metal / Hue</span>
                  <span className="font-medium text-[#14181F]">{selectedColor}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((token) => {
                    const { name, hex } = parseColorToken(token);
                    const active = selectedColor === name;
                    return (
                      <button
                        key={token}
                        type="button"
                        onClick={() => setSelectedColor(name)}
                        className={`inline-flex items-center gap-2 min-h-[42px] px-3 text-xs border transition-colors cursor-pointer ${
                          active
                            ? 'border-sapphire bg-white text-[#14181F] font-semibold'
                            : 'border-[#E4E1DA] text-[#555963] hover:border-[#14181F]'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: hex }}
                        />
                        {name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Size / Length Selection */}
              <div className="mb-4">
                <div className="text-xs text-[#555963] mb-2">Size / Length</div>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((sz) => {
                    const active = selectedSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSelectedSize(sz)}
                        className={`min-h-[44px] min-w-[48px] px-3 text-xs border transition-colors cursor-pointer ${
                          active
                            ? 'border-[#14181F] bg-[#14181F] text-white font-semibold'
                            : 'border-[#E4E1DA] bg-white text-[#14181F] hover:border-[#14181F]'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quantity */}
              {product.stockQty > 1 && (
                <div className="flex items-center gap-4 mb-4">
                  <span className="text-xs text-[#555963]">Quantity</span>
                  <div className="inline-flex items-center border border-[#E4E1DA] bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-11 h-11 text-sm text-[#14181F] hover:bg-[#EFECE6] cursor-pointer"
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className="w-10 text-center text-sm font-mono tabular-nums">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stockQty), q + 1))}
                      className="w-11 h-11 text-sm text-[#14181F] hover:bg-[#EFECE6] cursor-pointer"
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 text-xs text-[#555963] mb-4">
                <ShieldCheck className="w-4 h-4 text-sapphire shrink-0" />
                <span>Insured delivery with independent lab documentation upon request.</span>
              </div>
            </div>

            {/* Desktop Action Buttons */}
            <div className="hidden md:block space-y-3 mt-auto">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => onAddToCart(product, selectedSize, selectedColor, quantity)}
                  className="w-full min-h-[48px] px-4 text-sm font-semibold border border-[#14181F] bg-white text-[#14181F] hover:bg-[#EFECE6] disabled:opacity-40 cursor-pointer"
                >
                  Add to Bag
                </button>
                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => onBuyNow(product, selectedSize, selectedColor, quantity)}
                  className="w-full min-h-[48px] px-4 text-sm font-semibold bg-sapphire text-white hover:bg-sapphire-hover disabled:opacity-40 cursor-pointer"
                >
                  Buy Now
                </button>
              </div>
            </div>

            {/* Social Sharing & WhatsApp Specialist */}
            <div className="pt-4 border-t border-[#E4E1DA] flex flex-wrap items-center justify-between gap-3 text-xs">
              <a
                href={resolveWhatsAppContactUrl(settings, whatsappInquiryMsg)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[40px] font-semibold text-sapphire hover:underline"
              >
                <MessageCircle className="w-4 h-4" />
                Ask Gem Specialist
              </a>

              <div className="flex items-center gap-4 text-[#555963]">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(whatsappShareMsg)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#14181F] inline-flex items-center gap-1 min-h-[40px]"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
                <a
                  href={buildFacebookShareUrl(shareUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#14181F] inline-flex items-center min-h-[40px]"
                >
                  Facebook
                </a>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="hover:text-[#14181F] inline-flex items-center gap-1 min-h-[40px] cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-[#14532D]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedLink ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Mobile Purchase Bar */}
        <div className="md:hidden shrink-0 bg-white border-t border-[#E4E1DA] px-4 py-3 pb-safe grid grid-cols-2 gap-2.5 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => onAddToCart(product, selectedSize, selectedColor, quantity)}
            className="w-full min-h-[48px] text-xs font-semibold border border-[#14181F] bg-white text-[#14181F] disabled:opacity-40 cursor-pointer"
          >
            Add to Bag
          </button>
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => onBuyNow(product, selectedSize, selectedColor, quantity)}
            className="w-full min-h-[48px] text-xs font-semibold bg-sapphire text-white disabled:opacity-40 cursor-pointer"
          >
            Buy Now
          </button>
        </div>
      </div>
    </div>
  );
}
