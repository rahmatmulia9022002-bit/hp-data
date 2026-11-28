import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  ChevronUp,
  Coins,
  Edit3,
  Fuel,
  Layers,
  Plus,
  Receipt,
  Smartphone,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  AppDatabase,
  CashTransaction,
  CashTxType,
  OperationalExpense,
  PhoneSale,
} from '../../types/models';
import {
  createId,
  formatDateId,
  formatRp,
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

type RekapSubView = 'sales' | 'cash';
type PeriodMode = 'month' | 'range' | 'all';

interface RekapKasTabProps {
  db: AppDatabase;
  onUpdateDb: (updater: (prev: AppDatabase) => AppDatabase, toastMsg?: string) => void;
}

export const RekapKasTab: React.FC<RekapKasTabProps> = ({ db, onUpdateDb }) => {
  const [subView, setSubView] = useState<RekapSubView>('sales');
  const [periodMode, setPeriodMode] = useState<PeriodMode>('month');
  const [selectedMonth, setSelectedMonth] = useState(() => todayDateStr().slice(0, 7));
  const [rangeStart, setRangeStart] = useState(() => `${todayDateStr().slice(0, 7)}-01`);
  const [rangeEnd, setRangeEnd] = useState(() => todayDateStr());

  const [expandedBrands, setExpandedBrands] = useState<Record<string, boolean>>({});

  // Modals
  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<PhoneSale | null>(null);

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<OperationalExpense | null>(null);

  const [cashModalOpen, setCashModalOpen] = useState(false);
  const [editingCash, setEditingCash] = useState<CashTransaction | null>(null);

  const [deleteSale, setDeleteSale] = useState<PhoneSale | null>(null);
  const [deleteExpense, setDeleteExpense] = useState<OperationalExpense | null>(null);
  const [deleteCash, setDeleteCash] = useState<CashTransaction | null>(null);

  const matchesPeriod = (dateStr: string): boolean => {
    if (periodMode === 'all') return true;
    if (periodMode === 'month') {
      return dateStr.startsWith(selectedMonth);
    }
    if (rangeStart && dateStr < rangeStart) return false;
    if (rangeEnd && dateStr > rangeEnd) return false;
    return true;
  };

  // Filtered Sales & Operational Expenses
  const filteredSales = useMemo(
    () =>
      db.sales
        .filter((s) => matchesPeriod(s.date))
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [db.sales, periodMode, selectedMonth, rangeStart, rangeEnd],
  );

  const filteredExpenses = useMemo(
    () =>
      db.operationalExpenses
        .filter((e) => matchesPeriod(e.date))
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [db.operationalExpenses, periodMode, selectedMonth, rangeStart, rangeEnd],
  );

  const salesSummary = useMemo(() => {
    let totalUnits = 0;
    let totalModal = 0;
    let totalSales = 0;

    for (const s of filteredSales) {
      totalUnits += 1;
      totalModal += safeLong(s.modal);
      totalSales += safeLong(s.sellPrice);
    }

    const grossProfit = totalSales - totalModal;
    const totalOperational = filteredExpenses.reduce((acc, e) => acc + safeLong(e.amount), 0);
    const netProfit = grossProfit - totalOperational;

    return {
      totalUnits,
      totalModal,
      totalSales,
      grossProfit,
      totalOperational,
      netProfit,
    };
  }, [filteredSales, filteredExpenses]);

  const brandBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        brand: string;
        units: number;
        modal: number;
        sales: number;
        profit: number;
        items: PhoneSale[];
      }
    >();

    for (const s of filteredSales) {
      const key = s.brand.trim() || 'Lainnya';
      const entry = map.get(key) ?? {
        brand: key,
        units: 0,
        modal: 0,
        sales: 0,
        profit: 0,
        items: [],
      };
      const m = safeLong(s.modal);
      const p = safeLong(s.sellPrice);
      entry.units += 1;
      entry.modal += m;
      entry.sales += p;
      entry.profit += p - m;
      entry.items.push(s);
      map.set(key, entry);
    }

    return Array.from(map.values()).sort((a, b) => b.profit - a.profit);
  }, [filteredSales]);

  // Filtered Cash Transactions & Running Balance
  const filteredCashChronological = useMemo(() => {
    return db.cashTransactions
      .filter((t) => matchesPeriod(t.date))
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  }, [db.cashTransactions, periodMode, selectedMonth, rangeStart, rangeEnd]);

  const cashSummary = useMemo(() => {
    let businessIncome = 0;
    let personalIncome = 0;
    let totalExpense = 0;

    for (const tx of filteredCashChronological) {
      const amt = safeLong(tx.amount);
      if (tx.type === CashTxType.BUSINESS_INCOME) businessIncome += amt;
      else if (tx.type === CashTxType.PERSONAL_INCOME) personalIncome += amt;
      else totalExpense += amt;
    }

    const totalIncome = businessIncome + personalIncome;
    const finalBalance = totalIncome - totalExpense;

    return {
      businessIncome,
      personalIncome,
      totalIncome,
      totalExpense,
      finalBalance,
      totalTransactions: filteredCashChronological.length,
    };
  }, [filteredCashChronological]);

  const businessIncomeByTitle = useMemo(() => {
    const map = new Map<string, { title: string; count: number; total: number }>();
    for (const tx of filteredCashChronological) {
      if (tx.type !== CashTxType.BUSINESS_INCOME) continue;
      const key = tx.title.trim() || 'Tanpa Keterangan';
      const current = map.get(key) ?? { title: key, count: 0, total: 0 };
      current.count += 1;
      current.total += safeLong(tx.amount);
      map.set(key, current);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filteredCashChronological]);

  const ledgerWithRunningBalance = useMemo(() => {
    let balance = 0;
    return filteredCashChronological.map((tx) => {
      const amt = safeLong(tx.amount);
      const terima = tx.type !== CashTxType.EXPENSE ? amt : 0;
      const bayar = tx.type === CashTxType.EXPENSE ? amt : 0;
      balance += terima - bayar;
      return {
        ...tx,
        terima,
        bayar,
        runningBalance: balance,
      };
    });
  }, [filteredCashChronological]);

  return (
    <div className="space-y-4">
      {/* Top Toolbar: Sub-View Switch + Period Filter */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 md:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-[#F5F7FB] border border-slate-200 rounded-xl">
            <button
              type="button"
              onClick={() => setSubView('sales')}
              className={`flex-1 sm:flex-none min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                subView === 'sales'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Penjualan HP & Operasional
            </button>
            <button
              type="button"
              onClick={() => setSubView('cash')}
              className={`flex-1 sm:flex-none min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                subView === 'cash'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rekap Kas & Pendapatan
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {subView === 'sales' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditingExpense(null);
                    setExpenseModalOpen(true);
                  }}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Fuel className="w-4 h-4 text-amber-600" />
                  <span>+ Biaya Operasional</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingSale(null);
                    setSaleModalOpen(true);
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#245EEA] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Catat Penjualan HP</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEditingCash(null);
                  setCashModalOpen(true);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#245EEA] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Catat Transaksi Kas</span>
              </button>
            )}
          </div>
        </div>

        {/* Period Filter Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2.5 border-t border-slate-100">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 shrink-0">
            <Calendar className="w-4 h-4 text-[#245EEA]" />
            <span>Periode:</span>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#F5F7FB] border border-slate-200 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => setPeriodMode('month')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                periodMode === 'month' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Bulanan
            </button>
            <button
              type="button"
              onClick={() => setPeriodMode('range')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                periodMode === 'range' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Rentang Tanggal
            </button>
            <button
              type="button"
              onClick={() => setPeriodMode('all')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                periodMode === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Semua
            </button>
          </div>

          {periodMode === 'month' && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="min-h-[40px] px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#245EEA]"
            />
          )}

          {periodMode === 'range' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={rangeStart}
                onChange={(e) => setRangeStart(e.target.value)}
                aria-label="Dari tanggal"
                className="min-h-[40px] px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#245EEA]"
              />
              <span className="text-xs text-slate-400">s/d</span>
              <input
                type="date"
                value={rangeEnd}
                onChange={(e) => setRangeEnd(e.target.value)}
                aria-label="Sampai tanggal"
                className="min-h-[40px] px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#245EEA]"
              />
            </div>
          )}
        </div>
      </div>

      {/* SUB-VIEW 1: PENJUALAN HP & BIAYA OPERASIONAL */}
      {subView === 'sales' && (
        <div className="space-y-4">
          {/* Ringkasan Penjualan Keseluruhan */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900 px-0.5">
              Ringkasan Penjualan Keseluruhan
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
                <LargeIconBadge icon={<Smartphone className="w-5 h-5" />} tone="blue" size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-500 leading-snug break-words">
                    Total HP Terjual
                  </p>
                  <p className="text-lg font-bold font-num text-slate-900 leading-snug break-words mt-0.5">
                    {salesSummary.totalUnits} unit
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
                <LargeIconBadge icon={<Layers className="w-5 h-5" />} tone="slate" size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-500 leading-snug break-words">
                    Total Modal HP
                  </p>
                  <p className="text-lg font-bold font-num text-slate-900 leading-snug break-words mt-0.5">
                    {formatRp(salesSummary.totalModal)}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
                <LargeIconBadge icon={<Coins className="w-5 h-5" />} tone="blue" size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-500 leading-snug break-words">
                    Total Penjualan HP
                  </p>
                  <p className="text-lg font-bold font-num text-[#245EEA] leading-snug break-words mt-0.5">
                    {formatRp(salesSummary.totalSales)}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
                <LargeIconBadge icon={<TrendingUp className="w-5 h-5" />} tone="green" size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-500 leading-snug break-words">
                    Keuntungan Kotor
                  </p>
                  <p
                    className={`text-lg font-bold font-num leading-snug break-words mt-0.5 ${
                      salesSummary.grossProfit >= 0 ? 'text-[#14804A]' : 'text-red-600'
                    }`}
                  >
                    {formatRp(salesSummary.grossProfit)}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
                <LargeIconBadge icon={<Fuel className="w-5 h-5" />} tone="amber" size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-500 leading-snug break-words">
                    Total Biaya Operasional
                  </p>
                  <p className="text-lg font-bold font-num text-amber-700 leading-snug break-words mt-0.5">
                    {formatRp(salesSummary.totalOperational)}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
                <LargeIconBadge
                  icon={<Wallet className="w-5 h-5" />}
                  tone={salesSummary.netProfit >= 0 ? 'green' : 'red'}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-500 leading-snug break-words">
                    Keuntungan Bersih
                  </p>
                  <p
                    className={`text-lg font-bold font-num leading-snug break-words mt-0.5 ${
                      salesSummary.netProfit >= 0 ? 'text-[#14804A]' : 'text-red-600'
                    }`}
                  >
                    {formatRp(salesSummary.netProfit)}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Ringkasan Cepat Per Brand (Langsung Terlihat, Klik untuk Rincian Unit) */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Ringkasan Cepat per Brand
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Ketuk baris brand untuk membuka daftar unit HP terjual beserta modal dan profitnya.
              </p>
            </div>

            {brandBreakdown.length === 0 ? (
              <EmptyState
                icon={<Smartphone className="w-6 h-6" />}
                title="Belum ada penjualan HP di periode ini"
                description="Catat penjualan unit HP untuk menghitung modal, omzet, dan keuntungan kotor secara otomatis."
                actionLabel="Catat Penjualan HP"
                onAction={() => {
                  setEditingSale(null);
                  setSaleModalOpen(true);
                }}
              />
            ) : (
              <div className="grid grid-cols-1 gap-2.5">
                {brandBreakdown.map((b) => {
                  const expanded = expandedBrands[b.brand] ?? false;
                  const lowerBrand = b.brand.trim().toLowerCase();
                  const isAppleBrand =
                    lowerBrand === 'apple' ||
                    lowerBrand === 'iphone' ||
                    lowerBrand === 'apple (iphone)';
                  const displayBrand = isAppleBrand ? 'IP' : b.brand;
                  const badgeInitials = isAppleBrand
                    ? 'IP'
                    : b.brand.slice(0, 2).toUpperCase();

                  return (
                    <div
                      key={b.brand}
                      className="border border-slate-200 rounded-2xl overflow-hidden bg-white"
                    >
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() =>
                          setExpandedBrands((prev) => ({
                            ...prev,
                            [b.brand]: !expanded,
                          }))
                        }
                        className="w-full p-3.5 flex items-start sm:items-center justify-between gap-3 bg-[#F5F7FB]/70 hover:bg-[#F5F7FB] text-left transition-colors"
                      >
                        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                          <LargeIconBadge initials={badgeInitials} tone="blue" size="md" />
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-sm font-bold text-slate-900 leading-snug break-words">
                              <span>
                                {displayBrand} · {b.units} unit laku ·{' '}
                              </span>
                              <span
                                className={`font-num ${
                                  b.profit >= 0 ? 'text-[#14804A]' : 'text-red-600'
                                }`}
                              >
                                Untung {formatRp(b.profit)}
                              </span>
                            </p>
                            <p className="text-xs text-slate-500 font-num leading-snug break-words">
                              Modal {formatRp(b.modal)} · Penjualan {formatRp(b.sales)}
                            </p>
                          </div>
                        </div>

                        <div className="pt-1 sm:pt-0 shrink-0">
                          {expanded ? (
                            <ChevronUp className="w-4 h-4 text-slate-500" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                      </button>

                      {expanded && (
                        <div className="divide-y divide-slate-100 border-t border-slate-200/70">
                          {b.items.map((item) => {
                            const profit = safeLong(item.sellPrice) - safeLong(item.modal);
                            return (
                              <div
                                key={item.id}
                                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-semibold text-slate-900 leading-snug break-words">
                                    {item.product}
                                  </p>
                                  <p className="text-xs text-slate-500 leading-snug break-words mt-0.5">
                                    {formatDateId(item.date)}
                                    {item.notes ? ` · ${item.notes}` : ''}
                                  </p>
                                  <p className="text-xs text-slate-600 font-num leading-snug break-words mt-0.5">
                                    Modal {formatRp(item.modal)} → Jual {formatRp(item.sellPrice)}
                                  </p>
                                </div>

                                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                                  <span
                                    className={`text-sm font-bold font-num ${
                                      profit >= 0 ? 'text-[#14804A]' : 'text-red-600'
                                    }`}
                                  >
                                    {profit >= 0 ? '+' : ''}
                                    {formatRp(profit)}
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingSale(item);
                                        setSaleModalOpen(true);
                                      }}
                                      aria-label="Edit penjualan"
                                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-[#245EEA] hover:bg-slate-100"
                                    >
                                      <Edit3 className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeleteSale(item)}
                                      aria-label="Hapus penjualan"
                                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Operational Expenses Section */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Biaya Operasional Terpisah ({filteredExpenses.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Bensin, ganti oli, packing, dll — mengurangi keuntungan kotor menjadi keuntungan bersih.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingExpense(null);
                  setExpenseModalOpen(true);
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah</span>
              </button>
            </div>

            {filteredExpenses.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-xl">
                Belum ada biaya operasional tercatat di periode ini.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                {filteredExpenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <LargeIconBadge icon={<Fuel className="w-5 h-5" />} tone="amber" size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{exp.title}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {exp.category} · {formatDateId(exp.date)}
                          {exp.notes ? ` · ${exp.notes}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold font-num text-amber-700">
                        -{formatRp(exp.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingExpense(exp);
                          setExpenseModalOpen(true);
                        }}
                        aria-label="Edit biaya operasional"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-[#245EEA] hover:bg-slate-100"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteExpense(exp)}
                        aria-label="Hapus biaya operasional"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SUB-VIEW 2: REKAP KAS & PENDAPATAN */}
      {subView === 'cash' && (
        <div className="space-y-4">
          {/* 6-Card Cash Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
              <LargeIconBadge icon={<TrendingUp className="w-5 h-5" />} tone="green" size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-500 leading-snug break-words">
                  Pendapatan Bisnis
                </p>
                <p className="text-lg font-bold font-num text-[#14804A] leading-snug break-words mt-0.5">
                  {formatRp(cashSummary.businessIncome)}
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
              <LargeIconBadge icon={<ArrowDownLeft className="w-5 h-5" />} tone="blue" size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-500 leading-snug break-words">
                  Uang Masuk Pribadi
                </p>
                <p className="text-lg font-bold font-num text-[#245EEA] leading-snug break-words mt-0.5">
                  {formatRp(cashSummary.personalIncome)}
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
              <LargeIconBadge icon={<Coins className="w-5 h-5" />} tone="green" size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-500 leading-snug break-words">
                  Total Uang Masuk
                </p>
                <p className="text-lg font-bold font-num text-slate-900 leading-snug break-words mt-0.5">
                  {formatRp(cashSummary.totalIncome)}
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
              <LargeIconBadge icon={<ArrowUpRight className="w-5 h-5" />} tone="red" size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-500 leading-snug break-words">
                  Total Pengeluaran
                </p>
                <p className="text-lg font-bold font-num text-red-600 leading-snug break-words mt-0.5">
                  {formatRp(cashSummary.totalExpense)}
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
              <LargeIconBadge
                icon={<Wallet className="w-5 h-5" />}
                tone={cashSummary.finalBalance >= 0 ? 'blue' : 'red'}
                size="md"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-500 leading-snug break-words">
                  Saldo Akhir
                </p>
                <p
                  className={`text-lg font-bold font-num leading-snug break-words mt-0.5 ${
                    cashSummary.finalBalance >= 0 ? 'text-[#245EEA]' : 'text-red-600'
                  }`}
                >
                  {formatRp(cashSummary.finalBalance)}
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
              <LargeIconBadge icon={<Receipt className="w-5 h-5" />} tone="slate" size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-500 leading-snug break-words">
                  Total Transaksi
                </p>
                <p className="text-lg font-bold font-num text-slate-900 leading-snug break-words mt-0.5">
                  {cashSummary.totalTransactions} transaksi
                </p>
              </div>
            </div>
          </div>

          {/* Rekap Pendapatan Bisnis per Nama/Catatan */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Rekap Pendapatan Bisnis per Nama / Catatan
            </h3>
            {businessIncomeByTitle.length === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada catatan pendapatan bisnis di periode ini.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {businessIncomeByTitle.map((grp) => (
                  <div
                    key={grp.title}
                    className="p-3.5 rounded-xl bg-[#F5F7FB] border border-slate-200/80 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 leading-snug break-words">
                        {grp.title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{grp.count} transaksi</p>
                    </div>
                    <span className="text-sm font-bold font-num text-[#14804A] shrink-0">
                      {formatRp(grp.total)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Rekap Kas Gabungan Berurutan Tanggal dengan Terima, Bayar, Saldo Berjalan */}
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Rekap Kas Gabungan (Urutan Tanggal)
                </h3>
                <p className="text-xs text-slate-500">
                  Kolom terima, bayar, dan saldo berjalan dihitung berurutan.
                </p>
              </div>
            </div>

            {ledgerWithRunningBalance.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Wallet className="w-6 h-6" />}
                  title="Belum ada transaksi kas"
                  description="Catat pendapatan bisnis, uang masuk pribadi, atau pengeluaran harian di periode ini."
                  actionLabel="Catat Transaksi Kas"
                  onAction={() => {
                    setEditingCash(null);
                    setCashModalOpen(true);
                  }}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[680px]">
                  <thead>
                    <tr className="bg-[#F5F7FB] border-b border-slate-200 text-[11px] font-bold text-slate-600">
                      <th className="py-2.5 px-4">Tanggal & Keterangan</th>
                      <th className="py-2.5 px-3">Kategori</th>
                      <th className="py-2.5 px-3 text-right">Terima</th>
                      <th className="py-2.5 px-3 text-right">Bayar</th>
                      <th className="py-2.5 px-4 text-right">Saldo Berjalan</th>
                      <th className="py-2.5 px-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {ledgerWithRunningBalance.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-900">{row.title}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {formatDateId(row.date)}
                            {row.notes ? ` · ${row.notes}` : ''}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-slate-600 font-medium whitespace-nowrap">
                          {row.type}
                        </td>
                        <td className="py-3 px-3 text-right font-num font-bold text-[#14804A] whitespace-nowrap">
                          {row.terima > 0 ? formatRp(row.terima) : '-'}
                        </td>
                        <td className="py-3 px-3 text-right font-num font-bold text-red-600 whitespace-nowrap">
                          {row.bayar > 0 ? formatRp(row.bayar) : '-'}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-num font-bold whitespace-nowrap ${
                            row.runningBalance >= 0 ? 'text-slate-900' : 'text-red-600'
                          }`}
                        >
                          {formatRp(row.runningBalance)}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCash(row);
                                setCashModalOpen(true);
                              }}
                              aria-label="Edit transaksi"
                              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-[#245EEA] hover:bg-slate-100"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteCash(row)}
                              aria-label="Hapus transaksi"
                              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Sale Form Modal */}
      <SaleFormModal
        open={saleModalOpen}
        onClose={() => {
          setSaleModalOpen(false);
          setEditingSale(null);
        }}
        brands={db.brands.map((b) => b.name)}
        editingSale={editingSale}
        onSave={(payload) => {
          const nowIso = new Date().toISOString();
          onUpdateDb((prev) => {
            if (editingSale) {
              return {
                ...prev,
                sales: prev.sales.map((s) => (s.id === editingSale.id ? { ...s, ...payload } : s)),
              };
            }
            return {
              ...prev,
              sales: [{ id: createId('sls'), ...payload, createdAt: nowIso }, ...prev.sales],
            };
          }, editingSale ? 'Penjualan HP diperbarui' : 'Penjualan HP dicatat');
          setSaleModalOpen(false);
          setEditingSale(null);
        }}
      />

      {/* Operational Expense Form Modal */}
      <ExpenseFormModal
        open={expenseModalOpen}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        editingExpense={editingExpense}
        onSave={(payload) => {
          const nowIso = new Date().toISOString();
          onUpdateDb((prev) => {
            if (editingExpense) {
              return {
                ...prev,
                operationalExpenses: prev.operationalExpenses.map((e) =>
                  e.id === editingExpense.id ? { ...e, ...payload } : e,
                ),
              };
            }
            return {
              ...prev,
              operationalExpenses: [
                { id: createId('exp'), ...payload, createdAt: nowIso },
                ...prev.operationalExpenses,
              ],
            };
          }, editingExpense ? 'Biaya operasional diperbarui' : 'Biaya operasional dicatat');
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
      />

      {/* Cash Transaction Form Modal */}
      <CashFormModal
        open={cashModalOpen}
        onClose={() => {
          setCashModalOpen(false);
          setEditingCash(null);
        }}
        editingCash={editingCash}
        onSave={(payload) => {
          const nowIso = new Date().toISOString();
          onUpdateDb((prev) => {
            if (editingCash) {
              return {
                ...prev,
                cashTransactions: prev.cashTransactions.map((c) =>
                  c.id === editingCash.id ? { ...c, ...payload } : c,
                ),
              };
            }
            return {
              ...prev,
              cashTransactions: [
                { id: createId('csh'), ...payload, createdAt: nowIso },
                ...prev.cashTransactions,
              ],
            };
          }, editingCash ? 'Transaksi kas diperbarui' : 'Transaksi kas dicatat');
          setCashModalOpen(false);
          setEditingCash(null);
        }}
      />

      {/* Delete Confirmations */}
      <ConfirmDialog
        open={deleteSale !== null}
        title="Hapus Catatan Penjualan?"
        message={`Penjualan "${deleteSale?.product ?? ''}" akan dihapus dari rekap penjualan.`}
        onConfirm={() => {
          if (!deleteSale) return;
          const id = deleteSale.id;
          onUpdateDb(
            (prev) => ({ ...prev, sales: prev.sales.filter((s) => s.id !== id) }),
            'Penjualan HP dihapus',
          );
          setDeleteSale(null);
        }}
        onCancel={() => setDeleteSale(null)}
      />

      <ConfirmDialog
        open={deleteExpense !== null}
        title="Hapus Biaya Operasional?"
        message={`Biaya "${deleteExpense?.title ?? ''}" akan dihapus.`}
        onConfirm={() => {
          if (!deleteExpense) return;
          const id = deleteExpense.id;
          onUpdateDb(
            (prev) => ({
              ...prev,
              operationalExpenses: prev.operationalExpenses.filter((e) => e.id !== id),
            }),
            'Biaya operasional dihapus',
          );
          setDeleteExpense(null);
        }}
        onCancel={() => setDeleteExpense(null)}
      />

      <ConfirmDialog
        open={deleteCash !== null}
        title="Hapus Transaksi Kas?"
        message={`Transaksi "${deleteCash?.title ?? ''}" akan dihapus dari buku kas.`}
        onConfirm={() => {
          if (!deleteCash) return;
          const id = deleteCash.id;
          onUpdateDb(
            (prev) => ({
              ...prev,
              cashTransactions: prev.cashTransactions.filter((c) => c.id !== id),
            }),
            'Transaksi kas dihapus',
          );
          setDeleteCash(null);
        }}
        onCancel={() => setDeleteCash(null)}
      />
    </div>
  );
};

interface SaleFormModalProps {
  open: boolean;
  onClose: () => void;
  brands: string[];
  editingSale: PhoneSale | null;
  onSave: (payload: Omit<PhoneSale, 'id' | 'createdAt'>) => void;
}

const SaleFormModal: React.FC<SaleFormModalProps> = ({
  open,
  onClose,
  brands,
  editingSale,
  onSave,
}) => {
  const [brand, setBrand] = useState('');
  const [product, setProduct] = useState('');
  const [date, setDate] = useState(todayDateStr());
  const [modal, setModal] = useState(0);
  const [sellPrice, setSellPrice] = useState(0);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    setBrand(editingSale?.brand ?? brands[0] ?? 'Apple');
    setProduct(editingSale?.product ?? '');
    setDate(editingSale?.date ?? todayDateStr());
    setModal(editingSale?.modal ?? 0);
    setSellPrice(editingSale?.sellPrice ?? 0);
    setNotes(editingSale?.notes ?? '');
  }, [open, editingSale, brands]);

  const autoProfit = safeLong(sellPrice) - safeLong(modal);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!brand.trim() || !product.trim()) return;
    onSave({
      brand: brand.trim(),
      product: product.trim(),
      date,
      modal: safeLong(modal),
      sellPrice: safeLong(sellPrice),
      notes: notes.trim() || undefined,
    });
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={editingSale ? 'Edit Penjualan HP' : 'Catat Penjualan HP per Unit'}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Brand <span className="text-red-500">*</span>
            </label>
            <input
              list="sale-brand-list"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              required
              placeholder="Apple, Samsung..."
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
            />
            <datalist id="sale-brand-list">
              {brands.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tanggal</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:border-[#245EEA]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Produk / Tipe Unit <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={product}
            onChange={(e) => setProduct(e.target.value)}
            required
            placeholder="Contoh: iPhone 13 128GB Midnight iBox"
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <RupiahInput
            id="sale-modal"
            label="Modal Unit"
            value={modal}
            onChange={setModal}
            required
          />
          <RupiahInput
            id="sale-price"
            label="Harga Jual"
            value={sellPrice}
            onChange={setSellPrice}
            required
          />
        </div>

        <div className="p-3.5 rounded-xl bg-[#F5F7FB] border border-slate-200 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-600">Keuntungan Unit (Otomatis)</span>
          <span
            className={`text-base font-bold font-num ${
              autoProfit >= 0 ? 'text-[#14804A]' : 'text-red-600'
            }`}
          >
            {autoProfit >= 0 ? '+' : ''}
            {formatRp(autoProfit)}
          </span>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Catatan (Opsional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: Jual ke reseller Roxy / pembeli direct"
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
            Simpan Penjualan
          </button>
        </div>
      </form>
    </ModalSheet>
  );
};

interface ExpenseFormModalProps {
  open: boolean;
  onClose: () => void;
  editingExpense: OperationalExpense | null;
  onSave: (payload: Omit<OperationalExpense, 'id' | 'createdAt'>) => void;
}

const ExpenseFormModal: React.FC<ExpenseFormModalProps> = ({
  open,
  onClose,
  editingExpense,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Transportasi');
  const [date, setDate] = useState(todayDateStr());
  const [amount, setAmount] = useState(0);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    setTitle(editingExpense?.title ?? '');
    setCategory(editingExpense?.category ?? 'Transportasi');
    setDate(editingExpense?.date ?? todayDateStr());
    setAmount(editingExpense?.amount ?? 0);
    setNotes(editingExpense?.notes ?? '');
  }, [open, editingExpense]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || safeLong(amount) <= 0) return;
    onSave({
      title: title.trim(),
      category: category.trim() || 'Operasional',
      date,
      amount: safeLong(amount),
      notes: notes.trim() || undefined,
    });
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={editingExpense ? 'Edit Biaya Operasional' : 'Tambah Biaya Operasional'}
      subtitle="Tidak dimasukkan ke modal HP, langsung mengurangi keuntungan kotor."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Nama Biaya <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            placeholder="Contoh: Bensin COD / Ganti Oli Motor"
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kategori</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:border-[#245EEA]"
            >
              <option value="Transportasi">Transportasi / Bensin</option>
              <option value="Perawatan Kendaraan">Perawatan Kendaraan / Oli</option>
              <option value="Perlengkapan">Perlengkapan & Packing</option>
              <option value="Ongkir / Kurir">Ongkir / Kurir</option>
              <option value="Operasional Lain">Operasional Lain</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tanggal</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:border-[#245EEA]"
            />
          </div>
        </div>

        <RupiahInput
          id="expense-amount"
          label="Nominal Biaya"
          value={amount}
          onChange={setAmount}
          required
        />

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Catatan (Opsional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Keterangan tambahan..."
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
            Simpan Biaya
          </button>
        </div>
      </form>
    </ModalSheet>
  );
};

interface CashFormModalProps {
  open: boolean;
  onClose: () => void;
  editingCash: CashTransaction | null;
  onSave: (payload: Omit<CashTransaction, 'id' | 'createdAt'>) => void;
}

const CashFormModal: React.FC<CashFormModalProps> = ({
  open,
  onClose,
  editingCash,
  onSave,
}) => {
  const [type, setType] = useState<CashTxType>(CashTxType.BUSINESS_INCOME);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayDateStr());
  const [amount, setAmount] = useState(0);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    setType(editingCash?.type ?? CashTxType.BUSINESS_INCOME);
    setTitle(editingCash?.title ?? '');
    setDate(editingCash?.date ?? todayDateStr());
    setAmount(editingCash?.amount ?? 0);
    setNotes(editingCash?.notes ?? '');
  }, [open, editingCash]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || safeLong(amount) <= 0) return;
    onSave({
      type,
      title: title.trim(),
      date,
      amount: safeLong(amount),
      notes: notes.trim() || undefined,
    });
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={editingCash ? 'Edit Transaksi Kas' : 'Catat Transaksi Kas'}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Jenis Transaksi
          </label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as CashTxType)}
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:border-[#245EEA]"
          >
            <option value={CashTxType.BUSINESS_INCOME}>Pendapatan Bisnis / Dana</option>
            <option value={CashTxType.PERSONAL_INCOME}>Uang Masuk Pribadi</option>
            <option value={CashTxType.EXPENSE}>Pengeluaran Pribadi / Kegiatan</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            {type === CashTxType.BUSINESS_INCOME
              ? 'Nama / Sumber Pendapatan Bisnis'
              : 'Nama / Keterangan Transaksi'}{' '}
            <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            placeholder={
              type === CashTxType.BUSINESS_INCOME
                ? 'Contoh: Profit Penjualan HP atau Komisi Reseller'
                : 'Contoh: Saldo Tambahan atau Pengeluaran Harian'
            }
            className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#245EEA]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <RupiahInput
            id="cash-amount"
            label="Nominal (Rupiah)"
            value={amount}
            onChange={setAmount}
            required
          />
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tanggal</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:border-[#245EEA]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Catatan Tambahan (Opsional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Detail transaksi..."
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
            Simpan Transaksi
          </button>
        </div>
      </form>
    </ModalSheet>
  );
};
