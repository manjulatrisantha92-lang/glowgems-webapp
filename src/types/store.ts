export type ProductCategory = 'Rings' | 'Necklaces' | 'Earrings' | 'Bracelets' | 'Loose Gems';

export type PaymentStatus =
  | 'pending_payment'
  | 'receipt_uploaded'
  | 'verification_pending'
  | 'payment_approved'
  | 'payment_rejected';

export type OrderStatus =
  | 'new'
  | 'processing'
  | 'packed'
  | 'dispatched'
  | 'delivered'
  | 'cancelled';

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: ProductCategory;
  description: string;
  priceLkr: number;
  discountPercent: number;
  salePriceLkr: number;
  imageUrl: string;
  sizes: string[]; // Ring sizes, chain lengths, bangle sizes, or "Loose Stone"
  colors: string[]; // Metal / finish or stone hue as "Name|#HEX"
  stockQty: number;
  active: boolean;
  featured: boolean;
  campaignTag?: string;
  gemstone?: string;
  caratWeight?: string;
  metal?: string;
  clarity?: string;
  origin?: string;
  certification?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PromoMediaType = 'image' | 'video';
export type PromoPlacement = 'campaign' | 'hero' | 'showcase';

export interface Promotion {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  discountCode?: string;
  discountPercent: number;
  targetCategory?: string;
  imageUrl?: string;
  videoUrl?: string;
  mediaType?: PromoMediaType;
  placement?: PromoPlacement;
  ctaLabel?: string;
  whatsappCaption?: string;
  facebookCaption?: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  imageUrl: string;
  size: string;
  color: string;
  unitPriceLkr: number;
  quantity: number;
  stockQty: number;
}

export interface OrderItemPayload {
  productId: string;
  name: string;
  size: string;
  color: string;
  unitPriceLkr: number;
  quantity: number;
  lineTotalLkr: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  trackingKey: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  deliveryAddress: string;
  district: string;
  notes?: string;
  items: OrderItemPayload[];
  subtotalLkr: number;
  discountLkr: number;
  deliveryFeeLkr: number;
  totalLkr: number;
  promoCode?: string;
  paymentMethod: 'bank_transfer';
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  receiptId?: string;
  receiptFileName?: string;
  receiptMimeType?: string;
  receiptSizeBytes?: number;
  receiptRefNote?: string;
  paymentNote?: string;
  courierName?: string;
  courierTracking?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderTrackingRecord {
  orderNumber: string;
  district: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  subtotalLkr: number;
  discountLkr: number;
  deliveryFeeLkr: number;
  totalLkr: number;
  itemCount: number;
  itemsSummary: string;
  receiptFileName?: string;
  paymentNote?: string;
  courierName?: string;
  courierTracking?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreSettings {
  storeName: string;
  tagline?: string;
  whatsappNumber: string;
  whatsappLink?: string;
  facebookPageUrl?: string;
  supportEmail?: string;
  bankName: string;
  bankBranch?: string;
  accountName: string;
  accountNumber: string;
  bankInstructions?: string;
  announcementText?: string;
  freeDeliveryThresholdLkr: number;
  inactivityMinutes: number;
  districtFees: Record<string, number>;
  heroMediaType?: PromoMediaType;
  heroMediaUrl?: string;
  heroPosterUrl?: string;
  heroEyebrow?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  heroCtaLabel?: string;
  logoUrl?: string;
  storyEnabled?: boolean;
  storyEyebrow?: string;
  storyTitle?: string;
  storyBody?: string;
  storyImageUrl?: string;
  themePreset?: string;
  themePrimaryColor?: string;
  themeAccentColor?: string;
  themeCanvasColor?: string;
  updatedAt?: unknown;
}

export interface UploadedReceiptInfo {
  receiptId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewToken: string;
}

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending_payment: 'Pending payment',
  receipt_uploaded: 'Receipt uploaded',
  verification_pending: 'Verification pending',
  payment_approved: 'Payment approved',
  payment_rejected: 'Payment rejected',
};

export type FeedbackStatus = 'pending' | 'approved' | 'rejected';

export interface CustomerFeedback {
  id: string;
  customerName: string;
  city?: string;
  productName?: string;
  rating: number;
  comment: string;
  status: FeedbackStatus;
  adminReply?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'Order received',
  processing: 'Processing',
  packed: 'Packed',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
