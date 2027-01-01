import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Layers,
  MessageCircle,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Product,
  PromoMediaType,
  PromoPlacement,
  Promotion,
  StoreSettings,
} from '../../types/store';
import { HERO_BANNER_IMAGE } from '../../data/sriLanka';
import {
  buildFacebookShareUrl,
  buildSocialCaptions,
  formatLkr,
  isSafeExternalUrl,
  isSafeMediaUrl,
  resolveWhatsAppContactUrl,
} from '../../lib/format';
import {
  deletePromotionAdmin,
  savePromotionAdmin,
  saveStoreSettingsAdmin,
  togglePromotionActiveAdmin,
  uploadPromoMediaAdmin,
} from '../../services/storeService';
import { PromoMediaFrame } from '../PromoMediaFrame';

interface MediaAdStudioTabProps {
  settings: StoreSettings;
  products: Product[];
  promotions: Promotion[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onGoSettings?: () => void;
}

type StudioSection = 'hero' | 'library' | 'poster';
type PosterFormat = '1:1' | '16:9' | '9:16';
type PosterTheme = 'sapphire' | 'obsidian' | 'ivory';

const PLACEMENT_LABELS: Record<PromoPlacement, string> = {
  hero: 'Main Hero',
  showcase: 'Main Page Gallery',
  campaign: 'Campaign Offers',
};

const FORMAT_DIMENSIONS: Record<PosterFormat, { w: number; h: number; label: string }> = {
  '1:1': { w: 1080, h: 1080, label: 'Facebook Feed (1:1)' },
  '16:9': { w: 1200, h: 675, label: 'Facebook Banner (16:9)' },
  '9:16': { w: 1080, h: 1920, label: 'WhatsApp Status (9:16)' },
};

const THEME_PALETTES: Record<
  PosterTheme,
  { bg: string; panel: string; text: string; accent: string; sub: string; badgeBg: string; badgeText: string }
> = {
  sapphire: {
    bg: '#13243B',
    panel: '#0D192B',
    text: '#FFFFFF',
    accent: '#D8BD82',
    sub: '#CBD5E1',
    badgeBg: '#D8BD82',
    badgeText: '#14181F',
  },
  obsidian: {
    bg: '#14181F',
    panel: '#0C0F14',
    text: '#FAF9F7',
    accent: '#C9A45C',
    sub: '#B8BCC4',
    badgeBg: '#C9A45C',
    badgeText: '#14181F',
  },
  ivory: {
    bg: '#FAF8F3',
    panel: '#EFEBE1',
    text: '#14181F',
    accent: '#1E3A5F',
    sub: '#555963',
    badgeBg: '#1E3A5F',
    badgeText: '#FFFFFF',
  },
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

export function MediaAdStudioTab({
  settings,
  products,
  promotions,
  onRefresh,
  onNotify,
  onGoSettings,
}: MediaAdStudioTabProps) {
  const [section, setSection] = useState<StudioSection>('hero');
  const safeFbPageUrl =
    settings.facebookPageUrl && isSafeExternalUrl(settings.facebookPageUrl)
      ? settings.facebookPageUrl.trim()
      : '';
  const safeWaPromoUrl = resolveWhatsAppContactUrl(settings);

  // ---- Hero Banner State ----
  const [heroMediaType, setHeroMediaType] = useState<PromoMediaType>(
    settings.heroMediaType || 'image'
  );
  const [heroMediaUrl, setHeroMediaUrl] = useState(settings.heroMediaUrl || HERO_BANNER_IMAGE);
  const [heroPosterUrl, setHeroPosterUrl] = useState(settings.heroPosterUrl || HERO_BANNER_IMAGE);
  const [heroEyebrow, setHeroEyebrow] = useState(
    settings.heroEyebrow || 'Ratnapura & Colombo · Certified Gem House'
  );
  const [heroTitle, setHeroTitle] = useState(
    settings.heroTitle || 'Certified Ceylon gems & fine jewelry.'
  );
  const [heroSubtitle, setHeroSubtitle] = useState(
    settings.heroSubtitle ||
      'Ethically sourced Sri Lankan sapphires, rubies, and handcrafted gold pieces priced in LKR with insured island-wide delivery.'
  );
  const [heroCtaLabel, setHeroCtaLabel] = useState(settings.heroCtaLabel || 'Explore Vault');
  const [heroUploading, setHeroUploading] = useState(false);
  const [heroSaving, setHeroSaving] = useState(false);

  // Sync hero form when settings change externally
  useEffect(() => {
    setHeroMediaType(settings.heroMediaType || 'image');
    setHeroMediaUrl(settings.heroMediaUrl || HERO_BANNER_IMAGE);
    setHeroPosterUrl(settings.heroPosterUrl || HERO_BANNER_IMAGE);
    setHeroEyebrow(settings.heroEyebrow || 'Ratnapura & Colombo · Certified Gem House');
    setHeroTitle(settings.heroTitle || 'Certified Ceylon gems & fine jewelry.');
    setHeroSubtitle(
      settings.heroSubtitle ||
        'Ethically sourced Sri Lankan sapphires, rubies, and handcrafted gold pieces priced in LKR with insured island-wide delivery.'
    );
    setHeroCtaLabel(settings.heroCtaLabel || 'Explore Vault');
  }, [settings]);

  // ---- Promo / Showcase Media Creator State ----
  const [mediaType, setMediaType] = useState<PromoMediaType>('video');
  const [placement, setPlacement] = useState<PromoPlacement>('showcase');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [discountCode, setDiscountCode] = useState('');
  const [discountPercent, setDiscountPercent] = useState(5);
  const [targetCategory, setTargetCategory] = useState('Rings');
  const [ctaLabel, setCtaLabel] = useState('View Collection');
  const [whatsappCaption, setWhatsappCaption] = useState('');
  const [facebookCaption, setFacebookCaption] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [savingPromo, setSavingPromo] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // ---- Social Poster Canvas Builder State ----
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [posterFormat, setPosterFormat] = useState<PosterFormat>('9:16');
  const [posterTheme, setPosterTheme] = useState<PosterTheme>('sapphire');
  const [posterImageUrl, setPosterImageUrl] = useState<string>(
    products[0]?.imageUrl || HERO_BANNER_IMAGE
  );
  const [posterBadge, setPosterBadge] = useState('5% OFF · CODE CEYLON5');
  const [posterHeadline, setPosterHeadline] = useState(
    products[0]?.name || 'Certified Ceylon Sapphire Collection'
  );
  const [posterSubtext, setPosterSubtext] = useState(
    products[0] ? formatLkr(products[0].salePriceLkr) : 'Insured Island-wide Delivery (LKR)'
  );
  const [posterContact, setPosterContact] = useState(
    `WhatsApp: +${settings.whatsappNumber.replace(/\D/g, '')}`
  );
  const [posterPublishing, setPosterPublishing] = useState(false);

  const handleCopy = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(`${label} copied.`);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onNotify('Copy failed — please copy manually.', 'error');
    }
  };

