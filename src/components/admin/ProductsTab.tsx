import { ChangeEvent, FormEvent, useState } from 'react';
import { Camera, Copy, Edit2, Plus, Trash2, Upload, X } from 'lucide-react';
import { Product, ProductCategory } from '../../types/store';
import { calcDiscountedPrice, fileToBase64, formatLkr } from '../../lib/format';
import { auth } from '../../lib/firebase';
import {
  deleteProductAdmin,
  hideZeroStockProductsAdmin,
  saveProductAdmin,
  toggleProductActiveAdmin,
} from '../../services/storeService';
import { SafeImage } from '../SafeImage';

interface ProductsTabProps {
  products: Product[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const CATEGORIES: ProductCategory[] = ['Rings', 'Necklaces', 'Earrings', 'Bracelets', 'Loose Gems'];

const DEFAULT_FORM = {
  id: '' as string,
  name: '',
  category: 'Rings' as ProductCategory,
  description: '',
  priceLkr: 285000,
  discountPercent: 0,
  imageUrl: '/src/assets/images/prod_sapphire_ring_1798664686002.jpg',
  sizesText: 'US 6, US 7, US 8',
  colorsText: '18K Yellow Gold|#D4AF37, 18K White Gold|#D5D9DF',
  stockQty: 1,
  active: true,
  featured: true,
  campaignTag: '',
  gemstone: '',
  caratWeight: '',
  metal: '',
  clarity: '',
  origin: 'Ratnapura, Sri Lanka',
  certification: '',
};

export function ProductsTab({ products, onRefresh, onNotify }: ProductsTabProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [cleaningZero, setCleaningZero] = useState(false);
  const [error, setError] = useState('');

  const staleZeroStockCount = products.filter(
    (p) => p.active && Number(p.stockQty ?? 0) <= 0
  ).length;

  const filtered = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      (p.gemstone || '').toLowerCase().includes(q) ||
      (p.certification || '').toLowerCase().includes(q)
    );
  });

  const openNew = () => {
    setForm(DEFAULT_FORM);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setForm({
      id: p.id,
      name: p.name,
      category: p.category,
      description: p.description,
      priceLkr: p.priceLkr,
      discountPercent: p.discountPercent,
      imageUrl: p.imageUrl,
      sizesText: p.sizes.join(', '),
      colorsText: p.colors.join(', '),
      stockQty: p.stockQty,
      active: p.active,
      featured: p.featured,
      campaignTag: p.campaignTag || '',
      gemstone: p.gemstone || '',
      caratWeight: p.caratWeight || '',
      metal: p.metal || '',
      clarity: p.clarity || '',
      origin: p.origin || '',
      certification: p.certification || '',
    });
    setError('');
    setModalOpen(true);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Upload a JPG, PNG, or WEBP photo.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Photo must be 5 MB or smaller.');
      return;
    }
    setUploadingImg(true);
    setError('');
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Admin session missing.');
      const dataBase64 = await fileToBase64(file);
      const res = await fetch('/api/uploads/product-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dataBase64 }),
      });
      const data = (await res.json().catch(() => ({}))) as { imageUrl?: string; error?: string };
      if (!res.ok || !data.imageUrl) {
        setError(data.error || 'Image upload failed.');
        return;
      }
      setForm((prev) => ({ ...prev, imageUrl: data.imageUrl! }));
      onNotify('Piece photo uploaded.');
    } catch {
      setError('Failed to upload photo.');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.name.trim().length < 2) {
      setError('Item name is required.');
      return;
    }
    if (form.description.trim().length < 5) {
      setError('Provide a short description.');
      return;
    }
    const sizes = form.sizesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);
    const colors = form.colorsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);

    if (sizes.length === 0 || colors.length === 0) {
      setError('Enter at least one size/length and one metal/hue option.');
      return;
    }

    setSaving(true);
    try {
      await saveProductAdmin({
        id: form.id || undefined,
        name: form.name,
        category: form.category,
        description: form.description,
        priceLkr: Number(form.priceLkr),
        discountPercent: Number(form.discountPercent),
        imageUrl: form.imageUrl,
        sizes,
        colors,
        stockQty: Number(form.stockQty),
        active: form.active,
        featured: form.featured,
        campaignTag: form.campaignTag,
        gemstone: form.gemstone,
        caratWeight: form.caratWeight,
        metal: form.metal,
        clarity: form.clarity,
        origin: form.origin,
        certification: form.certification,
      });
      await onRefresh();
      setModalOpen(false);
      if (Number(form.stockQty) <= 0) {
        onNotify('Saved with 0 stock — automatically hidden from customers.');
      } else {
        onNotify(form.id ? 'Piece updated.' : 'Piece added to vault.');
      }
    } catch (err) {
      console.error(err);
      setError('Could not save piece. Verify fields and admin sign-in.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (p: Product) => {
    if (!p.active && p.stockQty <= 0) {
      onNotify('Increase stock above 0 before publishing this piece.', 'error');
      return;
    }
    try {
      await toggleProductActiveAdmin(p.id, !p.active);
      await onRefresh();
      onNotify(p.active ? 'Piece hidden from storefront.' : 'Piece published to storefront.');
    } catch {
      onNotify('Failed to update visibility.', 'error');
    }
  };

  const handleDelete = async (p: Product) => {
    try {
      await deleteProductAdmin(p.id);
      await onRefresh();
      onNotify('Piece removed.');
    } catch {
      onNotify('Failed to remove piece.', 'error');
    }
  };

  const copyShareUrl = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/product/${slug}`);
      onNotify('Shareable piece link copied.');
    } catch {
      onNotify('Copy failed.', 'error');
    }
  };

  const handleHideZeroStock = async () => {
    setCleaningZero(true);
    try {
      const count = await hideZeroStockProductsAdmin(products);
      await onRefresh();
      onNotify(`Hidden ${count} out-of-stock item${count === 1 ? '' : 's'} from customers.`);
    } catch {
      onNotify('Could not hide out-of-stock items.', 'error');
    } finally {
      setCleaningZero(false);
    }
  };

  const previewSalePrice = calcDiscountedPrice(Number(form.priceLkr), Number(form.discountPercent));

  return (
    <div className="space-y-5">
      {staleZeroStockCount > 0 && (
        <div className="bg-[#FEF2F2] border border-[#991B1B]/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#991B1B]">
            <strong>{staleZeroStockCount}</strong> item{staleZeroStockCount === 1 ? '' : 's'} have{' '}
            <strong>0 stock</strong> but are still marked active. Hide them now so database status matches the storefront.
          </p>
          <button
            type="button"
            disabled={cleaningZero}
            onClick={handleHideZeroStock}
            className="min-h-[40px] px-4 text-xs font-semibold bg-[#991B1B] text-white hover:bg-[#7F1D1D] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {cleaningZero ? 'Hiding…' : 'Hide 0-stock items'}
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search gemstone, ring, cert…"
          className="w-full sm:w-72 min-h-[44px] px-3.5 text-sm bg-white border border-[#E4E1DA] focus:outline-none focus:border-sapphire"
        />
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 text-xs font-semibold bg-sapphire text-white hover:bg-sapphire-hover transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Add Piece / Gem
        </button>
      </div>

      {/* Mobile Card List (< md) */}
      <div className="md:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E4E1DA] p-8 text-center text-sm text-[#555963]">
            No pieces found. Tap “Add Piece / Gem” or load the starter vault from Overview.
          </div>
        ) : (
          filtered.map((p) => (
            <div key={p.id} className="bg-white border border-[#E4E1DA] p-4 space-y-3">
              <div className="flex gap-3">
                <div className="w-16 h-16 bg-[#EFECE6] shrink-0 overflow-hidden">
                  <SafeImage src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-[#14181F] leading-snug line-clamp-2">
                    {p.name}
                  </p>
                  <p className="text-xs text-[#555963] mt-0.5">
                    {p.category}
                    {p.caratWeight ? ` · ${p.caratWeight}` : ''}
                  </p>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="font-mono text-sm font-medium text-[#14181F] tabular-nums">
                      {formatLkr(p.salePriceLkr)}
                    </span>
                    <span className={`text-xs font-mono ${p.stockQty <= 1 ? 'text-[#991B1B] font-semibold' : 'text-[#555963]'}`}>
                      Qty: {p.stockQty}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-[#EFECE6] text-xs">
                <button
                  type="button"
                  onClick={() => handleToggle(p)}
                  className={`min-h-[40px] px-2 font-semibold cursor-pointer ${
                    p.stockQty <= 0
                      ? 'text-[#991B1B]'
                      : p.active
                      ? 'text-[#14532D]'
                      : 'text-[#555963]'
                  }`}
                >
                  {p.stockQty <= 0 ? 'Out of stock · Hidden' : p.active ? 'Active' : 'Hidden'}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => copyShareUrl(p.slug)}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#555963] cursor-pointer"
                    aria-label="Copy link"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center text-sapphire cursor-pointer"
                    aria-label="Edit piece"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(p)}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#991B1B] cursor-pointer"
                    aria-label="Delete piece"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table (>= md) */}
      <div className="hidden md:block bg-white border border-[#E4E1DA] overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[780px]">
          <thead className="border-b border-[#E4E1DA] bg-canvas text-xs font-medium text-[#555963]">
            <tr>
              <th className="py-3 px-4">Piece</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Weight / Cert</th>
              <th className="py-3 px-4 text-right">Price</th>
              <th className="py-3 px-4 text-right">Qty</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE6]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-sm text-[#555963]">
                  No pieces found. Click “Add Piece / Gem” or load the starter vault from Overview.
                </td>
              </tr>
            ) : (
              filtered.map((p) => (
                <tr key={p.id} className="hover:bg-canvas">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 bg-[#EFECE6] shrink-0 overflow-hidden">
                        <SafeImage src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-[#14181F] truncate max-w-[230px]">{p.name}</p>
                        <p className="text-xs text-[#555963] truncate max-w-[230px]">
                          {p.gemstone || p.metal || 'Fine Jewelry'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#555963]">{p.category}</td>
                  <td className="py-3 px-4 text-xs text-[#555963]">
                    <span className="font-mono text-[#14181F]">{p.caratWeight || '—'}</span>
                    {p.certification && <span className="block text-[11px]">{p.certification}</span>}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#14181F]">
                    {formatLkr(p.salePriceLkr)}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono tabular-nums ${
                      p.stockQty <= 1 ? 'text-[#991B1B] font-semibold' : 'text-[#14181F]'
                    }`}
                  >
                    {p.stockQty}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleToggle(p)}
                      className={`text-xs font-semibold cursor-pointer hover:underline ${
                        p.stockQty <= 0
                          ? 'text-[#991B1B]'
                          : p.active
                          ? 'text-[#14532D]'
                          : 'text-[#555963]'
                      }`}
                    >
                      {p.stockQty <= 0 ? 'Out of stock · Hidden' : p.active ? 'Active' : 'Hidden'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyShareUrl(p.slug)}
                        title="Copy share link"
                        className="p-1.5 text-[#555963] hover:text-[#14181F] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        title="Edit piece"
                        className="p-1.5 text-[#555963] hover:text-sapphire cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        title="Delete piece"
                        className="p-1.5 text-[#555963] hover:text-[#991B1B] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Sheet (Full-screen friendly on mobile!) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-2xl max-h-[94vh] rounded-t-2xl sm:rounded-none overflow-y-auto p-5 sm:p-8 space-y-5 shadow-2xl pb-safe"
          >
            <div className="flex items-center justify-between border-b border-[#E4E1DA] pb-3.5">
              <h2 className="font-display text-2xl text-[#14181F]">
                {form.id ? 'Edit Piece' : 'New Gem / Jewelry Piece'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#555963] hover:text-[#14181F] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#14181F] mb-1">Title *</label>
                <input
                  required
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Royal Blue Ceylon Sapphire Ring"
                  className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#14181F] mb-1">Category *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as ProductCategory })}
                  className="w-full min-h-[44px] px-3 text-sm bg-canvas border border-[#E4E1DA]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#14181F] mb-1">Stock Quantity *</label>
                <input
                  required
                  type="number"
                  min={0}
                  value={form.stockQty}
                  onChange={(e) => {
                    const nextQty = Math.max(0, Number(e.target.value));
                    setForm({
                      ...form,
                      stockQty: nextQty,
                      active: nextQty === 0 ? false : form.active,
                    });
                  }}
                  className="w-full min-h-[44px] px-3 text-sm font-mono bg-canvas border border-[#E4E1DA]"
                />
                <p className="text-[11px] text-[#555963] mt-1">
                  Automatically stops displaying when stock reaches 0.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#14181F] mb-1">Regular Price (LKR) *</label>
                <input
                  required
                  type="number"
                  min={1}
                  value={form.priceLkr}
                  onChange={(e) => setForm({ ...form, priceLkr: Number(e.target.value) })}
                  className="w-full min-h-[44px] px-3 text-sm font-mono bg-canvas border border-[#E4E1DA]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#14181F] mb-1">Discount (%)</label>
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={form.discountPercent}
                  onChange={(e) => setForm({ ...form, discountPercent: Number(e.target.value) })}
                  className="w-full min-h-[44px] px-3 text-sm font-mono bg-canvas border border-[#E4E1DA]"
                />
                <p className="text-[11px] text-sapphire font-mono mt-1">
                  Selling: {formatLkr(previewSalePrice)}
                </p>
              </div>

              {/* Gemology Specifications */}
              <div className="sm:col-span-2 pt-2 border-t border-[#EFECE6]">
                <p className="text-xs font-semibold text-[#14181F] mb-3">Gemology &amp; Certification Details</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={form.gemstone}
                    onChange={(e) => setForm({ ...form, gemstone: e.target.value })}
                    placeholder="Gemstone (e.g. Natural Blue Sapphire)"
                    className="min-h-[42px] px-3 text-xs bg-canvas border border-[#E4E1DA]"
                  />
                  <input
                    type="text"
                    value={form.caratWeight}
                    onChange={(e) => setForm({ ...form, caratWeight: e.target.value })}
                    placeholder="Carat / Gold Weight (e.g. 2.45 ct)"
                    className="min-h-[42px] px-3 text-xs font-mono bg-canvas border border-[#E4E1DA]"
                  />
                  <input
                    type="text"
                    value={form.metal}
                    onChange={(e) => setForm({ ...form, metal: e.target.value })}
                    placeholder="Metal (e.g. 18K Yellow Gold)"
                    className="min-h-[42px] px-3 text-xs bg-canvas border border-[#E4E1DA]"
                  />
                  <input
                    type="text"
                    value={form.clarity}
                    onChange={(e) => setForm({ ...form, clarity: e.target.value })}
                    placeholder="Clarity / Treatment (e.g. Eye Clean · Unheated)"
                    className="min-h-[42px] px-3 text-xs bg-canvas border border-[#E4E1DA]"
                  />
                  <input
                    type="text"
                    value={form.origin}
                    onChange={(e) => setForm({ ...form, origin: e.target.value })}
                    placeholder="Origin (e.g. Ratnapura, Sri Lanka)"
                    className="min-h-[42px] px-3 text-xs bg-canvas border border-[#E4E1DA]"
                  />
                  <input
                    type="text"
                    value={form.certification}
                    onChange={(e) => setForm({ ...form, certification: e.target.value })}
                    placeholder="Cert (e.g. GIA / NGJA Colombo)"
                    className="min-h-[42px] px-3 text-xs bg-canvas border border-[#E4E1DA]"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#14181F] mb-1">Description *</label>
                <textarea
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full p-3 text-sm bg-canvas border border-[#E4E1DA]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#14181F] mb-1">
                  Sizes / Lengths (comma separated)
                </label>
                <input
                  type="text"
                  value={form.sizesText}
                  onChange={(e) => setForm({ ...form, sizesText: e.target.value })}
                  className="w-full min-h-[42px] px-3 text-xs bg-canvas border border-[#E4E1DA]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#14181F] mb-1">
                  Metal / Hue (Name|#HEX)
                </label>
                <input
                  type="text"
                  value={form.colorsText}
                  onChange={(e) => setForm({ ...form, colorsText: e.target.value })}
                  className="w-full min-h-[42px] px-3 text-xs bg-canvas border border-[#E4E1DA]"
                />
              </div>

              <div className="sm:col-span-2 space-y-2.5">
                <label className="block text-xs font-medium text-[#14181F]">Piece Photo</label>
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 bg-[#EFECE6] shrink-0 overflow-hidden">
                    <SafeImage src={form.imageUrl} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 min-h-[44px] px-4 text-xs font-semibold bg-sapphire text-white cursor-pointer">
                      <Camera className="w-4 h-4" />
                      {uploadingImg ? 'Uploading…' : 'Take Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleImageUpload}
                        className="sr-only"
                        disabled={uploadingImg}
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5 min-h-[44px] px-4 text-xs font-medium border border-[#14181F] hover:bg-[#EFECE6] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Gallery
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                        onChange={handleImageUpload}
                        className="sr-only"
                        disabled={uploadingImg}
                      />
                    </label>
                  </div>
                </div>
                <input
                  type="text"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="Or paste photo URL"
                  className="w-full min-h-[40px] px-3 text-xs bg-canvas border border-[#E4E1DA]"
                />
              </div>

              <div className="sm:col-span-2 flex flex-wrap items-center gap-6 pt-1 text-xs">
                <label
                  className={`inline-flex items-center gap-2 min-h-[40px] ${
                    form.stockQty <= 0 ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={form.stockQty <= 0}
                    checked={form.stockQty > 0 && form.active}
                    onChange={(e) => setForm({ ...form, active: e.target.checked })}
                    className="w-4 h-4 accent-sapphire"
                  />
                  Published on storefront
                  {form.stockQty <= 0 ? ' (hidden at 0 stock)' : ''}
                </label>
                <label className="inline-flex items-center gap-2 min-h-[40px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    className="w-4 h-4 accent-sapphire"
                  />
                  Featured piece
                </label>
              </div>
            </div>

            {error && <p className="text-xs text-[#991B1B]">{error}</p>}

            <div className="flex justify-end gap-3 pt-4 border-t border-[#E4E1DA]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] px-5 text-xs font-medium text-[#555963] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploadingImg}
                className="min-h-[44px] px-6 text-xs font-semibold bg-sapphire text-white hover:bg-sapphire-hover disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving…' : form.id ? 'Save Piece' : 'Add to Vault'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
