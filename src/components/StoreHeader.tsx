import { useState } from 'react';
import { Gem, Menu, PackageSearch, ShoppingBag, Sparkles, X } from 'lucide-react';
import { StoreSettings } from '../types/store';
import { isSafeMediaUrl } from '../lib/format';

export type ActiveRoute = 'home' | 'shop' | 'track' | 'checkout' | 'admin';

interface StoreHeaderProps {
  settings: StoreSettings;
  route: ActiveRoute;
  cartCount: number;
  onNavigate: (route: ActiveRoute, sectionId?: string) => void;
  onOpenCart: () => void;
}

export function StoreHeader({
  settings,
  route,
  cartCount,
  onNavigate,
  onOpenCart,
}: StoreHeaderProps) {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const hasLogo = Boolean(settings.logoUrl && isSafeMediaUrl(settings.logoUrl));
  const hasStory =
    settings.storyEnabled !== false &&
    Boolean((settings.storyTitle || '').trim() || (settings.storyBody || '').trim());

  const handleLink = (target: ActiveRoute, sectionId?: string) => {
    setMobileMenuOpen(false);
    onNavigate(target, sectionId);
  };

  return (
    <>
      <div className="sticky top-0 z-40">
        {settings.announcementText && !bannerDismissed && (
          <div className="bg-sapphire text-white text-[11px] sm:text-xs px-4 h-8 flex items-center justify-center relative">
            <p className="truncate pr-7 font-medium tracking-wide">{settings.announcementText}</p>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss announcement"
              className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-white/75 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <header className="bg-canvas/95 backdrop-blur-md border-b border-[#E4E1DA]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
            {/* Zone 1: Brand logo & wordmark */}
            <button
              type="button"
              onClick={() => handleLink('home')}
              className="font-display text-lg sm:text-2xl font-medium tracking-tight text-[#14181F] whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] flex items-center gap-2.5"
            >
              {hasLogo && (
                <img
                  src={settings.logoUrl}
                  alt={`${settings.storeName} logo`}
                  className="h-8 sm:h-9 w-auto max-w-[120px] object-contain shrink-0"
                />
              )}
              <span>{settings.storeName}</span>
            </button>

            {/* Zone 2: Concise single-line nav links (desktop) */}
            <nav className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-medium text-[#555963]">
              <button
                type="button"
                onClick={() => handleLink('shop', 'catalog')}
                className={`hover:text-[#14181F] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  route === 'shop' ? 'text-[#14181F] underline underline-offset-4' : ''
                }`}
              >
                Collection
              </button>
              <button
                type="button"
                onClick={() => handleLink('home', 'promotions')}
                className="hover:text-[#14181F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Offers
              </button>
              {hasStory && (
                <button
                  type="button"
                  onClick={() => handleLink('home', 'story')}
                  className="hover:text-[#14181F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Our Story
                </button>
              )}
              <button
                type="button"
                onClick={() => handleLink('home', 'feedback')}
                className="hover:text-[#14181F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Reviews
              </button>
              <button
                type="button"
                onClick={() => handleLink('track')}
                className={`hover:text-[#14181F] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  route === 'track' ? 'text-[#14181F] underline underline-offset-4' : ''
                }`}
              >
                Track Order
              </button>
              <button
                type="button"
                onClick={() => handleLink('admin')}
                className={`hover:text-[#14181F] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  route === 'admin' ? 'text-[#14181F] underline underline-offset-4' : ''
                }`}
              >
                Admin
              </button>
            </nav>

            {/* Zone 3: Single primary action */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`Open shopping bag with ${cartCount} items`}
                className="hidden md:inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#14181F] text-white hover:bg-sapphire transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span className="tabular-nums">Bag ({cartCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Toggle menu"
                className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-[#14181F] hover:bg-[#EFECE6] cursor-pointer"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Mobile slide-down menu for secondary routes (including Admin) */}
          {mobileMenuOpen && (
            <nav className="md:hidden border-t border-[#E4E1DA] bg-canvas px-4 py-2 flex flex-col">
              <button
                type="button"
                onClick={() => handleLink('home')}
                className="text-left min-h-[48px] text-sm font-medium text-[#14181F] border-b border-[#EFECE6] cursor-pointer"
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => handleLink('shop', 'catalog')}
                className="text-left min-h-[48px] text-sm font-medium text-[#14181F] border-b border-[#EFECE6] cursor-pointer"
              >
                Gems &amp; Jewelry Collection
              </button>
              {hasStory && (
                <button
                  type="button"
                  onClick={() => handleLink('home', 'story')}
                  className="text-left min-h-[48px] text-sm font-medium text-[#14181F] border-b border-[#EFECE6] cursor-pointer"
                >
                  Our Story
                </button>
              )}
              <button
                type="button"
                onClick={() => handleLink('home', 'feedback')}
                className="text-left min-h-[48px] text-sm font-medium text-[#14181F] border-b border-[#EFECE6] cursor-pointer"
              >
                Customer Reviews
              </button>
              <button
                type="button"
                onClick={() => handleLink('track')}
                className="text-left min-h-[48px] text-sm font-medium text-[#14181F] border-b border-[#EFECE6] cursor-pointer"
              >
                Track Order
              </button>
              <button
                type="button"
                onClick={() => handleLink('admin')}
                className="text-left min-h-[48px] text-sm font-semibold text-sapphire cursor-pointer"
              >
                Admin Panel
              </button>
            </nav>
          )}
        </header>
      </div>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation Bar */}
      {route !== 'checkout' && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E4E1DA] pb-safe"
        >
          <div className="grid grid-cols-4 h-14">
            <button
              type="button"
              onClick={() => handleLink('shop', 'catalog')}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] cursor-pointer ${
                route === 'home' || route === 'shop' ? 'text-sapphire font-semibold' : 'text-[#555963]'
              }`}
            >
              <Gem className="w-4 h-4" />
              <span className="text-[10px] tracking-tight">Shop</span>
            </button>
            <button
              type="button"
              onClick={() => handleLink('home', 'promotions')}
              className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[#555963] cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span className="text-[10px] tracking-tight">Offers</span>
            </button>
            <button
              type="button"
              onClick={() => handleLink('track')}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] cursor-pointer ${
                route === 'track' ? 'text-sapphire font-semibold' : 'text-[#555963]'
              }`}
            >
              <PackageSearch className="w-4 h-4" />
              <span className="text-[10px] tracking-tight">Track</span>
            </button>
            <button
              type="button"
              onClick={onOpenCart}
              className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[#14181F] cursor-pointer relative"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="text-[10px] tracking-tight tabular-nums">
                {cartCount > 0 ? `Bag (${cartCount})` : 'Bag'}
              </span>
            </button>
          </div>
        </nav>
      )}
    </>
  );
}