  // Upload handler for Hero media
  const handleHeroFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setHeroUploading(true);
    try {
      const uploaded = await uploadPromoMediaAdmin(file);
      setHeroMediaType(uploaded.mediaType);
      setHeroMediaUrl(uploaded.mediaUrl);
      if (uploaded.mediaType === 'image') {
        setHeroPosterUrl(uploaded.mediaUrl);
      }
      onNotify(
        uploaded.mediaType === 'video'
          ? 'Hero video uploaded! Tap "Save Hero to Main Page" to publish.'
          : 'Hero image uploaded! Tap "Save Hero to Main Page" to publish.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setHeroUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveHero = async (e: FormEvent) => {
    e.preventDefault();
    if (!heroMediaUrl.trim() || !isSafeMediaUrl(heroMediaUrl.trim())) {
      onNotify('Enter a valid image/video URL or upload a file first.', 'error');
      return;
    }
    setHeroSaving(true);
    try {
      await saveStoreSettingsAdmin({
        ...settings,
        heroMediaType,
        heroMediaUrl: heroMediaUrl.trim(),
        heroPosterUrl: heroPosterUrl.trim() || HERO_BANNER_IMAGE,
        heroEyebrow: heroEyebrow.trim(),
        heroTitle: heroTitle.trim(),
        heroSubtitle: heroSubtitle.trim(),
        heroCtaLabel: heroCtaLabel.trim() || 'Explore Vault',
      });
      await onRefresh();
      onNotify('Main page hero banner updated live.');
    } catch {
      onNotify('Could not save hero settings.', 'error');
    } finally {
      setHeroSaving(false);
    }
  };

  const handleResetHero = async () => {
    setHeroMediaType('image');
    setHeroMediaUrl(HERO_BANNER_IMAGE);
    setHeroPosterUrl(HERO_BANNER_IMAGE);
    setHeroEyebrow('Ratnapura & Colombo · Certified Gem House');
    setHeroTitle('Certified Ceylon gems & fine jewelry.');
    setHeroSubtitle(
      'Ethically sourced Sri Lankan sapphires, rubies, and handcrafted gold pieces priced in LKR with insured island-wide delivery.'
    );
    setHeroCtaLabel('Explore Vault');
    setHeroSaving(true);
    try {
      await saveStoreSettingsAdmin({
        ...settings,
        heroMediaType: 'image',
        heroMediaUrl: '',
        heroPosterUrl: '',
        heroEyebrow: '',
        heroTitle: '',
        heroSubtitle: '',
        heroCtaLabel: '',
      });
      await onRefresh();
      onNotify('Main page hero reset to default.');
    } catch {
      onNotify('Reset failed.', 'error');
    } finally {
      setHeroSaving(false);
    }
  };

  // Upload handler for Showcase / Campaign Ads
  const handlePromoFileUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    forcePoster?: boolean
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia(true);
    try {
      const uploaded = await uploadPromoMediaAdmin(file);
      if (forcePoster || uploaded.mediaType === 'image') {
        setImageUrl(uploaded.mediaUrl);
        if (!forcePoster) setMediaType('image');
      }
      if (!forcePoster && uploaded.mediaType === 'video') {
        setVideoUrl(uploaded.mediaUrl);
        setMediaType('video');
      }
      onNotify(
        uploaded.mediaType === 'video'
          ? 'Video uploaded and ready to publish!'
          : forcePoster
          ? 'Cover photo uploaded.'
          : 'Image uploaded and ready to publish!'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploadingMedia(false);
      e.target.value = '';
    }
  };

  const handleGenerateCaptions = () => {
    if (!title.trim()) {
      onNotify('Enter a title first to draft Facebook & WhatsApp captions.', 'error');
      return;
    }
    const shareUrl = `${window.location.origin}/promo/${title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}`;
    const drafts = buildSocialCaptions({
      storeName: settings.storeName,
      title: title.trim(),
      subtitle: subtitle.trim(),
      discountCode: discountCode.trim().toUpperCase(),
      discountPercent,
      targetCategory,
      shareUrl,
      whatsappLink: settings.whatsappLink,
      facebookPageUrl: settings.facebookPageUrl,
    });
    setWhatsappCaption(drafts.whatsapp);
    setFacebookCaption(drafts.facebook);
    onNotify('Ready-to-post WhatsApp & Facebook captions generated.');
  };

  const handleCreatePromo = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (mediaType === 'video' && !videoUrl.trim()) {
      onNotify('Upload a video or paste a direct MP4 / YouTube link.', 'error');
      return;
    }
    if (mediaType === 'image' && !imageUrl.trim()) {
      onNotify('Upload an image, choose a product photo, or paste an image URL.', 'error');
      return;
    }

    setSavingPromo(true);
    try {
      await savePromotionAdmin({
        title: title.trim(),
        subtitle: subtitle.trim(),
        discountCode: discountCode.trim().toUpperCase(),
        discountPercent: Number(discountPercent) || 0,
        targetCategory,
        mediaType,
        placement,
        imageUrl: imageUrl.trim() || HERO_BANNER_IMAGE,
        videoUrl: mediaType === 'video' ? videoUrl.trim() : '',
        ctaLabel: ctaLabel.trim() || 'View Collection',
        whatsappCaption: whatsappCaption.trim(),
        facebookCaption: facebookCaption.trim(),
        active: true,
      });
      setTitle('');
      setSubtitle('');
      setDiscountCode('');
      setVideoUrl('');
      setImageUrl('');
      setWhatsappCaption('');
      setFacebookCaption('');
      await onRefresh();
      onNotify(`Published to ${PLACEMENT_LABELS[placement]} on the main page.`);
    } catch {
      onNotify('Could not save media item.', 'error');
    } finally {
      setSavingPromo(false);
    }
  };

