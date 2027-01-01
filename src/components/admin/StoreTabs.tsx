import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Copy,
  ExternalLink,
  ImagePlus,
  MessageCircle,
  Palette,
  Phone,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import { OrderRecord, Promotion, StoreSettings } from '../../types/store';
import {
  COMPANY_THEME_PRESETS,
  HERO_BANNER_IMAGE,
  SRI_LANKA_DISTRICTS,
} from '../../data/sriLanka';
import {
  applyStoreTheme,
  buildFacebookShareUrl,
  buildWhatsAppLink,
  formatLkr,
  formatShortDate,
  isSafeExternalUrl,
  isSafeMediaUrl,
  isValidHexColor,
} from '../../lib/format';
import {
  deletePromotionAdmin,
  savePromotionAdmin,
  saveStoreSettingsAdmin,
  uploadPromoMediaAdmin,
} from '../../services/storeService';
import { PromoMediaFrame } from '../PromoMediaFrame';

// ---- Promotions Tab ----
interface PromotionsTabProps {
  promotions: Promotion[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function PromotionsTab({ promotions, onRefresh, onNotify }: PromotionsTabProps) {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [discountCode, setDiscountCode] = useState('');
  const [discountPercent, setDiscountPercent] = useState(5);
  const [targetCategory, setTargetCategory] = useState('Rings');
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await savePromotionAdmin({
        title,
        subtitle,
        discountCode,
        discountPercent: Number(discountPercent),
        targetCategory,
        imageUrl: '/src/assets/images/hero_ceylon_sapphire_1798664687507.jpg',
        active: true,
      });
      setTitle('');
      setSubtitle('');
      setDiscountCode('');
      await onRefresh();
      onNotify('Campaign created.');
    } catch {
      onNotify('Could not create campaign.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deletePromotionAdmin(id);
      await onRefresh();
      onNotify('Campaign deleted.');
    } catch {
      onNotify('Failed to delete campaign.', 'error');
    }
  };

  const copyCampaignLink = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/promo/${slug}`);
      onNotify('Campaign link copied.');
    } catch {
      onNotify('Copy failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleAdd} className="bg-white border border-[#E4E1DA] p-5 sm:p-6 space-y-4">
        <h3 className="font-display text-lg text-[#14181F]">Create Campaign / Offer</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            required
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Campaign title"
            className="min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
          />
          <input
            type="text"
            value={discountCode}
            onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
            placeholder="Code (e.g. CEYLON5)"
            className="min-h-[44px] px-3 text-xs font-mono bg-canvas border border-[#E4E1DA]"
          />
          <input
            type="number"
            min={0}
            max={90}
            value={discountPercent}
            onChange={(e) => setDiscountPercent(Number(e.target.value))}
            placeholder="Discount %"
            className="min-h-[44px] px-3 text-sm font-mono bg-canvas border border-[#E4E1DA]"
          />
          <select
            value={targetCategory}
            onChange={(e) => setTargetCategory(e.target.value)}
            className="min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
          >
            <option value="Rings">Rings</option>
            <option value="Necklaces">Necklaces</option>
            <option value="Earrings">Earrings</option>
            <option value="Bracelets">Bracelets</option>
            <option value="Loose Gems">Loose Gems</option>
          </select>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Short WhatsApp / Facebook offer description"
            className="flex-1 min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 text-xs font-semibold bg-sapphire text-white hover:bg-sapphire-hover cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {saving ? 'Saving…' : 'Launch Offer'}
          </button>
        </div>
      </form>

      <div className="bg-white border border-[#E4E1DA] divide-y divide-[#EFECE6]">
        {promotions.length === 0 ? (
          <p className="py-12 text-center text-sm text-[#555963]">No campaigns yet.</p>
        ) : (
          promotions.map((promo) => {
            const url = `${window.location.origin}/promo/${promo.slug}`;
            return (
              <div
                key={promo.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="font-semibold text-[#14181F]">{promo.title}</p>
                  <p className="text-xs text-[#555963] mt-0.5">{promo.subtitle}</p>
                  <p className="text-xs font-mono text-sapphire mt-1">
                    {promo.discountCode ? `Code: ${promo.discountCode} · ` : ''}
                    {promo.discountPercent}% off
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => copyCampaignLink(promo.slug)}
                    className="inline-flex items-center gap-1 min-h-[40px] px-3 border border-[#E4E1DA] cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    Link
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`${promo.title}: ${url}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center min-h-[40px] px-3 border border-[#E4E1DA] text-sapphire"
                  >
                    WhatsApp
                  </a>
                  <a
                    href={buildFacebookShareUrl(url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center min-h-[40px] px-3 border border-[#E4E1DA]"
                  >
                    Facebook
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDelete(promo.id)}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#555963] hover:text-[#991B1B] cursor-pointer"
                    aria-label="Delete promotion"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// ---- Customers Tab ----
export function CustomersTab({ orders }: { orders: OrderRecord[] }) {
  const [search, setSearch] = useState('');

  const customers = useMemo(() => {
    const map = new Map<
      string,
      {
        phone: string;
        name: string;
        email: string;
        district: string;
        orderCount: number;
        totalSpentLkr: number;
        lastOrderDate: unknown;
      }
    >();
    for (const o of orders) {
      const existing = map.get(o.customerPhone);
      if (existing) {
        existing.orderCount += 1;
        existing.totalSpentLkr += o.totalLkr;
      } else {
        map.set(o.customerPhone, {
          phone: o.customerPhone,
          name: o.customerName,
          email: o.customerEmail || '',
          district: o.district,
          orderCount: 1,
          totalSpentLkr: o.totalLkr,
          lastOrderDate: o.createdAt,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalSpentLkr - a.totalSpentLkr);
  }, [orders]);

  const filtered = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.district.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search buyers by name, phone, or district…"
        className="w-full sm:w-80 min-h-[44px] px-3.5 text-sm bg-white border border-[#E4E1DA] focus:outline-none focus:border-sapphire"
      />

      {/* Mobile Cards (< md) */}
      <div className="md:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E4E1DA] p-8 text-center text-sm text-[#555963]">
            Buyer records appear automatically as orders arrive.
          </div>
        ) : (
          filtered.map((c) => (
            <div key={c.phone} className="bg-white border border-[#E4E1DA] p-4 space-y-2.5">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <p className="font-semibold text-sm text-[#14181F]">{c.name}</p>
                  <p className="text-xs font-mono text-[#555963]">
                    {c.phone} · {c.district}
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums text-[#14181F]">
                  {formatLkr(c.totalSpentLkr)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#EFECE6] text-xs">
                <span className="text-[#555963]">{c.orderCount} order(s)</span>
                <div className="flex items-center gap-2">
                  <a
                    href={`tel:${c.phone}`}
                    className="inline-flex items-center gap-1 min-h-[38px] px-3 border border-[#E4E1DA]"
                  >
                    <Phone className="w-3 h-3" /> Call
                  </a>
                  <a
                    href={buildWhatsAppLink(c.phone, `Hello ${c.name},`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 min-h-[38px] px-3 bg-sapphire text-white"
                  >
                    <MessageCircle className="w-3 h-3" /> WA
                  </a>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table (>= md) */}
      <div className="hidden md:block bg-white border border-[#E4E1DA] overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[680px]">
          <thead className="border-b border-[#E4E1DA] bg-canvas text-xs font-medium text-[#555963]">
            <tr>
              <th className="py-3 px-4">Customer</th>
              <th className="py-3 px-4">Telephone</th>
              <th className="py-3 px-4">District</th>
              <th className="py-3 px-4 text-right">Orders</th>
              <th className="py-3 px-4 text-right">Lifetime Spend</th>
              <th className="py-3 px-4 text-right">Last Order</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE6]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-sm text-[#555963]">
                  Customer records will appear automatically as orders are placed.
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr key={c.phone} className="hover:bg-canvas">
                  <td className="py-3 px-4">
                    <p className="font-medium text-[#14181F]">{c.name}</p>
                    {c.email && <p className="text-xs text-[#555963]">{c.email}</p>}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#14181F]">{c.phone}</td>
                  <td className="py-3 px-4 text-xs text-[#555963]">{c.district}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{c.orderCount}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                    {formatLkr(c.totalSpentLkr)}
                  </td>
                  <td className="py-3 px-4 text-right text-xs text-[#555963]">
                    {formatShortDate(c.lastOrderDate)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---- Settings Tab ----
interface SettingsTabProps {
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function SettingsTab({ settings, onRefresh, onNotify }: SettingsTabProps) {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingStoryImage, setUploadingStoryImage] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  // Live preview of theme colors while editing, reverting on unmount if unsaved
  useEffect(() => {
    applyStoreTheme({
      primary: form.themePrimaryColor,
      accent: form.themeAccentColor,
      canvas: form.themeCanvasColor,
    });
    return () => {
      applyStoreTheme({
        primary: settings.themePrimaryColor,
        accent: settings.themeAccentColor,
        canvas: settings.themeCanvasColor,
      });
    };
  }, [
    form.themePrimaryColor,
    form.themeAccentColor,
    form.themeCanvasColor,
    settings.themePrimaryColor,
    settings.themeAccentColor,
    settings.themeCanvasColor,
  ]);

  const handleImageUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    target: 'logo' | 'story'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) {
      onNotify('Please upload a PNG, JPG, or WEBP image.', 'error');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      onNotify('Image must be under 8 MB.', 'error');
      return;
    }

    if (target === 'logo') setUploadingLogo(true);
    else setUploadingStoryImage(true);

    try {
      const uploaded = await uploadPromoMediaAdmin(file);
      if (target === 'logo') {
        setForm((prev) => ({ ...prev, logoUrl: uploaded.mediaUrl }));
        onNotify('Logo uploaded. Tap Save Store Settings to publish.');
      } else {
        setForm((prev) => ({ ...prev, storyImageUrl: uploaded.mediaUrl }));
        onNotify('Story image uploaded. Tap Save Store Settings to publish.');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    } finally {
      if (target === 'logo') setUploadingLogo(false);
      else setUploadingStoryImage(false);
    }
  };

  const handleCoverUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingCover(true);
    try {
      const uploaded = await uploadPromoMediaAdmin(file);
      setForm((prev) => ({
        ...prev,
        heroMediaType: uploaded.mediaType,
        heroMediaUrl: uploaded.mediaUrl,
        heroPosterUrl:
          uploaded.mediaType === 'image' ? uploaded.mediaUrl : prev.heroPosterUrl || HERO_BANNER_IMAGE,
      }));
      onNotify(
        uploaded.mediaType === 'video'
          ? 'Cover video uploaded. Tap Save Store Settings to publish.'
          : 'Cover banner uploaded. Tap Save Store Settings to publish.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Cover banner upload failed.', 'error');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (
      !isValidHexColor(form.themePrimaryColor || '#1E3A5F') ||
      !isValidHexColor(form.themeAccentColor || '#8C6A2E') ||
      !isValidHexColor(form.themeCanvasColor || '#FAF9F7')
    ) {
      onNotify('Enter valid 6-digit hex colors (e.g. #1E3A5F) for your theme.', 'error');
      return;
    }
    const cleanFb = (form.facebookPageUrl || '').trim();
    if (cleanFb && !isSafeExternalUrl(cleanFb)) {
      onNotify('Enter a valid Facebook Page link starting with https://', 'error');
      return;
    }
    const cleanWaLink = (form.whatsappLink || '').trim();
    if (cleanWaLink && !isSafeExternalUrl(cleanWaLink)) {
      onNotify('Enter a valid WhatsApp link starting with https://', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveStoreSettingsAdmin({
        ...form,
        facebookPageUrl: cleanFb,
        whatsappLink: cleanWaLink,
      });
      await onRefresh();
      onNotify('Store settings, social promotion links, theme, and branding saved.');
    } catch {
      onNotify('Failed to save store settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const hasValidLogo = Boolean(form.logoUrl && isSafeMediaUrl(form.logoUrl));
  const hasValidStoryImg = Boolean(form.storyImageUrl && isSafeMediaUrl(form.storyImageUrl));
  const activeCoverUrl =
    form.heroMediaUrl && isSafeMediaUrl(form.heroMediaUrl) ? form.heroMediaUrl : HERO_BANNER_IMAGE;
  const activeCoverType = form.heroMediaType === 'video' ? 'video' : 'image';
  const activePrimary = form.themePrimaryColor || '#1E3A5F';
  const activeAccent = form.themeAccentColor || '#8C6A2E';
  const activeCanvas = form.themeCanvasColor || '#FAF9F7';

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      {/* Company Theme Card */}
      <div className="bg-white border border-[#E4E1DA] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-lg text-[#14181F] inline-flex items-center gap-2">
              <Palette className="w-4 h-4 text-sapphire" />
              Company Theme
            </h3>
            <p className="text-xs text-[#555963] mt-0.5">
              Choose a luxury color palette or set custom brand colors. Changes preview immediately — tap Save Store Settings to publish.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setForm((prev) => ({
                ...prev,
                themePreset: 'sapphire',
                themePrimaryColor: '#1E3A5F',
                themeAccentColor: '#8C6A2E',
                themeCanvasColor: '#FAF9F7',
              }))
            }
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 text-xs font-medium border border-[#E4E1DA] bg-white hover:border-[#14181F] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Theme
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {COMPANY_THEME_PRESETS.map((preset) => {
            const selected =
              form.themePreset === preset.id ||
              (activePrimary.toLowerCase() === preset.primary.toLowerCase() &&
                activeAccent.toLowerCase() === preset.accent.toLowerCase());
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    themePreset: preset.id,
                    themePrimaryColor: preset.primary,
                    themeAccentColor: preset.accent,
                    themeCanvasColor: preset.canvas,
                  }))
                }
                className={`p-3 text-left border transition-colors cursor-pointer ${
                  selected
                    ? 'border-sapphire bg-canvas ring-1 ring-sapphire'
                    : 'border-[#E4E1DA] bg-white hover:border-[#14181F]'
                }`}
              >
                <div className="flex items-center gap-1 mb-2">
                  <span
                    className="w-5 h-5 rounded-full border border-black/15"
                    style={{ backgroundColor: preset.primary }}
                  />
                  <span
                    className="w-4 h-4 rounded-full border border-black/15"
                    style={{ backgroundColor: preset.accent }}
                  />
                  <span
                    className="w-4 h-4 rounded-full border border-black/15"
                    style={{ backgroundColor: preset.canvas }}
                  />
                </div>
                <p className="text-xs font-semibold text-[#14181F] leading-tight">{preset.name}</p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#EFECE6]">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#14181F]">Primary Brand Color</span>
            <div className="flex items-center gap-2 border border-[#E4E1DA] bg-canvas p-1.5">
              <input
                type="color"
                value={isValidHexColor(activePrimary) ? activePrimary : '#1E3A5F'}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    themePreset: 'custom',
                    themePrimaryColor: e.target.value.toUpperCase(),
                  }))
                }
                className="w-9 h-8 border-0 bg-transparent cursor-pointer shrink-0"
              />
              <input
                type="text"
                maxLength={7}
                value={activePrimary}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    themePreset: 'custom',
                    themePrimaryColor: e.target.value,
                  }))
                }
                className="w-full text-xs font-mono uppercase bg-transparent focus:outline-none"
              />
            </div>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#14181F]">Accent / Gold Color</span>
            <div className="flex items-center gap-2 border border-[#E4E1DA] bg-canvas p-1.5">
              <input
                type="color"
                value={isValidHexColor(activeAccent) ? activeAccent : '#8C6A2E'}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    themePreset: 'custom',
                    themeAccentColor: e.target.value.toUpperCase(),
                  }))
                }
                className="w-9 h-8 border-0 bg-transparent cursor-pointer shrink-0"
              />
              <input
                type="text"
                maxLength={7}
                value={activeAccent}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    themePreset: 'custom',
                    themeAccentColor: e.target.value,
                  }))
                }
                className="w-full text-xs font-mono uppercase bg-transparent focus:outline-none"
              />
            </div>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#14181F]">Page Background</span>
            <div className="flex items-center gap-2 border border-[#E4E1DA] bg-canvas p-1.5">
              <input
                type="color"
                value={isValidHexColor(activeCanvas) ? activeCanvas : '#FAF9F7'}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    themePreset: 'custom',
                    themeCanvasColor: e.target.value.toUpperCase(),
                  }))
                }
                className="w-9 h-8 border-0 bg-transparent cursor-pointer shrink-0"
              />
              <input
                type="text"
                maxLength={7}
                value={activeCanvas}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    themePreset: 'custom',
                    themeCanvasColor: e.target.value,
                  }))
                }
                className="w-full text-xs font-mono uppercase bg-transparent focus:outline-none"
              />
            </div>
          </label>
        </div>
      </div>

      {/* Cover Banner Upload Card */}
      <div className="bg-white border border-[#E4E1DA] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-lg text-[#14181F]">Cover Banner (Main Page Hero)</h3>
            <p className="text-xs text-[#555963] mt-0.5">
              Upload a wide cover photo (PNG, JPG, WEBP up to 8 MB) or short looping video (MP4, WEBM, MOV up to 25 MB).
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setForm((prev) => ({
                ...prev,
                heroMediaType: 'image',
                heroMediaUrl: HERO_BANNER_IMAGE,
                heroPosterUrl: HERO_BANNER_IMAGE,
              }))
            }
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 text-xs font-medium border border-[#E4E1DA] bg-white hover:border-[#14181F] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Default Cover
          </button>
        </div>

        <div className="relative aspect-[16/7] min-h-[180px] bg-[#14181F] overflow-hidden border border-[#E4E1DA]">
          <PromoMediaFrame
            mediaType={activeCoverType}
            imageUrl={activeCoverType === 'image' ? activeCoverUrl : form.heroPosterUrl || HERO_BANNER_IMAGE}
            videoUrl={activeCoverType === 'video' ? activeCoverUrl : undefined}
            title={form.heroTitle || form.storeName}
            className="w-full h-full object-cover"
            controls={false}
            autoPlayMuted
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0E131B]/80 via-[#0E131B]/45 to-transparent pointer-events-none" />
          <div className="relative z-10 h-full flex flex-col justify-center p-5 sm:p-8 text-white max-w-md pointer-events-none">
            <p className="text-[11px] text-[#E5D3B3] mb-1.5 truncate">
              {form.heroEyebrow || 'Ratnapura & Colombo · Certified Gem House'}
            </p>
            <p className="font-display text-xl sm:text-2xl leading-tight line-clamp-2">
              {form.heroTitle || 'Certified Ceylon gems & fine jewelry.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-1.5 min-h-[44px] px-5 text-xs font-semibold bg-sapphire text-white hover:bg-sapphire-hover cursor-pointer">
            <Upload className="w-4 h-4" />
            {uploadingCover ? 'Uploading Cover…' : 'Upload Cover Image / Video'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,video/mp4,video/webm,video/quicktime"
              disabled={uploadingCover}
              onChange={handleCoverUpload}
              className="sr-only"
            />
          </label>
          <select
            value={activeCoverType}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                heroMediaType: e.target.value === 'video' ? 'video' : 'image',
              }))
            }
            aria-label="Cover media type"
            className="min-h-[44px] px-3 text-xs bg-canvas border border-[#E4E1DA]"
          >
            <option value="image">Image Cover</option>
            <option value="video">Video Cover</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#14181F] mb-1">
              Cover Image / Video URL
            </label>
            <input
              type="text"
              value={form.heroMediaUrl || ''}
              onChange={(e) => setForm((prev) => ({ ...prev, heroMediaUrl: e.target.value }))}
              placeholder="Paste image, MP4, or YouTube URL (or upload above)"
              className="w-full min-h-[42px] px-3 text-xs bg-canvas border border-[#E4E1DA]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#14181F] mb-1">Cover Eyebrow</label>
            <input
              type="text"
              maxLength={120}
              value={form.heroEyebrow || ''}
              onChange={(e) => setForm((prev) => ({ ...prev, heroEyebrow: e.target.value }))}
              placeholder="Ratnapura & Colombo · Certified Gem House"
              className="w-full min-h-[42px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#14181F] mb-1">Button Label</label>
            <input
              type="text"
              maxLength={60}
              value={form.heroCtaLabel || ''}
              onChange={(e) => setForm((prev) => ({ ...prev, heroCtaLabel: e.target.value }))}
              placeholder="Explore Vault"
              className="w-full min-h-[42px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#14181F] mb-1">Cover Headline</label>
            <input
              type="text"
              maxLength={160}
              value={form.heroTitle || ''}
              onChange={(e) => setForm((prev) => ({ ...prev, heroTitle: e.target.value }))}
              placeholder="Certified Ceylon gems & fine jewelry."
              className="w-full min-h-[42px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#14181F] mb-1">Cover Subtitle</label>
            <textarea
              rows={2}
              maxLength={360}
              value={form.heroSubtitle || ''}
              onChange={(e) => setForm((prev) => ({ ...prev, heroSubtitle: e.target.value }))}
              placeholder="Ethically sourced Sri Lankan sapphires, rubies, and handcrafted gold pieces…"
              className="w-full p-3 text-sm bg-canvas border border-[#E4E1DA]"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E4E1DA] p-5 sm:p-6 space-y-5">
        <div>
          <h3 className="font-display text-lg text-[#14181F]">Company Logo &amp; Brand Story</h3>
          <p className="text-xs text-[#555963] mt-0.5">
            Upload your store logo for the header, footer, and admin panel, and share your brand story on the homepage.
          </p>
        </div>

        {/* Logo Uploader */}
        <div className="border border-[#E4E1DA] bg-canvas p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-24 h-16 bg-white border border-[#E4E1DA] flex items-center justify-center shrink-0 overflow-hidden p-1.5">
              {hasValidLogo ? (
                <img
                  src={form.logoUrl}
                  alt="Company logo preview"
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <ImagePlus className="w-5 h-5 text-[#9CA3AF]" />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <p className="text-xs font-medium text-[#14181F]">Company Logo (PNG, JPG, or WEBP)</p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 min-h-[40px] px-4 text-xs font-semibold bg-sapphire text-white hover:bg-sapphire-hover cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingLogo ? 'Uploading…' : hasValidLogo ? 'Replace Logo' : 'Upload Logo'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadingLogo}
                    onChange={(e) => handleImageUpload(e, 'logo')}
                    className="sr-only"
                  />
                </label>
                {form.logoUrl && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, logoUrl: '' })}
                    className="inline-flex items-center gap-1 min-h-[40px] px-3 text-xs text-[#991B1B] border border-[#E4E1DA] bg-white hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
              <input
                type="text"
                value={form.logoUrl || ''}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                placeholder="Or paste logo image URL (https://…)"
                className="w-full min-h-[40px] px-3 text-xs bg-white border border-[#E4E1DA]"
              />
            </div>
          </div>
        </div>

        {/* Company Story Editor */}
        <div className="space-y-4 pt-2 border-t border-[#EFECE6]">
          <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#14181F] cursor-pointer min-h-[40px]">
            <input
              type="checkbox"
              checked={form.storyEnabled !== false}
              onChange={(e) => setForm({ ...form, storyEnabled: e.target.checked })}
              className="w-4 h-4 accent-sapphire"
            />
            Show Company Story section on homepage
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#14181F] mb-1">
                Story Eyebrow / Origin
              </label>
              <input
                type="text"
                maxLength={80}
                value={form.storyEyebrow || ''}
                onChange={(e) => setForm({ ...form, storyEyebrow: e.target.value })}
                placeholder="e.g. Our Heritage · Ratnapura & Colombo"
                className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#14181F] mb-1">
                Story Headline
              </label>
              <input
                type="text"
                maxLength={140}
                value={form.storyTitle || ''}
                onChange={(e) => setForm({ ...form, storyTitle: e.target.value })}
                placeholder="e.g. Crafted from Ceylon soil to heirloom fine jewelry."
                className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
              />
            </div>
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-[#14181F]">
                  Company Story
                </label>
                <span className="text-[11px] font-mono text-[#555963]">
                  {(form.storyBody || '').length}/2000
                </span>
              </div>
              <textarea
                rows={5}
                maxLength={2000}
                value={form.storyBody || ''}
                onChange={(e) => setForm({ ...form, storyBody: e.target.value })}
                placeholder="Share your family mining roots, craftsmanship, certification promise, and vision. Leave a blank line between paragraphs."
                className="w-full p-3 text-sm bg-canvas border border-[#E4E1DA] leading-relaxed"
              />
            </div>
          </div>

          <div className="border border-[#E4E1DA] bg-canvas p-4 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-28 h-20 bg-white border border-[#E4E1DA] flex items-center justify-center shrink-0 overflow-hidden">
              {hasValidStoryImg ? (
                <img
                  src={form.storyImageUrl}
                  alt="Company story preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <ImagePlus className="w-5 h-5 text-[#9CA3AF]" />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <p className="text-xs font-medium text-[#14181F]">
                Story Feature Image (optional)
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 min-h-[40px] px-4 text-xs font-semibold border border-sapphire text-sapphire bg-white hover:bg-[#F0F4F8] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingStoryImage
                    ? 'Uploading…'
                    : hasValidStoryImg
                    ? 'Replace Photo'
                    : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadingStoryImage}
                    onChange={(e) => handleImageUpload(e, 'story')}
                    className="sr-only"
                  />
                </label>
                {form.storyImageUrl && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, storyImageUrl: '' })}
                    className="inline-flex items-center gap-1 min-h-[40px] px-3 text-xs text-[#991B1B] border border-[#E4E1DA] bg-white hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
              <input
                type="text"
                value={form.storyImageUrl || ''}
                onChange={(e) => setForm({ ...form, storyImageUrl: e.target.value })}
                placeholder="Or paste story photo URL (https://…)"
                className="w-full min-h-[40px] px-3 text-xs bg-white border border-[#E4E1DA]"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E4E1DA] p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="font-display text-lg text-[#14181F]">
            Store, Facebook Page &amp; WhatsApp Links
          </h3>
          <p className="text-xs text-[#555963] mt-0.5">
            These links are used in your Promotions &amp; Ad Studio, auto-generated captions, and customer storefront buttons.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#14181F] mb-1">Store Name</label>
            <input
              type="text"
              value={form.storeName}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
              className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#14181F] mb-1">
              WhatsApp Number (with 94)
            </label>
            <input
              type="text"
              value={form.whatsappNumber}
              onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
              className="w-full min-h-[44px] px-3 text-sm font-mono bg-canvas border border-[#E4E1DA]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="flex items-center justify-between gap-2 text-xs font-medium text-[#14181F] mb-1">
              <span className="inline-flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5 text-sapphire" />
                Facebook Page Link (for promotions &amp; ads)
              </span>
              {form.facebookPageUrl && isSafeExternalUrl(form.facebookPageUrl) && (
                <a
                  href={form.facebookPageUrl.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-sapphire hover:underline"
                >
                  Open Page
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </label>
            <input
              type="url"
              value={form.facebookPageUrl || ''}
              onChange={(e) => setForm({ ...form, facebookPageUrl: e.target.value })}
              placeholder="https://www.facebook.com/yourpage"
              className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="flex items-center justify-between gap-2 text-xs font-medium text-[#14181F] mb-1">
              <span className="inline-flex items-center gap-1.5">
                <MessageCircle className="w-3.5 h-3.5 text-sapphire" />
                WhatsApp Link (Business / Channel / Group)
              </span>
              {form.whatsappLink && isSafeExternalUrl(form.whatsappLink) && (
                <a
                  href={form.whatsappLink.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-sapphire hover:underline"
                >
                  Open Link
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </label>
            <input
              type="url"
              value={form.whatsappLink || ''}
              onChange={(e) => setForm({ ...form, whatsappLink: e.target.value })}
              placeholder="https://wa.me/94770000000 or https://whatsapp.com/channel/..."
              className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
            />
            <p className="text-[11px] text-[#555963] mt-1">
              Optional. Leave blank to automatically use your WhatsApp number above.
            </p>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#14181F] mb-1">
              Announcement Banner
            </label>
            <input
              type="text"
              value={form.announcementText || ''}
              onChange={(e) => setForm({ ...form, announcementText: e.target.value })}
              className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#14181F] mb-1">
              Free Insured Delivery Threshold (LKR)
            </label>
            <input
              type="number"
              min={0}
              value={form.freeDeliveryThresholdLkr}
              onChange={(e) => setForm({ ...form, freeDeliveryThresholdLkr: Number(e.target.value) })}
              className="w-full min-h-[44px] px-3 text-sm font-mono bg-canvas border border-[#E4E1DA]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#14181F] mb-1">
              Auto-Logout Inactivity (Minutes)
            </label>
            <input
              type="number"
              min={1}
              max={240}
              value={form.inactivityMinutes}
              onChange={(e) => setForm({ ...form, inactivityMinutes: Number(e.target.value) })}
              className="w-full min-h-[44px] px-3 text-sm font-mono bg-canvas border border-[#E4E1DA]"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E4E1DA] p-5 sm:p-6 space-y-4">
        <h3 className="font-display text-lg text-[#14181F]">Bank Transfer Details</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#14181F] mb-1">Bank Name</label>
            <input
              type="text"
              value={form.bankName}
              onChange={(e) => setForm({ ...form, bankName: e.target.value })}
              className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#14181F] mb-1">Branch</label>
            <input
              type="text"
              value={form.bankBranch || ''}
              onChange={(e) => setForm({ ...form, bankBranch: e.target.value })}
              className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#14181F] mb-1">Account Name</label>
            <input
              type="text"
              value={form.accountName}
              onChange={(e) => setForm({ ...form, accountName: e.target.value })}
              className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#14181F] mb-1">Account Number</label>
            <input
              type="text"
              value={form.accountNumber}
              onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
              className="w-full min-h-[44px] px-3 text-sm font-mono bg-canvas border border-[#E4E1DA]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#14181F] mb-1">
              Transfer Instructions
            </label>
            <textarea
              rows={2}
              value={form.bankInstructions || ''}
              onChange={(e) => setForm({ ...form, bankInstructions: e.target.value })}
              className="w-full p-3 text-sm bg-canvas border border-[#E4E1DA]"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E4E1DA] p-5 sm:p-6 space-y-4">
        <h3 className="font-display text-lg text-[#14181F]">Insured District Delivery Fees (LKR)</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {SRI_LANKA_DISTRICTS.map((d) => (
            <div key={d.name}>
              <label className="block text-[11px] text-[#555963] mb-1">{d.name}</label>
              <input
                type="number"
                min={0}
                value={form.districtFees[d.name] ?? d.defaultFeeLkr}
                onChange={(e) =>
                  setForm({
                    ...form,
                    districtFees: {
                      ...form.districtFees,
                      [d.name]: Math.max(0, Number(e.target.value)),
                    },
                  })
                }
                className="w-full min-h-[42px] px-2.5 text-xs font-mono bg-canvas border border-[#E4E1DA]"
              />
            </div>
          ))}
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="w-full sm:w-auto min-h-[48px] px-7 text-sm font-semibold bg-sapphire text-white hover:bg-sapphire-hover disabled:opacity-50 cursor-pointer"
      >
        {saving ? 'Saving Settings…' : 'Save Store Settings'}
      </button>
    </form>
  );
}
