import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  ChevronRight,
  Copy,
  Edit3,
  LayoutGrid,
  LayoutList,
  MessageCircle,
  Plus,
  RotateCcw,
  Rows3,
  Search,
  Smartphone,
  Star,
  Store,
  Tag,
} from 'lucide-react';
import {
  AppDatabase,
  BrandItem,
  ConditionCategory,
  PhoneModel,
  PhoneOffer,
  Reseller,
} from '../../types/models';
import {
  buildWhatsAppUrl,
  createId,
  formatOfferAge,
  formatRp,
  isOfferStale,
  safeLong,
  todayDateStr,
} from '../../utils/format';
import {
  ConfirmDialog,
  EmptyState,
  LargeIconBadge,
  ModalSheet,
  RupiahInput,
} from '../common/UiComponents';
import { PhoneDetailSheet } from './PhoneDetailSheet';

type PhoneSortKey = 'brand_order' | 'price_desc' | 'price_asc' | 'name_asc';
type PhoneViewMode = 'besar' | 'sedang' | 'kecil';

const VIEW_MODE_LS_KEY = 'buku_hp_view_mode_v1';

function getShortConditionLabel(condition: ConditionCategory): string {
  switch (condition) {
    case ConditionCategory.NEW:
      return 'Baru';
    case ConditionCategory.USED_NORMAL:
      return 'Normal';
    case ConditionCategory.USED_DEFECT:
      return 'Ada Minus';
    case ConditionCategory.DAMAGED:
      return 'Rusak';
    default:
      return condition;
  }
}

const BRAND_ABBR: Record<string, string> = {
  apple: 'IP',
  'apple (iphone)': 'IP',
  iphone: 'IP',
  samsung: 'SM',
  xiaomi: 'XM',
  oppo: 'OP',
  vivo: 'VV',
  realme: 'RM',
  infinix: 'IFX',
  huawei: 'HW',
  google: 'GP',
  asus: 'AS',
  poco: 'PC',
  redmi: 'RD',
  tecno: 'TC',
  itel: 'IT',
  motorola: 'MT',
  sony: 'SN',
  oneplus: '1+',
};

function getShortBrandName(brand: string): string {
  const key = brand.trim().toLowerCase();
  if (BRAND_ABBR[key]) return BRAND_ABBR[key];
  const cleaned = brand.trim();
  if (cleaned.length <= 4) return cleaned.toUpperCase();
  return cleaned.slice(0, 3).toUpperCase();
}

function formatCompactPhoneTitle(brand: string, name: string): string {
  const shortBrand = getShortBrandName(brand);
  let compact = name.trim();

  const prefixRules: [RegExp, string][] = [
    [/^apple\s*\(iphone\)\b/i, 'IP'],
    [/^apple\s+iphone\b/i, 'IP'],
    [/^iphone\b/i, 'IP'],
    [/^samsung\b/i, 'SM'],
    [/^xiaomi\b/i, 'XM'],
    [/^oppo\b/i, 'OP'],
    [/^vivo\b/i, 'VV'],
    [/^realme\b/i, 'RM'],
    [/^infinix\b/i, 'IFX'],
    [/^tecno\b/i, 'TC'],
    [/^itel\b/i, 'IT'],
    [/^motorola\b/i, 'MT'],
    [/^huawei\b/i, 'HW'],
    [/^google\s+pixel\b/i, 'GP Pixel'],
    [/^google\b/i, 'GP'],
    [/^asus\b/i, 'AS'],
    [/^poco\b/i, 'PC'],
  ];

  let matchedPrefix = false;
  for (const [regex, abbr] of prefixRules) {
    if (regex.test(compact)) {
      compact = compact.replace(regex, abbr).trim();
      matchedPrefix = true;
      break;
    }
  }

  if (!matchedPrefix && !compact.toUpperCase().startsWith(shortBrand.toUpperCase() + ' ')) {
    return `${shortBrand} ${compact}`;
  }

  return compact;
}

interface HargaHpTabProps {
  db: AppDatabase;
  onUpdateDb: (updater: (prev: AppDatabase) => AppDatabase, toastMsg?: string) => void;
}

