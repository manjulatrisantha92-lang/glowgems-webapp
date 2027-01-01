import { useCallback, useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { CartItem, CustomerFeedback, Product, Promotion, StoreSettings } from './types/store';
import {
  DEFAULT_STORE_SETTINGS,
  INITIAL_PRODUCTS_SEED,
  INITIAL_PROMOTIONS_SEED,
} from './data/sriLanka';
import {
  fetchActiveProducts,
  fetchActivePromotions,
  fetchApprovedFeedback,
  fetchPublicSettings,
  isStoreConfigured,
  subscribeActiveProducts,
  subscribeApprovedFeedback,
} from './services/storeService';
import { testFirestoreConnection } from './lib/firebase';
import { applyStoreTheme, parseColorToken, resolveWhatsAppContactUrl } from './lib/format';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ActiveRoute, StoreHeader } from './components/StoreHeader';
import { StorefrontView } from './components/StorefrontView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView } from './components/CheckoutView';
import { OrderTrackingView } from './components/OrderTrackingView';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { Toast, ToastMessage } from './components/Toast';

const CART_STORAGE_KEY = 'mos_shopping_bag_v1';

function readRouteFromPath(): { route: ActiveRoute; productSlug: string | null } {
  const path = window.location.pathname;
  if (path.startsWith('/admin')) return { route: 'admin', productSlug: null };
  if (path.startsWith('/track')) return { route: 'track', productSlug: null };
  if (path.startsWith('/checkout')) return { route: 'checkout', productSlug: null };
  if (path.startsWith('/shop')) return { route: 'shop', productSlug: null };
  const productMatch = path.match(/^\/(?:product|p)\/([a-z0-9-]+)/);
  if (productMatch) return { route: 'home', productSlug: productMatch[1] };
  return { route: 'home', productSlug: null };
}

