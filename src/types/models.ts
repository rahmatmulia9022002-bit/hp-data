export enum ConditionCategory {
  NEW = 'Baru',
  USED_NORMAL = 'Bekas - Kondisi Normal',
  USED_DEFECT = 'Bekas - Ada Minus',
  DAMAGED = 'Rusak',
}

export enum ContactCategory {
  CUSTOMER = 'Pelanggan',
  SUPPLIER = 'Penjual / Supplier',
  RESELLER = 'Reseller',
  FRIEND = 'Teman / Kenalan',
  OTHER = 'Lainnya',
}

export enum RelationshipStatus {
  ACTIVE = 'Aktif',
  PROSPECT = 'Prospek',
  VIP = 'Pelanggan Tetap',
  INACTIVE = 'Jarang Aktif',
}

export enum ActivityType {
  BUY_PHONE = 'Beli HP',
  SELL_PHONE = 'Jual HP',
  NEGOTIATION = 'Negosiasi',
  ASK_STOCK = 'Tanya stok',
  FOLLOW_UP = 'Follow-up',
  COMMUNICATION = 'Komunikasi',
}

export enum CashTxType {
  BUSINESS_INCOME = 'Pendapatan Bisnis',
  PERSONAL_INCOME = 'Uang Masuk Pribadi',
  EXPENSE = 'Pengeluaran',
}

export interface BrandItem {
  id: string;
  name: string;
  order: number;
  series: string[];
}

export interface Reseller {
  id: string;
  name: string;
  whatsapp: string;
  city: string;
  notes?: string;
}

export interface PhoneModel {
  id: string;
  brand: string;
  series: string;
  name: string;
  variant: string;
  condition: ConditionCategory;
  isFavorite: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PhoneOffer {
  id: string;
  phoneId: string;
  resellerId: string;
  price: number; // Integer Rupiah (safe up to 9e15, equivalent to Long)
  notes?: string;
  confirmedAt: string; // ISO date string
  updatedAt: string;
}

export interface PriceHistoryEntry {
  id: string;
  phoneId: string;
  resellerId: string;
  resellerName: string;
  price: number;
  recordedAt: string;
  note?: string;
}

export interface Contact {
  id: string;
  name: string;
  category: ContactCategory;
  phonePrimary: string;
  phoneAlt?: string;
  city: string;
  address?: string;
  source: string;
  status: RelationshipStatus;
  tags: string[];
  notes?: string;
  reminderDate?: string; // YYYY-MM-DD
  reminderNote?: string;
  lastContactedAt?: string; // ISO timestamp
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  contactId: string;
  contactName: string;
  type: ActivityType;
  phoneTitle?: string;
  amount?: number;
  date: string; // YYYY-MM-DD
  notes: string;
  createdAt: string;
}

export interface PhoneSale {
  id: string;
  brand: string;
  product: string;
  date: string; // YYYY-MM-DD
  modal: number;
  sellPrice: number;
  notes?: string;
  createdAt: string;
}

export interface OperationalExpense {
  id: string;
  title: string;
  category: string;
  date: string; // YYYY-MM-DD
  amount: number;
  notes?: string;
  createdAt: string;
}

export interface CashTransaction {
  id: string;
  type: CashTxType;
  title: string; // nama/catatan pendapatan bisnis atau keterangan transaksi
  date: string; // YYYY-MM-DD
  amount: number;
  notes?: string;
  createdAt: string;
}

export interface AppDatabase {
  version: number;
  brands: BrandItem[];
  resellers: Reseller[];
  phones: PhoneModel[];
  offers: PhoneOffer[];
  priceHistory: PriceHistoryEntry[];
  contacts: Contact[];
  activities: ActivityLog[];
  sales: PhoneSale[];
  operationalExpenses: OperationalExpense[];
  cashTransactions: CashTransaction[];
}
