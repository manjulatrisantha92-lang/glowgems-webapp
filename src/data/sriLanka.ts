import { Product, Promotion, StoreSettings } from '../types/store';

export const HERO_BANNER_IMAGE = '/src/assets/images/hero_ceylon_sapphire_1798664687507.jpg';

export const SRI_LANKA_DISTRICTS: Array<{ name: string; defaultFeeLkr: number; eta: string }> = [
  { name: 'Colombo', defaultFeeLkr: 750, eta: '1–2 working days (Insured)' },
  { name: 'Gampaha', defaultFeeLkr: 850, eta: '1–2 working days (Insured)' },
  { name: 'Kalutara', defaultFeeLkr: 950, eta: '2–3 working days (Insured)' },
  { name: 'Kandy', defaultFeeLkr: 1100, eta: '2–3 working days (Insured)' },
  { name: 'Galle', defaultFeeLkr: 1100, eta: '2–3 working days (Insured)' },
  { name: 'Matara', defaultFeeLkr: 1150, eta: '2–3 working days (Insured)' },
  { name: 'Kurunegala', defaultFeeLkr: 1100, eta: '2–3 working days (Insured)' },
  { name: 'Negombo', defaultFeeLkr: 850, eta: '1–2 working days (Insured)' },
  { name: 'Ratnapura', defaultFeeLkr: 1000, eta: '2–3 working days (Insured)' },
  { name: 'Kegalle', defaultFeeLkr: 1100, eta: '2–4 working days (Insured)' },
  { name: 'Matale', defaultFeeLkr: 1200, eta: '2–4 working days (Insured)' },
  { name: 'Nuwara Eliya', defaultFeeLkr: 1300, eta: '3–4 working days (Insured)' },
  { name: 'Badulla', defaultFeeLkr: 1300, eta: '3–4 working days (Insured)' },
  { name: 'Hambantota', defaultFeeLkr: 1250, eta: '3–4 working days (Insured)' },
  { name: 'Puttalam', defaultFeeLkr: 1200, eta: '2–4 working days (Insured)' },
  { name: 'Anuradhapura', defaultFeeLkr: 1300, eta: '3–4 working days (Insured)' },
  { name: 'Polonnaruwa', defaultFeeLkr: 1300, eta: '3–4 working days (Insured)' },
  { name: 'Monaragala', defaultFeeLkr: 1400, eta: '3–5 working days (Insured)' },
  { name: 'Ampara', defaultFeeLkr: 1400, eta: '3–5 working days (Insured)' },
  { name: 'Batticaloa', defaultFeeLkr: 1400, eta: '3–5 working days (Insured)' },
  { name: 'Trincomalee', defaultFeeLkr: 1400, eta: '3–5 working days (Insured)' },
  { name: 'Jaffna', defaultFeeLkr: 1500, eta: '3–5 working days (Insured)' },
  { name: 'Vavuniya', defaultFeeLkr: 1400, eta: '3–5 working days (Insured)' },
  { name: 'Kilinochchi', defaultFeeLkr: 1500, eta: '4–5 working days (Insured)' },
  { name: 'Mannar', defaultFeeLkr: 1500, eta: '4–5 working days (Insured)' },
  { name: 'Mullaitivu', defaultFeeLkr: 1600, eta: '4–6 working days (Insured)' },
];

export const DEFAULT_DISTRICT_FEES: Record<string, number> = SRI_LANKA_DISTRICTS.reduce(
  (acc, item) => {
    acc[item.name] = item.defaultFeeLkr;
    return acc;
  },
  {} as Record<string, number>
);

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'My Online Store',
  tagline: 'Certified Ceylon sapphires, natural loose gemstones, and fine gold jewelry sourced ethically in Sri Lanka.',
  whatsappNumber: '94770000000',
  whatsappLink: '',
  facebookPageUrl: '',
  supportEmail: 'orders@myonlinestore.lk',
  bankName: 'Commercial Bank of Ceylon PLC',
  bankBranch: 'Colombo 07 — Cinnamon Gardens',
  accountName: 'My Online Store (Pvt) Ltd',
  accountNumber: '8012345678',
  bankInstructions:
    'Include your Order Number in the transfer remarks and upload a clear JPG, PNG, or PDF bank slip. Pieces are reserved once verification begins.',
  announcementText: 'Complimentary insured island-wide delivery on orders above LKR 150,000',
  freeDeliveryThresholdLkr: 150000,
  inactivityMinutes: 15,
  districtFees: DEFAULT_DISTRICT_FEES,
  logoUrl: '',
  storyEnabled: true,
  storyEyebrow: 'Our Heritage · Ratnapura & Colombo',
  storyTitle: 'Crafted from Ceylon soil to heirloom fine jewelry.',
  storyBody:
    'Every gemstone in our collection is sourced directly through trusted family mines across Ratnapura and Balangoda, ensuring natural beauty, ethical origin, and full laboratory certification.\n\nOur master goldsmiths hand-finish each setting in solid 18K and hallmarked 22K gold — combining timeless Sri Lankan craftsmanship with transparent LKR pricing and insured island-wide delivery.',
  storyImageUrl: '/src/assets/images/prod_padparadscha_pendant_1798664685807.jpg',
  themePreset: 'sapphire',
  themePrimaryColor: '#1E3A5F',
  themeAccentColor: '#8C6A2E',
  themeCanvasColor: '#FAF9F7',
};

