import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CartItem,
  CustomerFeedback,
  FeedbackStatus,
  OrderRecord,
  OrderStatus,
  OrderTrackingRecord,
  PaymentStatus,
  Product,
  Promotion,
  StoreSettings,
  UploadedReceiptInfo,
} from '../types/store';
import {
  DEFAULT_STORE_SETTINGS,
  INITIAL_PRODUCTS_SEED,
  INITIAL_PROMOTIONS_SEED,
} from '../data/sriLanka';
import {
  calcDiscountedPrice,
  computeTrackingKey,
  generateOrderNumber,
  normalizeSriLankaPhone,
  slugify,
} from '../lib/format';

// Strip undefined keys because Firestore rejects undefined values
function compactPayload<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const result: Partial<T> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      result[key as keyof T] = value as T[keyof T];
    }
  }
  return result;
}

// ---- Public Reads ----
export async function fetchPublicSettings(): Promise<StoreSettings> {
  const path = 'settings/store';
  try {
    const snap = await getDoc(doc(db, 'settings', 'store'));
    if (!snap.exists()) {
      return DEFAULT_STORE_SETTINGS;
    }
    const data = snap.data() as Partial<StoreSettings>;
    return {
      ...DEFAULT_STORE_SETTINGS,
      ...data,
      districtFees: {
        ...DEFAULT_STORE_SETTINGS.districtFees,
        ...(data.districtFees || {}),
      },
    };
  } catch (error) {
    console.warn('Using default store settings:', error);
    return DEFAULT_STORE_SETTINGS;
  }
}

export async function isStoreConfigured(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'store'));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchActiveProducts(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), where('active', '==', true), limit(60));
    const snap = await getDocs(q);
    if (snap.empty) {
      return [];
    }
    return snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Product, 'id'>),
      }))
      .filter((p) => p.active && (p.stockQty ?? 0) > 0);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeActiveProducts(
  onUpdate: (inStockProducts: Product[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'products';
  const q = query(collection(db, path), where('active', '==', true), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const inStock = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Product, 'id'>),
        }))
        .filter((p) => p.active && Number(p.stockQty ?? 0) > 0);
      onUpdate(inStock);
    },
    (error) => {
      if (onError) onError(error);
      else console.warn('Live stock sync error:', error);
    }
  );
}

