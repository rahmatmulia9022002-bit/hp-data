import React, { useMemo } from 'react';
import {
  Bell,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  History,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Tag,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { ActivityLog, Contact } from '../../types/models';
import {
  buildWhatsAppUrl,
  formatDateId,
  formatDateTimeId,
  formatRp,
  isReminderDue,
} from '../../utils/format';
import { contactsToVcf, downloadTextFile } from '../../utils/vcf';
import { LargeIconBadge, ModalSheet } from '../common/UiComponents';

interface ContactDetailSheetProps {
  open: boolean;
  onClose: () => void;
  contact: Contact | null;
  activities: ActivityLog[];
  onWhatsAppClick: (contact: Contact) => void;
  onEditContact: (contact: Contact) => void;
  onDeleteContact: (contact: Contact) => void;
  onAddActivity: (contactId: string) => void;
  onClearReminder: (contactId: string) => void;
}

export const ContactDetailSheet: React.FC<ContactDetailSheetProps> = ({
  open,
  onClose,
  contact,
  activities,
  onWhatsAppClick,
  onEditContact,
  onDeleteContact,
  onAddActivity,
  onClearReminder,
}) => {
  const contactActivities = useMemo(() => {
    if (!contact) return [];
    return activities
      .filter((a) => a.contactId === contact.id)
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [contact, activities]);

  if (!contact) return null;

  const initials = contact.name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  const due = isReminderDue(contact.reminderDate);

  const handleExportSingleVcf = () => {
    const vcf = contactsToVcf([contact]);
    const safeName = contact.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadTextFile(`${safeName || 'kontak'}.vcf`, vcf, 'text/vcard;charset=utf-8');
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={contact.name}
      subtitle={`${contact.category} · ${contact.status}`}
      maxWidthClass="md:max-w-2xl"
    >
      <div className="space-y-5">
        {/* Header & Primary Quick Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-start gap-3.5">
            <LargeIconBadge initials={initials || 'K'} tone="blue" size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{contact.city}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                  <span>Sumber: {contact.source || '-'}</span>
                </span>
              </div>
              {contact.lastContactedAt && (
                <p className="text-[11px] text-slate-500 mt-1">
                  Terakhir dihubungi: {formatDateTimeId(contact.lastContactedAt)}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {contact.phonePrimary && (
              <a
                href={buildWhatsAppUrl(contact.phonePrimary, `Halo ${contact.name}, `)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onWhatsAppClick(contact)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#14804A] hover:bg-[#106B3E] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleExportSingleVcf}
              title="Ekspor VCF satuan"
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>VCF</span>
            </button>
            <button
              type="button"
              onClick={() => onEditContact(contact)}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 transition-colors"
            >
              <Edit3 className="w-4 h-4" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => onDeleteContact(contact)}
              aria-label="Hapus kontak"
              className="min-h-[40px] min-w-[40px] px-2.5 py-2 rounded-xl border border-red-200 bg-white text-red-600 hover:bg-red-50 inline-flex items-center justify-center transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Contact Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="p-3.5 rounded-2xl bg-[#F5F7FB] border border-slate-200/80 space-y-2">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Phone className="w-3.5 h-3.5 text-[#245EEA]" />
              <span className="font-semibold text-slate-700">Nomor Telepon</span>
            </div>
            <p className="font-num text-sm font-bold text-slate-900">{contact.phonePrimary || '-'}</p>
            {contact.phoneAlt && (
              <p className="text-xs text-slate-600 font-num">Alternatif: {contact.phoneAlt}</p>
            )}
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F5F7FB] border border-slate-200/80 space-y-2">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <MapPin className="w-3.5 h-3.5 text-[#245EEA]" />
              <span className="font-semibold text-slate-700">Alamat & Kota</span>
            </div>
            <p className="text-sm font-semibold text-slate-900">{contact.city}</p>
            {contact.address && <p className="text-xs text-slate-600">{contact.address}</p>}
          </div>
        </div>

        {/* Tags & Notes */}
        {(contact.tags.length > 0 || contact.notes) && (
          <div className="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-2">
            {contact.tags.length > 0 && (
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{contact.tags.join(' · ')}</span>
              </div>
            )}
            {contact.notes && (
              <p className="text-xs text-slate-700 leading-relaxed">{contact.notes}</p>
            )}
          </div>
        )}

        {/* Reminder Card */}
        {contact.reminderDate && (
          <div
            className={`p-3.5 rounded-2xl border flex items-start justify-between gap-3 ${
              due ? 'bg-amber-50 border-amber-200' : 'bg-[#245EEA]/5 border-[#245EEA]/20'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <Bell
                className={`w-4 h-4 mt-0.5 shrink-0 ${due ? 'text-amber-700' : 'text-[#245EEA]'}`}
              />
              <div>
                <p className={`text-xs font-bold ${due ? 'text-amber-800' : 'text-[#245EEA]'}`}>
                  {due ? 'Pengingat Jatuh Tempo' : 'Jadwal Pengingat'} · {formatDateId(contact.reminderDate)}
                </p>
                {contact.reminderNote && (
                  <p className="text-xs text-slate-700 mt-0.5">{contact.reminderNote}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onClearReminder(contact.id)}
              className="min-h-[36px] px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#14804A] hover:bg-slate-50 inline-flex items-center gap-1 shrink-0"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Selesai</span>
            </button>
          </div>
        )}

        {/* Activity Timeline for this Contact */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-slate-500" />
              <h3 className="text-sm font-bold text-slate-900">
                Riwayat Aktivitas ({contactActivities.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onAddActivity(contact.id)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#245EEA] text-white text-xs font-semibold hover:bg-[#1D4ED8] inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Aktivitas</span>
            </button>
          </div>

          {contactActivities.length === 0 ? (
            <div className="p-5 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
              Belum ada aktivitas jual beli atau komunikasi dengan kontak ini.
            </div>
          ) : (
            <div className="space-y-2">
              {contactActivities.map((act) => (
                <div
                  key={act.id}
                  className="p-3 rounded-2xl border border-slate-200 bg-white flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-bold text-[#245EEA]">{act.type}</span>
                      {act.phoneTitle && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-slate-800">{act.phoneTitle}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Calendar className="w-3 h-3" />
                        <span>{formatDateId(act.date)}</span>
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{act.notes}</p>
                  </div>
                  {act.amount !== undefined && act.amount > 0 && (
                    <span className="text-xs font-bold font-num text-[#14804A] shrink-0">
                      {formatRp(act.amount)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ModalSheet>
  );
};
