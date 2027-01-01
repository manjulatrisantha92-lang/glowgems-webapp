import { useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, MessageCircle, Play, Search, Share2 } from 'lucide-react';
import { CustomerFeedback, Product, ProductCategory, Promotion, StoreSettings } from '../types/store';
import { HERO_BANNER_IMAGE } from '../data/sriLanka';
import {
  buildFacebookShareUrl,
  buildSocialCaptions,
  formatLkr,
  isSafeExternalUrl,
  isSafeMediaUrl,
  parseColorToken,
  resolveWhatsAppContactUrl,
} from '../lib/format';
import { SafeImage } from './SafeImage';
import { PromoMediaFrame } from './PromoMediaFrame';
import { CustomerFeedbackSection } from './CustomerFeedbackSection';

interface StorefrontViewProps {
  settings: StoreSettings;
  products: Product[];
  promotions: Promotion[];
  feedbackList: CustomerFeedback[];
  loading: boolean;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onApplyPromoCode: (code: string) => void;
  onGoTrack: () => void;
  onGoAdmin: () => void;
  onNotify: (msg: string) => void;
}

const CATEGORIES: Array<'All' | ProductCategory> = [
  'All',
  'Rings',
  'Necklaces',
  'Earrings',
  'Bracelets',
  'Loose Gems',
];

