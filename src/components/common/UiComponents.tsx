import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { formatInputDigits, safeLong } from '../../utils/format';

export type BadgeTone = 'blue' | 'green' | 'amber' | 'red' | 'slate' | 'indigo';

const TONE_CLASSES: Record<BadgeTone, string> = {
  blue: 'bg-[#245EEA]/10 text-[#245EEA] border-[#245EEA]/15',
  green: 'bg-[#14804A]/10 text-[#14804A] border-[#14804A]/15',
  amber: 'bg-amber-500/12 text-amber-700 border-amber-500/20',
  red: 'bg-red-500/10 text-red-600 border-red-500/15',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  indigo: 'bg-indigo-500/10 text-indigo-700 border-indigo-500/15',
};

interface LargeIconBadgeProps {
  icon?: React.ReactNode;
  initials?: string;
  tone?: BadgeTone;
  size?: 'md' | 'lg';
}

export const LargeIconBadge: React.FC<LargeIconBadgeProps> = ({
  icon,
  initials,
  tone = 'blue',
  size = 'lg',
}) => {
  // Consistent 44px–52px large icon/avatar badge
  const sizeClass = size === 'lg' ? 'w-12 h-12 text-base' : 'w-11 h-11 text-sm';
  return (
    <div
      className={`${sizeClass} shrink-0 rounded-2xl border flex items-center justify-center font-display font-bold select-none ${TONE_CLASSES[tone]}`}
    >
      {icon ?? initials}
    </div>
  );
};

interface ModalSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const ModalSheet: React.FC<ModalSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'md:max-w-xl',
  children,
  footer,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`relative z-10 w-full ${maxWidthClass} max-h-[92dvh] md:max-h-[88dvh] bg-white rounded-t-3xl md:rounded-2xl border border-slate-200 shadow-xl flex flex-col overflow-hidden`}
      >
        <div className="md:hidden pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300" />
        </div>
        <div className="flex items-start justify-between gap-3 px-5 py-3.5 border-b border-slate-100 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base md:text-lg font-bold text-slate-900 truncate">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="min-h-[44px] min-w-[44px] -mr-2 -my-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

interface RupiahInputProps {
  id?: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  required?: boolean;
  hint?: string;
}

export const RupiahInput: React.FC<RupiahInputProps> = ({
  id,
  label,
  value,
  onChange,
  placeholder = '0',
  required = false,
  hint,
}) => {
  const display = value > 0 ? formatInputDigits(String(value)) : '';

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '');
    onChange(digits ? safeLong(digits) : 0);
  };

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-slate-700 mb-1.5">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="relative flex items-center">
        <span className="absolute left-3.5 text-xs font-semibold text-slate-500 select-none">Rp</span>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          value={display}
          onChange={handleChange}
          placeholder={placeholder}
          required={required}
          className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-num font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#245EEA] focus:ring-2 focus:ring-[#245EEA]/15"
        />
      </div>
      {hint && <p className="text-[11px] text-slate-500 mt-1">{hint}</p>}
    </div>
  );
};

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Hapus',
  destructive = true,
  onConfirm,
  onCancel,
}) => {
  return (
    <ModalSheet open={open} onClose={onCancel} title={title} maxWidthClass="md:max-w-sm">
      <p className="text-sm text-slate-600 leading-relaxed">{message}</p>
      <div className="flex items-center justify-end gap-2.5 mt-5">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-white transition-colors ${
            destructive
              ? 'bg-red-600 hover:bg-red-700'
              : 'bg-[#245EEA] hover:bg-[#1D4ED8]'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </ModalSheet>
  );
};

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center flex flex-col items-center">
    <LargeIconBadge icon={icon} tone="slate" size="lg" />
    <h3 className="text-base font-bold text-slate-900 mt-4">{title}</h3>
    <p className="text-sm text-slate-500 mt-1 max-w-sm">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#245EEA] text-white text-sm font-semibold hover:bg-[#1D4ED8] transition-colors"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
