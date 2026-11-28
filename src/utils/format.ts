const DAY_MS = 24 * 60 * 60 * 1000;
export const OFFER_STALE_DAYS = 7;

export function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function safeLong(value: number | string | undefined | null): number {
  if (value === undefined || value === null || value === '') return 0;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 0;
    return Math.trunc(value);
  }
  const cleaned = value.replace(/[^\d-]/g, '');
  if (!cleaned || cleaned === '-') return 0;
  const parsed = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(Math.max(parsed, -Number.MAX_SAFE_INTEGER), Number.MAX_SAFE_INTEGER);
}

export function formatRp(amount: number): string {
  const val = safeLong(amount);
  const abs = Math.abs(val);
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  return val < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function formatRpShort(amount: number): string {
  const val = safeLong(amount);
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '')} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(2).replace(/\.?0+$/, '')} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${(abs / 1_000).toFixed(0)} rb`;
  }
  return `${sign}Rp ${abs}`;
}

export function formatInputDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  const num = Number.parseInt(digits, 10);
  if (!Number.isFinite(num)) return '';
  return new Intl.NumberFormat('id-ID').format(num);
}

export function todayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateId(dateInput?: string | null): string {
  if (!dateInput) return '-';
  const d = new Date(dateInput.length === 10 ? `${dateInput}T00:00:00` : dateInput);
  if (Number.isNaN(d.getTime())) return dateInput;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatDateTimeId(dateInput?: string | null): string {
  if (!dateInput) return '-';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return dateInput;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function daysSince(isoOrDate: string): number {
  const target = new Date(isoOrDate.length === 10 ? `${isoOrDate}T00:00:00` : isoOrDate);
  if (Number.isNaN(target.getTime())) return 0;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  return Math.max(0, Math.floor((startOfToday - startOfTarget) / DAY_MS));
}

export function isOfferStale(confirmedAt: string): boolean {
  return daysSince(confirmedAt) > OFFER_STALE_DAYS;
}

export function formatOfferAge(confirmedAt: string): string {
  const days = daysSince(confirmedAt);
  if (days === 0) return 'Hari ini';
  if (days === 1) return '1 hari lalu';
  return `${days} hari lalu`;
}

export function isReminderDue(reminderDate?: string): boolean {
  if (!reminderDate) return false;
  return reminderDate <= todayDateStr();
}

export function normalizeWhatsAppNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string, text?: string): string {
  const normalized = normalizeWhatsAppNumber(phone);
  if (!normalized) return '#';
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${normalized}${query}`;
}