export function StorefrontView({
  settings,
  products,
  promotions,
  feedbackList,
  loading,
  onSelectProduct,
  onQuickAdd,
  onApplyPromoCode,
  onGoTrack,
  onGoAdmin,
  onNotify,
}: StorefrontViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [copiedPromo, setCopiedPromo] = useState<string | null>(null);

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = products.filter((p) => {
      if (!p.active || Number(p.stockQty ?? 0) <= 0) return false;
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.gemstone || '').toLowerCase().includes(q) ||
        (p.metal || '').toLowerCase().includes(q) ||
        (p.origin || '').toLowerCase().includes(q) ||
        (p.certification || '').toLowerCase().includes(q)
      );
    });
    if (sortBy === 'price_asc') {
      list = [...list].sort((a, b) => a.salePriceLkr - b.salePriceLkr);
    } else if (sortBy === 'price_desc') {
      list = [...list].sort((a, b) => b.salePriceLkr - a.salePriceLkr);
    } else {
      list = [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
    }
    return list;
  }, [products, selectedCategory, searchQuery, sortBy]);

  const handleCopyPromo = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedPromo(code);
      onApplyPromoCode(code);
      onNotify(`Promo code ${code} copied for checkout.`);
      window.setTimeout(() => setCopiedPromo(null), 2000);
    } catch {
      onApplyPromoCode(code);
      onNotify(`Promo code ${code} applied for checkout.`);
    }
  };

  const heroPromo = useMemo(
    () => promotions.find((p) => p.active && p.placement === 'hero') || null,
    [promotions]
  );

  const showcaseItems = useMemo(
    () => promotions.filter((p) => p.active && p.placement === 'showcase'),
    [promotions]
  );

  const campaignItems = useMemo(
    () => promotions.filter((p) => p.active && (!p.placement || p.placement === 'campaign')),
    [promotions]
  );

  const heroMediaUrl =
    (settings.heroMediaUrl && isSafeMediaUrl(settings.heroMediaUrl) ? settings.heroMediaUrl : '') ||
    (heroPromo
      ? heroPromo.mediaType === 'video'
        ? heroPromo.videoUrl
        : heroPromo.imageUrl
      : '') ||
    HERO_BANNER_IMAGE;

  const heroMediaType: 'image' | 'video' =
    settings.heroMediaUrl && isSafeMediaUrl(settings.heroMediaUrl)
      ? settings.heroMediaType || 'image'
      : heroPromo?.mediaType === 'video' && heroPromo.videoUrl
      ? 'video'
      : 'image';

  const heroPosterUrl =
    (settings.heroPosterUrl && isSafeMediaUrl(settings.heroPosterUrl)
      ? settings.heroPosterUrl
      : '') ||
    heroPromo?.imageUrl ||
    HERO_BANNER_IMAGE;

  const heroEyebrow =
    settings.heroEyebrow?.trim() || 'Ratnapura & Colombo · Certified Gem House';
  const heroTitle =
    settings.heroTitle?.trim() ||
    heroPromo?.title ||
    'Certified Ceylon gems & fine jewelry.';
  const heroSubtitle =
    settings.heroSubtitle?.trim() ||
    heroPromo?.subtitle ||
    'Ethically sourced Sri Lankan sapphires, rubies, and handcrafted gold pieces priced in LKR with insured island-wide delivery.';
  const heroCtaLabel =
    settings.heroCtaLabel?.trim() || heroPromo?.ctaLabel || 'Explore Vault';

  const scrollToCatalog = (category?: string) => {
    if (
      category &&
      CATEGORIES.includes(category as 'All' | ProductCategory)
    ) {
      setSelectedCategory(category as 'All' | ProductCategory);
    }
    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="pb-16 md:pb-0">
      {/* Luxury Gems & Jewelry Hero Banner (Image or Looping Video) */}
      <section className="relative h-[460px] sm:h-[580px] w-full overflow-hidden bg-[#14181F]">
        <div className="absolute inset-0 w-full h-full">
          <PromoMediaFrame
            mediaType={heroMediaType}
            imageUrl={heroMediaType === 'image' ? heroMediaUrl : heroPosterUrl}
            videoUrl={heroMediaType === 'video' ? heroMediaUrl : undefined}
            title={heroTitle}
            className="w-full h-full object-cover object-center"
            controls={false}
            autoPlayMuted
            showMuteToggle
          />
        </div>
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#0E131B]/85 via-[#0E131B]/55 to-transparent pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 h-full flex flex-col justify-center pointer-events-none">
          <div className="max-w-xl text-white pointer-events-auto">
            <p className="text-xs tracking-wide text-[#E5D3B3] mb-3.5">{heroEyebrow}</p>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl leading-[1.08] tracking-tight mb-4 [text-wrap:balance]">
              {heroTitle}
            </h1>
            <p className="text-sm sm:text-base text-white/85 leading-relaxed mb-7 max-w-md">
              {heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => scrollToCatalog(heroPromo?.targetCategory)}
                className="inline-flex items-center gap-2 min-h-[48px] px-7 text-sm font-semibold bg-white text-[#14181F] hover:bg-sapphire hover:text-white transition-colors cursor-pointer"
              >
                {heroCtaLabel}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onGoTrack}
                className="text-sm font-medium text-white/90 hover:text-white underline underline-offset-4 min-h-[44px] cursor-pointer"
              >
                Track Order
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet 4-Column Trust & Assurance Strip */}
      <section className="border-b border-[#E4E1DA] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 grid grid-cols-2 lg:grid-cols-4 gap-5 text-sm">
          <div>
            <p className="font-semibold text-[#14181F]">Lab Certified</p>
            <p className="text-xs text-[#555963] mt-0.5">GIA, NGJA &amp; EGL documentation</p>
          </div>
          <div>
            <p className="font-semibold text-[#14181F]">Insured Delivery</p>
            <p className="text-xs text-[#555963] mt-0.5">All 26 Sri Lankan zones</p>
          </div>
          <div>
            <p className="font-semibold text-[#14181F]">Bank Transfer Verified</p>
            <p className="text-xs text-[#555963] mt-0.5">Upload JPG, PNG, or PDF slip</p>
          </div>
          <div>
            <p className="font-semibold text-[#14181F]">Gem Specialist Chat</p>
            <p className="text-xs text-[#555963] mt-0.5">Direct WhatsApp video &amp; sizing</p>
          </div>
        </div>
      </section>

      {/* Featured Main Page Videos & Highlights Showcase */}
      {showcaseItems.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs text-[#555963] mb-1">Vault reels &amp; spotlights</p>
              <h2 className="font-display text-2xl sm:text-3xl text-[#14181F]">
                Featured Videos &amp; Gallery
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {showcaseItems.map((item) => {
              const promoUrl = `${window.location.origin}/promo/${item.slug}`;
              const captions = buildSocialCaptions({
                storeName: settings.storeName,
                title: item.title,
                subtitle: item.subtitle,
                discountCode: item.discountCode,
                discountPercent: item.discountPercent,
                targetCategory: item.targetCategory,
                shareUrl: promoUrl,
                whatsappLink: settings.whatsappLink,
                facebookPageUrl: settings.facebookPageUrl,
              });
              const waText = item.whatsappCaption || captions.whatsapp;
              return (
                <article
                  key={item.id}
                  className="bg-white border border-[#E4E1DA] flex flex-col overflow-hidden"
                >
                  <div className="relative aspect-[4/3] bg-[#0E131B] overflow-hidden">
                    <PromoMediaFrame
                      mediaType={item.mediaType}
                      imageUrl={item.imageUrl}
                      videoUrl={item.videoUrl}
                      title={item.title}
                      className="w-full h-full object-cover"
                      controls
                    />
                    {item.mediaType === 'video' && (
                      <span className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1 bg-black/65 text-white text-[10px] font-semibold px-2 py-0.5">
                        <Play className="w-2.5 h-2.5 fill-current" /> Video
                      </span>
                    )}
                  </div>
                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#555963] mb-1">
                        {item.targetCategory || 'Collection'}
                        {item.discountPercent > 0 ? ` · ${item.discountPercent}% OFF` : ''}
                      </p>
                      <h3 className="font-display text-xl text-[#14181F] leading-snug">
                        {item.title}
                      </h3>
                      {item.subtitle && (
                        <p className="text-xs text-[#555963] mt-1.5 leading-relaxed">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EFECE6] text-xs">
                      <button
                        type="button"
                        onClick={() => scrollToCatalog(item.targetCategory)}
                        className="font-semibold text-sapphire hover:underline min-h-[38px] cursor-pointer"
                      >
                        {item.ctaLabel || 'View Collection'}
                      </button>
                      <div className="flex items-center gap-3 text-[#555963]">
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(waText)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-sapphire min-h-[38px] inline-flex items-center"
                        >
                          WhatsApp
                        </a>
                        <a
                          href={buildFacebookShareUrl(promoUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-[#14181F] min-h-[38px] inline-flex items-center"
                        >
                          Facebook
                        </a>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Catalog */}
      <section id="catalog" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
          <div>
            <p className="text-xs text-[#555963] mb-1">Curated pieces</p>
            <h2 className="font-display text-3xl sm:text-4xl text-[#14181F]">Signature Collection</h2>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#555963] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sapphire, ruby, 22K gold…"
                aria-label="Search gems and jewelry"
                className="w-full sm:w-64 min-h-[44px] pl-9 pr-3 text-sm bg-white border border-[#E4E1DA] focus:outline-none focus:border-sapphire"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')}
              aria-label="Sort collection"
              className="min-h-[44px] px-3 text-sm bg-white border border-[#E4E1DA] focus:outline-none focus:border-sapphire"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Category Filter Tabs (Mobile horizontal scroll) */}
        <div className="flex items-center gap-1 overflow-x-auto pb-2 mb-8 border-b border-[#E4E1DA]">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[44px] px-4 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 -mb-[9px] ${
                  active
                    ? 'border-sapphire text-[#14181F] font-semibold'
                    : 'border-transparent text-[#555963] hover:text-[#14181F]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3].map((n) => (
              <div key={n} className="animate-pulse space-y-3">
                <div className="aspect-[4/3] bg-[#E8E5DF]" />
                <div className="h-3 w-1/3 bg-[#E8E5DF]" />
                <div className="h-5 w-2/3 bg-[#E8E5DF]" />
                <div className="h-4 w-1/4 bg-[#E8E5DF]" />
              </div>
            ))}
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="text-center py-20 border border-[#E4E1DA] bg-white px-4">
            <p className="font-display text-2xl text-[#14181F] mb-2">
              {products.filter((p) => p.active && Number(p.stockQty ?? 0) > 0).length === 0
                ? 'All pieces are currently reserved'
                : 'No pieces match your search'}
            </p>
            <p className="text-sm text-[#555963] mb-6">
              {products.filter((p) => p.active && Number(p.stockQty ?? 0) > 0).length === 0
                ? 'Items automatically reappear here when restocked. Message our WhatsApp specialist for upcoming releases.'
                : 'Try another gemstone, metal, or clear the filter.'}
            </p>
            {products.filter((p) => p.active && Number(p.stockQty ?? 0) > 0).length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('All');
                  setSearchQuery('');
                }}
                className="min-h-[44px] px-6 text-xs font-semibold bg-[#14181F] text-white cursor-pointer"
              >
                Show All Pieces
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10">
            {visibleProducts.map((product) => {
              const outOfStock = Number(product.stockQty ?? 0) <= 0;
              if (outOfStock) return null;
              const shareUrl = `${window.location.origin}/product/${product.slug}`;
              const waText = `View *${product.name}*${
                product.caratWeight ? ` (${product.caratWeight})` : ''
              } — ${formatLkr(product.salePriceLkr)} at ${settings.storeName}: ${shareUrl}`;

              return (
                <article key={product.id} className="group flex flex-col">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="relative aspect-[4/3] w-full bg-[#EFECE6] overflow-hidden mb-3.5 text-left cursor-pointer"
                  >
                    <SafeImage
                      src={product.imageUrl}
                      alt={product.name}
                      fallbackLabel={product.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    {outOfStock ? (
                      <span className="absolute top-3 left-3 bg-[#14181F] text-white text-[11px] font-medium px-2 py-0.5">
                        Sold out
                      </span>
                    ) : product.discountPercent > 0 ? (
                      <span className="absolute top-3 left-3 bg-sapphire text-white text-[11px] font-medium px-2 py-0.5 tabular-nums">
                        −{product.discountPercent}%
                      </span>
                    ) : null}
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#555963] mb-1">
                    <span>{product.category}</span>
                    {product.caratWeight && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{product.caratWeight}</span>
                      </>
                    )}
                    {product.certification && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{product.certification}</span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="text-left text-base font-semibold text-[#14181F] hover:text-sapphire transition-colors leading-snug mb-1.5 cursor-pointer"
                  >
                    {product.name}
                  </button>

                  <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="flex items-baseline gap-2 font-mono tabular-nums text-sm">
                      <span className="font-medium text-[#14181F]">
                        {formatLkr(product.salePriceLkr)}
                      </span>
                      {product.discountPercent > 0 && (
                        <span className="text-xs text-[#555963] line-through">
                          {formatLkr(product.priceLkr)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {product.colors.slice(0, 3).map((tok) => {
                        const { name, hex } = parseColorToken(tok);
                        return (
                          <span
                            key={tok}
                            title={name}
                            className="w-3 h-3 rounded-full border border-black/20"
                            style={{ backgroundColor: hex }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-auto pt-2.5 border-t border-[#E4E1DA] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => onQuickAdd(product)}
                      className="min-h-[40px] text-xs font-semibold text-[#14181F] hover:text-sapphire disabled:opacity-40 cursor-pointer"
                    >
                      {outOfStock ? 'Unavailable' : 'Add to bag'}
                    </button>

                    <div className="flex items-center gap-3 text-xs text-[#555963]">
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(waText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Share on WhatsApp"
                        className="hover:text-sapphire inline-flex items-center gap-1 min-h-[40px]"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        WA
                      </a>
                      <a
                        href={buildFacebookShareUrl(shareUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Share on Facebook"
                        className="hover:text-[#14181F] inline-flex items-center min-h-[40px]"
                      >
                        FB
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Promotional Campaigns */}
      {campaignItems.length > 0 && (
        <section id="promotions" className="border-t border-[#E4E1DA] bg-[#F2F0EB] py-12 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="mb-8">
              <p className="text-xs text-[#555963] mb-1">Private releases &amp; offers</p>
              <h2 className="font-display text-3xl text-[#14181F]">Current Campaigns</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
              {campaignItems.map((promo) => {
                const promoUrl = `${window.location.origin}/promo/${promo.slug}`;
                const captions = buildSocialCaptions({
                  storeName: settings.storeName,
                  title: promo.title,
                  subtitle: promo.subtitle,
                  discountCode: promo.discountCode,
                  discountPercent: promo.discountPercent,
                  targetCategory: promo.targetCategory,
                  shareUrl: promoUrl,
                  whatsappLink: settings.whatsappLink,
                  facebookPageUrl: settings.facebookPageUrl,
                });
                const shareText = promo.whatsappCaption || captions.whatsapp;
                return (
                  <div key={promo.id} className="bg-white border border-[#E4E1DA] flex flex-col">
                    {(promo.imageUrl || promo.videoUrl) && (
                      <div className="aspect-[16/9] bg-[#0E131B] overflow-hidden">
                        <PromoMediaFrame
                          mediaType={promo.mediaType}
                          imageUrl={promo.imageUrl}
                          videoUrl={promo.videoUrl}
                          title={promo.title}
                          className="w-full h-full object-cover"
                          controls
                        />
                      </div>
                    )}
                    <div className="p-5 sm:p-7 flex-1 flex flex-col justify-between gap-5">
                      <div>
                        <p className="text-xs text-[#555963] mb-1.5">
                          {promo.discountPercent > 0 ? `${promo.discountPercent}% off` : 'Release'}
                          {promo.targetCategory ? ` · ${promo.targetCategory}` : ''}
                        </p>
                        <h3 className="font-display text-2xl text-[#14181F] mb-2">{promo.title}</h3>
                        <p className="text-sm text-[#555963] leading-relaxed">{promo.subtitle}</p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFECE6]">
                        {promo.discountCode ? (
                          <button
                            type="button"
                            onClick={() => handleCopyPromo(promo.discountCode!)}
                            className="inline-flex items-center gap-2 min-h-[44px] px-4 text-xs font-mono font-medium bg-sapphire text-white hover:bg-sapphire-hover transition-colors cursor-pointer"
                          >
                            {copiedPromo === promo.discountCode ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {promo.discountCode}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => scrollToCatalog(promo.targetCategory)}
                            className="min-h-[44px] text-xs font-semibold text-sapphire hover:underline cursor-pointer"
                          >
                            {promo.ctaLabel || 'Explore Collection'}
                          </button>
                        )}

                        <div className="flex items-center gap-4 text-xs text-[#555963]">
                          <a
                            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-sapphire min-h-[40px] inline-flex items-center"
                          >
                            WhatsApp
                          </a>
                          <a
                            href={buildFacebookShareUrl(promoUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-[#14181F] min-h-[40px] inline-flex items-center"
                          >
                            Facebook
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Company Story */}
      {settings.storyEnabled !== false &&
        ((settings.storyTitle || '').trim() || (settings.storyBody || '').trim()) && (
          <section id="story" className="border-t border-[#E4E1DA] bg-canvas py-12 sm:py-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6">
              {(() => {
                const storyImg =
                  settings.storyImageUrl && isSafeMediaUrl(settings.storyImageUrl)
                    ? settings.storyImageUrl
                    : '';
                const paragraphs = (settings.storyBody || '')
                  .split(/\n\s*\n/)
                  .map((p) => p.trim())
                  .filter(Boolean);

                return (
                  <div
                    className={`grid grid-cols-1 gap-8 sm:gap-12 items-center ${
                      storyImg ? 'lg:grid-cols-12' : 'max-w-3xl mx-auto text-center'
                    }`}
                  >
                    {storyImg && (
                      <div className="lg:col-span-5">
                        <div className="aspect-[4/3] lg:aspect-[4/5] bg-[#EFECE6] overflow-hidden border border-[#E4E1DA]">
                          <SafeImage
                            src={storyImg}
                            alt={settings.storyTitle || settings.storeName}
                            fallbackLabel={settings.storeName}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </div>
                    )}
                    <div className={storyImg ? 'lg:col-span-7 space-y-4' : 'space-y-4'}>
                      {settings.storyEyebrow?.trim() && (
                        <p className="text-xs tracking-wide text-gold-accent font-medium">
                          {settings.storyEyebrow}
                        </p>
                      )}
                      {settings.storyTitle?.trim() && (
                        <h2 className="font-display text-3xl sm:text-4xl text-[#14181F] leading-tight [text-wrap:balance]">
                          {settings.storyTitle}
                        </h2>
                      )}
                      {paragraphs.length > 0 && (
                        <div className="space-y-4 text-sm sm:text-base text-[#555963] leading-relaxed">
                          {paragraphs.map((para, idx) => (
                            <p key={idx} className="whitespace-pre-line">
                              {para}
                            </p>
                          ))}
                        </div>
                      )}
                      <div
                        className={`pt-2 flex flex-wrap gap-3 ${
                          storyImg ? 'items-center' : 'justify-center'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => scrollToCatalog()}
                          className="inline-flex items-center gap-2 min-h-[44px] px-5 text-xs font-semibold bg-[#14181F] text-white hover:bg-sapphire transition-colors cursor-pointer"
                        >
                          Browse Collection
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <a
                          href={resolveWhatsAppContactUrl(
                            settings,
                            `Hi ${settings.storeName}, I would love to learn more about your gems and craftsmanship.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 min-h-[44px] px-5 text-xs font-semibold border border-[#E4E1DA] bg-white text-[#14181F] hover:border-sapphire hover:text-sapphire transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Speak with Us
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </section>
        )}

      <CustomerFeedbackSection
        feedbackList={feedbackList}
        products={products}
        onNotify={onNotify}
      />

      {/* Quiet Footer */}
      <footer className="border-t border-[#E4E1DA] bg-canvas">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
          <div>
            {settings.logoUrl && isSafeMediaUrl(settings.logoUrl) && (
              <img
                src={settings.logoUrl}
                alt={`${settings.storeName} logo`}
                className="h-10 w-auto max-w-[160px] object-contain mb-3"
              />
            )}
            <p className="font-display text-xl text-[#14181F] mb-2">{settings.storeName}</p>
            <p className="text-xs text-[#555963] leading-relaxed max-w-xs">{settings.tagline}</p>
          </div>
          <div className="space-y-2 text-xs text-[#555963]">
            <p className="font-semibold text-[#14181F] mb-1.5">Assurance &amp; Delivery</p>
            <p>Bank Transfer: {settings.bankName}</p>
            <p>Insured island-wide delivery across Sri Lanka (LKR)</p>
            <div className="flex flex-wrap items-center gap-x-4 pt-1">
              <button
                type="button"
                onClick={onGoTrack}
                className="hover:text-[#14181F] underline underline-offset-4 min-h-[36px] cursor-pointer"
              >
                Track your order
              </button>
              <button
                type="button"
                onClick={() => document.getElementById('feedback')?.scrollIntoView({ behavior: 'smooth' })}
                className="hover:text-[#14181F] underline underline-offset-4 min-h-[36px] cursor-pointer"
              >
                Customer feedback
              </button>
            </div>
          </div>
          <div className="space-y-3 text-xs">
            <p className="font-semibold text-[#14181F]">Private Consultation</p>
            <div className="flex flex-wrap gap-2">
              <a
                href={resolveWhatsAppContactUrl(
                  settings,
                  `Hi ${settings.storeName}, I would like to view a gem or jewelry piece via WhatsApp.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] px-5 bg-sapphire text-white font-semibold hover:bg-sapphire-hover transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp Specialist
              </a>
              {settings.facebookPageUrl && isSafeExternalUrl(settings.facebookPageUrl) && (
                <a
                  href={settings.facebookPageUrl.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-[#E4E1DA] bg-white text-[#14181F] font-semibold hover:border-sapphire hover:text-sapphire transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                  Facebook Page
                </a>
              )}
            </div>
            <div>
              <button
                type="button"
                onClick={onGoAdmin}
                className="text-[#555963] hover:text-[#14181F] min-h-[36px] cursor-pointer"
              >
                Administrator Login
              </button>
            </div>
          </div>
        </div>
        <div className="border-t border-[#E4E1DA] py-4 px-4 sm:px-6 text-center text-[11px] text-[#555963]">
          © {new Date().getFullYear()} {settings.storeName}. Certified Ceylon Gems &amp; Fine Jewelry (LKR).
        </div>
      </footer>
    </div>
  );
}