export async function fetchActivePromotions(): Promise<Promotion[]> {
  const path = 'promotions';
  try {
    const q = query(collection(db, path), where('active', '==', true), limit(15));
    const snap = await getDocs(q);
    if (snap.empty) return [];
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Promotion, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function trackOrderByCredentials(
  orderNumber: string,
  phone: string
): Promise<OrderTrackingRecord | null> {
  const trackingKey = await computeTrackingKey(orderNumber, phone);
  const path = `orderTracking/${trackingKey}`;
  try {
    const snap = await getDoc(doc(db, 'orderTracking', trackingKey));
    if (!snap.exists()) return null;
    return snap.data() as OrderTrackingRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// ---- Guest Order Submission (Atomic Private Order + PII-Free Tracking Projection) ----
export interface SubmitOrderInput {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  deliveryAddress: string;
  district: string;
  notes?: string;
  promoCode?: string;
  discountLkr: number;
  deliveryFeeLkr: number;
  items: CartItem[];
  receipt?: UploadedReceiptInfo | null;
  receiptRefNote?: string;
}

export async function submitCustomerOrder(input: SubmitOrderInput): Promise<{
  orderId: string;
  orderNumber: string;
  trackingKey: string;
  totalLkr: number;
  paymentStatus: PaymentStatus;
}> {
  const orderNumber = generateOrderNumber();
  const normalizedPhone = normalizeSriLankaPhone(input.customerPhone);
  const trackingKey = await computeTrackingKey(orderNumber, normalizedPhone);
  const orderId = `ord_${orderNumber.toLowerCase().replace(/[^a-z0-9-]/g, '')}_${Date.now().toString(36)}`;

  const orderItems = input.items.slice(0, 25).map((item) => ({
    productId: item.productId.slice(0, 120),
    name: item.name.slice(0, 140),
    size: item.size.slice(0, 40),
    color: item.color.slice(0, 60),
    unitPriceLkr: Math.max(1, Math.round(item.unitPriceLkr)),
    quantity: Math.max(1, Math.min(99, Math.round(item.quantity))),
    lineTotalLkr: Math.max(1, Math.round(item.unitPriceLkr * item.quantity)),
  }));

  const subtotalLkr = orderItems.reduce((sum, item) => sum + item.lineTotalLkr, 0);
  const discountLkr = Math.max(0, Math.min(subtotalLkr - 1, Math.round(input.discountLkr)));
  const deliveryFeeLkr = Math.max(0, Math.round(input.deliveryFeeLkr));
  const totalLkr = Math.max(1, subtotalLkr - discountLkr + deliveryFeeLkr);
  const itemCount = orderItems.reduce((sum, item) => sum + item.quantity, 0);
  const itemsSummary = orderItems
    .map((i) => `${i.quantity}× ${i.name} (${i.size}, ${i.color})`)
    .join(', ')
    .slice(0, 580);

  const paymentStatus: PaymentStatus = input.receipt ? 'verification_pending' : 'pending_payment';

  const orderPayload = compactPayload({
    orderNumber,
    trackingKey,
    customerName: input.customerName.trim().slice(0, 120),
    customerPhone: normalizedPhone,
    customerEmail: input.customerEmail?.trim().slice(0, 160) || '',
    deliveryAddress: input.deliveryAddress.trim().slice(0, 400),
    district: input.district.trim().slice(0, 60),
    notes: input.notes?.trim().slice(0, 500) || '',
    items: orderItems,
    subtotalLkr,
    discountLkr,
    deliveryFeeLkr,
    totalLkr,
    promoCode: input.promoCode?.trim().toUpperCase().slice(0, 32) || '',
    paymentMethod: 'bank_transfer' as const,
    paymentStatus,
    orderStatus: 'new' as OrderStatus,
    receiptId: input.receipt?.receiptId || '',
    receiptFileName: input.receipt?.fileName.slice(0, 180) || '',
    receiptMimeType: input.receipt?.mimeType || '',
    receiptSizeBytes: input.receipt?.sizeBytes || 0,
    receiptRefNote: input.receiptRefNote?.trim().slice(0, 160) || '',
    paymentNote: input.receipt
      ? 'Payment receipt received. Our team will verify your transfer shortly.'
      : 'Awaiting bank transfer receipt upload.',
    courierName: '',
    courierTracking: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const trackingPayload = compactPayload({
    orderNumber,
    district: input.district.trim().slice(0, 60),
    paymentStatus,
    orderStatus: 'new' as OrderStatus,
    subtotalLkr,
    discountLkr,
    deliveryFeeLkr,
    totalLkr,
    itemCount,
    itemsSummary,
    receiptFileName: input.receipt?.fileName.slice(0, 180) || '',
    paymentNote: input.receipt
      ? 'Payment receipt received. Our team will verify your transfer shortly.'
      : 'Awaiting bank transfer receipt upload.',
    courierName: '',
    courierTracking: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orderTracking', trackingKey), trackingPayload);
    batch.set(doc(db, 'orders', orderId), orderPayload);
    await batch.commit();

    return {
      orderId,
      orderNumber,
      trackingKey,
      totalLkr,
      paymentStatus,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }
}

// ---- Admin Reads & Writes ----
export async function fetchAllProductsAdmin(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Product, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllPromotionsAdmin(): Promise<Promotion[]> {
  const path = 'promotions';
  try {
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Promotion, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllOrdersAdmin(): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<OrderRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncOgPreviewServer(entry: {
  slug: string;
  title: string;
  description: string;
  imageUrl: string;
  priceText?: string;
}): Promise<void> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) return;
  try {
    await fetch('/api/og/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(entry),
    });
  } catch {
    // Non-blocking preview cache sync
  }
}

export async function saveProductAdmin(
  product: Omit<Product, 'id' | 'salePriceLkr' | 'slug' | 'createdAt' | 'updatedAt'> & {
    id?: string;
    slug?: string;
  }
): Promise<string> {
  const isEdit = Boolean(product.id);
  const slug = slugify(product.slug || product.name) || `item-${Date.now()}`;
  const docId = product.id || `${slug.slice(0, 80)}-${Date.now().toString(36)}`;
  const path = `products/${docId}`;
  const priceLkr = Math.max(1, Math.round(product.priceLkr));
  const discountPercent = Math.min(90, Math.max(0, Math.round(product.discountPercent)));
  const salePriceLkr = calcDiscountedPrice(priceLkr, discountPercent);

    const stockQty = Math.max(0, Math.round(product.stockQty));
    const effectiveActive = stockQty > 0 ? Boolean(product.active) : false;

    const baseData = compactPayload({
      slug,
      name: product.name.trim().slice(0, 140),
      category: product.category,
      description: product.description.trim().slice(0, 2000),
      priceLkr,
      discountPercent,
      salePriceLkr,
      imageUrl: product.imageUrl.trim().slice(0, 600),
      sizes: product.sizes.slice(0, 12),
      colors: product.colors.slice(0, 12),
      stockQty,
      active: effectiveActive,
      featured: Boolean(product.featured),
      campaignTag: (product.campaignTag || '').trim().slice(0, 40),
      gemstone: (product.gemstone || '').trim().slice(0, 100),
      caratWeight: (product.caratWeight || '').trim().slice(0, 40),
      metal: (product.metal || '').trim().slice(0, 80),
      clarity: (product.clarity || '').trim().slice(0, 80),
      origin: (product.origin || '').trim().slice(0, 80),
      certification: (product.certification || '').trim().slice(0, 100),
      updatedAt: serverTimestamp(),
    });

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'products', docId), baseData);
    } else {
      await setDoc(doc(db, 'products', docId), {
        ...baseData,
        createdAt: serverTimestamp(),
      });
    }

    await syncOgPreviewServer({
      slug,
      title: `${product.name.trim()} — My Online Store`,
      description: product.description.trim().slice(0, 180),
      imageUrl: product.imageUrl.trim(),
      priceText: `LKR ${salePriceLkr.toLocaleString('en-LK')}`,
    });

    return docId;
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function toggleProductActiveAdmin(productId: string, active: boolean): Promise<void> {
  const path = `products/${productId}`;
  try {
    if (active) {
      const snap = await getDoc(doc(db, 'products', productId));
      if (!snap.exists()) {
        throw new Error('Product not found.');
      }
      const data = snap.data() as Product;
      if (Number(data.stockQty ?? 0) <= 0) {
        throw new Error('Cannot publish a piece with 0 stock.');
      }
    }
    await updateDoc(doc(db, 'products', productId), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('0 stock')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function hideZeroStockProductsAdmin(products: Product[]): Promise<number> {
  const stale = products.filter((p) => p.active && Number(p.stockQty ?? 0) <= 0);
  if (stale.length === 0) return 0;
  try {
    const batch = writeBatch(db);
    for (const item of stale) {
      batch.update(doc(db, 'products', item.id), {
        active: false,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return stale.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'products/hide-zero-stock');
  }
}

export async function deleteProductAdmin(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function uploadPromoMediaAdmin(file: File): Promise<{
  mediaUrl: string;
  mediaType: 'image' | 'video';
  mimeType: string;
  sizeBytes: number;
}> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('Administrator sign-in required.');
  }
  const res = await fetch('/api/uploads/promo-media', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': file.type || 'application/octet-stream',
    },
    body: file,
  });
  const data = (await res.json().catch(() => ({}))) as {
    mediaUrl?: string;
    mediaType?: 'image' | 'video';
    mimeType?: string;
    sizeBytes?: number;
    error?: string;
  };
  if (!res.ok || !data.mediaUrl || !data.mediaType) {
    throw new Error(data.error || 'Media upload failed.');
  }
  return data as {
    mediaUrl: string;
    mediaType: 'image' | 'video';
    mimeType: string;
    sizeBytes: number;
  };
}

export async function savePromotionAdmin(
  promo: Omit<Promotion, 'id' | 'slug' | 'createdAt' | 'updatedAt'> & { id?: string; slug?: string }
): Promise<string> {
  const isEdit = Boolean(promo.id);
  const slug = slugify(promo.slug || promo.title) || `promo-${Date.now()}`;
  const docId = promo.id || `${slug.slice(0, 70)}-${Date.now().toString(36)}`;
  const path = `promotions/${docId}`;

  const data = compactPayload({
    slug,
    title: promo.title.trim().slice(0, 120),
    subtitle: promo.subtitle.trim().slice(0, 240),
    discountCode: (promo.discountCode || '').trim().toUpperCase().slice(0, 32),
    discountPercent: Math.min(90, Math.max(0, Math.round(promo.discountPercent))),
    targetCategory: (promo.targetCategory || '').trim().slice(0, 40),
    imageUrl: (promo.imageUrl || '').trim().slice(0, 600),
    videoUrl: (promo.videoUrl || '').trim().slice(0, 600),
    mediaType: promo.mediaType === 'video' ? 'video' : 'image',
    placement:
      promo.placement === 'hero' || promo.placement === 'showcase' ? promo.placement : 'campaign',
    ctaLabel: (promo.ctaLabel || '').trim().slice(0, 60),
    whatsappCaption: (promo.whatsappCaption || '').trim().slice(0, 1000),
    facebookCaption: (promo.facebookCaption || '').trim().slice(0, 1500),
    active: Boolean(promo.active),
    updatedAt: serverTimestamp(),
  });

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'promotions', docId), data);
    } else {
      await setDoc(doc(db, 'promotions', docId), {
        ...data,
        createdAt: serverTimestamp(),
      });
    }

    if (promo.imageUrl?.trim()) {
      await syncOgPreviewServer({
        slug,
        title: `${promo.title.trim()} — My Online Store`,
        description: promo.subtitle.trim().slice(0, 200) || promo.title.trim(),
        imageUrl: promo.imageUrl.trim(),
        priceText: promo.discountPercent > 0 ? `${promo.discountPercent}% OFF` : undefined,
      });
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function togglePromotionActiveAdmin(promoId: string, active: boolean): Promise<void> {
  const path = `promotions/${promoId}`;
  try {
    await updateDoc(doc(db, 'promotions', promoId), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePromotionAdmin(promoId: string): Promise<void> {
  const path = `promotions/${promoId}`;
  try {
    await deleteDoc(doc(db, 'promotions', promoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateOrderAdmin(
  order: OrderRecord,
  updates: {
    paymentStatus: PaymentStatus;
    orderStatus: OrderStatus;
    paymentNote: string;
    courierName: string;
    courierTracking: string;
  }
): Promise<{ hiddenNames: string[]; deductedCount: number }> {
  const path = `orders/${order.id}`;
  const payload = {
    paymentStatus: updates.paymentStatus,
    orderStatus: updates.orderStatus,
    paymentNote: updates.paymentNote.trim().slice(0, 400),
    courierName: updates.courierName.trim().slice(0, 100),
    courierTracking: updates.courierTracking.trim().slice(0, 100),
    updatedAt: serverTimestamp(),
  };

  const shouldDeductStock =
    order.paymentStatus !== 'payment_approved' &&
    updates.paymentStatus === 'payment_approved';

  const hiddenNames: string[] = [];
  let deductedCount = 0;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), payload);
    batch.update(doc(db, 'orderTracking', order.trackingKey), payload);

    if (shouldDeductStock && Array.isArray(order.items)) {
      const qtyByProduct = new Map<string, number>();
      for (const item of order.items) {
        if (!item.productId) continue;
        qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) || 0) + item.quantity);
      }

      for (const [productId, orderedQty] of qtyByProduct.entries()) {
        const prodRef = doc(db, 'products', productId);
        const snap = await getDoc(prodRef);
        if (!snap.exists()) continue;
        const data = snap.data() as Product;
        const currentStock = Math.max(0, Number(data.stockQty || 0));
        const nextStock = Math.max(0, currentStock - orderedQty);
        deductedCount += 1;
        if (nextStock === 0) {
          hiddenNames.push(data.name || productId);
          batch.update(prodRef, {
            stockQty: 0,
            active: false,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(prodRef, {
            stockQty: nextStock,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    await batch.commit();
    return { hiddenNames, deductedCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveStoreSettingsAdmin(settings: StoreSettings): Promise<void> {
  const path = 'settings/store';
  const payload = compactPayload({
    storeName: settings.storeName.trim().slice(0, 100),
    tagline: (settings.tagline || '').trim().slice(0, 200),
    whatsappNumber: settings.whatsappNumber.replace(/[^\d+]/g, '').slice(0, 24),
    whatsappLink: (settings.whatsappLink || '').trim().slice(0, 300),
    facebookPageUrl: (settings.facebookPageUrl || '').trim().slice(0, 300),
    supportEmail: (settings.supportEmail || '').trim().slice(0, 160),
    bankName: settings.bankName.trim().slice(0, 120),
    bankBranch: (settings.bankBranch || '').trim().slice(0, 120),
    accountName: settings.accountName.trim().slice(0, 140),
    accountNumber: settings.accountNumber.trim().slice(0, 60),
    bankInstructions: (settings.bankInstructions || '').trim().slice(0, 500),
    announcementText: (settings.announcementText || '').trim().slice(0, 160),
    freeDeliveryThresholdLkr: Math.max(0, Math.round(settings.freeDeliveryThresholdLkr)),
    inactivityMinutes: Math.min(240, Math.max(1, Math.round(settings.inactivityMinutes))),
    districtFees: settings.districtFees,
    heroMediaType: settings.heroMediaType === 'video' ? 'video' : 'image',
    heroMediaUrl: (settings.heroMediaUrl || '').trim().slice(0, 600),
    heroPosterUrl: (settings.heroPosterUrl || '').trim().slice(0, 600),
    heroEyebrow: (settings.heroEyebrow || '').trim().slice(0, 120),
    heroTitle: (settings.heroTitle || '').trim().slice(0, 160),
    heroSubtitle: (settings.heroSubtitle || '').trim().slice(0, 360),
    heroCtaLabel: (settings.heroCtaLabel || '').trim().slice(0, 60),
    logoUrl: (settings.logoUrl || '').trim().slice(0, 600),
    storyEnabled: settings.storyEnabled !== false,
    storyEyebrow: (settings.storyEyebrow || '').trim().slice(0, 80),
    storyTitle: (settings.storyTitle || '').trim().slice(0, 140),
    storyBody: (settings.storyBody || '').trim().slice(0, 2000),
    storyImageUrl: (settings.storyImageUrl || '').trim().slice(0, 600),
    themePreset: (settings.themePreset || 'sapphire').trim().slice(0, 40),
    themePrimaryColor: /^#[0-9a-fA-F]{6}$/.test((settings.themePrimaryColor || '').trim())
      ? settings.themePrimaryColor!.trim()
      : '#1E3A5F',
    themeAccentColor: /^#[0-9a-fA-F]{6}$/.test((settings.themeAccentColor || '').trim())
      ? settings.themeAccentColor!.trim()
      : '#8C6A2E',
    themeCanvasColor: /^#[0-9a-fA-F]{6}$/.test((settings.themeCanvasColor || '').trim())
      ? settings.themeCanvasColor!.trim()
      : '#FAF9F7',
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, 'settings', 'store'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedInitialCatalogAdmin(): Promise<{ seededProducts: number; seededPromos: number }> {
  const batch = writeBatch(db);
  for (const prod of INITIAL_PRODUCTS_SEED) {
    const { id, ...rest } = prod;
    batch.set(doc(db, 'products', id), {
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const promo of INITIAL_PROMOTIONS_SEED) {
    const { id, ...rest } = promo;
    batch.set(doc(db, 'promotions', id), {
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  batch.set(doc(db, 'settings', 'store'), {
    ...DEFAULT_STORE_SETTINGS,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return {
      seededProducts: INITIAL_PRODUCTS_SEED.length,
      seededPromos: INITIAL_PROMOTIONS_SEED.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products/seed');
  }
}

// ---- Customer Feedback (Submitted Pending, Public Only After Admin Approval) ----
export async function fetchApprovedFeedback(): Promise<CustomerFeedback[]> {
  const path = 'feedback';
  try {
    const q = query(collection(db, path), where('status', '==', 'approved'), limit(30));
    const snap = await getDocs(q);
    if (snap.empty) return [];
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CustomerFeedback, 'id'>),
    }));
    // Sort newest first in memory to avoid requiring a composite index
    return list.sort((a, b) => {
      const ta =
        typeof a.createdAt === 'object' && a.createdAt !== null && 'toMillis' in a.createdAt
          ? (a.createdAt as { toMillis: () => number }).toMillis()
          : 0;
      const tb =
        typeof b.createdAt === 'object' && b.createdAt !== null && 'toMillis' in b.createdAt
          ? (b.createdAt as { toMillis: () => number }).toMillis()
          : 0;
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeApprovedFeedback(
  onUpdate: (items: CustomerFeedback[]) => void,
  onError?: (error: unknown) => void
): () => void {
  const path = 'feedback';
  const q = query(collection(db, path), where('status', '==', 'approved'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CustomerFeedback, 'id'>),
        }))
        .filter((item) => item.status === 'approved')
        .sort((a, b) => {
          const ta =
            typeof a.createdAt === 'object' && a.createdAt !== null && 'toMillis' in a.createdAt
              ? (a.createdAt as { toMillis: () => number }).toMillis()
              : 0;
          const tb =
            typeof b.createdAt === 'object' && b.createdAt !== null && 'toMillis' in b.createdAt
              ? (b.createdAt as { toMillis: () => number }).toMillis()
              : 0;
          return tb - ta;
        });
      onUpdate(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        console.warn('Live feedback sync error:', error);
      }
    }
  );
}

export async function submitCustomerFeedback(input: {
  customerName: string;
  city?: string;
  productName?: string;
  rating: number;
  comment: string;
}): Promise<string> {
  const docId = `fb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `feedback/${docId}`;
  const rating = Math.min(5, Math.max(1, Math.round(input.rating)));

  const payload = compactPayload({
    customerName: input.customerName.trim().slice(0, 80),
    city: (input.city || '').trim().slice(0, 60),
    productName: (input.productName || '').trim().slice(0, 140),
    rating,
    comment: input.comment.trim().slice(0, 800),
    status: 'pending' as FeedbackStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, 'feedback', docId), payload);
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAllFeedbackAdmin(): Promise<CustomerFeedback[]> {
  const path = 'feedback';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CustomerFeedback, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function moderateFeedbackAdmin(
  feedbackId: string,
  updates: { status: FeedbackStatus; adminReply?: string }
): Promise<void> {
  const path = `feedback/${feedbackId}`;
  const payload = compactPayload({
    status: updates.status,
    adminReply: (updates.adminReply || '').trim().slice(0, 400),
    updatedAt: serverTimestamp(),
  });

  try {
    await updateDoc(doc(db, 'feedback', feedbackId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFeedbackAdmin(feedbackId: string): Promise<void> {
  const path = `feedback/${feedbackId}`;
  try {
    await deleteDoc(doc(db, 'feedback', feedbackId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