  const handleToggleActive = async (promo: Promotion) => {
    try {
      await togglePromotionActiveAdmin(promo.id, !promo.active);
      await onRefresh();
      onNotify(promo.active ? 'Hidden from main page.' : 'Now live on main page.');
    } catch {
      onNotify('Could not update visibility.', 'error');
    }
  };

  const handleDeletePromo = async (id: string) => {
    try {
      await deletePromotionAdmin(id);
      await onRefresh();
      onNotify('Removed.');
    } catch {
      onNotify('Failed to delete item.', 'error');
    }
  };

  // ---- Draw Social Poster Canvas ----
  useEffect(() => {
    if (section !== 'poster') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { w, h } = FORMAT_DIMENSIONS[posterFormat];
    canvas.width = w;
    canvas.height = h;
    const palette = THEME_PALETTES[posterTheme];

    const drawPoster = (img?: HTMLImageElement) => {
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, w, h);

      // Layout geometry based on aspect ratio
      const isWide = posterFormat === '16:9';
      const isTall = posterFormat === '9:16';

      const imgX = isWide ? 0 : 0;
      const imgY = 0;
      const imgW = isWide ? Math.round(w * 0.56) : w;
      const imgH = isWide ? h : isTall ? Math.round(h * 0.58) : Math.round(h * 0.6);

      // Draw image cover
      ctx.save();
      ctx.beginPath();
      ctx.rect(imgX, imgY, imgW, imgH);
      ctx.clip();
      ctx.fillStyle = palette.panel;
      ctx.fillRect(imgX, imgY, imgW, imgH);

      if (img && img.naturalWidth > 0) {
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const boxAspect = imgW / imgH;
        let dw = imgW;
        let dh = imgH;
        let dx = imgX;
        let dy = imgY;
        if (imgAspect > boxAspect) {
          dw = imgH * imgAspect;
          dx = imgX - (dw - imgW) / 2;
        } else {
          dh = imgW / imgAspect;
          dy = imgY - (dh - imgH) / 2;
        }
        ctx.drawImage(img, dx, dy, dw, dh);
      }

      // Soft vignette seam
      if (isWide) {
        const grad = ctx.createLinearGradient(imgW - 140, 0, imgW, 0);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, palette.bg);
        ctx.fillStyle = grad;
        ctx.fillRect(imgW - 140, 0, 140, imgH);
      } else {
        const grad = ctx.createLinearGradient(0, imgH - 180, 0, imgH);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, palette.bg);
        ctx.fillStyle = grad;
        ctx.fillRect(0, imgH - 180, imgW, 180);
      }
      ctx.restore();

      // Text zone
      const pad = isWide ? 48 : 68;
      const textX = isWide ? imgW + 44 : pad;
      const textW = isWide ? w - imgW - 88 : w - pad * 2;
      let cursorY = isWide ? 110 : imgH + (isTall ? 88 : 54);

      // Subtle top hairline
      ctx.fillStyle = palette.accent;
      ctx.fillRect(textX, cursorY - 28, 64, 4);

      // Brand name
      ctx.fillStyle = palette.accent;
      ctx.font = `600 ${isWide ? 20 : 28}px "DM Sans", system-ui, sans-serif`;
      ctx.fillText(settings.storeName.toUpperCase(), textX, cursorY + 8);
      cursorY += isWide ? 56 : 74;

