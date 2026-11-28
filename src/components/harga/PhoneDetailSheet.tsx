import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  History,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Smartphone,
  Star,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  PhoneModel,
  PhoneOffer,
  PriceHistoryEntry,
  Reseller,
} from '../../types/models';
import {
  buildWhatsAppUrl,
  formatDateId,
  formatOfferAge,
  formatRp,
  formatRpShort,
  isOfferStale,
} from '../../utils/format';
import { LargeIconBadge, ModalSheet } from '../common/UiComponents';

interface PhoneDetailSheetProps {
  open: boolean;
  onClose: () => void;
  phone: PhoneModel | null;
  offers: PhoneOffer[];
  resellers: Reseller[];
  priceHistory: PriceHistoryEntry[];
  onToggleFavorite: (phoneId: string) => void;
  onEditPhone: (phone: PhoneModel) => void;
  onCopyPhone: (phone: PhoneModel) => void;
  onDeletePhone: (phone: PhoneModel) => void;
  onAddOffer: (phoneId: string) => void;
  onEditOffer: (offer: PhoneOffer) => void;
  onReconfirmOffer: (offerId: string) => void;
  onDeleteOffer: (offer: PhoneOffer) => void;
}

export const PhoneDetailSheet: React.FC<PhoneDetailSheetProps> = ({
  open,
  onClose,
  phone,
  offers,
  resellers,
  priceHistory,
  onToggleFavorite,
  onEditPhone,
  onCopyPhone,
  onDeletePhone,
  onAddOffer,
  onEditOffer,
  onReconfirmOffer,
  onDeleteOffer,
}) => {
  const resellerMap = useMemo(() => {
    const map = new Map<string, Reseller>();
    for (const r of resellers) map.set(r.id, r);
    return map;
  }, [resellers]);

  const phoneOffers = useMemo(() => {
    if (!phone) return [];
    return offers
      .filter((o) => o.phoneId === phone.id)
      .map((o) => ({
        ...o,
        stale: isOfferStale(o.confirmedAt),
        reseller: resellerMap.get(o.resellerId),
      }))
      .sort((a, b) => {
        if (a.stale !== b.stale) return a.stale ? 1 : -1;
        return b.price - a.price;
      });
  }, [phone, offers, resellerMap]);

  const activeOffers = useMemo(() => phoneOffers.filter((o) => !o.stale), [phoneOffers]);
  const staleOffers = useMemo(() => phoneOffers.filter((o) => o.stale), [phoneOffers]);

  const highestActive = activeOffers.length > 0 ? activeOffers[0] : null;
  const lowestActive = activeOffers.length > 0 ? activeOffers[activeOffers.length - 1] : null;

  const historyList = useMemo(() => {
    if (!phone) return [];
    return priceHistory
      .filter((h) => h.phoneId === phone.id)
      .sort((a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime());
  }, [phone, priceHistory]);

  if (!phone) return null;

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={`${phone.name}`}
      subtitle={`${phone.brand} · ${phone.series} · ${phone.variant}`}
      maxWidthClass="md:max-w-2xl"
    >
      <div className="space-y-5">
        {/* Top Phone Header & Quick Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-start gap-3.5">
            <LargeIconBadge icon={<Smartphone className="w-6 h-6" />} tone="blue" size="lg" />
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-700">{phone.condition}</span>
                <span aria-hidden="true">·</span>
                <span>{activeOffers.length} aktif</span>
                {staleOffers.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-700 font-medium">{staleOffers.length} perlu cek</span>
                  </>
                )}
              </div>
              {phone.notes && (
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{phone.notes}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleFavorite(phone.id)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                phone.isFavorite
                  ? 'bg-amber-50 border-amber-200 text-amber-700'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Star className={`w-4 h-4 ${phone.isFavorite ? 'fill-amber-500 text-amber-500' : ''}`} />
              <span>{phone.isFavorite ? 'Favorit' : 'Favoritkan'}</span>
            </button>
            <button
              type="button"
              onClick={() => onCopyPhone(phone)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 transition-colors"
            >
              <Copy className="w-4 h-4" />
              <span>Salin Varian</span>
            </button>
            <button
              type="button"
              onClick={() => onEditPhone(phone)}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 transition-colors"
            >
              <Edit3 className="w-4 h-4" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => onDeletePhone(phone)}
              aria-label="Hapus HP"
              className="min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-xl border border-red-200 bg-white text-red-600 hover:bg-red-50 inline-flex items-center justify-center transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Confirmed Price Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-[#14804A]/[0.06] border border-[#14804A]/15 flex items-center gap-3.5">
            <LargeIconBadge icon={<ArrowUpRight className="w-5 h-5" />} tone="green" size="md" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-600 leading-snug break-words">
                Harga Tertinggi Terkonfirmasi
              </p>
              <p className="text-lg font-bold font-num text-[#14804A] leading-snug break-words mt-0.5">
                {highestActive ? formatRp(highestActive.price) : 'Belum ada (≤7 hari)'}
              </p>
              {highestActive?.reseller && (
                <p className="text-[11px] text-slate-500 leading-snug break-words mt-0.5">
                  {highestActive.reseller.name} · {formatOfferAge(highestActive.confirmedAt)}
                </p>
              )}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3.5">
            <LargeIconBadge icon={<ArrowDownRight className="w-5 h-5" />} tone="slate" size="md" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-600 leading-snug break-words">
                Harga Terendah Terkonfirmasi
              </p>
              <p className="text-lg font-bold font-num text-slate-900 leading-snug break-words mt-0.5">
                {lowestActive ? formatRp(lowestActive.price) : 'Belum ada (≤7 hari)'}
              </p>
              {lowestActive?.reseller && (
                <p className="text-[11px] text-slate-500 leading-snug break-words mt-0.5">
                  {lowestActive.reseller.name} · {formatOfferAge(lowestActive.confirmedAt)}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Safe Price Trend Chart */}
        <div className="p-4 rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#245EEA]" />
              <h3 className="text-sm font-bold text-slate-900">Grafik Perubahan Harga</h3>
            </div>
            <span className="text-xs text-slate-500">{historyList.length} catatan</span>
          </div>
          <PriceTrendChart points={historyList} />
        </div>

        {/* Ranked Reseller Offers */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Peringkat Penawaran Reseller</h3>
              <p className="text-xs text-slate-500">
                Penawaran &gt;7 hari otomatis berstatus Perlu konfirmasi
              </p>
            </div>
            <button
              type="button"
              onClick={() => onAddOffer(phone.id)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#245EEA] text-white text-xs font-semibold hover:bg-[#1D4ED8] inline-flex items-center gap-1.5 transition-colors shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Harga</span>
            </button>
          </div>

          {phoneOffers.length === 0 ? (
            <div className="p-6 rounded-2xl border border-dashed border-slate-200 text-center">
              <p className="text-sm font-medium text-slate-600">Belum ada penawaran reseller</p>
              <p className="text-xs text-slate-500 mt-1">
                Tambahkan harga ambil dari reseller untuk membandingkan penawaran terbaik.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {phoneOffers.map((offer, idx) => {
                const rankNumber = !offer.stale ? idx + 1 : null;
                const waText = `Halo ${offer.reseller?.name ?? 'Kak'}, mau konfirmasi harga ambil ${phone.name} (${phone.variant}, ${phone.condition}) apakah masih di ${formatRp(offer.price)}?`;
                return (
                  <div
                    key={offer.id}
                    className={`p-3.5 rounded-2xl border transition-colors ${
                      offer.stale
                        ? 'bg-amber-50/40 border-amber-200/80'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <LargeIconBadge
                        initials={rankNumber ? `#${rankNumber}` : '!'}
                        tone={offer.stale ? 'amber' : rankNumber === 1 ? 'green' : 'blue'}
                        size="md"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-slate-900 truncate">
                              {offer.reseller?.name ?? 'Reseller Tidak Dikenal'}
                            </h4>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                              {offer.reseller?.city && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3.5 h-3.5" />
                                  <span>{offer.reseller.city}</span>
                                </span>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" />
                                <span>{formatOfferAge(offer.confirmedAt)}</span>
                              </span>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <p
                              className={`text-base font-bold font-num ${
                                offer.stale
                                  ? 'text-slate-500 line-through decoration-amber-500/60'
                                  : rankNumber === 1
                                    ? 'text-[#14804A]'
                                    : 'text-slate-900'
                              }`}
                            >
                              {formatRp(offer.price)}
                            </p>
                            <div className="inline-flex items-center gap-1 text-[11px] font-semibold mt-0.5">
                              {offer.stale ? (
                                <span className="text-amber-700 inline-flex items-center gap-1">
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                  <span>Perlu konfirmasi</span>
                                </span>
                              ) : (
                                <span className="text-[#14804A] inline-flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Terkonfirmasi</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {offer.notes && (
                          <p className="text-xs text-slate-600 mt-1.5">{offer.notes}</p>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5 mt-2.5 pt-2.5 border-t border-slate-100">
                          {offer.reseller?.whatsapp && (
                            <a
                              href={buildWhatsAppUrl(offer.reseller.whatsapp, waText)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[36px] px-3 py-1 rounded-lg bg-[#14804A]/10 text-[#14804A] hover:bg-[#14804A]/15 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>
                          )}
                          {offer.stale && (
                            <button
                              type="button"
                              onClick={() => onReconfirmOffer(offer.id)}
                              className="min-h-[36px] px-3 py-1 rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200/80 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>Konfirmasi Hari Ini</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditOffer(offer)}
                            className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Ubah</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteOffer(offer)}
                            className="min-h-[36px] px-2.5 py-1 rounded-lg text-red-600 hover:bg-red-50 text-xs font-medium inline-flex items-center gap-1 transition-colors ml-auto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Price Change History */}
        <div>
          <div className="flex items-center gap-2 mb-2.5">
            <History className="w-4 h-4 text-slate-500" />
            <h3 className="text-sm font-bold text-slate-900">Riwayat Perubahan Harga</h3>
          </div>
          {historyList.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada riwayat perubahan harga tercatat.</p>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl bg-white">
              {[...historyList].reverse().map((item) => (
                <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 truncate">
                      {item.resellerName}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {formatDateId(item.recordedAt)}
                      {item.note ? ` · ${item.note}` : ''}
                    </p>
                  </div>
                  <span className="text-xs font-bold font-num text-slate-900 shrink-0">
                    {formatRp(item.price)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ModalSheet>
  );
};

const PriceTrendChart: React.FC<{ points: PriceHistoryEntry[] }> = ({ points }) => {
  if (points.length === 0) {
    return (
      <div className="py-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl">
        Belum ada data histori harga untuk ditampilkan dalam grafik.
      </div>
    );
  }

  if (points.length === 1) {
    const p = points[0];
    return (
      <div className="py-4 px-4 bg-slate-50 rounded-xl flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500">Baru 1 titik histori tercatat ({formatDateId(p.recordedAt)})</p>
          <p className="text-sm font-bold font-num text-[#245EEA] mt-0.5">{formatRp(p.price)}</p>
        </div>
        <span className="text-[11px] text-slate-500">Tambah pembaruan harga untuk melihat tren</span>
      </div>
    );
  }

  const width = 520;
  const height = 140;
  const padX = 24;
  const padY = 22;

  const prices = points.map((p) => p.price);
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const span = maxP - minP || Math.max(100000, Math.round(maxP * 0.05));

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (i / (points.length - 1)) * (width - padX * 2);
    const ratio = (p.price - minP) / span;
    const y = height - padY - ratio * (height - padY * 2);
    return { x, y, point: p };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath = `M ${coords[0].x.toFixed(1)},${(height - padY).toFixed(1)} L ${coords
    .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(' L ')} L ${coords[coords.length - 1].x.toFixed(1)},${(height - padY).toFixed(1)} Z`;

  return (
    <div>
      <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1.5 font-num">
        <span>Terendah: {formatRpShort(minP)}</span>
        <span>Tertinggi: {formatRpShort(maxP)}</span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-32 overflow-visible"
        role="img"
        aria-label="Grafik perubahan harga HP"
      >
        <defs>
          <linearGradient id="priceAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#245EEA" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#245EEA" stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="#E2E8F0"
          strokeWidth="1"
        />
        <line
          x1={padX}
          y1={padY}
          x2={width - padX}
          y2={padY}
          stroke="#F1F5F9"
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        <path d={areaPath} fill="url(#priceAreaGrad)" />
        <polyline
          fill="none"
          stroke="#245EEA"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyline}
        />
        {coords.map((c) => (
          <g key={c.point.id}>
            <circle cx={c.x} cy={c.y} r="4.5" fill="#FFFFFF" stroke="#245EEA" strokeWidth="2.5" />
          </g>
        ))}
      </svg>
      <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
        <span>{formatDateId(points[0].recordedAt)}</span>
        <span>{formatDateId(points[points.length - 1].recordedAt)}</span>
      </div>
    </div>
  );
};