export const HargaHpTab: React.FC<HargaHpTabProps> = ({ db, onUpdateDb }) => {
  const [search, setSearch] = useState('');
  const [favOnly, setFavOnly] = useState(false);
  const [sortBy, setSortBy] = useState<PhoneSortKey>('brand_order');
  const [conditionFilter, setConditionFilter] = useState<'ALL' | ConditionCategory>('ALL');
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');
  const [selectedSeries, setSelectedSeries] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<PhoneViewMode>(() => {
    try {
      const saved = localStorage.getItem(VIEW_MODE_LS_KEY);
      if (saved === 'besar' || saved === 'sedang' || saved === 'kecil') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'besar';
  });

  const handleChangeViewMode = (mode: PhoneViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(VIEW_MODE_LS_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  };

  const [detailPhoneId, setDetailPhoneId] = useState<string | null>(null);
  const [phoneFormOpen, setPhoneFormOpen] = useState(false);
  const [editingPhone, setEditingPhone] = useState<PhoneModel | null>(null);
  const [copySourcePhone, setCopySourcePhone] = useState<PhoneModel | null>(null);

  const [offerFormOpen, setOfferFormOpen] = useState(false);
  const [offerTargetPhoneId, setOfferTargetPhoneId] = useState<string>('');
  const [editingOffer, setEditingOffer] = useState<PhoneOffer | null>(null);

  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [deleteTargetPhone, setDeleteTargetPhone] = useState<PhoneModel | null>(null);
  const [deleteTargetOffer, setDeleteTargetOffer] = useState<PhoneOffer | null>(null);

  const orderedBrands = useMemo(
    () => [...db.brands].sort((a, b) => a.order - b.order),
    [db.brands],
  );

  const brandOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    orderedBrands.forEach((b, idx) => map.set(b.name.toLowerCase(), b.order ?? idx + 1));
    return map;
  }, [orderedBrands]);

  const seriesOrderMap = useMemo(() => {
    const map = new Map<string, Map<string, number>>();
    for (const b of orderedBrands) {
      const sMap = new Map<string, number>();
      b.series.forEach((s, idx) => sMap.set(s.toLowerCase(), idx));
      map.set(b.name.toLowerCase(), sMap);
    }
    return map;
  }, [orderedBrands]);

  const resellerMap = useMemo(() => {
    const map = new Map<string, Reseller>();
    for (const r of db.resellers) map.set(r.id, r);
    return map;
  }, [db.resellers]);

  const activeBrandObj = useMemo(
    () => orderedBrands.find((b) => b.name === selectedBrand) ?? null,
    [orderedBrands, selectedBrand],
  );

  const seriesChoices = useMemo(() => {
    if (activeBrandObj) return activeBrandObj.series;
    const set = new Set<string>();
    for (const b of orderedBrands) {
      for (const s of b.series) {
        if (db.phones.some((p) => p.brand === b.name && p.series === s)) {
          set.add(s);
        }
      }
    }
    for (const p of db.phones) {
      if (p.series) set.add(p.series);
    }
    return Array.from(set);
  }, [activeBrandObj, orderedBrands, db.phones]);

  // Precompute offer stats per phone
  const phoneOfferStats = useMemo(() => {
    const map = new Map<
      string,
      {
        highestActivePrice: number | null;
        highestActiveReseller: Reseller | null;
        highestActiveOffer: PhoneOffer | null;
        activeCount: number;
        staleCount: number;
      }
    >();

    for (const phone of db.phones) {
      const related = db.offers.filter((o) => o.phoneId === phone.id);
      const active = related
        .filter((o) => !isOfferStale(o.confirmedAt))
        .sort((a, b) => b.price - a.price);
      const stale = related.filter((o) => isOfferStale(o.confirmedAt));
      const best = active[0] ?? null;

      map.set(phone.id, {
        highestActivePrice: best ? best.price : null,
        highestActiveReseller: best ? resellerMap.get(best.resellerId) ?? null : null,
        highestActiveOffer: best,
        activeCount: active.length,
        staleCount: stale.length,
      });
    }
    return map;
  }, [db.phones, db.offers, resellerMap]);

  const hasActiveFilters =
    search.trim() !== '' ||
    favOnly ||
    conditionFilter !== 'ALL' ||
    selectedBrand !== 'ALL' ||
    selectedSeries !== 'ALL' ||
    sortBy !== 'brand_order';

  const resetFilters = () => {
    setSearch('');
    setFavOnly(false);
    setConditionFilter('ALL');
    setSelectedBrand('ALL');
    setSelectedSeries('ALL');
    setSortBy('brand_order');
  };

  const filteredPhones = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = db.phones.filter((p) => {
      if (favOnly && !p.isFavorite) return false;
      if (conditionFilter !== 'ALL' && p.condition !== conditionFilter) return false;
      if (selectedBrand !== 'ALL' && p.brand !== selectedBrand) return false;
      if (selectedSeries !== 'ALL' && p.series !== selectedSeries) return false;
      if (q) {
        const hay = `${p.brand} ${p.series} ${p.name} ${p.variant} ${p.condition}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const statA = phoneOfferStats.get(a.id);
      const statB = phoneOfferStats.get(b.id);
      if (sortBy === 'price_desc') {
        const pa = statA?.highestActivePrice ?? -1;
        const pb = statB?.highestActivePrice ?? -1;
        if (pb !== pa) return pb - pa;
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'price_asc') {
        const pa = statA?.highestActivePrice ?? Number.MAX_SAFE_INTEGER;
        const pb = statB?.highestActivePrice ?? Number.MAX_SAFE_INTEGER;
        if (pa !== pb) return pa - pb;
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'name_asc') {
        return a.name.localeCompare(b.name);
      }
      // brand_order (brand order 1..10, then series order within brand)
      const oa = brandOrderMap.get(a.brand.toLowerCase()) ?? 999;
      const ob = brandOrderMap.get(b.brand.toLowerCase()) ?? 999;
      if (oa !== ob) return oa - ob;
      if (a.brand !== b.brand) return a.brand.localeCompare(b.brand);
      const sMap = seriesOrderMap.get(a.brand.toLowerCase());
      const sa = sMap?.get(a.series.toLowerCase()) ?? 999;
      const sb = sMap?.get(b.series.toLowerCase()) ?? 999;
      if (sa !== sb) return sa - sb;
      return a.name.localeCompare(b.name);
    });
  }, [
    db.phones,
    search,
    favOnly,
    conditionFilter,
    selectedBrand,
    selectedSeries,
    sortBy,
    phoneOfferStats,
    brandOrderMap,
    seriesOrderMap,
  ]);

  const detailPhone = useMemo(
    () => db.phones.find((p) => p.id === detailPhoneId) ?? null,
    [db.phones, detailPhoneId],
  );

  const handleToggleFavorite = (phoneId: string) => {
    onUpdateDb((prev) => ({
      ...prev,
      phones: prev.phones.map((p) =>
        p.id === phoneId ? { ...p, isFavorite: !p.isFavorite, updatedAt: new Date().toISOString() } : p,
      ),
    }));
  };

  const handleReconfirmOffer = (offerId: string) => {
    const nowIso = new Date().toISOString();
    onUpdateDb((prev) => {
      const target = prev.offers.find((o) => o.id === offerId);
      if (!target) return prev;
      const reseller = prev.resellers.find((r) => r.id === target.resellerId);
      return {
        ...prev,
        offers: prev.offers.map((o) =>
          o.id === offerId ? { ...o, confirmedAt: nowIso, updatedAt: nowIso } : o,
        ),
        priceHistory: [
          ...prev.priceHistory,
          {
            id: createId('ph'),
            phoneId: target.phoneId,
            resellerId: target.resellerId,
            resellerName: reseller?.name ?? 'Reseller',
            price: target.price,
            recordedAt: nowIso,
            note: 'Konfirmasi ulang harga',
          },
        ],
      };
    }, 'Penawaran dikonfirmasi aktif hari ini');
  };

  const handleConfirmDeletePhone = () => {
    if (!deleteTargetPhone) return;
    const id = deleteTargetPhone.id;
    onUpdateDb(
      (prev) => ({
        ...prev,
        phones: prev.phones.filter((p) => p.id !== id),
        offers: prev.offers.filter((o) => o.phoneId !== id),
        priceHistory: prev.priceHistory.filter((h) => h.phoneId !== id),
      }),
      'Data HP dihapus',
    );
    if (detailPhoneId === id) setDetailPhoneId(null);
    setDeleteTargetPhone(null);
  };

  const handleConfirmDeleteOffer = () => {
    if (!deleteTargetOffer) return;
    const id = deleteTargetOffer.id;
    onUpdateDb(
      (prev) => ({
        ...prev,
        offers: prev.offers.filter((o) => o.id !== id),
      }),
      'Penawaran reseller dihapus',
    );
    setDeleteTargetOffer(null);
  };

  return (
    <div className="space-y-4">
      {/* Search & Primary Action Row */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 md:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari merek, tipe HP, atau varian..."
              className="w-full min-h-[44px] pl-10 pr-3.5 py-2 bg-[#F5F7FB] border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#245EEA]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* 3-Level View Mode Switcher (Besar, Sedang, Kecil) */}
            <div
              role="group"
              aria-label="Mode tampilan daftar HP"
              className="flex items-center gap-0.5 p-1 bg-[#F5F7FB] border border-slate-200 rounded-xl"
            >
              <button
                type="button"
                onClick={() => handleChangeViewMode('besar')}
                aria-pressed={viewMode === 'besar'}
                title="Tampilan Besar (Kartu Lengkap)"
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  viewMode === 'besar'
                    ? 'bg-white text-[#245EEA] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Besar</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeViewMode('sedang')}
                aria-pressed={viewMode === 'sedang'}
                title="Tampilan Sedang (Kartu Menengah)"
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  viewMode === 'sedang'
                    ? 'bg-white text-[#245EEA] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>Sedang</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeViewMode('kecil')}
                aria-pressed={viewMode === 'kecil'}
                title="Tampilan Kecil (Baris Ringkas)"
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  viewMode === 'kecil'
                    ? 'bg-white text-[#245EEA] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Rows3 className="w-3.5 h-3.5" />
                <span>Kecil</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingPhone(null);
                setCopySourcePhone(null);
                setPhoneFormOpen(true);
              }}
              className="flex-1 sm:flex-none min-h-[44px] px-4 py-2 rounded-xl bg-[#245EEA] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah HP</span>
            </button>
          </div>
        </div>

        {/* Favorite Segmented Control + Sort + Condition Filter */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          <div className="md:col-span-4 flex items-center gap-1 p-1 bg-[#F5F7FB] border border-slate-200 rounded-xl">
            <button
              type="button"
              onClick={() => setFavOnly(false)}
              className={`flex-1 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                !favOnly ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua HP ({db.phones.length})
            </button>
            <button
              type="button"
              onClick={() => setFavOnly(true)}
              className={`flex-1 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                favOnly ? 'bg-white text-amber-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${favOnly ? 'fill-amber-500 text-amber-500' : ''}`} />
              <span>Favorit</span>
            </button>
          </div>

          <div className="md:col-span-4 relative">
            <ArrowUpDown className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              aria-label="Urutkan HP"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as PhoneSortKey)}
              className="w-full min-h-[42px] pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#245EEA]"
            >
              <option value="brand_order">Urutan merek</option>
              <option value="price_desc">Harga tertinggi</option>
              <option value="price_asc">Harga termurah</option>
              <option value="name_asc">Nama HP (A–Z)</option>
            </select>
          </div>

          <div className="md:col-span-4 flex items-center gap-2">
            <select
              aria-label="Filter kategori kondisi"
              value={conditionFilter}
              onChange={(e) => setConditionFilter(e.target.value as 'ALL' | ConditionCategory)}
              className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#245EEA]"
            >
              <option value="ALL">Semua kategori kondisi</option>
              <option value={ConditionCategory.NEW}>Baru</option>
              <option value={ConditionCategory.USED_NORMAL}>Bekas - Kondisi Normal</option>
              <option value={ConditionCategory.USED_DEFECT}>Bekas - Ada Minus</option>
              <option value={ConditionCategory.DAMAGED}>Rusak</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                title="Reset filter"
                className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Brand & Series Interactive Filter Chips */}
        <div className="space-y-2 pt-1 border-t border-slate-100">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => {
                setSelectedBrand('ALL');
                setSelectedSeries('ALL');
              }}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                selectedBrand === 'ALL'
                  ? 'bg-[#245EEA] text-white border-[#245EEA]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Semua Merek
            </button>
            {orderedBrands.map((brand) => (
              <button
                key={brand.id}
                type="button"
                onClick={() => {
                  setSelectedBrand(brand.name);
                  setSelectedSeries('ALL');
                }}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                  selectedBrand === brand.name
                    ? 'bg-[#245EEA] text-white border-[#245EEA]'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {brand.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setBrandModalOpen(true)}
              className="min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border border-dashed border-slate-300 text-[#245EEA] hover:bg-[#245EEA]/5 inline-flex items-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Merek / Seri</span>
            </button>
          </div>

          {seriesChoices.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <span className="text-[11px] font-medium text-slate-400 shrink-0 mr-1">Seri:</span>
              <button
                type="button"
                onClick={() => setSelectedSeries('ALL')}
                className={`min-h-[30px] px-2.5 py-0.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  selectedSeries === 'ALL'
                    ? 'bg-slate-800 text-white'
                    : 'bg-[#F5F7FB] text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua Seri
              </button>
              {seriesChoices.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSelectedSeries(s)}
                  className={`min-h-[30px] px-2.5 py-0.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    selectedSeries === s
                      ? 'bg-slate-800 text-white'
                      : 'bg-[#F5F7FB] text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Phone Cards Grid */}
      {filteredPhones.length === 0 ? (
        <EmptyState
          icon={<Smartphone className="w-6 h-6" />}
          title="Tidak ada HP yang cocok"
          description={
            hasActiveFilters
              ? 'Coba ubah kata kunci pencarian atau reset filter untuk melihat seluruh katalog HP.'
              : 'Mulai tambahkan tipe HP dan penawaran reseller pertama Anda.'
          }
          actionLabel={hasActiveFilters ? 'Reset Filter' : 'Tambah HP'}
          onAction={
            hasActiveFilters
              ? resetFilters
              : () => {
                  setEditingPhone(null);
                  setCopySourcePhone(null);
                  setPhoneFormOpen(true);
                }
          }
        />
      ) : (
        <div
          className={
            viewMode === 'kecil'
              ? 'grid grid-cols-1 lg:grid-cols-2 gap-2'
              : viewMode === 'sedang'
                ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5'
                : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5'
          }
        >
          {filteredPhones.map((phone) => {
            const stats = phoneOfferStats.get(phone.id);
            const bestPrice = stats?.highestActivePrice ?? null;
            const bestReseller = stats?.highestActiveReseller ?? null;
            const bestOffer = stats?.highestActiveOffer ?? null;
            const waUrl =
              bestReseller?.whatsapp && bestOffer
                ? buildWhatsAppUrl(
                    bestReseller.whatsapp,
                    `Halo ${bestReseller.name}, mau cek update penawaran ${phone.name} (${phone.variant}) di harga ${formatRp(bestOffer.price)}.`,
                  )
                : null;

            const compactTitle = formatCompactPhoneTitle(phone.brand, phone.name);

            /* MODE 3: KECIL (Baris / Kartu Ringkas) */
            if (viewMode === 'kecil') {
              return (
                <article
                  key={phone.id}
                  onClick={() => setDetailPhoneId(phone.id)}
                  className="bg-white border border-slate-200 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer hover:border-[#245EEA]/40 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                        phone.isFavorite
                          ? 'bg-[#245EEA]/10 text-[#245EEA] border-[#245EEA]/15'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-slate-900 leading-snug break-words">
                        {compactTitle}
                      </h3>
                      <p className="text-xs text-slate-500 leading-snug break-words mt-0.5">
                        {phone.variant}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm font-bold font-num whitespace-nowrap ${
                        bestPrice !== null ? 'text-[#14804A]' : 'text-slate-400'
                      }`}
                    >
                      {bestPrice !== null ? formatRp(bestPrice) : 'Perlu cek'}
                    </span>

                    {waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        title={`WhatsApp ${bestReseller?.name ?? 'Reseller'}`}
                        aria-label={`WhatsApp ${phone.name}`}
                        className="min-h-[38px] min-w-[38px] rounded-xl bg-[#14804A]/10 text-[#14804A] hover:bg-[#14804A]/20 flex items-center justify-center transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                    ) : (
                      <span
                        title="Belum ada penawaran aktif"
                        className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </span>
                    )}
                  </div>
                </article>
              );
            }

            /* MODE 2: SEDANG (Kartu Menengah) */
            if (viewMode === 'sedang') {
              return (
                <article
                  key={phone.id}
                  onClick={() => setDetailPhoneId(phone.id)}
                  className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 cursor-pointer hover:border-[#245EEA]/40 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <LargeIconBadge
                      icon={<Smartphone className="w-5 h-5" />}
                      tone={phone.isFavorite ? 'blue' : 'slate'}
                      size="md"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-bold text-slate-900 leading-snug break-words">
                            {compactTitle}
                          </h3>
                          <p className="text-xs text-slate-500 leading-snug break-words mt-0.5">
                            {phone.variant}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleFavorite(phone.id);
                          }}
                          aria-label={phone.isFavorite ? 'Hapus dari favorit' : 'Tandai favorit'}
                          className="min-h-[34px] min-w-[34px] -mt-1 -mr-1 flex items-center justify-center rounded-lg hover:bg-slate-100 shrink-0"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              phone.isFavorite ? 'fill-amber-500 text-amber-500' : 'text-slate-400'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="flex items-baseline justify-between gap-2 mt-2">
                        <p
                          className={`text-base font-bold font-num ${
                            bestPrice !== null ? 'text-[#14804A]' : 'text-slate-400'
                          }`}
                        >
                          {bestPrice !== null ? formatRp(bestPrice) : 'Perlu konfirmasi'}
                        </p>
                        <span className="text-[11px] font-semibold text-slate-600 shrink-0">
                          {getShortConditionLabel(phone.condition)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="min-w-0 text-xs text-slate-500 truncate">
                      {bestReseller && bestOffer ? (
                        <span>
                          {bestReseller.name} · {formatOfferAge(bestOffer.confirmedAt)}
                        </span>
                      ) : (
                        <span className="text-amber-700 font-medium">
                          {stats?.staleCount
                            ? `${stats.staleCount} penawaran perlu cek`
                            : 'Belum ada penawaran'}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {waUrl ? (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="min-h-[36px] px-2.5 py-1 rounded-xl bg-[#14804A]/10 text-[#14804A] hover:bg-[#14804A]/15 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WA</span>
                        </a>
                      ) : (
                        <span className="min-h-[36px] px-2.5 py-1 rounded-xl bg-slate-100 text-slate-400 text-xs font-medium inline-flex items-center gap-1 select-none">
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WA</span>
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDetailPhoneId(phone.id);
                        }}
                        className="min-h-[36px] px-2.5 py-1 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-0.5 transition-colors"
                      >
                        <span>Detail</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            }

            /* MODE 1: BESAR (Kartu Lengkap) */
            return (
              <article
                key={phone.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                {/* Clickable Top Region */}
                <div
                  onClick={() => setDetailPhoneId(phone.id)}
                  className="cursor-pointer group"
                >
                  <div className="flex items-start gap-3.5">
                    <LargeIconBadge
                      icon={<Smartphone className="w-6 h-6" />}
                      tone={phone.isFavorite ? 'blue' : 'slate'}
                      size="lg"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-slate-900 truncate group-hover:text-[#245EEA] transition-colors">
                            {phone.name}
                          </h3>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {phone.brand} · {phone.series} · {phone.variant}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleFavorite(phone.id);
                          }}
                          aria-label={phone.isFavorite ? 'Hapus dari favorit' : 'Tandai favorit'}
                          className="min-h-[36px] min-w-[36px] -mt-1 -mr-1.5 flex items-center justify-center rounded-xl hover:bg-slate-100 transition-colors shrink-0"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              phone.isFavorite ? 'fill-amber-500 text-amber-500' : 'text-slate-400'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-1.5">
                        <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                          <Tag className="w-3.5 h-3.5 text-slate-400" />
                          <span>{phone.condition}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Price & Offers Summary Block */}
                  <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">
                        Harga tertinggi aktif
                      </p>
                      <p
                        className={`text-lg font-bold font-num mt-0.5 ${
                          bestPrice !== null ? 'text-[#14804A]' : 'text-slate-400'
                        }`}
                      >
                        {bestPrice !== null ? formatRp(bestPrice) : 'Perlu konfirmasi'}
                      </p>
                      {bestReseller && bestOffer && (
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[200px]">
                          {bestReseller.name} · {formatOfferAge(bestOffer.confirmedAt)}
                        </p>
                      )}
                    </div>

                    <div className="text-right text-xs space-y-0.5 shrink-0">
                      <div className="inline-flex items-center gap-1 text-[#14804A] font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{stats?.activeCount ?? 0} aktif</span>
                      </div>
                      {(stats?.staleCount ?? 0) > 0 && (
                        <div className="flex items-center justify-end gap-1 text-amber-700 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>{stats?.staleCount} perlu cek</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quick Action Bar (Small 14-16px Icons, Touch-Friendly Hitboxes) */}
                <div className="flex items-center gap-1.5 mt-3 pt-2.5 border-t border-slate-100">
                  {waUrl ? (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#14804A]/10 text-[#14804A] hover:bg-[#14804A]/15 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WA</span>
                    </a>
                  ) : (
                    <span className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-400 text-xs font-medium inline-flex items-center gap-1.5 select-none">
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WA</span>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setEditingOffer(null);
                      setOfferTargetPhoneId(phone.id);
                      setOfferFormOpen(true);
                    }}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#245EEA]/10 text-[#245EEA] hover:bg-[#245EEA]/15 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Harga</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingPhone(null);
                      setCopySourcePhone(phone);
                      setPhoneFormOpen(true);
                    }}
                    title="Salin untuk varian baru"
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium inline-flex items-center gap-1 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCopySourcePhone(null);
                      setEditingPhone(phone);
                      setPhoneFormOpen(true);
                    }}
                    aria-label="Edit HP"
                    className="min-h-[38px] min-w-[38px] px-2 py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center transition-colors ml-auto"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail & Comparison Sheet */}
      <PhoneDetailSheet
        open={detailPhone !== null}
        onClose={() => setDetailPhoneId(null)}
        phone={detailPhone}
        offers={db.offers}
        resellers={db.resellers}
        priceHistory={db.priceHistory}
        onToggleFavorite={handleToggleFavorite}
        onEditPhone={(p) => {
          setCopySourcePhone(null);
          setEditingPhone(p);
          setPhoneFormOpen(true);
        }}
        onCopyPhone={(p) => {
          setEditingPhone(null);
          setCopySourcePhone(p);
          setPhoneFormOpen(true);
        }}
        onDeletePhone={(p) => setDeleteTargetPhone(p)}
        onAddOffer={(phoneId) => {
          setEditingOffer(null);
          setOfferTargetPhoneId(phoneId);
          setOfferFormOpen(true);
        }}
        onEditOffer={(offer) => {
          setEditingOffer(offer);
          setOfferTargetPhoneId(offer.phoneId);
          setOfferFormOpen(true);
        }}
        onReconfirmOffer={handleReconfirmOffer}
        onDeleteOffer={(offer) => setDeleteTargetOffer(offer)}
      />

      {/* Add / Edit / Copy Phone Modal */}
      <PhoneFormModal
        open={phoneFormOpen}
        onClose={() => {
          setPhoneFormOpen(false);
          setEditingPhone(null);
          setCopySourcePhone(null);
        }}
        brands={db.brands}
        editingPhone={editingPhone}
        copySource={copySourcePhone}
        onSave={(payload) => {
          const nowIso = new Date().toISOString();
          onUpdateDb((prev) => {
            // Ensure brand & series exist in brand catalog
            let brands = [...prev.brands];
            const brandIdx = brands.findIndex(
              (b) => b.name.toLowerCase() === payload.brand.trim().toLowerCase(),
            );
            if (brandIdx >= 0) {
              const existingBrand = brands[brandIdx];
              if (payload.series && !existingBrand.series.includes(payload.series)) {
                brands[brandIdx] = {
                  ...existingBrand,
                  series: [...existingBrand.series, payload.series],
                };
              }
            } else {
              brands.push({
                id: createId('brd'),
                name: payload.brand.trim(),
                order: brands.length + 1,
                series: payload.series ? [payload.series] : [],
              });
            }

            if (editingPhone) {
              return {
                ...prev,
                brands,
                phones: prev.phones.map((p) =>
                  p.id === editingPhone.id
                    ? { ...p, ...payload, updatedAt: nowIso }
                    : p,
                ),
              };
            }

            const newPhone: PhoneModel = {
              id: createId('phn'),
              ...payload,
              createdAt: nowIso,
              updatedAt: nowIso,
            };
            return {
              ...prev,
              brands,
              phones: [newPhone, ...prev.phones],
            };
          }, editingPhone ? 'Data HP diperbarui' : 'HP baru ditambahkan');
          setPhoneFormOpen(false);
          setEditingPhone(null);
          setCopySourcePhone(null);
        }}
      />

      {/* Add / Edit Reseller Offer Modal */}
      <OfferFormModal
        open={offerFormOpen}
        onClose={() => {
          setOfferFormOpen(false);
          setEditingOffer(null);
        }}
        resellers={db.resellers}
        editingOffer={editingOffer}
        phoneName={db.phones.find((p) => p.id === offerTargetPhoneId)?.name ?? ''}
        onSave={(payload) => {
          const nowIso = new Date().toISOString();
          onUpdateDb((prev) => {
            let resellers = [...prev.resellers];
            let resellerId = payload.resellerId;
            let resellerName =
              resellers.find((r) => r.id === resellerId)?.name ?? 'Reseller';

            if (payload.newReseller) {
              const createdReseller: Reseller = {
                id: createId('rsl'),
                name: payload.newReseller.name,
                whatsapp: payload.newReseller.whatsapp,
                city: payload.newReseller.city,
              };
              resellers = [createdReseller, ...resellers];
              resellerId = createdReseller.id;
              resellerName = createdReseller.name;
            }

            const confirmedAt = new Date(`${payload.date}T09:00:00`).toISOString();
            const historyEntry = {
              id: createId('ph'),
              phoneId: offerTargetPhoneId,
              resellerId,
              resellerName,
              price: payload.price,
              recordedAt: confirmedAt,
              note: editingOffer ? 'Perubahan penawaran' : 'Penawaran baru',
            };

            if (editingOffer) {
              return {
                ...prev,
                resellers,
                offers: prev.offers.map((o) =>
                  o.id === editingOffer.id
                    ? {
                        ...o,
                        resellerId,
                        price: payload.price,
                        notes: payload.notes,
                        confirmedAt,
                        updatedAt: nowIso,
                      }
                    : o,
                ),
                priceHistory: [...prev.priceHistory, historyEntry],
              };
            }

            const newOffer: PhoneOffer = {
              id: createId('ofr'),
              phoneId: offerTargetPhoneId,
              resellerId,
              price: payload.price,
              notes: payload.notes,
              confirmedAt,
              updatedAt: nowIso,
            };

            return {
              ...prev,
              resellers,
              offers: [newOffer, ...prev.offers],
              priceHistory: [...prev.priceHistory, historyEntry],
            };
          }, editingOffer ? 'Penawaran diperbarui' : 'Penawaran reseller ditambahkan');
          setOfferFormOpen(false);
          setEditingOffer(null);
        }}
      />

      {/* Add Brand / Series Modal */}
      <BrandSeriesModal
        open={brandModalOpen}
        onClose={() => setBrandModalOpen(false)}
        brands={db.brands}
        onSave={(brandName, seriesName) => {
          onUpdateDb((prev) => {
            const idx = prev.brands.findIndex(
              (b) => b.name.toLowerCase() === brandName.trim().toLowerCase(),
            );
            if (idx >= 0) {
              const target = prev.brands[idx];
              const nextSeries =
                seriesName && !target.series.includes(seriesName.trim())
                  ? [...target.series, seriesName.trim()]
                  : target.series;
              const updated = [...prev.brands];
              updated[idx] = { ...target, series: nextSeries };
              return { ...prev, brands: updated };
            }
            return {
              ...prev,
              brands: [
                ...prev.brands,
                {
                  id: createId('brd'),
                  name: brandName.trim(),
                  order: prev.brands.length + 1,
                  series: seriesName.trim() ? [seriesName.trim()] : [],
                },
              ],
            };
          }, 'Merek & seri disimpan');
          setBrandModalOpen(false);
        }}
      />

      {/* Delete Confirmations */}
      <ConfirmDialog
        open={deleteTargetPhone !== null}
        title="Hapus Data HP?"
        message={`HP "${deleteTargetPhone?.name ?? ''}" beserta seluruh penawaran dan histori harganya akan dihapus permanen.`}
        onConfirm={handleConfirmDeletePhone}
        onCancel={() => setDeleteTargetPhone(null)}
      />

      <ConfirmDialog
        open={deleteTargetOffer !== null}
        title="Hapus Penawaran?"
        message="Penawaran harga reseller ini akan dihapus dari daftar perbandingan."
        onConfirm={handleConfirmDeleteOffer}
        onCancel={() => setDeleteTargetOffer(null)}
      />
    </div>
  );
};

interface PhoneFormModalProps {
  open: boolean;
  onClose: () => void;
  brands: BrandItem[];
  editingPhone: PhoneModel | null;
  copySource: PhoneModel | null;
  onSave: (payload: Omit<PhoneModel, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

const PhoneFormModal: React.FC<PhoneFormModalProps> = ({
  open,
  onClose,
  brands,
  editingPhone,
  copySource,
  onSave,
}) => {
  const source = editingPhone ?? copySource;
  const [brand, setBrand] = useState('');
  const [series, setSeries] = useState('');
  const [name, setName] = useState('');
  const [variant, setVariant] = useState('');
  const [condition, setCondition] = useState<ConditionCategory>(ConditionCategory.USED_NORMAL);
  const [isFavorite, setIsFavorite] = useState(false);
  const [notes, setNotes] = useState('');

  React.useEffect(() => {
    if (!open) return;
    setBrand(source?.brand ?? brands[0]?.name ?? 'Apple');
    setSeries(source?.series ?? '');
    setName(source?.name ?? '');
    setVariant(copySource ? '' : source?.variant ?? '');
    setCondition(source?.condition ?? ConditionCategory.USED_NORMAL);
    setIsFavorite(source?.isFavorite ?? false);
    setNotes(source?.notes ?? '');
  }, [open, source, copySource, brands]);

  const seriesSuggestions = useMemo(
    () => brands.find((b) => b.name.toLowerCase() === brand.toLowerCase())?.series ?? [],
    [brands, brand],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!brand.trim() || !name.trim() || !variant.trim()) return;
    onSave({
      brand: brand.trim(),
      series: series.trim() || 'Umum',
      name: name.trim(),
      variant: variant.trim(),
      condition,
      isFavorite,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={
        editingPhone
          ? 'Edit Data HP'
          : copySource
            ? 'Salin HP untuk Varian Baru'
            : 'Tambah HP Baru'
      }
      subtitle={copySource ? `Disalin dari ${copySource.name}` : undefined}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Merek <span className="text-red-500">*</span>
            </label>
            <input
              list="brand-options"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Contoh: Apple"
              required
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
            />
            <datalist id="brand-options">
              {brands.map((b) => (
                <option key={b.id} value={b.name} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Seri</label>
            <input
              list="series-options"
              value={series}
              onChange={(e) => setSeries(e.target.value)}
              placeholder="Contoh: iPhone 15"
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
            />
            <datalist id="series-options">
              {seriesSuggestions.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Nama / Tipe HP <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: iPhone 15 Pro"
            required
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Varian / Memori / Garansi <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={variant}
            onChange={(e) => setVariant(e.target.value)}
            placeholder="Contoh: 256GB · Natural Titanium · iBox"
            required
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Kategori Kondisi
          </label>
          <select
            value={condition}
            onChange={(e) => setCondition(e.target.value as ConditionCategory)}
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:border-[#245EEA]"
          >
            <option value={ConditionCategory.NEW}>Baru</option>
            <option value={ConditionCategory.USED_NORMAL}>Bekas - Kondisi Normal</option>
            <option value={ConditionCategory.USED_DEFECT}>Bekas - Ada Minus</option>
            <option value={ConditionCategory.DAMAGED}>Rusak</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Catatan Unit</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Syarat BH, kelengkapan box, dll..."
            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
          />
        </div>

        <label className="flex items-center gap-2.5 min-h-[40px] cursor-pointer">
          <input
            type="checkbox"
            checked={isFavorite}
            onChange={(e) => setIsFavorite(e.target.checked)}
            className="w-4 h-4 rounded accent-[#245EEA]"
          />
          <span className="text-sm font-medium text-slate-700">Tandai sebagai HP Favorit ★</span>
        </label>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#245EEA] text-white text-sm font-semibold hover:bg-[#1D4ED8]"
          >
            Simpan HP
          </button>
        </div>
      </form>
    </ModalSheet>
  );
};

interface OfferFormModalProps {
  open: boolean;
  onClose: () => void;
  resellers: Reseller[];
  editingOffer: PhoneOffer | null;
  phoneName: string;
  onSave: (payload: {
    resellerId: string;
    price: number;
    date: string;
    notes?: string;
    newReseller?: { name: string; whatsapp: string; city: string };
  }) => void;
}

const OfferFormModal: React.FC<OfferFormModalProps> = ({
  open,
  onClose,
  resellers,
  editingOffer,
  phoneName,
  onSave,
}) => {
  const [useNewReseller, setUseNewReseller] = useState(false);
  const [resellerId, setResellerId] = useState('');
  const [newName, setNewName] = useState('');
  const [newWa, setNewWa] = useState('');
  const [newCity, setNewCity] = useState('');
  const [price, setPrice] = useState(0);
  const [date, setDate] = useState(todayDateStr());
  const [notes, setNotes] = useState('');

  React.useEffect(() => {
    if (!open) return;
    setUseNewReseller(resellers.length === 0);
    setResellerId(editingOffer?.resellerId ?? resellers[0]?.id ?? '');
    setNewName('');
    setNewWa('');
    setNewCity('');
    setPrice(editingOffer?.price ?? 0);
    setDate(
      editingOffer?.confirmedAt ? editingOffer.confirmedAt.slice(0, 10) : todayDateStr(),
    );
    setNotes(editingOffer?.notes ?? '');
  }, [open, editingOffer, resellers]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (safeLong(price) <= 0) return;
    if (useNewReseller) {
      if (!newName.trim()) return;
      onSave({
        resellerId: '',
        price: safeLong(price),
        date,
        notes: notes.trim() || undefined,
        newReseller: {
          name: newName.trim(),
          whatsapp: newWa.trim(),
          city: newCity.trim() || 'Indonesia',
        },
      });
    } else {
      if (!resellerId) return;
      onSave({
        resellerId,
        price: safeLong(price),
        date,
        notes: notes.trim() || undefined,
      });
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={editingOffer ? 'Ubah Penawaran Reseller' : 'Tambah Penawaran Reseller'}
      subtitle={phoneName}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700">Reseller / Penampung</span>
          {resellers.length > 0 && (
            <button
              type="button"
              onClick={() => setUseNewReseller((v) => !v)}
              className="text-xs font-semibold text-[#245EEA] hover:underline inline-flex items-center gap-1"
            >
              <Store className="w-3.5 h-3.5" />
              <span>{useNewReseller ? 'Pilih Reseller Tersimpan' : '+ Reseller Baru'}</span>
            </button>
          )}
        </div>

        {!useNewReseller ? (
          <select
            value={resellerId}
            onChange={(e) => setResellerId(e.target.value)}
            required
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:border-[#245EEA]"
          >
            {resellers.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.city})
              </option>
            ))}
          </select>
        ) : (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama Toko / Reseller *"
              required
              className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="tel"
                value={newWa}
                onChange={(e) => setNewWa(e.target.value)}
                placeholder="No. WhatsApp (08...)"
                className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
              />
              <input
                type="text"
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                placeholder="Kota / Lokasi"
                className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
              />
            </div>
          </div>
        )}

        <RupiahInput
          id="offer-price"
          label="Harga Penawaran (Rupiah)"
          value={price}
          onChange={setPrice}
          required
          placeholder="14.500.000"
        />

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Tanggal Konfirmasi
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:border-[#245EEA]"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Penawaran berusia lebih dari 7 hari otomatis berstatus Perlu konfirmasi.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Catatan Penawaran
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: BH minimal 90%, fullset mulus"
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#245EEA] text-white text-sm font-semibold hover:bg-[#1D4ED8]"
          >
            Simpan Penawaran
          </button>
        </div>
      </form>
    </ModalSheet>
  );
};

interface BrandSeriesModalProps {
  open: boolean;
  onClose: () => void;
  brands: BrandItem[];
  onSave: (brandName: string, seriesName: string) => void;
}

const BrandSeriesModal: React.FC<BrandSeriesModalProps> = ({
  open,
  onClose,
  brands,
  onSave,
}) => {
  const [brandName, setBrandName] = useState('');
  const [seriesName, setSeriesName] = useState('');

  React.useEffect(() => {
    if (open) {
      setBrandName('');
      setSeriesName('');
    }
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandName.trim()) return;
    onSave(brandName, seriesName);
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="Tambah Merek atau Seri Baru"
      subtitle="Pilih merek yang sudah ada untuk menambah seri, atau ketik merek baru."
      maxWidthClass="md:max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Nama Merek <span className="text-red-500">*</span>
          </label>
          <input
            list="existing-brands-list"
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder="Contoh: Realme atau Apple"
            required
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
          />
          <datalist id="existing-brands-list">
            {brands.map((b) => (
              <option key={b.id} value={b.name} />
            ))}
          </datalist>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Nama Seri (Opsional)
          </label>
          <input
            type="text"
            value={seriesName}
            onChange={(e) => setSeriesName(e.target.value)}
            placeholder="Contoh: iPhone 16 atau GT Series"
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#245EEA] text-white text-sm font-semibold hover:bg-[#1D4ED8]"
          >
            Simpan
          </button>
        </div>
      </form>
    </ModalSheet>
  );
};