      // Offer Badge
      if (posterBadge.trim()) {
        const badgeText = posterBadge.trim().toUpperCase();
        ctx.font = `700 ${isWide ? 20 : 26}px "DM Sans", system-ui, sans-serif`;
        const bw = Math.min(textW, ctx.measureText(badgeText).width + 38);
        const bh = isWide ? 42 : 52;
        ctx.fillStyle = palette.badgeBg;
        ctx.fillRect(textX, cursorY - (isWide ? 26 : 32), bw, bh);
        ctx.fillStyle = palette.badgeText;
        ctx.fillText(badgeText, textX + 19, cursorY + (isWide ? 2 : 3));
        cursorY += isWide ? 66 : 92;
      }

      // Headline
      ctx.fillStyle = palette.text;
      const headSize = isWide ? 46 : isTall ? 68 : 54;
      ctx.font = `600 ${headSize}px Georgia, "Times New Roman", serif`;
      const lines = wrapCanvasText(ctx, posterHeadline || settings.storeName, textW);
      for (const line of lines) {
        ctx.fillText(line, textX, cursorY);
        cursorY += headSize * 1.14;
      }
      cursorY += isWide ? 16 : 24;

      // Price / Subtext
      if (posterSubtext.trim()) {
        ctx.fillStyle = palette.accent;
        ctx.font = `600 ${isWide ? 30 : 38}px "DM Mono", monospace`;
        ctx.fillText(posterSubtext.trim(), textX, cursorY);
      }

