import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  FolderSync,
  History,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Tag,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  ActivityLog,
  ActivityType,
  AppDatabase,
  Contact,
  ContactCategory,
} from '../../types/models';
import {
  buildWhatsAppUrl,
  createId,
  formatDateId,
  formatDateTimeId,
  formatRp,
  isReminderDue,
} from '../../utils/format';
import { mergeDatabases, normalizeDatabase } from '../../db/database';
import { ConfirmDialog, EmptyState, LargeIconBadge } from '../common/UiComponents';
import { ContactDetailSheet } from './ContactDetailSheet';
import { ActivityFormModal, BackupVcfModal, ContactFormModal } from './ContactForms';

type ContactSubView = 'contacts' | 'activities' | 'reminders';
type ContactSortKey =
  | 'newest'
  | 'oldest'
  | 'name_asc'
  | 'name_desc'
  | 'updated_desc'
  | 'contacted_desc'
  | 'reminder_asc';

interface KontakTabProps {
  db: AppDatabase;
  onUpdateDb: (updater: (prev: AppDatabase) => AppDatabase, toastMsg?: string) => void;
}

export const KontakTab: React.FC<KontakTabProps> = ({ db, onUpdateDb }) => {
  const [subView, setSubView] = useState<ContactSubView>('contacts');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ContactCategory>('ALL');
  const [sortBy, setSortBy] = useState<ContactSortKey>('newest');
  const [activityTypeFilter, setActivityTypeFilter] = useState<'ALL' | ActivityType>('ALL');

  const [detailContactId, setDetailContactId] = useState<string | null>(null);
  const [contactFormOpen, setContactFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);

  const [activityFormOpen, setActivityFormOpen] = useState(false);
  const [activityDefaultContactId, setActivityDefaultContactId] = useState<string | undefined>(
    undefined,
  );
  const [backupModalOpen, setBackupModalOpen] = useState(false);

  const [deleteTargetContact, setDeleteTargetContact] = useState<Contact | null>(null);
  const [deleteTargetActivity, setDeleteTargetActivity] = useState<ActivityLog | null>(null);

  const stats = useMemo(() => {
    const totalContacts = db.contacts.length;
    const customerCount = db.contacts.filter(
      (c) => c.category === ContactCategory.CUSTOMER,
    ).length;
    const dueReminders = db.contacts.filter((c) => isReminderDue(c.reminderDate)).length;
    return { totalContacts, customerCount, dueReminders };
  }, [db.contacts]);

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = db.contacts.filter((c) => {
      if (categoryFilter !== 'ALL' && c.category !== categoryFilter) return false;
      if (q) {
        const hay =
          `${c.name} ${c.phonePrimary} ${c.phoneAlt ?? ''} ${c.city} ${c.tags.join(' ')} ${c.notes ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return a.createdAt.localeCompare(b.createdAt);
        case 'name_asc':
          return a.name.localeCompare(b.name);
        case 'name_desc':
          return b.name.localeCompare(a.name);
        case 'updated_desc':
          return b.updatedAt.localeCompare(a.updatedAt);
        case 'contacted_desc':
          return (b.lastContactedAt ?? '').localeCompare(a.lastContactedAt ?? '');
        case 'reminder_asc': {
          if (!a.reminderDate && !b.reminderDate) return a.name.localeCompare(b.name);
          if (!a.reminderDate) return 1;
          if (!b.reminderDate) return -1;
          return a.reminderDate.localeCompare(b.reminderDate);
        }
        case 'newest':
        default:
          return b.createdAt.localeCompare(a.createdAt);
      }
    });
  }, [db.contacts, search, categoryFilter, sortBy]);

  const filteredActivities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...db.activities]
      .filter((a) => {
        if (activityTypeFilter !== 'ALL' && a.type !== activityTypeFilter) return false;
        if (q) {
          const hay = `${a.contactName} ${a.phoneTitle ?? ''} ${a.notes} ${a.type}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [db.activities, activityTypeFilter, search]);

  const reminderContacts = useMemo(() => {
    return db.contacts
      .filter((c) => Boolean(c.reminderDate))
      .sort((a, b) => (a.reminderDate ?? '').localeCompare(b.reminderDate ?? ''));
  }, [db.contacts]);

  const detailContact = useMemo(
    () => db.contacts.find((c) => c.id === detailContactId) ?? null,
    [db.contacts, detailContactId],
  );

  const handleWhatsAppContact = (contact: Contact) => {
    const nowIso = new Date().toISOString();
    onUpdateDb((prev) => ({
      ...prev,
      contacts: prev.contacts.map((c) =>
        c.id === contact.id ? { ...c, lastContactedAt: nowIso, updatedAt: nowIso } : c,
      ),
    }));
  };

  const handleClearReminder = (contactId: string) => {
    const nowIso = new Date().toISOString();
    onUpdateDb(
      (prev) => ({
        ...prev,
        contacts: prev.contacts.map((c) =>
          c.id === contactId
            ? { ...c, reminderDate: undefined, reminderNote: undefined, updatedAt: nowIso }
            : c,
        ),
      }),
      'Pengingat ditandai selesai',
    );
  };

  const handleConfirmDeleteContact = () => {
    if (!deleteTargetContact) return;
    const id = deleteTargetContact.id;
    onUpdateDb(
      (prev) => ({
        ...prev,
        contacts: prev.contacts.filter((c) => c.id !== id),
      }),
      'Kontak dihapus',
    );
    if (detailContactId === id) setDetailContactId(null);
    setDeleteTargetContact(null);
  };

  const handleConfirmDeleteActivity = () => {
    if (!deleteTargetActivity) return;
    const id = deleteTargetActivity.id;
    onUpdateDb(
      (prev) => ({
        ...prev,
        activities: prev.activities.filter((a) => a.id !== id),
      }),
      'Catatan aktivitas dihapus',
    );
    setDeleteTargetActivity(null);
  };

  return (
    <div className="space-y-4">
      {/* Compact Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
          <LargeIconBadge icon={<Users className="w-6 h-6" />} tone="blue" size="lg" />
          <div>
            <p className="text-xs font-medium text-slate-500">Total Kontak</p>
            <p className="text-2xl font-bold font-num text-slate-900 mt-0.5">
              {stats.totalContacts}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5">
          <LargeIconBadge icon={<UserCheck className="w-6 h-6" />} tone="green" size="lg" />
          <div>
            <p className="text-xs font-medium text-slate-500">Pelanggan</p>
            <p className="text-2xl font-bold font-num text-[#14804A] mt-0.5">
              {stats.customerCount}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSubView('reminders')}
          className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5 text-left hover:border-amber-300 transition-colors"
        >
          <LargeIconBadge
            icon={<Bell className="w-6 h-6" />}
            tone={stats.dueReminders > 0 ? 'amber' : 'slate'}
            size="lg"
          />
          <div>
            <p className="text-xs font-medium text-slate-500">Pengingat Jatuh Tempo</p>
            <p
              className={`text-2xl font-bold font-num mt-0.5 ${
                stats.dueReminders > 0 ? 'text-amber-700' : 'text-slate-900'
              }`}
            >
              {stats.dueReminders}
            </p>
          </div>
        </button>
      </div>

      {/* Toolbar: Segmented Switch + Search + Actions */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 md:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-[#F5F7FB] border border-slate-200 rounded-xl overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setSubView('contacts')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                subView === 'contacts'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daftar Kontak ({db.contacts.length})
            </button>
            <button
              type="button"
              onClick={() => setSubView('activities')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                subView === 'activities'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Riwayat Aktivitas ({db.activities.length})
            </button>
            <button
              type="button"
              onClick={() => setSubView('reminders')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                subView === 'reminders'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pengingat ({reminderContacts.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setBackupModalOpen(true)}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FolderSync className="w-4 h-4 text-[#245EEA]" />
              <span>Backup / VCF</span>
            </button>

            {subView === 'activities' ? (
              <button
                type="button"
                onClick={() => {
                  setActivityDefaultContactId(undefined);
                  setActivityFormOpen(true);
                }}
                disabled={db.contacts.length === 0}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#245EEA] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Catat Aktivitas</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEditingContact(null);
                  setContactFormOpen(true);
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#245EEA] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Kontak</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Filters */}
        {subView !== 'reminders' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <div className="md:col-span-6 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  subView === 'contacts'
                    ? 'Cari nama, nomor, kota, atau tag...'
                    : 'Cari aktivitas, nama kontak, atau tipe HP...'
                }
                className="w-full min-h-[42px] pl-10 pr-3.5 py-2 bg-[#F5F7FB] border border-slate-200 rounded-xl text-sm placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#245EEA]"
              />
            </div>

            {subView === 'contacts' ? (
              <>
                <div className="md:col-span-3">
                  <select
                    aria-label="Filter kategori kontak"
                    value={categoryFilter}
                    onChange={(e) =>
                      setCategoryFilter(e.target.value as 'ALL' | ContactCategory)
                    }
                    className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#245EEA]"
                  >
                    <option value="ALL">Semua Kategori</option>
                    {Object.values(ContactCategory).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3 relative">
                  <ArrowUpDown className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    aria-label="Urutkan kontak"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as ContactSortKey)}
                    className="w-full min-h-[42px] pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#245EEA]"
                  >
                    <option value="newest">Terbaru</option>
                    <option value="oldest">Terlama</option>
                    <option value="name_asc">Nama A–Z</option>
                    <option value="name_desc">Nama Z–A</option>
                    <option value="updated_desc">Terakhir diperbarui</option>
                    <option value="contacted_desc">Terakhir dihubungi</option>
                    <option value="reminder_asc">Jadwal pengingat</option>
                  </select>
                </div>
              </>
            ) : (
              <div className="md:col-span-6">
                <select
                  aria-label="Filter jenis aktivitas"
                  value={activityTypeFilter}
                  onChange={(e) =>
                    setActivityTypeFilter(e.target.value as 'ALL' | ActivityType)
                  }
                  className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#245EEA]"
                >
                  <option value="ALL">Semua Jenis Aktivitas</option>
                  {Object.values(ActivityType).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Sub-View 1: Contacts List */}
      {subView === 'contacts' && (
        <>
          {filteredContacts.length === 0 ? (
            <EmptyState
              icon={<Users className="w-6 h-6" />}
              title="Belum ada kontak ditemukan"
              description="Tambahkan kontak pelanggan, supplier, atau reseller HP agar mudah dihubungi."
              actionLabel="Tambah Kontak"
              onAction={() => {
                setEditingContact(null);
                setContactFormOpen(true);
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredContacts.map((contact) => {
                const initials = contact.name
                  .split(' ')
                  .slice(0, 2)
                  .map((w) => w[0]?.toUpperCase() ?? '')
                  .join('');
                const due = isReminderDue(contact.reminderDate);
                const actCount = db.activities.filter((a) => a.contactId === contact.id).length;

                return (
                  <article
                    key={contact.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between hover:border-slate-300 transition-colors"
                  >
                    <div
                      onClick={() => setDetailContactId(contact.id)}
                      className="cursor-pointer group"
                    >
                      <div className="flex items-start gap-3.5">
                        <LargeIconBadge
                          initials={initials || 'K'}
                          tone={
                            contact.category === ContactCategory.CUSTOMER
                              ? 'green'
                              : contact.category === ContactCategory.RESELLER
                                ? 'blue'
                                : 'slate'
                          }
                          size="lg"
                        />
                        <div className="flex-1 min-w-0">
                          <h3 className="text-base font-bold text-slate-900 truncate group-hover:text-[#245EEA] transition-colors">
                            {contact.name}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            {contact.category} · {contact.status}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 mt-2">
                            <span className="inline-flex items-center gap-1 font-num">
                              <Phone className="w-3.5 h-3.5 text-slate-400" />
                              <span>{contact.phonePrimary}</span>
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400" />
                              <span>{contact.city}</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      {(contact.tags.length > 0 || contact.reminderDate || contact.lastContactedAt) && (
                        <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1 text-xs">
                          {contact.tags.length > 0 && (
                            <div className="flex items-center gap-1.5 text-slate-500 truncate">
                              <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{contact.tags.join(' · ')}</span>
                            </div>
                          )}
                          {contact.reminderDate && (
                            <div
                              className={`flex items-center gap-1.5 font-medium ${
                                due ? 'text-amber-700' : 'text-[#245EEA]'
                              }`}
                            >
                              <Bell className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">
                                {due ? 'Jatuh tempo' : 'Pengingat'}: {formatDateId(contact.reminderDate)}
                                {contact.reminderNote ? ` · ${contact.reminderNote}` : ''}
                              </span>
                            </div>
                          )}
                          {contact.lastContactedAt && (
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>Terakhir WA: {formatDateTimeId(contact.lastContactedAt)}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 mt-3 pt-2.5 border-t border-slate-100">
                      <a
                        href={buildWhatsAppUrl(contact.phonePrimary, `Halo ${contact.name}, `)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleWhatsAppContact(contact)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#14804A]/10 text-[#14804A] hover:bg-[#14804A]/15 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          setActivityDefaultContactId(contact.id);
                          setActivityFormOpen(true);
                        }}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#245EEA]/10 text-[#245EEA] hover:bg-[#245EEA]/15 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Aktivitas ({actCount})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingContact(contact);
                          setContactFormOpen(true);
                        }}
                        aria-label="Edit kontak"
                        className="min-h-[38px] min-w-[38px] px-2 py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center ml-auto transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Sub-View 2: Activities Log */}
      {subView === 'activities' && (
        <>
          {filteredActivities.length === 0 ? (
            <EmptyState
              icon={<History className="w-6 h-6" />}
              title="Belum ada riwayat aktivitas"
              description="Catat aktivitas beli HP, jual HP, negosiasi, tanya stok, atau follow-up secara mandiri di sini."
              actionLabel="Catat Aktivitas"
              onAction={() => {
                setActivityDefaultContactId(undefined);
                setActivityFormOpen(true);
              }}
            />
          ) : (
            <div className="space-y-2.5">
              {filteredActivities.map((act) => (
                <div
                  key={act.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 flex items-start gap-3.5"
                >
                  <LargeIconBadge
                    icon={<History className="w-5 h-5" />}
                    tone={
                      act.type === ActivityType.SELL_PHONE
                        ? 'green'
                        : act.type === ActivityType.BUY_PHONE
                          ? 'blue'
                          : 'slate'
                    }
                    size="md"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className="font-bold text-[#245EEA]">{act.type}</span>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => setDetailContactId(act.contactId)}
                            className="font-bold text-slate-900 hover:text-[#245EEA] hover:underline"
                          >
                            {act.contactName}
                          </button>
                          {act.phoneTitle && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-slate-700">{act.phoneTitle}</span>
                            </>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{act.notes}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {act.amount !== undefined && act.amount > 0 && (
                          <span className="text-sm font-bold font-num text-[#14804A]">
                            {formatRp(act.amount)}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTargetActivity(act)}
                          aria-label="Hapus aktivitas"
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-2">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{formatDateId(act.date)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Sub-View 3: Follow-up Reminders */}
      {subView === 'reminders' && (
        <>
          {reminderContacts.length === 0 ? (
            <EmptyState
              icon={<Bell className="w-6 h-6" />}
              title="Tidak ada pengingat tindak lanjut"
              description="Atur jadwal pengingat saat menambah atau mengedit kontak agar follow-up tidak terlewat."
            />
          ) : (
            <div className="space-y-2.5">
              {reminderContacts.map((contact) => {
                const due = isReminderDue(contact.reminderDate);
                return (
                  <div
                    key={contact.id}
                    className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      due ? 'bg-amber-50/70 border-amber-200' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <LargeIconBadge
                        icon={<Bell className="w-5 h-5" />}
                        tone={due ? 'amber' : 'blue'}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <button
                            type="button"
                            onClick={() => setDetailContactId(contact.id)}
                            className="text-sm font-bold text-slate-900 hover:text-[#245EEA] hover:underline"
                          >
                            {contact.name}
                          </button>
                          <span className="text-xs text-slate-500">· {contact.category}</span>
                        </div>
                        <p
                          className={`text-xs font-semibold mt-0.5 ${
                            due ? 'text-amber-800' : 'text-[#245EEA]'
                          }`}
                        >
                          {due ? 'Jatuh Tempo / Segera Tindak Lanjut' : 'Terjadwal'} ·{' '}
                          {formatDateId(contact.reminderDate)}
                        </p>
                        {contact.reminderNote && (
                          <p className="text-xs text-slate-700 mt-1">{contact.reminderNote}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={buildWhatsAppUrl(
                          contact.phonePrimary,
                          `Halo ${contact.name}, follow-up terkait ${contact.reminderNote || 'obrolan kita sebelumnya'}.`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleWhatsAppContact(contact)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#14804A] hover:bg-[#106B3E] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>Follow-up WA</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleClearReminder(contact.id)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#14804A]" />
                        <span>Selesai</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Detail Contact Sheet */}
      <ContactDetailSheet
        open={detailContact !== null}
        onClose={() => setDetailContactId(null)}
        contact={detailContact}
        activities={db.activities}
        onWhatsAppClick={handleWhatsAppContact}
        onEditContact={(c) => {
          setEditingContact(c);
          setContactFormOpen(true);
        }}
        onDeleteContact={(c) => setDeleteTargetContact(c)}
        onAddActivity={(cId) => {
          setActivityDefaultContactId(cId);
          setActivityFormOpen(true);
        }}
        onClearReminder={handleClearReminder}
      />

      {/* Add/Edit Contact Modal */}
      <ContactFormModal
        open={contactFormOpen}
        onClose={() => {
          setContactFormOpen(false);
          setEditingContact(null);
        }}
        editingContact={editingContact}
        onSave={(payload) => {
          const nowIso = new Date().toISOString();
          onUpdateDb((prev) => {
            if (editingContact) {
              return {
                ...prev,
                contacts: prev.contacts.map((c) =>
                  c.id === editingContact.id ? { ...c, ...payload, updatedAt: nowIso } : c,
                ),
              };
            }
            const created: Contact = {
              id: createId('ctc'),
              ...payload,
              createdAt: nowIso,
              updatedAt: nowIso,
            };
            return {
              ...prev,
              contacts: [created, ...prev.contacts],
            };
          }, editingContact ? 'Kontak diperbarui' : 'Kontak baru ditambahkan');
          setContactFormOpen(false);
          setEditingContact(null);
        }}
      />

      {/* Add Activity Modal */}
      <ActivityFormModal
        open={activityFormOpen}
        onClose={() => setActivityFormOpen(false)}
        contacts={db.contacts}
        defaultContactId={activityDefaultContactId}
        onSave={(payload) => {
          const nowIso = new Date().toISOString();
          onUpdateDb(
            (prev) => ({
              ...prev,
              activities: [
                {
                  id: createId('act'),
                  ...payload,
                  createdAt: nowIso,
                },
                ...prev.activities,
              ],
            }),
            'Aktivitas dicatat',
          );
          setActivityFormOpen(false);
        }}
      />

      {/* Backup JSON & VCF Modal */}
      <BackupVcfModal
        open={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
        db={db}
        onRestoreJson={(incoming, mode) => {
          onUpdateDb(
            (prev) =>
              mode === 'merge' ? mergeDatabases(prev, incoming) : normalizeDatabase(incoming),
            mode === 'merge'
              ? 'Backup JSON digabungkan'
              : 'Data dipulihkan dari backup JSON',
          );
        }}
        onImportVcfContacts={(imported) => {
          onUpdateDb(
            (prev) => ({
              ...prev,
              contacts: [...imported, ...prev.contacts],
            }),
            `${imported.length} kontak VCF diimpor`,
          );
        }}
      />

      {/* Delete Confirmations */}
      <ConfirmDialog
        open={deleteTargetContact !== null}
        title="Hapus Kontak?"
        message={`Kontak "${deleteTargetContact?.name ?? ''}" akan dihapus dari daftar kontak.`}
        onConfirm={handleConfirmDeleteContact}
        onCancel={() => setDeleteTargetContact(null)}
      />

      <ConfirmDialog
        open={deleteTargetActivity !== null}
        title="Hapus Catatan Aktivitas?"
        message="Catatan aktivitas ini akan dihapus permanen."
        onConfirm={handleConfirmDeleteActivity}
        onCancel={() => setDeleteTargetActivity(null)}
      />
    </div>
  );
};