export interface CompanyThemePreset {
  id: string;
  name: string;
  primary: string;
  accent: string;
  canvas: string;
}

export const COMPANY_THEME_PRESETS: CompanyThemePreset[] = [
  { id: 'sapphire', name: 'Ceylon Sapphire', primary: '#1E3A5F', accent: '#8C6A2E', canvas: '#FAF9F7' },
  { id: 'ruby', name: 'Pigeon Blood Ruby', primary: '#6E1D2A', accent: '#A17A38', canvas: '#FAF8F6' },
  { id: 'emerald', name: 'Colombo Emerald', primary: '#17473A', accent: '#9B7A3B', canvas: '#F7FAF8' },
  { id: 'obsidian', name: 'Obsidian & Gold', primary: '#14181F', accent: '#9C7732', canvas: '#F8F7F4' },
  { id: 'padparadscha', name: 'Padparadscha Rose', primary: '#7B3F4A', accent: '#9B6B3B', canvas: '#FCF8F6' },
];

export const INITIAL_PRODUCTS_SEED: Omit<Product, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'royal-blue-ceylon-sapphire-ring',
    slug: 'royal-blue-ceylon-sapphire-ring',
    name: 'Royal Blue Ceylon Sapphire Solitaire Ring',
    category: 'Rings',
    description:
      'A velvety cushion-cut natural Ceylon blue sapphire hand-selected in Ratnapura and set in solid 18K gold with natural diamond accent shoulders. Accompanied by an independent gemological certificate.',
    priceLkr: 535000,
    discountPercent: 9,
    salePriceLkr: 485000,
    imageUrl: '/src/assets/images/prod_sapphire_ring_1798664686002.jpg',
    sizes: ['US 5', 'US 6', 'US 7', 'US 8', 'US 9'],
    colors: ['18K Yellow Gold|#D4AF37', '18K White Gold|#D5D9DF', 'Platinum|#C7CBD1'],
    stockQty: 2,
    active: true,
    featured: true,
    campaignTag: 'Certified Piece',
    gemstone: 'Natural Blue Sapphire',
    caratWeight: '2.45 ct',
    metal: '18K Yellow Gold',
    clarity: 'Eye Clean · Unheated',
    origin: 'Ratnapura, Sri Lanka',
    certification: 'NGJA Colombo Certified',
  },
  {
    id: 'padparadscha-sapphire-pendant',
    slug: 'padparadscha-sapphire-pendant',
    name: 'Padparadscha Sapphire Pendant Necklace',
    category: 'Necklaces',
    description:
      'Rare lotus-blossom sunset peach-pink Ceylon Padparadscha sapphire suspended beneath a single brilliant diamond bail on a delicate 18K rose gold cable chain.',
    priceLkr: 390000,
    discountPercent: 0,
    salePriceLkr: 390000,
    imageUrl: '/src/assets/images/prod_padparadscha_pendant_1798664685807.jpg',
    sizes: ['16 in Chain', '18 in Chain', '20 in Chain'],
    colors: ['18K Rose Gold|#C99789', '18K Yellow Gold|#D4AF37'],
    stockQty: 1,
    active: true,
    featured: true,
    campaignTag: 'One of a Kind',
    gemstone: 'Ceylon Padparadscha Sapphire',
    caratWeight: '1.62 ct',
    metal: '18K Rose Gold',
    clarity: 'VVS · Natural Color',
    origin: 'Balangoda, Sri Lanka',
    certification: 'GIA Report Included',
  },
  {
    id: 'kandyan-gold-filigree-earrings',
    slug: 'kandyan-gold-filigree-earrings',
    name: '22K Gold Filigree & Pearl Drop Earrings',
    category: 'Earrings',
    description:
      'Heirloom-inspired Sri Lankan filigree scrollwork crafted by master goldsmiths in hallmarked 22K gold and finished with luminous natural freshwater drop pearls.',
    priceLkr: 185000,
    discountPercent: 9,
    salePriceLkr: 168000,
    imageUrl: '/src/assets/images/prod_gold_earrings_1798664688193.jpg',
    sizes: ['Standard Drop (42 mm)'],
    colors: ['22K Yellow Gold|#D4AF37'],
    stockQty: 4,
    active: true,
    featured: true,
    campaignTag: 'Bridal Edit',
    gemstone: 'Natural Pearl Drops',
    caratWeight: '8.6 g Gold',
    metal: '22K Hallmarked Gold',
    clarity: 'High Luster AAA',
    origin: 'Colombo, Sri Lanka',
    certification: '22K Assay Hallmarked',
  },
  {
    id: 'ceylon-loose-sapphire-trio',
    slug: 'ceylon-loose-sapphire-trio',
    name: 'Unheated Ceylon Loose Sapphire Collector Trio',
    category: 'Loose Gems',
    description:
      'A matched collector parcel of three precision-faceted unmounted Ceylon sapphires — cornflower blue, sunlit yellow, and ocean teal — ideal for bespoke rings or investment holding.',
    priceLkr: 245000,
    discountPercent: 0,
    salePriceLkr: 245000,
    imageUrl: '/src/assets/images/prod_loose_emerald_1798664686949.jpg',
    sizes: ['Full Trio (4.10 ct)', 'Single Stone Inquiry'],
    colors: ['Cornflower Blue|#3C63B8', 'Golden Yellow|#E0B43E', 'Teal Green|#247A68'],
    stockQty: 3,
    active: true,
    featured: true,
    campaignTag: 'Collector Parcel',
    gemstone: 'Natural Corundum Sapphires',
    caratWeight: '4.10 ct total',
    metal: 'Unmounted Loose Stones',
    clarity: 'Eye Clean · Unheated',
    origin: 'Ratnapura, Sri Lanka',
    certification: 'EGL Lab Report',
  },
  {
    id: 'ceylon-ruby-diamond-bangle',
    slug: 'ceylon-ruby-diamond-bangle',
    name: 'Ceylon Ruby & Diamond Hinged Bangle',
    category: 'Bracelets',
    description:
      'Channel-set vivid crimson Ceylon rubies alternating seamlessly with micro white diamonds along a sleek hinged 18K yellow gold bangle with concealed safety clasp.',
    priceLkr: 575000,
    discountPercent: 9,
    salePriceLkr: 525000,
    imageUrl: '/src/assets/images/prod_ruby_bangle_1798664687177.jpg',
    sizes: ['2.2 in (Small)', '2.4 in (Medium)', '2.6 in (Large)'],
    colors: ['18K Yellow Gold|#D4AF37', '18K Rose Gold|#C99789'],
    stockQty: 2,
    active: true,
    featured: true,
    campaignTag: 'Signature Vault',
    gemstone: 'Natural Ruby & Diamonds',
    caratWeight: '3.20 ct total',
    metal: '18K Yellow Gold',
    clarity: 'VS1 Diamonds · Vivid Red',
    origin: 'Sri Lanka',
    certification: 'NGJA Colombo Certified',
  },
];

export const INITIAL_PROMOTIONS_SEED: Omit<Promotion, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'sapphire-vault-edit',
    slug: 'sapphire-vault-edit',
    title: 'Certified Sapphire Vault',
    subtitle: 'Private release of unheated Ratnapura blue & Padparadscha sapphires. Apply code CEYLON5 for 5% off.',
    discountCode: 'CEYLON5',
    discountPercent: 5,
    targetCategory: 'Rings',
    imageUrl: HERO_BANNER_IMAGE,
    active: true,
  },
  {
    id: 'bridal-gold-collection',
    slug: 'bridal-gold-collection',
    title: 'Bridal & Heirloom Gold',
    subtitle: 'Hallmarked 22K Sri Lankan filigree earrings and ruby bangles with insured delivery. Code GOLD3.',
    discountCode: 'GOLD3',
    discountPercent: 3,
    targetCategory: 'Earrings',
    imageUrl: '/src/assets/images/prod_gold_earrings_1798664688193.jpg',
    active: true,
  },
];

export const ADMIN_EMAIL = 'manjulatrisantha92@gmail.com';