      // Footer bar
      const footerY = h - (isWide ? 42 : 72);
      ctx.fillStyle = palette.sub;
      ctx.font = `500 ${isWide ? 18 : 26}px "DM Sans", system-ui, sans-serif`;
      ctx.fillText(posterContact.trim(), textX, footerY);
    };

    if (posterImageUrl && (posterImageUrl.startsWith('blob:') || isSafeMediaUrl(posterImageUrl))) {
      const img = new Image();
      if (!posterImageUrl.startsWith('blob:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => drawPoster(img);
      img.onerror = () => drawPoster();
      img.src = posterImageUrl;
    } else {
      drawPoster();
    }
  }, [
    section,
    posterFormat,
    posterTheme,
    posterImageUrl,
    posterBadge,
    posterHeadline,
    posterSubtext,
    posterContact,
    settings.storeName,
  ]);

  const handlePosterLocalImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setPosterImageUrl(objectUrl);
    e.target.value = '';
  };

  const handleDownloadPoster = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `ad-${posterFormat.replace(':', 'x')}-${Date.now()}.png`;
    a.click();
    onNotify('PNG poster downloaded — ready for Facebook & WhatsApp!');
  };

  const handlePublishPosterToMainPage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setPosterPublishing(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/png', 0.95)
      );
      if (!blob) throw new Error('Could not export poster image.');
      const file = new File([blob], `poster-${Date.now()}.png`, { type: 'image/png' });
      const uploaded = await uploadPromoMediaAdmin(file);
      await savePromotionAdmin({
        title: posterHeadline.trim() || 'Featured Offer',
        subtitle: `${posterBadge.trim()} — ${posterSubtext.trim()}`.trim(),
        discountCode: '',
        discountPercent: 0,
        targetCategory: 'Rings',
        mediaType: 'image',
        placement: 'showcase',
        imageUrl: uploaded.mediaUrl,
        ctaLabel: 'Explore Collection',
        active: true,
      });
      await onRefresh();
      onNotify('Poster published directly to your Main Page Gallery!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not publish poster.', 'error');
    } finally {
      setPosterPublishing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Compact Studio Sub-Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSection('hero')}
          className={`inline-flex items-center gap-2 min-h-[44px] px-4 text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
            section === 'hero'
              ? 'bg-sapphire text-white border-sapphire'
              : 'bg-white text-[#555963] border-[#E4E1DA] hover:text-[#14181F]'
          }`}
        >
          <Film className="w-3.5 h-3.5" />
          Main Page Hero
        </button>
        <button
          type="button"
          onClick={() => setSection('library')}
          className={`inline-flex items-center gap-2 min-h-[44px] px-4 text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
            section === 'library'
              ? 'bg-sapphire text-white border-sapphire'
              : 'bg-white text-[#555963] border-[#E4E1DA] hover:text-[#14181F]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Photos, Videos &amp; Offers ({promotions.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('poster')}
          className={`inline-flex items-center gap-2 min-h-[44px] px-4 text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
            section === 'poster'
              ? 'bg-sapphire text-white border-sapphire'
              : 'bg-white text-[#555963] border-[#E4E1DA] hover:text-[#14181F]'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          FB &amp; WA Poster Maker
        </button>
      </div>

      {/* Promotion Channels Bar */}
      <div className="bg-white border border-[#E4E1DA] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#14181F]">Promotion &amp; Ad Channels</p>
          <p className="text-[11px] text-[#555963] mt-0.5 truncate">
            {safeFbPageUrl
              ? `Facebook Page & WhatsApp links are active in your captions and ads.`
              : `Add your Facebook Page & WhatsApp link in Settings to auto-include them in every ad.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {safeFbPageUrl ? (
            <>
              <a
                href={safeFbPageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 text-xs font-semibold bg-sapphire text-white hover:bg-sapphire-hover"
              >
                <Share2 className="w-3.5 h-3.5" />
                Facebook Page
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => handleCopy('fb-page', safeFbPageUrl, 'Facebook Page link')}
                className="inline-flex items-center gap-1 min-h-[38px] px-3 text-xs border border-[#E4E1DA] hover:border-[#14181F] cursor-pointer"
              >
                {copiedKey === 'fb-page' ? <Check className="w-3 h-3 text-sapphire" /> : <Copy className="w-3 h-3" />}
                Copy FB
              </button>
            </>
          ) : null}
          <a
            href={safeWaPromoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 text-xs font-semibold border border-[#14532D]/30 text-[#14532D] bg-[#F2F6F3] hover:bg-[#E7F0E9]"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp Link
            <ExternalLink className="w-3 h-3" />
          </a>
          <button
            type="button"
            onClick={() => handleCopy('wa-link', safeWaPromoUrl, 'WhatsApp link')}
            className="inline-flex items-center gap-1 min-h-[38px] px-3 text-xs border border-[#E4E1DA] hover:border-[#14181F] cursor-pointer"
          >
            {copiedKey === 'wa-link' ? <Check className="w-3 h-3 text-sapphire" /> : <Copy className="w-3 h-3" />}
            Copy WA
          </button>
          {onGoSettings && (
            <button
              type="button"
              onClick={onGoSettings}
              className="inline-flex items-center gap-1 min-h-[38px] px-3 text-xs font-semibold text-sapphire underline underline-offset-4 cursor-pointer"
            >
              {safeFbPageUrl ? 'Edit Links' : 'Add FB / WA Links'}
            </button>
          )}
        </div>
      </div>

      {/* SECTION 1: Main Page Hero Banner (Image or Video) */}
      {section === 'hero' && (
        <form
          onSubmit={handleSaveHero}
          className="bg-white border border-[#E4E1DA] p-5 sm:p-6 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-xl text-[#14181F]">Main Page Hero Banner</h3>
              <p className="text-xs text-[#555963] mt-1">
                Upload a hero photo (JPG/PNG/WEBP) or looping video (MP4/WEBM/MOV, max 25 MB) to display at the top of your storefront.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetHero}
              disabled={heroSaving}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 text-xs border border-[#E4E1DA] text-[#555963] hover:text-[#14181F] cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default
            </button>
          </div>

          {/* Live Hero Preview */}
          <div className="relative h-56 sm:h-72 w-full overflow-hidden bg-[#0E131B] border border-[#E4E1DA]">
            <PromoMediaFrame
              mediaType={heroMediaType}
              imageUrl={heroMediaType === 'image' ? heroMediaUrl : heroPosterUrl}
              videoUrl={heroMediaType === 'video' ? heroMediaUrl : undefined}
              title={heroTitle}
              className="w-full h-full object-cover"
              controls={false}
              autoPlayMuted
              showMuteToggle
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0E131B]/80 via-[#0E131B]/45 to-transparent pointer-events-none" />
            <div className="absolute inset-0 p-5 sm:p-8 flex flex-col justify-center max-w-md pointer-events-none text-white">
              <p className="text-[11px] text-[#E5D3B3] mb-1.5">{heroEyebrow}</p>
              <p className="font-display text-2xl sm:text-3xl leading-tight">{heroTitle}</p>
              <p className="text-xs text-white/80 mt-2 line-clamp-2">{heroSubtitle}</p>
              <span className="inline-block mt-4 w-fit bg-white text-[#14181F] text-[11px] font-semibold px-4 py-1.5">
                {heroCtaLabel || 'Explore Vault'}
              </span>
            </div>
          </div>

          {/* Upload Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 text-xs font-semibold bg-sapphire text-white hover:bg-sapphire-hover cursor-pointer">
              <Upload className="w-4 h-4" />
              {heroUploading ? 'Uploading…' : 'Upload Photo or Video'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                onChange={handleHeroFileUpload}
                className="sr-only"
                disabled={heroUploading}
              />
            </label>
            <label className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 text-xs font-semibold border border-sapphire text-sapphire hover:bg-[#F0F4F8] cursor-pointer">
              <Camera className="w-4 h-4" />
              Camera Photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleHeroFileUpload}
                className="sr-only"
                disabled={heroUploading}
              />
            </label>
            <label className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 text-xs font-semibold border border-[#E4E1DA] text-[#14181F] hover:bg-canvas cursor-pointer">
              <Film className="w-4 h-4" />
              Record Video
              <input
                type="file"
                accept="video/*"
                capture="environment"
                onChange={handleHeroFileUpload}
                className="sr-only"
                disabled={heroUploading}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#14181F] mb-1">Media Type</label>
              <select
                value={heroMediaType}
                onChange={(e) => setHeroMediaType(e.target.value as PromoMediaType)}
                className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
              >
                <option value="image">Image Banner</option>
                <option value="video">Video Banner (Auto-loops muted)</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#14181F] mb-1">
                {heroMediaType === 'video' ? 'Video URL (MP4 / WEBM / YouTube)' : 'Image URL'}
              </label>
              <input
                type="text"
                value={heroMediaUrl}
                onChange={(e) => setHeroMediaUrl(e.target.value)}
                placeholder="https://… or upload above"
                className="w-full min-h-[44px] px-3 text-xs font-mono bg-canvas border border-[#E4E1DA]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#14181F] mb-1">Eyebrow Label</label>
              <input
                type="text"
                value={heroEyebrow}
                onChange={(e) => setHeroEyebrow(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#14181F] mb-1">Button Text</label>
              <input
                type="text"
                value={heroCtaLabel}
                onChange={(e) => setHeroCtaLabel(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#14181F] mb-1">Main Headline</label>
              <input
                type="text"
                value={heroTitle}
                onChange={(e) => setHeroTitle(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#14181F] mb-1">Subtitle</label>
              <textarea
                rows={2}
                value={heroSubtitle}
                onChange={(e) => setHeroSubtitle(e.target.value)}
                className="w-full p-3 text-sm bg-canvas border border-[#E4E1DA]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={heroSaving || heroUploading}
            className="w-full sm:w-auto min-h-[48px] px-7 text-sm font-semibold bg-sapphire text-white hover:bg-sapphire-hover disabled:opacity-50 cursor-pointer"
          >
            {heroSaving ? 'Publishing Hero…' : 'Save Hero to Main Page'}
          </button>
        </form>
      )}

      {/* SECTION 2: Add Images & Videos to Main Page Showcase / Campaigns + Social Sharing */}
      {section === 'library' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreatePromo}
            className="bg-white border border-[#E4E1DA] p-5 sm:p-6 space-y-4"
          >
            <div>
              <h3 className="font-display text-xl text-[#14181F]">
                Add Photo, Video, or Ad Campaign
              </h3>
              <p className="text-xs text-[#555963] mt-1">
                Upload straight from your phone or paste a YouTube / video link. Publish to your main page gallery or campaign offers and share directly to Facebook &amp; WhatsApp.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#555963] mb-1">
                  Media Format
                </label>
                <select
                  value={mediaType}
                  onChange={(e) => setMediaType(e.target.value as PromoMediaType)}
                  className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
                >
                  <option value="video">Video (MP4/WEBM/YouTube)</option>
                  <option value="image">Image / Banner</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#555963] mb-1">
                  Main Page Placement
                </label>
                <select
                  value={placement}
                  onChange={(e) => setPlacement(e.target.value as PromoPlacement)}
                  className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
                >
                  <option value="showcase">Main Page Video &amp; Gallery</option>
                  <option value="campaign">Campaign Offers Section</option>
                  <option value="hero">Hero Feature Fallback</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#555963] mb-1">
                  Category
                </label>
                <select
                  value={targetCategory}
                  onChange={(e) => setTargetCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
                >
                  <option value="Rings">Rings</option>
                  <option value="Necklaces">Necklaces</option>
                  <option value="Earrings">Earrings</option>
                  <option value="Bracelets">Bracelets</option>
                  <option value="Loose Gems">Loose Gems</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#555963] mb-1">
                  Button Label
                </label>
                <input
                  type="text"
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  placeholder="View Collection"
                  className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
                />
              </div>
            </div>

            {/* Mobile-first upload buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 text-xs font-semibold bg-sapphire text-white hover:bg-sapphire-hover cursor-pointer">
                <Upload className="w-4 h-4" />
                {uploadingMedia ? 'Uploading…' : 'Upload Photo / Video'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                  onChange={(e) => handlePromoFileUpload(e, false)}
                  className="sr-only"
                  disabled={uploadingMedia}
                />
              </label>
              <label className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 text-xs font-semibold border border-[#E4E1DA] text-[#14181F] hover:bg-canvas cursor-pointer">
                <Film className="w-4 h-4" />
                Record Video
                <input
                  type="file"
                  accept="video/*"
                  capture="environment"
                  onChange={(e) => handlePromoFileUpload(e, false)}
                  className="sr-only"
                  disabled={uploadingMedia}
                />
              </label>
              <label className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 text-xs font-semibold border border-[#E4E1DA] text-[#14181F] hover:bg-canvas cursor-pointer">
                <Camera className="w-4 h-4" />
                {mediaType === 'video' ? 'Cover / Thumbnail Photo' : 'Snap Photo'}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => handlePromoFileUpload(e, mediaType === 'video')}
                  className="sr-only"
                  disabled={uploadingMedia}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {mediaType === 'video' && (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-[#555963] mb-1">
                    Video URL (uploaded MP4/WEBM/MOV, direct link, or YouTube / Shorts URL)
                  </label>
                  <input
                    type="text"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="https://youtube.com/shorts/… or upload above"
                    className="w-full min-h-[44px] px-3 text-xs font-mono bg-canvas border border-[#E4E1DA]"
                  />
                </div>
              )}
              <div className={mediaType === 'video' ? 'sm:col-span-2' : 'sm:col-span-2'}>
                <label className="block text-[11px] font-medium text-[#555963] mb-1">
                  {mediaType === 'video'
                    ? 'Video Cover / Share Preview Image (optional)'
                    : 'Image URL (for Main Page & Facebook/WhatsApp preview)'}
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="/src/assets/images/… or upload above"
                    className="flex-1 min-h-[44px] px-3 text-xs font-mono bg-canvas border border-[#E4E1DA]"
                  />
                  {products.length > 0 && (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) setImageUrl(e.target.value);
                      }}
                      className="min-h-[44px] px-3 text-xs bg-canvas border border-[#E4E1DA]"
                    >
                      <option value="">Use product photo…</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.imageUrl}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>

            {(imageUrl || videoUrl) && (
              <div className="aspect-[16/9] max-w-md bg-[#0E131B] border border-[#E4E1DA] overflow-hidden">
                <PromoMediaFrame
                  mediaType={mediaType}
                  imageUrl={imageUrl}
                  videoUrl={videoUrl}
                  title={title || 'Preview'}
                  controls
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                required
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Title (e.g. Royal Sapphire Reel)"
                className="sm:col-span-2 min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
              />
              <input
                type="text"
                value={discountCode}
                onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
                placeholder="Promo Code (optional)"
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
            </div>

            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Short description shown on the main page & share link preview"
              className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
            />

            <div className="border-t border-[#EFECE6] pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#14181F]">
                  Facebook &amp; WhatsApp Ad Captions (optional)
                </p>
                <button
                  type="button"
                  onClick={handleGenerateCaptions}
                  className="text-xs font-semibold text-sapphire hover:underline min-h-[36px] cursor-pointer"
                >
                  Auto-fill Captions
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <textarea
                  rows={3}
                  value={whatsappCaption}
                  onChange={(e) => setWhatsappCaption(e.target.value)}
                  placeholder="WhatsApp broadcast / status message…"
                  className="w-full p-3 text-xs bg-canvas border border-[#E4E1DA]"
                />
                <textarea
                  rows={3}
                  value={facebookCaption}
                  onChange={(e) => setFacebookCaption(e.target.value)}
                  placeholder="Facebook post caption & hashtags…"
                  className="w-full p-3 text-xs bg-canvas border border-[#E4E1DA]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingPromo || uploadingMedia}
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[48px] px-7 text-sm font-semibold bg-sapphire text-white hover:bg-sapphire-hover disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {savingPromo ? 'Publishing…' : 'Publish to Main Page'}
            </button>
          </form>

          {/* Existing Media & Campaign Library */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {promotions.length === 0 ? (
              <div className="md:col-span-2 bg-white border border-[#E4E1DA] py-12 text-center text-sm text-[#555963]">
                No photos, videos, or campaigns published yet.
              </div>
            ) : (
              promotions.map((promo) => {
                const url = `${window.location.origin}/promo/${promo.slug}`;
                const captions = buildSocialCaptions({
                  storeName: settings.storeName,
                  title: promo.title,
                  subtitle: promo.subtitle,
                  discountCode: promo.discountCode,
                  discountPercent: promo.discountPercent,
                  targetCategory: promo.targetCategory,
                  shareUrl: url,
                  whatsappLink: settings.whatsappLink,
                  facebookPageUrl: settings.facebookPageUrl,
                });
                const waText = promo.whatsappCaption || captions.whatsapp;
                const fbText = promo.facebookCaption || captions.facebook;
                const downloadableUrl =
                  promo.mediaType === 'video' ? promo.videoUrl : promo.imageUrl;

                return (
                  <article
                    key={promo.id}
                    className="bg-white border border-[#E4E1DA] flex flex-col overflow-hidden"
                  >
                    <div className="relative aspect-[16/9] bg-[#0E131B] overflow-hidden">
                      <PromoMediaFrame
                        mediaType={promo.mediaType}
                        imageUrl={promo.imageUrl}
                        videoUrl={promo.videoUrl}
                        title={promo.title}
                        controls
                      />
                      <span className="pointer-events-none absolute top-2.5 left-2.5 bg-black/70 text-white text-[10px] font-semibold px-2 py-0.5">
                        {PLACEMENT_LABELS[promo.placement || 'campaign']}
                        {promo.mediaType === 'video' ? ' · Video' : ' · Photo'}
                      </span>
                    </div>

                    <div className="p-4 flex-1 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-sm text-[#14181F]">{promo.title}</p>
                          <p className="text-xs text-[#555963] mt-0.5 line-clamp-2">
                            {promo.subtitle}
                          </p>
                          {(promo.discountCode || promo.discountPercent > 0) && (
                            <p className="text-[11px] font-mono text-sapphire mt-1">
                              {promo.discountCode ? `${promo.discountCode} · ` : ''}
                              {promo.discountPercent}% off
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(promo)}
                          className={`inline-flex items-center gap-1 min-h-[34px] px-2.5 text-[11px] font-medium border cursor-pointer shrink-0 ${
                            promo.active
                              ? 'border-[#14532D]/30 text-[#14532D] bg-[#F2F6F3]'
                              : 'border-[#E4E1DA] text-[#555963] bg-canvas'
                          }`}
                        >
                          {promo.active ? (
                            <>
                              <Eye className="w-3 h-3" /> Live
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3" /> Hidden
                            </>
                          )}
                        </button>
                      </div>

                      <div className="mt-auto pt-3 border-t border-[#EFECE6] flex flex-wrap items-center gap-2 text-xs">
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(waText)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 min-h-[38px] px-2.5 bg-sapphire text-white"
                        >
                          <MessageCircle className="w-3 h-3" /> WA
                        </a>
                        <a
                          href={buildFacebookShareUrl(url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 min-h-[38px] px-2.5 border border-[#E4E1DA]"
                        >
                          <Share2 className="w-3 h-3" /> FB
                        </a>
                        {safeFbPageUrl && (
                          <a
                            href={safeFbPageUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 min-h-[38px] px-2.5 border border-[#E4E1DA]"
                          >
                            <ExternalLink className="w-3 h-3" /> Page
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopy(`fb-${promo.id}`, fbText, 'Facebook caption')}
                          className="inline-flex items-center gap-1 min-h-[38px] px-2.5 border border-[#E4E1DA] cursor-pointer"
                        >
                          {copiedKey === `fb-${promo.id}` ? (
                            <Check className="w-3 h-3 text-sapphire" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          FB Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(`lnk-${promo.id}`, url, 'Share link')}
                          className="inline-flex items-center gap-1 min-h-[38px] px-2.5 border border-[#E4E1DA] cursor-pointer"
                        >
                          <Copy className="w-3 h-3" /> Link
                        </button>
                        {downloadableUrl &&
                          (downloadableUrl.startsWith('/api/media/') ||
                            downloadableUrl.startsWith('/src/assets/')) && (
                            <a
                              href={downloadableUrl}
                              download
                              className="inline-flex items-center gap-1 min-h-[38px] px-2.5 border border-[#E4E1DA]"
                            >
                              <Download className="w-3 h-3" /> Save
                            </a>
                          )}
                        <button
                          type="button"
                          onClick={() => handleDeletePromo(promo.id)}
                          aria-label="Delete item"
                          className="ml-auto min-w-[38px] min-h-[38px] flex items-center justify-center text-[#555963] hover:text-[#991B1B] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: Instant Facebook & WhatsApp Poster Maker (Zero API Cost) */}
      {section === 'poster' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 bg-white border border-[#E4E1DA] p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="font-display text-xl text-[#14181F]">
                FB &amp; WhatsApp Poster Maker
              </h3>
              <p className="text-xs text-[#555963] mt-1">
                Create crisp, branded ad graphics from any gem photo and download PNGs ready for Facebook posts or WhatsApp Status — or publish straight to your main page.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#555963] mb-1">
                  Ad Format
                </label>
                <select
                  value={posterFormat}
                  onChange={(e) => setPosterFormat(e.target.value as PosterFormat)}
                  className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
                >
                  {(Object.keys(FORMAT_DIMENSIONS) as PosterFormat[]).map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {FORMAT_DIMENSIONS[fmt].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#555963] mb-1">
                  Visual Theme
                </label>
                <select
                  value={posterTheme}
                  onChange={(e) => setPosterTheme(e.target.value as PosterTheme)}
                  className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
                >
                  <option value="sapphire">Ceylon Sapphire Night</option>
                  <option value="obsidian">Obsidian &amp; Gold</option>
                  <option value="ivory">Ivory Editorial</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#555963] mb-1">
                  Pick Piece Photo
                </label>
                <select
                  value={posterImageUrl}
                  onChange={(e) => {
                    const url = e.target.value;
                    setPosterImageUrl(url);
                    const matched = products.find((p) => p.imageUrl === url);
                    if (matched) {
                      setPosterHeadline(matched.name);
                      setPosterSubtext(formatLkr(matched.salePriceLkr));
                    }
                  }}
                  className="w-full min-h-[44px] px-3 text-xs bg-canvas border border-[#E4E1DA]"
                >
                  <option value={HERO_BANNER_IMAGE}>Hero Sapphire Banner</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.imageUrl}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <label className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-3 text-xs font-semibold border border-sapphire text-sapphire hover:bg-[#F0F4F8] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Use Own Photo
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePosterLocalImage}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#555963] mb-1">
                Offer Badge
              </label>
              <input
                type="text"
                value={posterBadge}
                onChange={(e) => setPosterBadge(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#555963] mb-1">
                Headline
              </label>
              <input
                type="text"
                value={posterHeadline}
                onChange={(e) => setPosterHeadline(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#555963] mb-1">
                  Price / Offer Line
                </label>
                <input
                  type="text"
                  value={posterSubtext}
                  onChange={(e) => setPosterSubtext(e.target.value)}
                  className="w-full min-h-[44px] px-3 text-sm font-mono bg-canvas border border-[#E4E1DA]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#555963] mb-1">
                  Contact Line
                </label>
                <input
                  type="text"
                  value={posterContact}
                  onChange={(e) => setPosterContact(e.target.value)}
                  className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
                />
                {(safeFbPageUrl || settings.whatsappLink) && (
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setPosterContact(`WhatsApp: +${settings.whatsappNumber.replace(/\D/g, '')}`)
                      }
                      className="text-[10px] px-2 py-1 border border-[#E4E1DA] bg-white hover:border-sapphire cursor-pointer"
                    >
                      Use WA #
                    </button>
                    {settings.whatsappLink && isSafeExternalUrl(settings.whatsappLink) && (
                      <button
                        type="button"
                        onClick={() =>
                          setPosterContact(settings.whatsappLink!.replace(/^https?:\/\//i, ''))
                        }
                        className="text-[10px] px-2 py-1 border border-[#E4E1DA] bg-white hover:border-sapphire cursor-pointer"
                      >
                        Use WA Link
                      </button>
                    )}
                    {safeFbPageUrl && (
                      <button
                        type="button"
                        onClick={() => setPosterContact(safeFbPageUrl.replace(/^https?:\/\/(www\.)?/i, ''))}
                        className="text-[10px] px-2 py-1 border border-[#E4E1DA] bg-white hover:border-sapphire cursor-pointer"
                      >
                        Use FB Page
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={handleDownloadPoster}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-5 text-xs font-semibold bg-sapphire text-white hover:bg-sapphire-hover cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download PNG
              </button>
              <button
                type="button"
                disabled={posterPublishing}
                onClick={handlePublishPosterToMainPage}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-5 text-xs font-semibold border border-sapphire text-sapphire hover:bg-[#F0F4F8] disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {posterPublishing ? 'Publishing…' : 'Publish to Main Page'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 bg-white border border-[#E4E1DA] p-4 sm:p-5 flex flex-col items-center">
            <p className="text-xs font-medium text-[#555963] mb-3">
              Live Preview · {FORMAT_DIMENSIONS[posterFormat].label}
            </p>
            <canvas
              ref={canvasRef}
              className="max-w-full max-h-[540px] w-auto h-auto border border-[#E4E1DA] bg-[#14181F]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