function StoreApp() {
  const [route, setRoute] = useState<ActiveRoute>(() => readRouteFromPath().route);
  const [pendingProductSlug, setPendingProductSlug] = useState<string | null>(
    () => readRouteFromPath().productSlug
  );

  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [products, setProducts] = useState<Product[]>(() =>
    INITIAL_PRODUCTS_SEED.map((p) => ({ ...p }))
  );
  const [promotions, setPromotions] = useState<Promotion[]>(() =>
    INITIAL_PROMOTIONS_SEED.map((p) => ({ ...p }))
  );
  const [feedback, setFeedback] = useState<CustomerFeedback[]>([]);
  const [storeConfigured, setStoreConfigured] = useState(false);
  const [loading, setLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [promoCode, setPromoCode] = useState('');
  const [trackPrefill, setTrackPrefill] = useState<{ orderNumber: string; phone: string }>({
    orderNumber: '',
    phone: '',
  });
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'success') => {
    setToast({ id: `${Date.now()}-${Math.random()}`, text, tone });
  }, []);

  // Persist cart in localStorage (UI preference/bag only; orders persist in Firestore)
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  // Apply company theme colors across storefront and admin
  useEffect(() => {
    applyStoreTheme({
      primary: settings.themePrimaryColor,
      accent: settings.themeAccentColor,
      canvas: settings.themeCanvasColor,
    });
  }, [settings.themePrimaryColor, settings.themeAccentColor, settings.themeCanvasColor]);

  const applyLiveStock = useCallback((liveProducts: Product[], configuredFlag: boolean) => {
    if (!configuredFlag && liveProducts.length === 0) return;
    if (configuredFlag) setStoreConfigured(true);
    const inStock = liveProducts.filter((p) => p.active && Number(p.stockQty ?? 0) > 0);
    setProducts(inStock);
    setSelectedProduct((prev) => {
      if (!prev) return null;
      const fresh = inStock.find((p) => p.id === prev.id);
      return fresh || null;
    });
    setCart((prev) =>
      prev
        .map((item) => {
          const fresh = inStock.find((p) => p.id === item.productId);
          if (!fresh) return null;
          const clampedQty = Math.min(item.quantity, fresh.stockQty);
          return clampedQty > 0
            ? {
                ...item,
                stockQty: fresh.stockQty,
                unitPriceLkr: fresh.salePriceLkr,
                quantity: clampedQty,
              }
            : null;
        })
        .filter((item): item is CartItem => item !== null)
    );
  }, []);

  const loadStoreData = useCallback(async () => {
    setLoading(true);
    try {
      const [liveSettings, liveProducts, livePromos, configured, liveFeedback] = await Promise.all([
        fetchPublicSettings(),
        fetchActiveProducts(),
        fetchActivePromotions(),
        isStoreConfigured(),
        fetchApprovedFeedback().catch(() => [] as CustomerFeedback[]),
      ]);
      setSettings(liveSettings);
      if (configured) {
        setStoreConfigured(true);
      }
      applyLiveStock(liveProducts, configured);
      if (livePromos.length > 0) {
        setPromotions(livePromos);
      }
      setFeedback(liveFeedback);
    } catch (err) {
      console.warn('Could not load live catalog, showing flagship collection:', err);
    } finally {
      setLoading(false);
    }
  }, [applyLiveStock]);

  useEffect(() => {
    testFirestoreConnection();
    loadStoreData();
  }, [loadStoreData]);

  // Real-time stock & approved-feedback sync on customer routes
  useEffect(() => {
    if (route === 'admin') return;
    const unsubProducts = subscribeActiveProducts((inStock) => {
      applyLiveStock(inStock, storeConfigured || inStock.length > 0);
    });
    const unsubFeedback = subscribeApprovedFeedback((items) => {
      setFeedback(items);
    });
    return () => {
      unsubProducts();
      unsubFeedback();
    };
  }, [route, storeConfigured, applyLiveStock]);

  // Open product modal if accessed via shareable /product/:slug link
  useEffect(() => {
    if (!pendingProductSlug || loading) return;
    const match = products.find(
      (p) => p.slug === pendingProductSlug && p.active && Number(p.stockQty ?? 0) > 0
    );
    if (match) {
      setSelectedProduct(match);
    } else {
      notify('This piece is currently out of stock and no longer available.', 'info');
    }
    setPendingProductSlug(null);
  }, [pendingProductSlug, products, loading, notify]);

  // Browser back/forward handling
  useEffect(() => {
    const onPopState = () => {
      const parsed = readRouteFromPath();
      setRoute(parsed.route);
      if (parsed.productSlug) {
        const match = products.find(
          (p) => p.slug === parsed.productSlug && p.active && Number(p.stockQty ?? 0) > 0
        );
        setSelectedProduct(match || null);
      } else {
        setSelectedProduct(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [products]);

  const navigate = useCallback((nextRoute: ActiveRoute, sectionId?: string) => {
    const pathMap: Record<ActiveRoute, string> = {
      home: '/',
      shop: '/shop',
      track: '/track',
      checkout: '/checkout',
      admin: '/admin',
    };
    const nextPath = pathMap[nextRoute];
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(nextRoute);
    if (sectionId) {
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleOpenProduct = useCallback(
    (product: Product) => {
      if (!product.active || Number(product.stockQty ?? 0) <= 0) {
        notify('This piece is currently out of stock.', 'info');
        return;
      }
      setSelectedProduct(product);
      window.history.pushState({}, '', `/product/${product.slug}`);
    },
    [notify]
  );

  const handleCloseProduct = useCallback(() => {
    setSelectedProduct(null);
    if (window.location.pathname.startsWith('/product/')) {
      window.history.pushState({}, '', route === 'shop' ? '/shop' : '/');
    }
  }, [route]);

  const addItemToBag = useCallback(
    (product: Product, size: string, color: string, quantity: number) => {
      if (!product.active || Number(product.stockQty ?? 0) <= 0) return;
      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === product.id && i.size === size && i.color === color
        );
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            quantity: Math.min(Math.max(1, product.stockQty), updated[idx].quantity + quantity),
          };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            slug: product.slug,
            name: product.name,
            imageUrl: product.imageUrl,
            size,
            color,
            unitPriceLkr: product.salePriceLkr,
            quantity,
            stockQty: product.stockQty,
          },
        ];
      });
    },
    []
  );

  const handleAddToCart = (product: Product, size: string, color: string, quantity: number) => {
    if (!product.active || Number(product.stockQty ?? 0) <= 0) {
      notify('This piece is currently out of stock.', 'info');
      return;
    }
    addItemToBag(product, size, color, quantity);
    handleCloseProduct();
    setCartOpen(true);
    notify(`Added ${product.name} to your bag.`);
  };

  const handleBuyNow = (product: Product, size: string, color: string, quantity: number) => {
    if (!product.active || Number(product.stockQty ?? 0) <= 0) {
      notify('This piece is currently out of stock.', 'info');
      return;
    }
    addItemToBag(product, size, color, quantity);
    handleCloseProduct();
    navigate('checkout');
  };

  const handleQuickAdd = (product: Product) => {
    if (!product.active || Number(product.stockQty ?? 0) <= 0) {
      notify('This piece is currently out of stock.', 'info');
      return;
    }
    const defaultSize = product.sizes[0] || 'M';
    const defaultColor = parseColorToken(product.colors[0] || 'Default|#5C5A55').name;
    addItemToBag(product, defaultSize, defaultColor, 1);
    setCartOpen(true);
    notify(`Added ${product.name} to your bag.`);
  };

  const handleUpdateCartQty = (idx: number, delta: number) => {
    setCart((prev) => {
      const next = [...prev];
      const item = next[idx];
      if (!item) return prev;
      const newQty = item.quantity + delta;
      if (newQty <= 0) {
        return prev.filter((_, i) => i !== idx);
      }
      next[idx] = { ...item, quantity: Math.min(Math.max(1, item.stockQty), newQty) };
      return next;
    });
  };

  const handleRemoveCartItem = (idx: number) => {
    setCart((prev) => prev.filter((_, i) => i !== idx));
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  if (route === 'admin') {
    return (
      <>
        <AdminDashboard
          settings={settings}
          onRefreshStorefront={loadStoreData}
          onExitToStore={() => navigate('home')}
          onNotify={notify}
        />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-[#171717] flex flex-col">
      <StoreHeader
        settings={settings}
        route={route}
        cartCount={cartCount}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {(route === 'home' || route === 'shop') && (
          <StorefrontView
            settings={settings}
            products={products}
            promotions={promotions}
            feedbackList={feedback}
            loading={loading}
            onSelectProduct={handleOpenProduct}
            onQuickAdd={handleQuickAdd}
            onApplyPromoCode={(code) => setPromoCode(code)}
            onGoTrack={() => navigate('track')}
            onGoAdmin={() => navigate('admin')}
            onNotify={(m) => notify(m)}
          />
        )}

        {route === 'track' && (
          <OrderTrackingView
            settings={settings}
            initialOrderNumber={trackPrefill.orderNumber}
            initialPhone={trackPrefill.phone}
            onBackToShop={() => navigate('shop', 'catalog')}
          />
        )}

        {route === 'checkout' && (
          <CheckoutView
            items={cart}
            settings={settings}
            promotions={promotions}
            initialPromoCode={promoCode}
            onBack={() => navigate('shop', 'catalog')}
            onOrderComplete={() => {
              setCart([]);
              setPromoCode('');
            }}
            onNotify={notify}
            onTrackOrder={(orderNumber, phone) => {
              setTrackPrefill({ orderNumber, phone });
              navigate('track');
            }}
          />
        )}
      </main>

      {/* Subtle Floating WhatsApp Gem Specialist Button */}
      {route !== 'checkout' && (
        <a
          href={resolveWhatsAppContactUrl(
            settings,
            `Hi ${settings.storeName}, I have a question about a gemstone or jewelry piece.`
          )}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Inquire on WhatsApp"
          className="fixed bottom-18 md:bottom-5 right-4 md:right-auto md:left-5 z-30 inline-flex items-center justify-center gap-2 w-12 h-12 md:w-auto md:h-11 md:px-4 rounded-full md:rounded-none bg-sapphire text-white text-xs font-semibold shadow-lg hover:bg-sapphire-hover transition-colors"
        >
          <MessageCircle className="w-5 h-5 md:w-4 md:h-4" />
          <span className="hidden md:inline">WhatsApp Specialist</span>
        </a>
      )}

      <ProductDetailModal
        product={selectedProduct}
        settings={settings}
        onClose={handleCloseProduct}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
        onNotify={(m) => notify(m)}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        settings={settings}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onCheckout={() => {
          setCartOpen(false);
          navigate('checkout');
        }}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreApp />
    </ErrorBoundary>
  );
}
