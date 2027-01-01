export function formatLkr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `LKR ${safe.toLocaleString('en-LK')}`;
}

export function formatShortDate(value: unknown): string {
  if (!value) return '—';
  let date: Date | null = null;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    date = (value as { toDate: () => Date }).toDate();
  } else if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }
  if (!date) return '—';
  return date.toLocaleDateString('en-LK', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function normalizeSriLankaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('94') && digits.length === 11) {
    return `0${digits.slice(2)}`;
  }
  if (digits.length === 9 && digits.startsWith('7')) {
    return `0${digits}`;
  }
  return digits;
}

export function isValidSriLankaPhone(raw: string): boolean {
  const norm = normalizeSriLankaPhone(raw);
  return /^0\d{9}$/.test(norm);
}

export async function computeTrackingKey(orderNumber: string, rawPhone: string): Promise<string> {
  const normalized = `${orderNumber.trim().toUpperCase()}:${normalizeSriLankaPhone(rawPhone)}`;
  const data = new TextEncoder().encode(normalized);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateOrderNumber(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  const suffix = String.fromCharCode(65 + Math.floor(Math.random() * 26));
  return `MOS-${yy}${mm}-${randomDigits}${suffix}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 100);
}

export function parseColorToken(token: string): { name: string; hex: string } {
  const [namePart, hexPart] = token.split('|');
  const name = (namePart || 'Default').trim();
  const hex = /^#[0-9a-fA-F]{3,8}$/.test((hexPart || '').trim()) ? hexPart.trim() : '#5C5A55';
  return { name, hex };
}

export function isSafeMediaUrl(url?: string): boolean {
  if (!url) return false;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeExternalUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, '');
  const intl = digits.startsWith('0') && digits.length === 10 ? `94${digits.slice(1)}` : digits;
  return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
}

export function resolveWhatsAppContactUrl(
  input: { whatsappNumber: string; whatsappLink?: string },
  message?: string
): string {
  const rawLink = (input.whatsappLink || '').trim();
  if (rawLink && isSafeExternalUrl(rawLink)) {
    try {
      const parsed = new URL(rawLink);
      const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
      if (message && (host === 'wa.me' || (host === 'api.whatsapp.com' && parsed.pathname === '/send'))) {
        parsed.searchParams.set('text', message);
        return parsed.toString();
      }
      return parsed.toString();
    } catch {
      // fall through to phone number link
    }
  }
  return buildWhatsAppLink(input.whatsappNumber, message || '');
}

export function buildFacebookShareUrl(shareUrl: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file.'));
      }
    };
    reader.onerror = () => reject(new Error('File reading failed.'));
    reader.readAsDataURL(file);
  });
}

export function calcDiscountedPrice(priceLkr: number, discountPercent: number): number {
  const safePrice = Math.max(0, Math.round(priceLkr));
  const safeDisc = Math.min(90, Math.max(0, Math.round(discountPercent)));
  if (safeDisc === 0) return safePrice;
  return Math.max(1, Math.round(safePrice * (1 - safeDisc / 100)));
}

export function extractYouTubeEmbedUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.slice(1).split('/')[0] || '';
    } else if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v') || '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      } else if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      }
    }
    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;
    return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`;
  } catch {
    return null;
  }
}

export function isDirectVideoUrl(rawUrl?: string): boolean {
  if (!rawUrl || !isSafeMediaUrl(rawUrl)) return false;
  if (rawUrl.startsWith('/api/media/promos/')) {
    return /\.(mp4|webm|mov)$/i.test(rawUrl);
  }
  return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(rawUrl);
}

export function buildSocialCaptions(input: {
  storeName: string;
  title: string;
  subtitle?: string;
  discountCode?: string;
  discountPercent?: number;
  targetCategory?: string;
  shareUrl: string;
  whatsappNumber?: string;
  whatsappLink?: string;
  facebookPageUrl?: string;
}): { whatsapp: string; facebook: string } {
  const offerLine =
    input.discountPercent && input.discountPercent > 0
      ? `Special Offer: ${input.discountPercent}% OFF${
          input.discountCode ? ` (Code: *${input.discountCode}*)` : ''
        }`
      : 'Featured Collection Release';

  const safeWaLink = input.whatsappLink && isSafeExternalUrl(input.whatsappLink)
    ? input.whatsappLink.trim()
    : '';
  const safeFbPage = input.facebookPageUrl && isSafeExternalUrl(input.facebookPageUrl)
    ? input.facebookPageUrl.trim()
    : '';

  const whatsapp = [
    `*${input.title}* — ${input.storeName}`,
    input.subtitle?.trim() || '',
    offerLine,
    `Shop & reserve online (insured island-wide delivery): ${input.shareUrl}`,
    safeWaLink ? `WhatsApp Channel / Direct: ${safeWaLink}` : '',
    safeFbPage ? `Facebook Page: ${safeFbPage}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const tag = (input.targetCategory || 'Gems').replace(/\s+/g, '');
  const facebook = [
    `${input.title} | ${input.storeName}`,
    input.subtitle?.trim() || '',
    `${offerLine.replace(/\*/g, '')}. Priced in LKR with bank transfer verification and insured Sri Lanka delivery.`,
    `View details & order directly: ${input.shareUrl}`,
    safeWaLink ? `Order / inquire on WhatsApp: ${safeWaLink}` : '',
    safeFbPage ? `Follow our page: ${safeFbPage}` : '',
    `#CeylonGems #SriLankaJewelry #${tag} #CertifiedSapphire`,
  ]
    .filter(Boolean)
    .join('\n\n');

  return { whatsapp, facebook };
}

export function isValidHexColor(value?: string): boolean {
  return Boolean(value && /^#[0-9a-fA-F]{6}$/.test(value.trim()));
}

export function darkenHex(hex: string, amount = 0.22): string {
  if (!isValidHexColor(hex)) return '#152A47';
  const clean = hex.trim().slice(1);
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b
    .toString(16)
    .padStart(2, '0')}`;
}

export function applyStoreTheme(colors: {
  primary?: string;
  accent?: string;
  canvas?: string;
}): void {
  const root = document.documentElement;
  const primary = isValidHexColor(colors.primary) ? colors.primary!.trim() : '#1E3A5F';
  const accent = isValidHexColor(colors.accent) ? colors.accent!.trim() : '#8C6A2E';
  const canvas = isValidHexColor(colors.canvas) ? colors.canvas!.trim() : '#FAF9F7';
  root.style.setProperty('--brand-primary', primary);
  root.style.setProperty('--brand-primary-hover', darkenHex(primary, 0.22));
  root.style.setProperty('--brand-accent', accent);
  root.style.setProperty('--brand-canvas', canvas);
}

